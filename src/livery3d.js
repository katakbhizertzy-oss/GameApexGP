// v34 Livery Studio — jembatan ke THREE: menempelkan livery ke bodi mobil lewat modifikasi shader MeshStandard/Physical (onBeforeCompile).
// Decal diproyeksikan dari 5 arah (kiri/kanan/atas/depan/belakang) memakai posisi & normal di ruang model; cat dasar diganti di shader dengan
// mempertahankan bayangan bawaan tekstur. Roda (node W_*), setir (STEER) dan kaca tidak disentuh. Jika sesuatu gagal, mobil tetap tampil seperti aslinya.
import * as THREE from 'three';
import { layout, paintAtlas, signature, onImage, FINISHES, hexRGB, rgbHex } from './livery-core.js?v=94';
import { shaderParts } from './livery-shader.js?v=94';

const SKIP_MAT = /glass|lens|visor|windscreen|disc|tread|tyre|tire|sidewall|rubber|light|lamp/i, WHEEL_MAT = /wheel|rim|hub/i;
const lin = hex => new THREE.Color(hex);
// satu kali per kualitas: potongan shader tergantung tata letak atlas
const _sp = new Map(); const partsFor = (lay, q) => { let p = _sp.get(q); if (!p) { p = shaderParts(lay); _sp.set(q, p); } return p; };

// ---------- warna acuan cat asli: contoh piksel tekstur bodi di sekitar warna petunjuk ----------
const _refCache = new Map();
export function sampleRefColor(model, hint, carId) {
  const key = (carId || '') + (hint || ''); if (_refCache.has(key)) return _refCache.get(key);
  const h = hexRGB(hint || '#c0c0c0'); let sum = [0, 0, 0], cnt = 0, seen = new Set();
  try {
    const cv = document.createElement('canvas'); cv.width = cv.height = 48; const g = cv.getContext('2d', { willReadFrequently: true });
    model.traverse(o => { if (!o.isMesh || skipNode(o, model)) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { const im = m && m.map && m.map.image; if (!im || seen.has(m.map.uuid) || !im.width) return; seen.add(m.map.uuid); try { g.clearRect(0, 0, 48, 48); g.drawImage(im, 0, 0, 48, 48); const d = g.getImageData(0, 0, 48, 48).data; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 200) continue; const dr = d[i] - h[0], dg = d[i + 1] - h[1], db = d[i + 2] - h[2]; if (Math.max(d[i], d[i + 1], d[i + 2]) < 40) continue; if (dr * dr + dg * dg + db * db < 70 * 70) { sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2]; cnt++; } } } catch (e) { } }); });
  } catch (e) { }
  const hex = cnt >= 12 ? rgbHex(sum[0] / cnt, sum[1] / cnt, sum[2] / cnt) : (hint || '#c0c0c0'); _refCache.set(key, hex); return hex;
}
function skipNode(o, root) { for (let n = o; n && n !== root; n = n.parent) if (/^(W_|STEER)/.test(n.name || '')) return true; return false; }
function inWheel(o, root) { for (let n = o; n && n !== root; n = n.parent) if (/^W_/.test(n.name || '')) return true; return false; }

// ---------- pengendali livery pada satu model ----------
export function applyLivery(model, { carId, hint, data, quality = 1 }) {
  const lay = layout(quality), P = partsFor(lay, quality), mats = [], wheelMats = new Map(), disposables = [];
  model.updateMatrixWorld(true); const carNode = model.getObjectByName('car') || model, inv = new THREE.Matrix4().copy(carNode.matrixWorld).invert();
  const refHex = sampleRefColor(model, hint, carId), ref = lin(refHex), refMax = Math.max(ref.r, ref.g, ref.b);
  const canvas = document.createElement('canvas'); canvas.width = lay.W; canvas.height = lay.H; const g2 = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.premultiplyAlpha = true; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  const U = { uLvTex: { value: tex }, uLvDec: { value: 0 }, uLvMode: { value: 0 }, uLvTol: { value: 0.4 }, uLvDark: { value: Math.min(0.05, Math.max(0.012, refMax * 0.3)) }, uLvPearl: { value: 0 }, uLvFlake: { value: 0 }, uLvFinW: { value: 0 }, uLvRef: { value: ref.clone() }, uLvPaint: { value: new THREE.Color(1, 1, 1) }, uLvPaint2: { value: new THREE.Color(1, 1, 1) }, uLvFin: { value: new THREE.Vector2(0.3, 0.3) } };
  const WU = { uLvWheel: { value: new THREE.Color(1, 1, 1) }, uLvWOn: { value: 0 } };
  const patch = (mat, M) => {
    const c = mat.clone(); c.userData = Object.assign({}, c.userData, { lv: 1 });
    c.onBeforeCompile = sh => {
      try {
        if (!sh.fragmentShader.includes('#include <map_fragment>') || !sh.vertexShader.includes('#include <begin_vertex>')) return;
        Object.assign(sh.uniforms, U, { uLvMat: { value: M } });
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + P.vsDecl).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + P.vsBody);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + P.fsDecl).replace('#include <map_fragment>', '#include <map_fragment>\n' + P.fsMap)
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, uLvFin.x, lvPaint * uLvFinW);')
          .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = mix(metalnessFactor, uLvFin.y + uLvFlake * 0.12, lvPaint * uLvFinW);');
      } catch (e) { console.warn('livery shader:', e); }
    };
    c.customProgramCacheKey = () => 'lv34-' + quality; c.needsUpdate = true; mats.push(c); return c;
  };
  const patchWheel = mat => {
    if (wheelMats.has(mat.uuid)) return wheelMats.get(mat.uuid); const c = mat.clone();
    c.onBeforeCompile = sh => { try { if (!sh.fragmentShader.includes('#include <map_fragment>')) return; Object.assign(sh.uniforms, WU); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uLvWheel; uniform float uLvWOn;').replace('#include <map_fragment>', '#include <map_fragment>\n{ float mx = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)); float l = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)); diffuseColor.rgb = mix(diffuseColor.rgb, uLvWheel * clamp(l / 0.35, 0.3, 1.25), smoothstep(0.03, 0.08, mx) * uLvWOn); }'); } catch (e) { } };
    c.customProgramCacheKey = () => 'lvw34'; c.needsUpdate = true; wheelMats.set(mat.uuid, c); return c;
  };
  let wheelCount = 0;
  model.traverse(o => {
    if (!o.isMesh) return;
    if (inWheel(o, model)) { const a = Array.isArray(o.material) ? o.material : [o.material], n = a.map(m => (m && m.isMeshStandardMaterial && WHEEL_MAT.test(m.name || '')) ? (wheelCount++, patchWheel(m)) : m); if (n.some((m, i) => m !== a[i])) o.material = Array.isArray(o.material) ? n : n[0]; return; }
    if (skipNode(o, model)) return;
    const M = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), a = Array.isArray(o.material) ? o.material : [o.material];
    const n = a.map(m => (m && m.isMeshStandardMaterial && !SKIP_MAT.test(m.name || '') && !(m.transparent && m.opacity < 0.9)) ? patch(m, M) : m); o.material = Array.isArray(o.material) ? n : n[0];
  });
  const ctl = { tex, canvas, lay, refHex, wheelCount, hasWheels: wheelCount > 0, data: null, sig: '', _t: 0, _timer: 0, _last: 0 };
  ctl.repaint = () => { try { paintAtlas(g2, lay, ctl.data.layers, { onError: e => console.warn('livery layer:', e) }); tex.needsUpdate = true; } catch (e) { console.warn('livery paint:', e); } };
  ctl.update = (d, force) => {
    ctl.data = d; const p = d.paint, fin = FINISHES[p.finish] || FINISHES.asli, tol = 0.1 + p.cover * 0.55;
    U.uLvMode.value = p.mode === 'tint' ? 1 : p.mode === 'full' ? 2 : (fin.pearl ? 1 : 0); U.uLvTol.value = tol; U.uLvPaint.value.set(p.c1); U.uLvPaint2.value.set(p.c2); U.uLvPearl.value = fin.pearl ? 1 : 0; U.uLvFlake.value = fin.f || 0;
    U.uLvFinW.value = fin.w ? 1 : 0; U.uLvFin.value.set(fin.r == null ? 0.3 : fin.r, fin.m == null ? 0.3 : fin.m); WU.uLvWheel.value.set(d.wheels.c); WU.uLvWOn.value = d.wheels.on ? 1 : 0; U.uLvDec.value = d.layers.length ? 1 : 0;
    const sg = signature(d.layers); if (force || sg !== ctl.sig) { ctl.sig = sg; ctl.schedule(); }
  };
  ctl.schedule = (now) => { // batasi unggah tekstur besar ke GPU (~12x/detik) selama menyeret
    const t = performance.now(); if (now || t - ctl._last > 90) { clearTimeout(ctl._timer); ctl._timer = 0; ctl._last = t; ctl.repaint(); return; }
    if (!ctl._timer) ctl._timer = setTimeout(() => { ctl._timer = 0; ctl._last = performance.now(); ctl.repaint(); }, 90);
  };
  // roda: rim hanya diwarnai bila materialnya dikenali; matikan = warna putih (tak mengubah) -> pakai shader yang sama tapi uLvWheel putih mempertahankan warna asli kasar
  ctl.dispose = () => { offImg && offImg(); clearTimeout(ctl._timer); tex.dispose(); mats.forEach(m => m.dispose()); wheelMats.forEach(m => m.dispose()); disposables.length = 0; };
  const offImg = onImage(() => { if (ctl.data && ctl.data.layers.some(l => l.kind === 'img')) ctl.schedule(true); }); // foto selesai dimuat -> cat ulang atlas
  ctl.update(data, true); return ctl;
}
// daftar mesh bodi (+roda) beserta matriks ke ruang mobil, untuk papan desain
export function collectMeshes(model) {
  model.updateMatrixWorld(true); const carNode = model.getObjectByName('car') || model, inv = new THREE.Matrix4().copy(carNode.matrixWorld).invert(), out = [];
  model.traverse(o => { if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return; const M = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld); out.push({ pos: o.geometry.attributes.position, index: o.geometry.index, m: M.elements.slice() }); });
  return out;
}
