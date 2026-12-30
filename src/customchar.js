// v52: KARAKTER KUSTOM DARI DALAM GAME. Upload .glb di layar pembalap -> disimpan di IndexedDB peramban (tetap ada setelah refresh) -> langsung playable.
// Alur: GLB di-parse, di-bake ke mesh statis (pose bind), dinormalkan (tinggi, tengah, hadap +Z), lalu dipakai untuk (1) model menu dengan pose prosedural,
// (2) driver kokpit: badan atas + kepala dari model (kaki/lengan dipotong), lengan sederhana digerakkan IK setir oleh kode driver yang sudah ada.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { detectYaw, neckFrac, rotYInPlace, percentile, partition, findJoints, findJointsStructural, measureJoints, computeSkin, RigCore, POSES, skinApply, buildRoleOf, skinFromOriginal, armsLift } from './customchar-core.js?v=200';
export { parseName } from './customchar-core.js?v=200';
export const MAX_BYTES = 80 * 1024 * 1024, MAX_TRIS = 400000;

// ---------- penyimpanan (IndexedDB): 'meta' kecil dibaca saat start, 'blob' besar hanya saat dipakai ----------
function openDb() { return new Promise((res, rej) => { const q = indexedDB.open('apex-custom-chars', 1); q.onupgradeneeded = () => { const d = q.result; d.createObjectStore('meta', { keyPath: 'id' }); d.createObjectStore('blob', { keyPath: 'id' }); }; q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
const run = (stores, mode, fn) => openDb().then(db => new Promise((res, rej) => { const t = db.transaction(stores, mode); let rq; try { rq = fn(...stores.map(s => t.objectStore(s))); } catch (e) { db.close(); rej(e); return; } t.oncomplete = () => { db.close(); res(rq && rq.result); }; t.onerror = t.onabort = () => { db.close(); rej(t.error); }; }));
export const metaAll = () => run(['meta'], 'readonly', m => m.getAll());
const metaGet = id => run(['meta'], 'readonly', m => m.get(id)), blobGet = id => run(['blob'], 'readonly', b => b.get(id));
export const saveRec = (meta, buf) => { try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) { } return run(['meta', 'blob'], 'readwrite', (m, b) => { m.put(meta); return b.put({ id: meta.id, buf }); }); };
export const deleteRec = id => { baseCache.delete(id); return run(['meta', 'blob'], 'readwrite', (m, b) => { m.delete(id); return b.delete(id); }); };

// ---------- parse + bake ----------
let _ld = null;
async function getLoader() { if (_ld) return _ld; const l = new GLTFLoader();
  try { const { DRACOLoader } = await import('three/addons/loaders/DRACOLoader.js'); const d = new DRACOLoader(); d.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/'); l.setDRACOLoader(d); } catch (e) { }
  try { const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js'); l.setMeshoptDecoder(MeshoptDecoder); } catch (e) { }
  l.register(specGloss); return (_ld = l); }
// three r160 tidak lagi mengenal KHR_materials_pbrSpecularGlossiness: tanpa ini tekstur model lama hilang (putih). File model TIDAK diubah.
const SG = 'KHR_materials_pbrSpecularGlossiness';
const specGloss = parser => ({ name: SG,
  getMaterialType(i) { const m = parser.json.materials[i]; return m.extensions && m.extensions[SG] ? THREE.MeshStandardMaterial : null; },
  extendMaterialParams(i, params) { const m = parser.json.materials[i], e = m.extensions && m.extensions[SG]; if (!e) return Promise.resolve();
    const f = e.diffuseFactor || [1, 1, 1, 1]; params.color = new THREE.Color().setRGB(f[0], f[1], f[2], THREE.LinearSRGBColorSpace); params.opacity = f[3]; params.metalness = 0; params.roughness = Math.max(0.35, 1 - (e.glossinessFactor === undefined ? 1 : e.glossinessFactor));
    return e.diffuseTexture ? parser.assignTexture(params, 'map', e.diffuseTexture, THREE.SRGBColorSpace) : Promise.resolve(); } });
export const parse = async buf => { const l = await getLoader(); return new Promise((res, rej) => l.parse(buf.slice(0), '', g => res(g.scene), e => rej(new Error('GLB tidak bisa dibaca' + (e && e.message ? ': ' + e.message : ''))))); };
export function bake(root) {   // semua mesh -> koordinat dunia pose bind, statis; mesh multi-material dipecah per grup
  root.updateMatrixWorld(true); const parts = [], v = new THREE.Vector3(), nv = new THREE.Vector3(), nm = new THREE.Matrix3(), tmp = new THREE.Vector3(), bonesAll = []; root.traverse(o => { if (o.isBone) bonesAll.push(o); });
  root.traverse(o => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position || o.visible === false) return;
    const g = o.geometry, pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, n = pos.count, sk = o.isSkinnedMesh && o.skeleton && g.attributes.skinIndex && o.applyBoneTransform;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2); nm.getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i); if (sk) o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld); P[3 * i] = v.x; P[3 * i + 1] = v.y; P[3 * i + 2] = v.z;
      if (nor) { nv.fromBufferAttribute(nor, i); if (sk) { const a = nv.clone().add(tmp.fromBufferAttribute(pos, i)); o.applyBoneTransform(i, a); o.applyBoneTransform(i, tmp.fromBufferAttribute(pos, i)); nv.copy(a.sub(tmp)); } nv.applyMatrix3(nm).normalize(); N[3 * i] = nv.x; N[3 * i + 1] = nv.y; N[3 * i + 2] = nv.z; } else N[3 * i + 1] = 1;
      if (uv) { U[2 * i] = uv.getX(i); U[2 * i + 1] = uv.getY(i); } }
    let sk0 = null;   // bobot kulit ASLI model (indeks tulang global) atau mesh kaku yang menempel ke tulang
    try { if (o.isSkinnedMesh && o.skeleton && g.attributes.skinIndex && g.attributes.skinWeight) { const map = o.skeleton.bones.map(b => bonesAll.indexOf(b)), si = g.attributes.skinIndex, sw = g.attributes.skinWeight, I4 = new Int16Array(n * 4), W4 = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) { const js = [si.getX(i), si.getY(i), si.getZ(i), si.getW(i)], ws = [sw.getX(i), sw.getY(i), sw.getZ(i), sw.getW(i)]; for (let k = 0; k < 4; k++) { const m = map[js[k]]; I4[4 * i + k] = m === undefined ? -1 : m; W4[4 * i + k] = ws[k]; } } sk0 = { idx: I4, w: W4 }; }
      else if (!o.isSkinnedMesh) { let a = o.parent; while (a && !a.isBone) a = a.parent; const bi = a ? bonesAll.indexOf(a) : -1; if (bi >= 0) sk0 = { rigid: bi }; } } catch (e) { sk0 = null; }
    const flip = o.matrixWorld.determinant() < 0, ia = g.index ? g.index.array : null, total = ia ? ia.length : n, mats = Array.isArray(o.material) ? o.material : [o.material];
    const groups = (Array.isArray(o.material) && g.groups.length) ? g.groups : [{ start: 0, count: total, materialIndex: 0 }];
    for (const gr of groups) { const mat = mats[gr.materialIndex] || mats[0]; if (!mat || mat.visible === false) continue; const s = gr.start, c = Math.min(gr.count, total - s), nt = Math.floor(c / 3); if (nt <= 0) continue;
      const I = new Uint32Array(nt * 3); for (let t = 0; t < nt; t++) { const a = ia ? ia[s + 3 * t] : s + 3 * t, b = ia ? ia[s + 3 * t + 1] : s + 3 * t + 1, d = ia ? ia[s + 3 * t + 2] : s + 3 * t + 2; I[3 * t] = a; I[3 * t + 1] = flip ? d : b; I[3 * t + 2] = flip ? b : d; }
      const extra = {}; for (const k of ['uv1', 'uv2', 'uv3', 'color']) if (g.attributes[k]) extra[k] = g.attributes[k];   // set UV tambahan / warna titik yang dipakai bahan (urutan titik tidak berubah)
      parts.push({ name: o.name || 'mesh', P, N, U, I, mat, sk0, extra, hadTan: !!g.attributes.tangent }); }
  });
  const bones = []; root.traverse(o => { if (o.isBone) bones.push(o); });
  return { parts, bones: bones.map(b => { const p = new THREE.Vector3(); b.getWorldPosition(p); let pi = bones.indexOf(b.parent); return { name: b.name || '', parent: pi, pos: [p.x, p.y, p.z] }; }) }; }
function normalize(parts, H, extra) {   // hadap +Z, kaki di y=0, tengah di x=z=0, tinggi H (meter). Mengembalikan pecahan-tinggi titik sampel (untuk deteksi leher)
  let total = 0; for (const p of parts) total += p.P.length / 3; const step = Math.max(1, Math.floor(total / 30000)), S = []; 
  for (const p of parts) for (let i = 0; i < p.P.length / 3; i += step) S.push(p.P[3 * i], p.P[3 * i + 1], p.P[3 * i + 2]);
  let Sa = Float32Array.from(S); const yaw = detectYaw(Sa); if (yaw) { for (const p of parts) { rotYInPlace(p.P, yaw); rotYInPlace(p.N, yaw); } rotYInPlace(Sa, yaw); if (extra) rotYInPlace(extra, yaw); }
  const ys = new Float32Array(Sa.length / 3); for (let i = 0; i < ys.length; i++) ys[i] = Sa[3 * i + 1];
  const lo = percentile(ys, 0.002), hi = percentile(ys, 0.998), h0 = Math.max(hi - lo, 1e-6), k = H / h0, bx = [], bz = [];
  for (let i = 0; i < ys.length; i++) if (ys[i] > lo + 0.45 * h0 && ys[i] < lo + 0.70 * h0) { bx.push(Sa[3 * i]); bz.push(Sa[3 * i + 2]); }
  const xc = bx.length ? percentile(bx, 0.5) : 0, zc = bz.length ? percentile(bz, 0.5) : 0;
  for (const p of parts) for (let i = 0; i < p.P.length; i += 3) { p.P[i] = (p.P[i] - xc) * k; p.P[i + 1] = (p.P[i + 1] - lo) * k; p.P[i + 2] = (p.P[i + 2] - zc) * k; }
  if (extra) for (let i = 0; i < extra.length; i += 3) { extra[i] = (extra[i] - xc) * k; extra[i + 1] = (extra[i + 1] - lo) * k; extra[i + 2] = (extra[i + 2] - zc) * k; }
  const F = new Float32Array(Sa.length); for (let i = 0; i < ys.length; i++) { F[3 * i] = (Sa[3 * i] - xc) / h0; F[3 * i + 1] = (ys[i] - lo) / h0; F[3 * i + 2] = (Sa[3 * i + 2] - zc) / h0; }
  return { yaw, F }; }
export async function makeBase(buf, H = 1.7) {
  const sc = await parse(buf), bk = bake(sc), parts = bk.parts; if (!parts.length) throw new Error('GLB tidak berisi mesh');
  let tris = 0; for (const p of parts) tris += p.I.length / 3; if (tris > MAX_TRIS) throw new Error('model terlalu berat (' + Math.round(tris / 1000) + 'rb segitiga, maks ' + MAX_TRIS / 1000 + 'rb)');
  sc.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });   // geometri sumber tak dipakai lagi; tekstur/material dipakai ulang
  const bpos = new Float32Array(bk.bones.length * 3); bk.bones.forEach((b, i) => bpos.set(b.pos, 3 * i));
  const info = normalize(parts, H, bpos); bk.bones.forEach((b, i) => { b.pos = [bpos[3 * i], bpos[3 * i + 1], bpos[3 * i + 2]]; });
  const Jl = [];   // sendi dari skeleton: pencari bernama (Mixamo/UE/Biped...) dan pencari struktur (hierarki + geometri, tanpa nama)
  if (bk.bones.length >= 12) { try { const a = findJoints(bk.bones); if (a) { a.src = 'nama'; Jl.push(a); } } catch (e) { } try { const b = findJointsStructural(bk.bones, H); if (b) { b.src = 'struktur'; Jl.push(b); } } catch (e) { } }
  return assemble(parts, bk.bones, Jl, measureJoints(info.F, H), H, info, tris); }
// Pilih konfigurasi rig terbaik, masing-masing DIUJI (lengan harus benar-benar terangkat di pose Juara!): 1) sendi skeleton + bobot asli model, 2) sendi skeleton + bobot otomatis, 3) sendi siluet + bobot otomatis.
export function assemble(parts, bones, Js, Jm, H, info = {}, tris = 0) {
  const cands = [], Jl = Array.isArray(Js) ? Js : (Js ? [Js] : []); for (const J of Jl) { const t = 'skeleton' + (J.src ? ' (' + J.src + ')' : ''); if (parts.some(p => p.sk0)) cands.push({ src: t + ' + bobot asli', J, orig: true }); cands.push({ src: t + ' + bobot otomatis', J, orig: false }); } cands.push({ src: 'siluet + bobot otomatis', J: Jm, orig: false });
  const res = [];
  for (const c of cands) { const core = new RigCore(c.J, H), segs = core.segs(), roleOf = c.orig ? buildRoleOf(bones, c.J) : null, skins = [];
    for (const p of parts) { const n = p.P.length / 3, d = computeSkin(p.P, segs); skins.push(c.orig && p.sk0 && (p.sk0.rigid === undefined || p.sk0.rigid >= 0) ? skinFromOriginal(p.sk0, roleOf, n, d) : d); }
    const r = armsLift(core, parts.map((p, i) => ({ P: p.P, sk: skins[i] })), H); res.push({ c, r, skins }); console.log('[rig kustom]', c.src, 'uji lengan', r.moved + '/' + r.total, r.ok ? 'LULUS' : 'gagal'); if (r.ok) break; }
  let pick = res.find(x => x.r.ok); if (!pick) pick = res.slice().sort((a, b) => (b.r.moved / Math.max(1, b.r.total)) - (a.r.moved / Math.max(1, a.r.total)))[0];
  parts.forEach((p, i) => { p.sk = pick.skins[i]; });
  const grp = new THREE.Group(); grp.name = 'custom'; const rig = buildRig(grp, parts, new RigCore(pick.c.J, H));
  grp.userData = { H, F: info.F, tris, yaw: info.yaw, rig, joints: pick.c.J, rigInfo: 'Rig: ' + pick.c.src + (pick.r.ok ? '' : ' (uji lengan gagal)') + ' · 21 tulang' }; return grp; }
// ---------- AUTO-RIG (v54): 21 tulang (pinggul, 3 ruas badan, leher, kepala, bahu, lengan atas/bawah, tangan, jari, paha, betis, kaki x2),
// bobot kulit otomatis, skinning dihitung di CPU (rig murni JS di customchar-core.js; tidak bergantung pada SkinnedMesh/GPU) ----------
export function buildRig(grp, parts, core) {
  const meshes = []; let verts = 0;
  for (const p of parts) { p.pos = new Float32Array(p.P); p.nor = new Float32Array(p.N);
    const g = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(p.pos, 3), na = new THREE.BufferAttribute(p.nor, 3); if (pa.setUsage && THREE.DynamicDrawUsage) { pa.setUsage(THREE.DynamicDrawUsage); na.setUsage(THREE.DynamicDrawUsage); }
    g.setAttribute('position', pa); g.setAttribute('normal', na); g.setAttribute('uv', new THREE.BufferAttribute(p.U, 2)); g.setIndex(new THREE.BufferAttribute(p.I, 1));
    const m = new THREE.Mesh(g, p.mat); m.name = p.name; m.frustumCulled = false; m.castShadow = true; m.userData.part = p; grp.add(m); meshes.push(m); verts += p.P.length / 3; }
  return { core, meshes, parts, verts }; }
export class Poser {
  constructor(rig) { this.rig = rig; this.names = POSES.map(p => p.name); this.n = 0; }
  update(dt, pi, t) { const R = this.rig; R.core.update(dt, pi, t); this.n++; if (R.verts > 150000 && (this.n & 1)) return;   // model sangat berat: skinning tiap 2 frame
    for (let i = 0; i < R.parts.length; i++) { const p = R.parts[i], a = R.meshes[i].geometry.attributes; skinApply(p.P, p.N, p.sk, R.core.M, p.pos, p.nor); a.position.needsUpdate = true; a.normal.needsUpdate = true; } } }

// ---------- cache per karakter ----------
const baseCache = new Map();
export function getBase(id) { if (!baseCache.has(id)) { const pr = (async () => { const m = await metaGet(id), b = await blobGet(id); if (!m || !b) throw new Error('data karakter hilang'); return makeBase(b.buf, m.height || 1.7); })(); pr.catch(() => baseCache.delete(id)); baseCache.set(id, pr); } return baseCache.get(id); }
export const prime = (id, base) => baseCache.set(id, Promise.resolve(base));
export async function menuModel(id) { const inner = await getBase(id), outer = new THREE.Group(); outer.add(inner); if (!inner.userData.poser) { inner.userData.poser = new Poser(inner.userData.rig); inner.userData.poser.update(1 / 60, 0, 0); }   // langsung berpose sebelum frame pertama: tidak pernah tampil T-pose
  return { outer, inner, poser: inner.userData.poser, note: inner.userData.rigInfo }; }

// ---------- driver kokpit ----------
function matColor(m) { const c = new THREE.Color(1, 1, 1); try { if (m.color) c.copy(m.color); const im = m.map && m.map.image; if (im && im.width) { const cv = document.createElement('canvas'); cv.width = cv.height = 8; const x = cv.getContext('2d'); x.drawImage(im, 0, 0, 8, 8); const d = x.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; } if (n) c.multiply(new THREE.Color().setRGB(r / n / 255, g / n / 255, b / n / 255, THREE.SRGBColorSpace)); } } catch (e) { } return c; }
export function buildDriver(base) {
  const H = base.userData.H, neckY = neckFrac(base.userData.F) * H, cutY = 0.47 * H, armX = 0.15 * H, eyeY = 0.885 * H, eyeZ = 0.05 * H, k = 1.909 / H;   // eye = titik asal driver; hips->mata = 0.735 m (sama dgn driver bawaan)
  const scene = new THREE.Group(), drv = new THREE.Group(); drv.name = 'driver'; drv.userData = { L1: 0.28, L2: 0.30, id: 'custom' }; scene.add(drv);
  const headG = new THREE.Group(); headG.name = 'headG'; headG.position.set(0, (neckY - eyeY) * k, -eyeZ * k); drv.add(headG);
  const matTris = new Map();
  for (const m of base.children) { const pt = m.userData.part; if (!pt) continue;
    const res = partition(pt.P, pt.N, pt.U, pt.I, (x, y) => (y < cutY || Math.abs(x) > armX) ? -1 : (y > neckY ? 1 : 0));
    for (const r of res) { const ox = 0, oy = r.cls === 1 ? neckY : eyeY, oz = r.cls === 1 ? 0 : eyeZ;
      for (let i = 0; i < r.P.length; i += 3) { r.P[i] = (r.P[i] - ox) * k; r.P[i + 1] = (r.P[i + 1] - oy) * k; r.P[i + 2] = (r.P[i + 2] - oz) * k; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(r.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(r.N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(r.U, 2)); g.setIndex(new THREE.BufferAttribute(r.I, 1));
      for (const lod of ['hi', 'lo']) { const mesh = new THREE.Mesh(g, m.material); mesh.name = r.cls === 1 ? (lod === 'hi' ? 'head' : 'head_lo') : 'suit'; mesh.userData.lod = lod; mesh.frustumCulled = false; (r.cls === 1 ? headG : drv).add(mesh); }
      if (r.cls === 0) matTris.set(m.material, (matTris.get(m.material) || 0) + r.I.length / 3); } }
  let top = null, tn = -1; for (const [mt, n] of matTris) if (n > tn) { tn = n; top = mt; }
  const sleeve = top ? matColor(top) : new THREE.Color(0x444444), skin = new THREE.Color(0xe8b896);
  const sleeveMat = new THREE.MeshStandardMaterial({ color: sleeve, roughness: 0.8 }), skinMat = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.7 });
  const S = { x: 0.22, y: (0.755 * H - eyeY) * k, z: -eyeZ * k * 0.4 };   // bahu
  for (const [sd, sgn] of [['P', 1], ['N', -1]]) {
    const up = new THREE.Group(); up.name = 'upper' + sd; up.position.set(sgn * S.x, S.y, S.z); const fo = new THREE.Group(); fo.name = 'fore' + sd; 
    const cu = new THREE.CylinderGeometry(0.045, 0.04, 0.28, 10).rotateZ(-Math.PI / 2).translate(sgn * 0.14, 0, 0), cf = new THREE.CylinderGeometry(0.04, 0.033, 0.30, 10).rotateZ(-Math.PI / 2).translate(sgn * 0.15, 0, 0), ch = new THREE.SphereGeometry(0.05, 10, 8).translate(sgn * 0.31, 0, 0);
    for (const [geo, mat] of [[cu, sleeveMat], [cf, sleeveMat], [ch, skinMat]]) { const me = new THREE.Mesh(geo, mat); me.name = 'suit'; me.castShadow = true; (geo === cu ? up : fo).add(me); }
    const ax = new THREE.Vector3(sgn, 0, 0), d1 = new THREE.Vector3(sgn * 0.12, -0.6, 0.8).normalize(), d2 = new THREE.Vector3(sgn * 0.05, -0.25, 0.97).normalize();   // awal: lengan ke depan-bawah menuju setir (bukan T-pose); IK game menimpa tiap frame
    up.quaternion.setFromUnitVectors(ax, d1); fo.position.set(up.position.x + d1.x * 0.28, up.position.y + d1.y * 0.28, up.position.z + d1.z * 0.28); fo.quaternion.setFromUnitVectors(ax, d2);
    drv.add(up); drv.add(fo); }
  scene.userData.tris = base.userData.tris; return scene; }
export const driverScene = id => getBase(id).then(buildDriver);
