// APEX GP v136 — SUTRADARA KAMERA PODIUM (murni matematika, tanpa three.js).
// Urutan: panorama kosong -> ikuti P3 berjalan masuk & naik -> ikuti P2 -> ikuti P1 berlari & salto naik -> grup lebar -> close-up tiap momen (tos, peluk, sampanye, dab, putar) -> tarik mundur.
// Semua perpindahan memakai pegas teredam kritis (posisi, titik pandang, FOV) sehingga kamera meluncur, tidak pernah melompat.
import { smoothDamp, X } from './podiumanim.js?v=3';
const S = Math.sin, C = Math.cos;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// [mulai, selesai, nama] — selaras dengan START/EVENTS di podiumanim.js
export const SHOTS = [
  [0, 1.0, 'estab'], [1.0, 4.4, 'follow3'], [4.4, 6.0, 'close3'], [6.0, 8.3, 'follow2'], [8.3, 10.2, 'close2'], [10.2, 12.4, 'follow1'], [12.4, 13.4, 'close1'],
  [13.4, 15.0, 'wideOrbit'], [15.0, 17.03, 'wideLow'], [17.03, 18.7, 'p1'], [18.7, 21.2, 'pair01'], [21.2, 23.8, 'pair02'], [23.8, 27.4, 'spray'], [27.4, 29.4, 'close2b'],
  [29.4, 32.0, 'p1close'], [32.0, 35.2, 'sweep'], [35.2, 37.4, 'pull'], [37.4, 1e9, 'finalOrbit'],
];
export const shotAt = gt => { for (const s of SHOTS) if (gt >= s[0] && gt < s[1]) return s; return SHOTS[SHOTS.length - 1]; };
// ctx: { ox, oy, oz, tops, F(rank) -> {x,y,z} posisi dunia kaki karakter }
export function shotTarget(name, gt, ctx) {
  const { ox, oy, oz, tops } = ctx, F = ctx.F, f0 = F(0), f1 = F(1), f2 = F(2);
  const T = (px, py, pz, lx, ly, lz, fov, k) => ({ pos: [px, py, pz], look: [lx, ly, lz], fov, k });
  switch (name) {
    case 'estab': return T(ox + 1.5, oy + 2.8, oz + 11.0, ox, oy + 1.3, oz, 52, 1.5);
    case 'follow3': return T(clamp(f2.x - 2.6, ox + 0.5, ox + 9), oy + 1.5, oz + 6.3, f2.x, f2.y + 0.95, f2.z, 46, 3);
    case 'close3': return T(ox + 1.3, oy + 1.5, oz + 5.0, ox + X[2], oy + tops[2] + 1.1, oz, 40, 2.4);
    case 'follow2': return T(clamp(f1.x + 2.6, ox - 9, ox - 0.5), oy + 1.5, oz + 6.3, f1.x, f1.y + 0.95, f1.z, 46, 3);
    case 'close2': return T(ox - 1.3, oy + 1.6, oz + 5.1, ox + X[1], oy + tops[1] + 1.1, oz, 40, 2.4);
    case 'follow1': return T(clamp(f0.x + 3.2, ox - 6, ox + 3), oy + 1.3, oz + 6.0, f0.x, f0.y + 0.95, f0.z, 44, 3.4);
    case 'close1': return T(ox + 0.6, oy + 1.45, oz + 5.4, ox, oy + tops[0] + 1.1, oz, 40, 2.6);
    case 'wideOrbit': { const a = -.3 + .15 * (gt - 13.4); return T(ox + 11 * S(a), oy + 2.5, oz + 11 * C(a), ox, oy + 1.8, oz, 48, 1.8); }
    case 'wideLow': return T(ox, oy + 1.0, oz + 9.5, ox, oy + 2.0, oz, 50, 2);
    case 'p1': return T(ox + 1.7, oy + 1.6, oz + 5.6, ox, oy + tops[0] + 1.5, oz, 44, 2.6);
    case 'pair01': return T(ox - 1.2, oy + 1.9, oz + 6.4, ox - 1.25, oy + 1.9, oz, 42, 2.4);
    case 'pair02': return T(ox + 1.2, oy + 1.9, oz + 6.4, ox + 1.25, oy + 1.9, oz, 42, 2.4);
    case 'spray': return T(ox, oy + 1.2, oz + 9.2, ox, oy + 2.6, oz, 52, 1.8);
    case 'close2b': return T(ox - 0.6, oy + 1.5, oz + 5.4, ox + X[1], oy + tops[1] + 1.3, oz, 40, 2.4);
    case 'p1close': return T(ox, oy + 1.4, oz + 4.0, ox, oy + tops[0] + 1.4, oz, 36, 2.4);
    case 'sweep': { const a = -.55 + .37 * (gt - 32); return T(ox + 8.2 * S(a), oy + 1.7, oz + 8.2 * C(a), ox, oy + 1.9, oz, 46, 3); }
    case 'pull': return T(ox, oy + 2.6, oz + 11.4, ox, oy + 1.9, oz, 50, 1.6);
    default: { const a = .5 * S(gt * .22); return T(ox + 10.5 * S(a), oy + 2.8 + .3 * S(gt * .3), oz + 10.8 * C(a), ox, oy + 2.0, oz, 48, 1.4); }
  }
}
export function createDirector() {
  const st = { init: false, pos: [0, 0, 0], pv: [0, 0, 0], look: [0, 0, 0], lv: [0, 0, 0], fov: 50, fv: 0, name: '', tp: [0, 0, 0], tpv: [0, 0, 0], tl: [0, 0, 0], tlv: [0, 0, 0], tf: 50, tfv: 0 };
  return {
    state: st,
    step(dt, gt, ctx) {
      dt = Math.min(dt, .05); const sh = shotAt(gt), tg = shotTarget(sh[2], gt, ctx), w = tg.k;
      if (!st.init) { st.init = true; st.pos = tg.pos.slice(); st.look = tg.look.slice(); st.fov = tg.fov; st.tp = tg.pos.slice(); st.tl = tg.look.slice(); st.tf = tg.fov; }
      // v137: target disaring dulu (tahap 1) baru dikejar kamera (tahap 2) -> pergantian shot tidak menyentak percepatan (jerk terbatas)
      for (let i = 0; i < 3; i++) { let q = smoothDamp(st.tp[i], st.tpv[i], tg.pos[i], 3.2, dt); st.tp[i] = q[0]; st.tpv[i] = q[1]; q = smoothDamp(st.tl[i], st.tlv[i], tg.look[i], 3.2, dt); st.tl[i] = q[0]; st.tlv[i] = q[1]; }
      { const q = smoothDamp(st.tf, st.tfv, tg.fov, 3, dt); st.tf = q[0]; st.tfv = q[1]; }
      for (let i = 0; i < 3; i++) { let r = smoothDamp(st.pos[i], st.pv[i], st.tp[i], w * 1.3, dt); st.pos[i] = r[0]; st.pv[i] = r[1]; r = smoothDamp(st.look[i], st.lv[i], st.tl[i], w * 1.5, dt); st.look[i] = r[0]; st.lv[i] = r[1]; }
      const r = smoothDamp(st.fov, st.fv, st.tf, 2.6, dt); st.fov = r[0]; st.fv = r[1]; st.name = sh[2];
      return st;
    },
  };
}
