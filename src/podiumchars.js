// APEX GP v125 — KARAKTER BERANIMASI DI PODIUM.
// Memakai model karakter pemilih driver (GLB statis dengan morph target pose: silang, juara, hormat, tunjuk, siap).
// Animasi: karakter "muncul" bergantian (P3 -> P2 -> P1) dengan efek memantul, lalu ganti-ganti pose secara halus (pegas),
// melompat kecil saat pose juara, bergoyang pelan menghadap sedikit ke tengah. Tanpa rangka tulang, hanya bobot morph + transformasi.
// Gagal memuat model = podium tetap jalan tanpa karakter. Model di-cache; hanya salinan (clone) yang dibuang saat podium ditutup.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CHAR_INFO } from './charselect.js?v=113';

const loader = new GLTFLoader(), cache = new Map();
function load(id) {
  if (!cache.has(id)) cache.set(id, new Promise(res => {
    try { const info = CHAR_INFO[id]; if (!info) return res(null); loader.load(info.file, g => { g.scene.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = false; } }); res(g.scene); }, undefined, e => { console.warn('podium: karakter ' + id + ' gagal dimuat', e); res(null); }); } catch (e) { res(null); }
  }));
  return cache.get(id);
}
// naskah pose per peringkat: [nama morph, durasi detik]
const SCRIPT = [
  [['juara', 2.4], ['tunjuk', 1.3], ['juara', 2.1], ['hormat', 1.1]],
  [['hormat', 2.1], ['juara', 1.7], ['silang', 1.6]],
  [['silang', 2.0], ['hormat', 1.7], ['tunjuk', 1.5]],
];
const DELAY = [2.0, 1.2, 0.5];   // detik sampai karakter muncul: P1 paling akhir
const YAW = [0, 0.26, -0.26];    // P2 (kiri) dan P3 (kanan) menghadap sedikit ke tengah
const easeOutBack = t => { const c1 = 1.70158, c3 = c1 + 1, u = t - 1; return 1 + c3 * u * u * u + c1 * u * u; };

export const preload = ids => Promise.all([...new Set(ids.filter(Boolean))].map(load));   // v126: muat semua model karakter sebelum adegan dimulai
let grp = null, figs = [], token = 0;
export function clear() {
  token++; if (grp && grp.parent) grp.parent.remove(grp); grp = null; figs = [];   // sengaja TIDAK dispose: geometri/tekstur dipakai bersama cache
}
// scene: THREE.Scene; origin: posisi dunia pusat podium; xs/tops: posisi X dan tinggi tiap blok (indeks 0 = juara 1); ids: id karakter per peringkat
export function attach(scene, origin, xs, tops, ids) {
  clear(); const my = token; grp = new THREE.Group(); grp.position.copy(origin); scene.add(grp);
  ids.forEach((id, rank) => {
    load(id).then(src => {
      if (my !== token || !src || !grp) return;
      const root = new THREE.Group(), model = src.clone(true); root.add(model);
      root.position.set(xs[rank], tops[rank], -0.25); root.scale.setScalar(0.001); root.visible = false; grp.add(root);
      const metas = []; model.traverse(o => { if (o.isMesh && o.morphTargetInfluences && o.morphTargetDictionary) metas.push(o); });
      const names = [...new Set(metas.flatMap(m => Object.keys(m.morphTargetDictionary)))];
      const f = { rank, root, metas, names, w: {}, wv: {}, t: 0, ph: 0, step: 0, cur: SCRIPT[rank][0][0], baseY: tops[rank] };
      for (const n of names) { f.w[n] = 0; f.wv[n] = 0; } figs.push(f);
    });
  });
}
export function update(dt) {
  if (!figs.length) return; const sd = Math.min(dt, 0.04);
  for (const f of figs) {
    f.t += dt; const lt = f.t - DELAY[f.rank]; if (lt < 0) { f.root.visible = false; continue; } f.root.visible = true;
    const pop = Math.min(1, lt / 0.6); f.root.scale.setScalar(Math.max(0.001, easeOutBack(pop)));
    const seq = SCRIPT[f.rank]; f.ph += dt; if (f.ph >= seq[f.step][1]) { f.ph = 0; f.step = (f.step + 1) % seq.length; } f.cur = seq[f.step][0];
    for (const n of f.names) { const tg = n === f.cur ? 1 : 0; f.wv[n] += ((tg - f.w[n]) * 90 - f.wv[n] * 13) * sd; f.w[n] = Math.max(0, f.w[n] + f.wv[n] * sd); if (f.w[n] === 0 && f.wv[n] < 0) f.wv[n] = 0; }
    for (const m of f.metas) for (const n in m.morphTargetDictionary) m.morphTargetInfluences[m.morphTargetDictionary[n]] = f.w[n] || 0;
    const cel = f.cur === 'juara', hop = pop >= 1 ? (f.rank === 0 ? 0.14 : 0.06) * Math.abs(Math.sin(lt * (cel ? 5.2 : 2.4))) * (cel ? 1 : 0.5) : 0;
    f.root.position.y = f.baseY + hop; f.root.rotation.y = YAW[f.rank] + Math.sin(lt * 1.1 + f.rank * 1.7) * 0.12; f.root.rotation.z = Math.sin(lt * 1.9 + f.rank * 2) * 0.025;
  }
}
