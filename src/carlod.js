// APEX GP — OPTIMASI MOBIL LAWAN (LOD + culling)   |  ditambahkan oleh @Zakhwaz
// Mobil F1 modern punya 200–650 ribu segitiga. Dulu semua lawan digambar penuh terus (juga yang di belakang kamera),
// sehingga HP kelas menengah (mis. Helio G99) hanya ~20 fps walau grafis sudah paling rendah.
// Sekarang, hanya untuk MOBIL LAWAN (mobil sendiri tetap detail penuh):
//   1. Lawan di luar layar tidak digambar (culling bola per-mobil; tidak bergantung pada FPS Boost).
//   2. Lawan yang jauh memakai geometri yang disederhanakan (bentuk + UV + tekstur sama) dari models/lod/<mobil>.glb.gz.
//      Jarak peralihan menyesuaikan FPS otomatis: HP kuat = detail penuh lebih jauh, HP lemah = lebih dekat.
// Sirkuit TIDAK disentuh sama sekali. Kalau file LOD tidak ada / gagal, mobil tetap detail penuh (aman).
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const LODS = new Map();            // carId -> Promise<Array<{t,v,l,o,h,geo}> | null>
export const lodUrl = id => 'models/lod/' + id + '.glb?v=1';

export function loadLod(id) {
  if (!LODS.has(id)) LODS.set(id, new Promise(res => {
    try { new GLTFLoader().load(lodUrl(id), g => { const arr = []; g.scene.traverse(o => { if (o.isMesh && o.userData && o.userData.t) arr.push({ t: o.userData.t, v: o.userData.v, l: o.userData.l, o: o.userData.o, h: !!o.userData.h, geo: o.geometry }); }); res(arr.length ? arr : null); }, undefined, () => res(null)); }
    catch (e) { res(null); }
  }));
  return LODS.get(id);
}
const sigOf = g => (g.index ? g.index.count / 3 : g.attributes.position.count / 3) + ':' + g.attributes.position.count;

// peta: geometri asli (milik model sumber yang di-cache) -> {g1, g2, hide2}. Mobil klon berbagi objek geometri yang sama.
export function buildMap(srcScene, lod) {
  const map = new Map(); if (!srcScene || !lod) return map;
  const by = new Map(); for (const e of lod) { const k = e.t + ':' + e.v; let a = by.get(k); if (!a) by.set(k, a = new Map()); let r = a.get(e.o); if (!r) a.set(e.o, r = {}); if (e.l === 1) r.g1 = e.geo; else if (e.h) r.hide2 = true; else r.g2 = e.geo; }
  const cnt = new Map();
  srcScene.traverse(o => { if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return; const k = sigOf(o.geometry), a = by.get(k); if (!a) return; const n = cnt.get(k) || 0; cnt.set(k, n + 1); const r = a.get(n); if (r && !map.has(o.geometry)) map.set(o.geometry, { g1: r.g1 || null, g2: r.g2 || r.g1 || null, hide2: !!r.hide2 }); });
  return map;
}

// pasang ke visual lawan (hasil makeVisual(..., {clone:true})): kumpulkan mesh yang punya versi ringan
export function bindVisual(root, map) {
  const parts = []; if (!map || !map.size) return parts;
  root.traverse(o => { if (o.isMesh && o.geometry) { const m = map.get(o.geometry); if (m) parts.push({ mesh: o, g0: o.geometry, g1: m.g1, g2: m.g2, hide2: m.hide2 }); } });
  return parts;
}
function setLevel(parts, lvl) { for (const p of parts) { const g = lvl === 0 ? p.g0 : lvl === 1 ? (p.g1 || p.g0) : (p.g2 || p.g1 || p.g0); if (p.mesh.geometry !== g) p.mesh.geometry = g; p.mesh.visible = !(lvl === 2 && p.hide2); } }

// ---- frustum dari matriks (tanpa bergantung pada kelas THREE) ----
function planes(pm, vm) {   // pm = camera.projectionMatrix.elements, vm = camera.matrixWorldInverse.elements (kolom-mayor)
  const m = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += pm[k * 4 + r] * vm[c * 4 + k]; m[c * 4 + r] = s; }
  const P = [], row = r => [m[r], m[4 + r], m[8 + r], m[12 + r]];
  const r0 = row(0), r1 = row(1), r2 = row(2), r3 = row(3);
  for (const [a, s] of [[r0, 1], [r0, -1], [r1, 1], [r1, -1], [r2, 1], [r2, -1]]) { const p = [r3[0] + s * a[0], r3[1] + s * a[1], r3[2] + s * a[2], r3[3] + s * a[3]], l = Math.hypot(p[0], p[1], p[2]) || 1; P.push([p[0] / l, p[1] / l, p[2] / l, p[3] / l]); }
  return P;
}
const inFrustum = (P, x, y, z, r) => { for (let i = 0; i < 6; i++) { const p = P[i]; if (p[0] * x + p[1] * y + p[2] * z + p[3] < -r) return false; } return true; };

// ---- pengendali ----
export function makeController(cam) {
  let K = 1, ema = 1 / 60, tAdj = 0, fx = 0, lastRace = null;
  const R_FULL = 24, R_L1 = 75, RAD = 7;                    // meter pada K = 1
  return {
    get scale() { return K; },
    // entries: race.entries; dt: detik frame; active: false -> pulihkan semua (replay / menu)
    update(entries, dt, active) {
      if (!active) { this.reset(entries); return; }
      ema += (Math.min(dt, 0.1) - ema) * 0.04; tAdj -= dt;
      if (tAdj <= 0) { tAdj = 0.5; const fps = 1 / ema; if (fps < 38) K = Math.max(0.3, K * (fps < 26 ? 0.82 : 0.93)); else if (fps > 54) K = Math.min(1.8, K * 1.05); }
      cam.updateMatrixWorld(); const P = planes(cam.projectionMatrix.elements, cam.matrixWorldInverse.elements), cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
      const rf = R_FULL * K, r1 = R_L1 * K;
      for (const e of entries) {
        if (e.isPlayer || !e.vis || !e.vis.cur) continue; const v = e.vis.cur, c = e.car, x = c.x, z = c.z, y = c.gy || 0;
        const dx = x - cx, dz = z - cz, d = Math.sqrt(dx * dx + dz * dz);
        const show = d < 9 || inFrustum(P, x, y + 0.6, z, RAD);
        if (show && !v._cullShown) { v._cullShown = true; v.root.visible = true; try { v.update(c, 0); } catch (_) { } }   // baru muncul: sinkronkan pose dulu
        else if (!show && v._cullShown !== false) { v._cullShown = false; v.root.visible = false; }
        v.hidden = !show; v.near = d < 40 * K;
        if (!show) continue;
        if (v._lodParts === undefined) continue;
        const L = v._lodParts; if (!L.length) continue;
        const cur = v._lodLvl || 0; let want = cur;
        if (cur === 0) { if (d > rf * 1.12) want = d > r1 * 1.12 ? 2 : 1; } else if (cur === 1) { if (d < rf * 0.88) want = 0; else if (d > r1 * 1.12) want = 2; } else { if (d < r1 * 0.88) want = d < rf * 0.88 ? 0 : 1; }
        if (want !== cur) { v._lodLvl = want; setLevel(L, want); }
      }
    },
    reset(entries) {
      if (!entries) return;
      for (const e of entries) { if (e.isPlayer || !e.vis || !e.vis.cur) continue; const v = e.vis.cur; if (v._lodLvl) { v._lodLvl = 0; if (v._lodParts) setLevel(v._lodParts, 0); } if (v._cullShown === false) { v._cullShown = true; v.root.visible = true; } v.hidden = false; v.near = true; }
    }
  };
}
export { setLevel, planes, inFrustum };
