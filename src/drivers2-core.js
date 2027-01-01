// DRIVER TAMBAHAN: inti hitung (tanpa THREE, diuji di Node). Masukan = hasil bake model asli (parts + bones); keluaran = pose menu dan potongan driver kokpit.
import { detectYaw, rotYInPlace, percentile, measureJoints, computeSkin, RigCore, POSES } from './customchar-core.js?v=200';
export const H = 1.7;
// urutan pose menu; nama dipakai podium (mencari 'juara', 'hormat', 'tunjuk', 'siap', 'silang')
export const POSE_SET = [['Santai', 'Siaga'], ['Siap setir', 'Pegang setir'], ['Juara!', 'Juara!'], ['Hormat', 'Hormat'], ['Tunjuk', 'Tunjuk'], ['Silang', 'Silang'], ['Melambai', 'Melambai'], ['Berkacak', 'Berkacak']];

// hadap +Z, kaki di y=0, tengah x=z=0, tinggi H
// arah hadap dari nama tulang kiri/kanan (jauh lebih pasti daripada menebak dari bentuk); null kalau tulang tak bernama
export function sideYaw(bones) {
  const L = [0, 0, 0, 0], R = [0, 0, 0, 0]; let lo = 1e9, hi = -1e9;
  for (const b of bones) { const p = b.pos; if (p[1] < lo) lo = p[1]; if (p[1] > hi) hi = p[1];
    if (!/hand|arm|leg|thigh|calf|foot|shoulder|clav|elbow|knee|wrist|toe/i.test(b.name)) continue;
    const s = /(^|[_\s.\-:])l([_\s.\-:0-9]|$)|left|\u5de6/i.test(b.name) ? L : /(^|[_\s.\-:])r([_\s.\-:0-9]|$)|right|\u53f3/i.test(b.name) ? R : null;
    if (s) { s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; } }
  if (L[3] < 2 || R[3] < 2) return null;
  const dx = L[0] / L[3] - R[0] / R[3], dz = L[2] / L[3] - R[2] / R[3];
  if (Math.hypot(dx, dz) < 0.03 * (hi - lo)) return null;
  return (Math.round(Math.atan2(dz, dx) * 180 / Math.PI / 90) * 90 + 360) % 360;
}
export function normalize(parts, bones, yawFix = null, feet = false) {
  let total = 0; for (const p of parts) total += p.P.length / 3; const step = Math.max(1, Math.floor(total / 30000)), S = [];
  for (const p of parts) for (let i = 0; i < p.P.length / 3; i += step) S.push(p.P[3 * i], p.P[3 * i + 1], p.P[3 * i + 2]);
  const Sa = Float32Array.from(S), bp = new Float32Array(bones.length * 3); bones.forEach((b, i) => bp.set(b.pos, 3 * i));
  const yaw = yawFix === null || yawFix === undefined ? sideYaw(bones) ?? detectYaw(Sa) : yawFix; if (yaw) { for (const p of parts) { rotYInPlace(p.P, yaw); rotYInPlace(p.N, yaw); } rotYInPlace(Sa, yaw); rotYInPlace(bp, yaw); }
  const ys = new Float32Array(Sa.length / 3); for (let i = 0; i < ys.length; i++) ys[i] = Sa[3 * i + 1];
  const lo = percentile(ys, 0.002), hi = percentile(ys, 0.998), h0 = Math.max(hi - lo, 1e-6), k = H / h0, bx = [], bz = [];
  for (let i = 0; i < ys.length; i++) if (ys[i] > lo + 0.45 * h0 && ys[i] < lo + 0.70 * h0) { bx.push(Sa[3 * i]); bz.push(Sa[3 * i + 2]); }
  if (feet) { const fx = []; for (let i = 0; i < ys.length; i++) if (ys[i] < lo + 0.08 * h0) fx.push(Sa[3 * i]); if (fx.length) { const m = (percentile(fx, 0.02) + percentile(fx, 0.98)) / 2; bx.length = 0; bx.push(m); } }   // pose tidak simetris: tengah diambil dari kaki
  const xc = bx.length ? percentile(bx, 0.5) : 0, zc = bz.length ? percentile(bz, 0.5) : 0;
  const tf = A => { for (let i = 0; i < A.length; i += 3) { A[i] = (A[i] - xc) * k; A[i + 1] = (A[i + 1] - lo) * k; A[i + 2] = (A[i + 2] - zc) * k; } };
  for (const p of parts) tf(p.P); tf(bp); bones.forEach((b, i) => { b.pos = [bp[3 * i], bp[3 * i + 1], bp[3 * i + 2]]; });
  const F = new Float32Array(Sa.length); for (let i = 0; i < ys.length; i++) { F[3 * i] = (Sa[3 * i] - xc) / h0; F[3 * i + 1] = (ys[i] - lo) / h0; F[3 * i + 2] = (Sa[3 * i + 2] - zc) / h0; }
  return { yaw, F };
}

// Bobot untuk model TANPA tulang: tiap titik dilabeli lengan kiri / lengan kanan / badan lewat jarak di PERMUKAAN mesh (bukan jarak lurus),
// jadi tangan yang menempel dekat pinggul tidak ikut tertarik ke paha (tidak "melar" saat lengan diangkat).
export function silhouetteSkins(parts, core) {
  const segs = core.segs(), J = core.J, ARMB = { L: [6, 7, 8, 9], R: [11, 12, 13, 14] }, ALL = [...ARMB.L, ...ARMB.R];
  const ids = new Map(), pos = [], vmap = parts.map(p => { const n = p.P.length / 3, m = new Int32Array(n);
    for (let i = 0; i < n; i++) { const x = p.P[3 * i], y = p.P[3 * i + 1], z = p.P[3 * i + 2], k = Math.round(x * 250) + ',' + Math.round(y * 250) + ',' + Math.round(z * 250); let v = ids.get(k); if (v === undefined) { v = pos.length / 3; ids.set(k, v); pos.push(x, y, z); } m[i] = v; } return m; });
  const n = pos.length / 3, head = new Int32Array(n).fill(-1), next = [], to = [];
  const edge = (a, b) => { if (a === b) return; next.push(head[a]); head[a] = to.length; to.push(b); };
  parts.forEach((p, pi) => { const m = vmap[pi]; for (let t = 0; t < p.I.length; t += 3) { const a = m[p.I[t]], b = m[p.I[t + 1]], c = m[p.I[t + 2]]; edge(a, b); edge(b, a); edge(b, c); edge(c, b); edge(c, a); edge(a, c); } });
  const dist = new Float64Array(n).fill(1e9), lab = new Int8Array(n).fill(-1), heap = [];
  const push = (d, v) => { let i = heap.length; heap.push([d, v]); while (i) { const q = (i - 1) >> 1; if (heap[q][0] <= d) break; heap[i] = heap[q]; i = q; } heap[i] = [d, v]; };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= last[0]) break; heap[i] = heap[c]; i = c; } heap[i] = last; } return top; };
  const sdist = (v, a, b) => { const x = pos[3 * v] - a[0], y = pos[3 * v + 1] - a[1], z = pos[3 * v + 2] - a[2], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; let t = (x * dx + y * dy + z * dz) / (dx * dx + dy * dy + dz * dz + 1e-12); t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(x - t * dx, y - t * dy, z - t * dz); };
  const chains = { 0: [[J.hips, J.neck], [J.neck, J.head], [J.head, [0, H, J.head[2]]], [J.th.L, J.kn.L], [J.kn.L, J.an.L], [J.th.R, J.kn.R], [J.kn.R, J.an.R]] };
  for (const [s, c] of [['L', 1], ['R', 2]]) { const up = J.sh[s].map((v, i) => v + (J.el[s][i] - v) * 0.55); chains[c] = [[up, J.el[s]], [J.el[s], J.wr[s]], [J.wr[s], core.tipPt[s]]]; }
  for (let v = 0; v < n; v++) for (const c of [1, 2, 0]) { const r = c === 0 ? 0.06 * H : 0.035 * H; if (chains[c].some(([a, b]) => sdist(v, a, b) < r)) { dist[v] = 0; lab[v] = c; push(0, v); break; } }
  while (heap.length) { const [d, v] = pop(); if (d > dist[v]) continue; for (let e = head[v]; e >= 0; e = next[e]) { const w = to[e], nd = d + Math.hypot(pos[3 * v] - pos[3 * w], pos[3 * v + 1] - pos[3 * w + 1], pos[3 * v + 2] - pos[3 * w + 2]); if (nd < dist[w]) { dist[w] = nd; lab[w] = lab[v]; push(nd, w); } } }
  for (let v = 0; v < n; v++) if (lab[v] < 0) { let best = 1e9; for (const c of [0, 1, 2]) for (const [a, b] of chains[c]) { const d = sdist(v, a, b) - (c === 0 ? 0.05 * H : 0); if (d < best) { best = d; lab[v] = c; } } }   // bagian terpisah tanpa benih
  const sets = [segs.filter(s => !ALL.includes(s.bone)), segs.filter(s => ARMB.L.includes(s.bone) || s.bone === 5 || s.bone === 2), segs.filter(s => ARMB.R.includes(s.bone) || s.bone === 10 || s.bone === 2)];
  const all = parts.map(p => sets.map(x => computeSkin(p.P, x)));
  // bobot per titik (21 tulang) lalu dihaluskan di permukaan supaya sambungan bahu/ketiak melar bertahap, tidak sobek
  let W = new Float32Array(n * 21); const done = new Uint8Array(n);
  parts.forEach((p, pi) => { const m = vmap[pi]; for (let i = 0; i < m.length; i++) { const v = m[i]; if (done[v]) continue; done[v] = 1; const src = all[pi][lab[v]]; for (let k = 0; k < 4; k++) W[v * 21 + src.idx[4 * i + k]] += src.w[4 * i + k]; } });
  let T = new Float32Array(n * 21);
  for (let it = 0; it < 5; it++) { for (let v = 0; v < n; v++) { let c = 0; const o = v * 21; for (let q = 0; q < 21; q++) T[o + q] = 0; for (let e = head[v]; e >= 0; e = next[e]) { const u = to[e] * 21; for (let q = 0; q < 21; q++) T[o + q] += W[u + q]; c++; } for (let q = 0; q < 21; q++) T[o + q] = c ? 0.5 * W[o + q] + 0.5 * T[o + q] / c : W[o + q]; } const s = W; W = T; T = s; }
  return parts.map((p, pi) => { const m = vmap[pi], nv = m.length, idx = new Uint16Array(nv * 4), w = new Float32Array(nv * 4);
    for (let i = 0; i < nv; i++) { const o = m[i] * 21, top = [0, 0, 0, 0], tw = [0, 0, 0, 0]; for (let q = 0; q < 21; q++) { const x = W[o + q]; if (x <= tw[3]) continue; let k = 3; while (k && x > tw[k - 1]) { tw[k] = tw[k - 1]; top[k] = top[k - 1]; k--; } tw[k] = x; top[k] = q; }
      const sum = tw[0] + tw[1] + tw[2] + tw[3] || 1; for (let k = 0; k < 4; k++) { idx[4 * i + k] = top[k]; w[4 * i + k] = tw[k] / sum; } } return { idx, w }; });
}

export function filterParts(parts, opt = {}) {   // buang properti (senjata/tas yang melayang) atau pilih satu tokoh dari file berisi beberapa tokoh; file model tidak diubah
  if (opt.shrink) { const rx = new RegExp(opt.shrink[0], 'i'), k = opt.shrink[1]; for (const p of parts) if (rx.test(p.tag || '')) for (let i = 0; i < p.P.length; i++) p.P[i] *= k; }   // bagian yang skalanya salah di file (mis. kepala Groot 10x)
  if (opt.lift !== undefined) for (const p of parts) { let hi = -1e9; for (let i = 1; i < p.P.length; i += 3) if (p.P[i] > hi) hi = p.P[i]; if (hi < -5) for (let i = 1; i < p.P.length; i += 3) p.P[i] += opt.lift; }   // mesh wajah yang tertinggal jauh di bawah badan
  let out = parts; if (opt.drop) { const rx = new RegExp(opt.drop, 'i'); out = out.filter(p => !rx.test(p.tag || '')); }
  if (opt.keepX) out = out.filter(p => { let s = 0; const n = p.P.length / 3; for (let i = 0; i < n; i++) s += p.P[3 * i]; const c = s / n; return c >= opt.keepX[0] && c <= opt.keepX[1]; });
  return out.length ? out : parts; }
// ---------------- RIG: memakai SKELETON ASLI + BOBOT ASLI model (semua tulang: jari, puntiran, armor, rambut, rok ikut induknya) ----------------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], len = a => Math.hypot(a[0], a[1], a[2]), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dist = (a, b) => len(sub(a, b));
// matriks 3x3 (baris)
const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const mv = (R, v) => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]];
const mm = (A, B) => [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => { const r = Math.floor(i / 3), c = i % 3; return A[3 * r] * B[c] + A[3 * r + 1] * B[3 + c] + A[3 * r + 2] * B[6 + c]; });
const tr = R => [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]];
export function rotTo(a, b, part = 1) {   // rotasi terpendek a -> b (vektor satuan); part = sebagian sudut
  let v = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const c = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  let s = len(v); if (s < 1e-6) { if (c > 0) return I3.slice(); v = norm(Math.abs(a[0]) < 0.9 ? [0, -a[2], a[1]] : [a[2], 0, -a[0]]); } else v = [v[0] / s, v[1] / s, v[2] / s];
  const t = Math.acos(c) * part, C = Math.cos(t), S = Math.sin(t), D = 1 - C, [x, y, z] = v;
  return [C + x * x * D, x * y * D - z * S, x * z * D + y * S, y * x * D + z * S, C + y * y * D, y * z * D - x * S, z * x * D - y * S, z * y * D + x * S, C + z * z * D]; }
function euler(rx = 0, ry = 0, rz = 0) { const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  return mm([cy, 0, sy, 0, 1, 0, -sy, 0, cy], mm([1, 0, 0, 0, cx, -sx, 0, sx, cx], [cz, -sz, 0, sz, cz, 0, 0, 0, 1])); }

const clean = n => String(n || '').toLowerCase().replace(/^.*?mixamorig\d*:?_?/, '').replace(/(_\d+)+$/, '')
  .replace(/^armature_/, '').replace(/arm_(left_|right_)?clavicle/, 'clavicle_').replace(/arm_(left_|right_)?shoulder/, 'upperarm').replace(/arm_(left_|right_)?elbow/, 'forearm').replace(/arm_(left_|right_)?wrist/, 'hand');
const HELP = /twist|roll|vol|fix|armor|socket|_end|end_|handle|nub|(^|_)ik|pole|target|ctrl|fx|offset|wp|weapon|prop|sleeve|cloth|skirt|phys|spring|dummy/;
const FINGER = /finger|thumb|index|middle|ring|pinky|little|yubi|metacar/;
const RX = { up: /upper_?arm|up_?arm|(^|_|\.)arm([_.]|$)|(left|right)_?arm|bicep|(^|_)ude/, fo: /fore_?arm|lower_?arm|low_?arm|elbow|hiji|hizi|(^|_)lo_?arm/, hand: /hand|wrist|tekubi/ };

function tree(bones) { const kids = bones.map(() => []); bones.forEach((b, i) => { if (b.parent >= 0 && b.parent !== i) kids[b.parent].push(i); });
  const subOf = r => { const out = [r]; for (let k = 0; k < out.length; k++) for (const c of kids[out[k]]) out.push(c); return out; };
  const chain = i => { const c = []; for (let k = i; k >= 0 && c.length < 80; k = bones[k].parent) c.push(k); return c; };
  return { kids, subOf, chain }; }

// lengan: cari dari nama (rantai harus konsisten: tangan turunan lengan bawah turunan lengan atas), kalau gagal dari struktur jari
export function findArms(bones, weight, Jm = null) {
  const T = tree(bones), N = bones.map(b => clean(b.name)), size = i => T.subOf(i).reduce((a, k) => a + (weight[k] || 0), 0), out = {};
  const pick = (rx) => N.map((n, i) => i).filter(i => rx.test(N[i]) && !HELP.test(N[i]) && !FINGER.test(N[i]));
  let ups = pick(RX.up).filter(i => !RX.fo.test(N[i])); ups = ups.concat(pick(/(^|_)shoulder/).filter(i => !ups.includes(i))); const fos = pick(RX.fo), hands = pick(RX.hand).filter(i => !RX.fo.test(N[i]) && !RX.up.test(N[i]));
  for (const [s, g] of [['L', 1], ['R', -1]]) {
    let best = null, bs = 0;
    for (const h of hands) { const ch = T.chain(h); for (const f of fos) { const fi = ch.indexOf(f); if (fi < 1) continue; for (const u of ups) { const ui = ch.indexOf(u); if (ui <= fi) continue;
      const S = bones[u].pos, E = bones[f].pos, W = bones[h].pos; if (g * S[0] < -0.06 || g * (W[0] - S[0]) < -0.02 || g * E[0] < 0.03 || dist(S, E) < 0.11 || dist(E, W) < 0.07) continue; const sc = (size(u) + 1) * (0.3 + dist(S, E) + dist(E, W)); if (sc > bs) { bs = sc; best = { up: u, fo: f, hand: h }; } } } }
    if (!best) {   // struktur: telapak = tulang dengan >= 4 cabang jari di sisi ini
      let hs = null, hb = 0; bones.forEach((b, i) => { if (g * b.pos[0] < 0.15 || T.kids[i].length < 4 || b.pos[1] < 0.3) return; const sc = size(i) + Math.abs(b.pos[0]); if (sc > hb) { hb = sc; hs = i; } });
      if (hs !== null) { const ch = T.chain(hs).slice(1); let bc = 1e9; const W = bones[hs].pos;
        for (let a = 0; a < ch.length; a++) for (let c = a + 1; c < ch.length; c++) { const E = bones[ch[a]].pos, S = bones[ch[c]].pos; if (g * S[0] < 0.07 || g * S[0] > 0.34 || S[1] < 1.0) continue; const l1 = dist(S, E), l2 = dist(E, W); if (l1 < 0.14 || l2 < 0.14 || l1 > 0.55 || l2 > 0.55) continue; const sc = Math.abs(Math.log(l1 / l2)) + g * S[0]; if (sc < bc) { bc = sc; best = { up: ch[c], fo: ch[a], hand: hs }; } } } }
    if (!best && Jm) {   // nama tak terbaca (mis. huruf Jepang rusak / 'Junta_3'): cocokkan rantai tulang dengan posisi bahu-siku-pergelangan dari siluet
      let bd = 0.42; const sh = Jm.sh[s], el = Jm.el[s], wr = Jm.wr[s], d2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
      bones.forEach((hb, h) => { if (d2(hb.pos, wr) > 0.16 || !(weight[h] >= 0)) return; const ch = T.chain(h);
        for (let fi = 1; fi < ch.length; fi++) { const E = bones[ch[fi]].pos; if (d2(E, el) > 0.17) continue;
          for (let ui = fi + 1; ui < ch.length; ui++) { const S = bones[ch[ui]].pos; if (d2(S, sh) > 0.17 || dist(S, E) < 0.14 || dist(E, hb.pos) < 0.12 || size(ch[ui]) <= 0) continue; const sc = d2(S, sh) + d2(E, el) + d2(hb.pos, wr); if (sc < bd) { bd = sc; best = { up: ch[ui], fo: ch[fi], hand: h }; } } } }); }
    if (!best) return null;
    const p = bones[best.up].parent; best.clav = p >= 0 && Math.abs(bones[p].pos[0]) > 0.02 && g * bones[p].pos[0] > 0 && /clav|shoulder|collar|kata/.test(N[p]) ? p : -1;
    out[s] = best; }
  return out;
}
export function findHead(bones, weight, arms = null) {
  const T = tree(bones), N = bones.map(b => clean(b.name)), bad = new Set(); if (arms) for (const s of ['L', 'R']) for (const k of T.chain(arms[s].up)) bad.add(k);   // kepala tidak boleh induk dari lengan (dada)
  let c = N.map((n, i) => i).filter(i => /(^|_|\.)head([_.]|$)|^head$|atama|bip\d*_?head|head$/.test(N[i]) && !/end|top|nub|ik|ctrl|cam|fx|socket/.test(N[i]) && bones[i].pos[1] > 1.0 && Math.abs(bones[i].pos[0]) < 0.12);
  if (!c.length) c = N.map((n, i) => i).filter(i => bones[i].pos[1] > 1.3 && bones[i].pos[1] < 1.62 && Math.abs(bones[i].pos[0]) < 0.04 && T.kids[i].length >= 2);
  c = c.filter(i => !bad.has(i)); if (!c.length) return -1;
  c.sort((a, b) => T.subOf(b).reduce((s, k) => s + (weight[k] || 0), 0) - T.subOf(a).reduce((s, k) => s + (weight[k] || 0), 0) || bones[a].pos[1] - bones[b].pos[1]);
  return c[0];
}

// klasifikasi semua tulang: 0 badan, 1 kepala, 2 lengan atas L, 3 lengan bawah+tangan L, 4 lengan atas R, 5 lengan bawah+tangan R, 6 bahu L, 7 bahu R
function classify(bones, arms, head) {
  const T = tree(bones), N = bones.map(b => clean(b.name)), cls = new Int8Array(bones.length);
  for (const [s, cu, cf, cc] of [['L', 2, 3, 6], ['R', 4, 5, 7]]) { const a = arms[s];
    if (a.clav >= 0) for (const k of T.subOf(a.clav)) cls[k] = cc; for (const k of T.subOf(a.up)) cls[k] = cu; for (const k of T.subOf(a.fo)) cls[k] = cf; }
  if (head >= 0) for (const k of T.subOf(head)) cls[k] = 1;
  const seg = (p, a, b) => { const d = sub(b, a), t = Math.max(0, Math.min(1.15, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / (d[0] * d[0] + d[1] * d[1] + d[2] * d[2] + 1e-9))); return [dist(p, add(a, [d[0] * t, d[1] * t, d[2] * t])), t]; };
  bones.forEach((b, i) => {   // tulang bantu yang tidak berada di bawah rantai lengan/kepala (rig "datar", puntiran sejajar)
    if (cls[i] === 1) return; const n = N[i];
    if (/arm|hand|elbow|wrist|twist|finger|thumb|sleeve|sode|ude|hiji/.test(n)) for (const [s, cu, cf] of [['L', 2, 3], ['R', 4, 5]]) { const a = arms[s], S = bones[a.up].pos, E = bones[a.fo].pos, W = bones[a.hand].pos; if (i === a.up || i === a.fo || i === a.hand || i === a.clav) continue;
      const [d1, t1] = seg(b.pos, S, E), [d2] = seg(b.pos, E, W); if (Math.min(d1, d2) > 0.11 || (cls[i] === 0 && t1 < 0.25 && d1 <= d2)) continue; if (cls[i] === cf) continue; if (d2 < d1) cls[i] = cf; else if (cls[i] === 0) cls[i] = cu; }
    if (cls[i] === 0 && head >= 0 && /hair|eye|face|teeth|tooth|tongue|brow|lash|mouth|jaw|(^|_)ear|hat|glass|horn|mask|helmet|kami|bang/.test(n) && b.pos[1] > bones[head].pos[1] - 0.05) cls[i] = 1; });
  return cls;
}

// pilih rig. Keluaran: sk (bobot per part, indeks tulang), cls per tulang, sendi S/E/W
export function makeRig(parts, bones0, opt = {}) {
  const bones = bones0.map(b => ({ ...b }));
  if (opt.flipX) { for (const p of parts) for (const A of [p.P, p.N]) for (let i = 0; i < A.length; i += 3) { A[i + 1] = -A[i + 1]; A[i + 2] = -A[i + 2]; } for (const b of bones) b.pos = [b.pos[0], -b.pos[1], -b.pos[2]]; }   // file terbalik (kepala di bawah)
  const info = normalize(parts, bones, opt.yaw, opt.feet);
  if (!opt.silhouette && bones.length >= 6) {
    const weight = new Float64Array(bones.length); let tot = 0, got = 0;
    for (const p of parts) { const n = p.P.length / 3; tot += n; if (p.sk0 && p.sk0.idx) for (let i = 0; i < n; i++) { let any = 0; for (let k = 0; k < 4; k++) { const b = p.sk0.idx[4 * i + k], w = p.sk0.w[4 * i + k]; if (b >= 0 && w > 0) { weight[b] += w; any = 1; } } got += any; } else if (p.sk0 && p.sk0.rigid >= 0) { weight[p.sk0.rigid] += n; got += n; } }
    const arms = got > 0.6 * tot ? findArms(bones, weight, measureJoints(info.F, H)) : null;
    if (arms) {
      const head = findHead(bones, weight, arms), J = {}; for (const s of ['L', 'R']) J[s] = { S: bones[arms[s].up].pos, E: bones[arms[s].fo].pos, W: bones[arms[s].hand].pos };
      // sisi yang tertukar/bersilang atau lengan tidak masuk akal -> jangan dipakai
      let armW = 0; const cls = classify(bones, arms, head); for (let b = 0; b < bones.length; b++) if (cls[b] >= 2 && cls[b] <= 5) armW += weight[b];
      if (armW > 0.01 * tot) {
        const sk = parts.map(p => { const n = p.P.length / 3;
          if (p.sk0 && p.sk0.idx) return { idx: p.sk0.idx, w: p.sk0.w };
          const idx = new Int16Array(n * 4).fill(-1), w = new Float32Array(n * 4); let b = p.sk0 && p.sk0.rigid >= 0 ? p.sk0.rigid : -1;
          if (b < 0) { const c = [0, 0, 0]; for (let i = 0; i < p.P.length; i++) c[i % 3] += p.P[i] / n; let bd = 0.12; for (const s of ['L', 'R']) for (const [a, z, bone] of [[J[s].E, J[s].W, arms[s].fo], [J[s].W, add(J[s].W, sub(J[s].W, J[s].E).map(v => v * 0.4)), arms[s].hand]]) { const d = dist(c, [(a[0] + z[0]) / 2, (a[1] + z[1]) / 2, (a[2] + z[2]) / 2]); if (d < bd) { bd = d; b = bone; } } if (b < 0 && head >= 0 && c[1] > bones[head].pos[1] - 0.02 && Math.abs(c[0]) < 0.25) b = head; }
          for (let i = 0; i < n; i++) { idx[4 * i] = b; w[4 * i] = 1; } return { idx, w }; });
        const hp = head >= 0 ? bones[head].pos : [0, 0.86 * H, 0], par = head >= 0 ? bones[head].parent : -1, np = par >= 0 && dist(bones[par].pos, hp) < 0.2 ? bones[par].pos : hp;
        return { bones, cls, arms, head, J, sk, headP: hp, neckP: np, soft: 1, src: 'asli', F: info.F, yaw: info.yaw };
      }
    }
  }
  // tanpa tulang: tulang tiruan dari siluet + bobot berdasarkan jarak di permukaan mesh; gerak sengaja dibuat lembut supaya baju tidak melar
  const Jm = measureJoints(info.F, H);
  if (opt.arm) for (const [s, g] of [['L', 1], ['R', -1]]) for (const k of ['sh', 'el', 'wr']) Jm[k][s] = [g * opt.arm[k][0], opt.arm[k][1], Jm[k][s][2]];
  const core = new RigCore(Jm, H), J = core.J, sk = silhouetteSkins(parts, core);
  const names = ['hips', 'spine', 'chest', 'neck', 'head', 'clav_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'finger_l', 'clav_r', 'upperarm_r', 'lowerarm_r', 'hand_r', 'finger_r', 'thigh_l', 'calf_l', 'foot_l', 'thigh_r', 'calf_r', 'foot_r'];
  const arms = { L: { clav: 5, up: 6, fo: 7, hand: 8 }, R: { clav: 10, up: 11, fo: 12, hand: 13 } }, A = {}; for (const s of ['L', 'R']) A[s] = { S: J.sh[s], E: J.el[s], W: J.wr[s] };
  const cls = Int8Array.from([0, 0, 0, 0, 1, 6, 2, 3, 3, 3, 7, 4, 5, 5, 5, 0, 0, 0, 0, 0, 0]);
  return { bones: names.map(n => ({ name: n, parent: -1, pos: [0, 0, 0] })), cls, arms, head: 4, J: A, sk, headP: J.head, neckP: J.neck, soft: 0.1, src: 'siluet', F: info.F, yaw: info.yaw };
}

// ---------- pose menu / podium (FK pada tulang asli) ----------
function xforms(rig, def) {
  const soft = rig.soft, M = []; for (let c = 0; c < 8; c++) M.push([I3, [0, 0, 0]]);   // [R, t]: x' = R x + t
  const about = (R, p) => [R, sub(p, mv(R, p))], then = (a, b) => [mm(a[0], b[0]), add(mv(a[0], b[1]), a[1])];
  for (const [s, cu, cf, cc] of [['L', 2, 3, 6], ['R', 4, 5, 7]]) {
    const { S, E, W } = rig.J[s], A = def.arm[s], bu = norm(sub(E, S)), bf = norm(sub(W, E));
    let u = norm(A.u), f = norm(A.f); if (soft < 1) { u = mv(rotTo(bu, u, soft), bu); f = mv(rotTo(bf, f, soft), bf); }
    const lift = Math.max(0, Math.min(1, (u[1] + 0.1) / 0.9)), Rc = rotTo(bu, u, 0.22 * lift), C = about(Rc, [S[0] * 0.35, S[1] - 0.02, S[2]]);   // bahu ikut terangkat
    const S2 = add(mv(C[0], S), C[1]), Ru = mm(rotTo(norm(mv(Rc, bu)), u), Rc), U = [Ru, sub(S2, mv(Ru, S))];
    const E2 = add(mv(U[0], E), U[1]), Rf = mm(rotTo(norm(mv(Ru, bf)), f), Ru), F = [Rf, sub(E2, mv(Rf, E))];
    M[cc] = C; M[cu] = U; M[cf] = F;
  }
  const h = def.head || {}; M[1] = about(euler((h.rx || 0) * soft, (h.ry || 0) * soft * 0.8, (h.rz || 0) * soft), rig.neckP);
  return M;
}
export function skinPose(P, N, sk, cls, M, outP, outN) {
  const n = P.length / 3;
  for (let i = 0; i < n; i++) {
    const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2], nx = N[3 * i], ny = N[3 * i + 1], nz = N[3 * i + 2]; let px = 0, py = 0, pz = 0, qx = 0, qy = 0, qz = 0, t = 0;
    for (let k = 0; k < 4; k++) { const w = sk.w[4 * i + k]; if (!w) continue; const b = sk.idx[4 * i + k], [R, o] = M[b >= 0 ? cls[b] : 0]; t += w;
      px += w * (R[0] * x + R[1] * y + R[2] * z + o[0]); py += w * (R[3] * x + R[4] * y + R[5] * z + o[1]); pz += w * (R[6] * x + R[7] * y + R[8] * z + o[2]);
      qx += w * (R[0] * nx + R[1] * ny + R[2] * nz); qy += w * (R[3] * nx + R[4] * ny + R[5] * nz); qz += w * (R[6] * nx + R[7] * ny + R[8] * nz); }
    if (t < 1e-5) { outP[3 * i] = x; outP[3 * i + 1] = y; outP[3 * i + 2] = z; outN[3 * i] = nx; outN[3 * i + 1] = ny; outN[3 * i + 2] = nz; continue; }
    const l = Math.hypot(qx, qy, qz) || 1; outP[3 * i] = px / t; outP[3 * i + 1] = py / t; outP[3 * i + 2] = pz / t; outN[3 * i] = qx / l; outN[3 * i + 1] = qy / l; outN[3 * i + 2] = qz / l;
  }
}
// pose "setengah jalan" untuk gerakan lengan besar: peralihan mengikuti busur, lengan tidak mengkerut di tengah
export const MID = ['Juara!', 'Hormat', 'Tunjuk', 'Melambai'];
export function bakePoses(parts, rig, only = null, part = 1) {
  const r = part === 1 ? rig : { ...rig, soft: rig.soft * part };
  return POSE_SET.filter(([label]) => !only || only.includes(label)).map(([, name]) => { const def = POSES.find(p => p.name === name).f(0), M = xforms(r, def);
    return parts.map((p, i) => { const P = new Float32Array(p.P.length), N = new Float32Array(p.N.length); skinPose(p.P, p.N, rig.sk[i], rig.cls, M, P, N); return { P, N }; }); });
}

// ---------- driver kokpit: badan atas + kepala + lengan asli; ruas lengan digerakkan IK setir ----------
export function splitDriver(parts, rig, byHeight = false) {
  const { J, cls, headP, neckP } = rig, neckY = Math.min(neckP[1], (byHeight ? 0.8 : 0.86) * H);
  const eyeY = neckY + 0.45 * Math.max(0.1, H - neckY), eyeZ = headP[2] + 0.03;
  const shX = (Math.abs(J.L.S[0]) + Math.abs(J.R.S[0])) / 2, hipsY = 0.5 * H;
  const k = Math.min(0.735 / Math.max(0.3, eyeY - hipsY), 0.25 / Math.max(0.05, shX), 1.35), hs = Math.min(1, 0.36 / (Math.max(0.05, H - neckY) * k));
  const origin = [0, eyeY, eyeZ], cutY = hipsY - 0.02 * H, pieces = [], arms = {};
  for (const [s, sd, g] of [['L', 'P', 1], ['R', 'N', -1]]) {
    const { S, E, W } = J[s], ax = [g, 0, 0], d1 = norm([g * 0.25, -0.6, 0.75]), d2 = norm([-g * 0.15, 0.05, 1]), bu = norm(sub(E, S)), bf = norm(sub(W, E));
    const Ru = rotTo(bu, d1), Rf = mm(rotTo(norm(mv(Ru, bf)), d2), Ru);   // arah siku/telapak sama seperti saat IK memutarnya lagi
    arms['upper' + sd] = { o: S, R: mm(tr(rotTo(ax, d1)), Ru) }; arms['fore' + sd] = { o: E, R: mm(tr(rotTo(ax, d2)), Rf) };
  }
  const NAME = [null, 'head', 'upperP', 'foreP', 'upperN', 'foreN', 'torso', 'torso'], ADJ = { torso: ['head', 'upperP', 'upperN'], head: ['torso'], upperP: ['torso', 'foreP'], upperN: ['torso', 'foreN'], foreP: ['upperP'], foreN: ['upperN'] };
  parts.forEach((p, pi) => {
    const out = new Map(), { P, N, U, I } = p, sk = rig.sk[pi], n = P.length / 3, V = new Float32Array(n * 8);
    for (let i = 0; i < n; i++) { for (let q = 0; q < 4; q++) { const b = sk.idx[4 * i + q], w = sk.w[4 * i + q]; if (w) V[8 * i + (b >= 0 ? cls[b] : 0)] += w; }
      V[8 * i] += V[8 * i + 6] + V[8 * i + 7]; V[8 * i + 6] = V[8 * i + 7] = 0; }
    const emit = (name, t) => { let o = out.get(name); if (!o) out.set(name, o = { map: new Map(), P: [], N: [], U: [], I: [], S: [] });
      for (let c = 0; c < 3; c++) { const v = I[t + c]; let j = o.map.get(v);
        if (j === undefined) { j = o.P.length / 3; o.map.set(v, j); let x = P[3 * v], y = P[3 * v + 1], z = P[3 * v + 2], nx = N[3 * v], ny = N[3 * v + 1], nz = N[3 * v + 2];
          const a = arms[name];
          if (a) { const q = mv(a.R, [x - a.o[0], y - a.o[1], z - a.o[2]]), m = mv(a.R, [nx, ny, nz]); x = q[0] * k; y = q[1] * k; z = q[2] * k; [nx, ny, nz] = m; }
          else if (name === 'head') { x = (x - neckP[0]) * k * hs; y = (y - neckP[1]) * k * hs; z = (z - neckP[2]) * k * hs; }
          else { x = (x - origin[0]) * k; y = (y - origin[1]) * k; z = (z - origin[2]) * k; }
          o.P.push(x, y, z); o.N.push(nx, ny, nz); o.U.push(U[2 * v], U[2 * v + 1]); o.S.push(v); }
        o.I.push(j); } };
    for (let t = 0; t < I.length; t += 3) {
      const a = [0, 0, 0, 0, 0, 0, 0, 0]; let cy = 0; for (let c = 0; c < 3; c++) { const v = I[t + c]; cy += P[3 * v + 1] / 3; for (let q = 0; q < 6; q++) a[q] += V[8 * v + q]; }
      let b = 0; for (let q = 1; q < 6; q++) if (a[q] > a[b]) b = q;
      let name = NAME[b] || 'torso'; if (byHeight && name === 'torso' && cy > neckY) name = 'head'; if (name === 'torso' && cy < cutY) continue; emit(name, t);
      for (let q = 0; q < 6; q++) if (q !== b && a[q] > 0.6) { const other = NAME[q] || 'torso'; if (ADJ[name].includes(other) && !(other === 'torso' && cy < cutY)) emit(other, t); }   // tumpang tindih di sambungan: tidak ada celah saat bergerak
    }
    for (const [name, o] of out) pieces.push({ name, part: pi, P: Float32Array.from(o.P), N: Float32Array.from(o.N), U: Float32Array.from(o.U), I: Uint32Array.from(o.I), S: o.S });   // S = titik asal di mesh sumber
  });
  if (!byHeight && !pieces.some(p => p.name === 'head' && p.I.length >= 300)) return splitDriver(parts, rig, true);
  const at = q => [(q[0] - origin[0]) * k, (q[1] - origin[1]) * k, (q[2] - origin[2]) * k];
  const L1 = (dist(J.L.S, J.L.E) + dist(J.R.S, J.R.E)) / 2 * k, L2 = (dist(J.L.E, J.L.W) + dist(J.R.E, J.R.W)) / 2 * k + 0.045;
  return { pieces, k, neck: at(neckP), shP: at(J.L.S), shN: at(J.R.S), L1, L2 };
}
