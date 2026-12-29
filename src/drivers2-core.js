// DRIVER TAMBAHAN: inti hitung (tanpa THREE, diuji di Node). Masukan = hasil bake model asli (parts + bones); keluaran = pose menu dan potongan driver kokpit.
import { detectYaw, neckFrac, rotYInPlace, percentile, findJoints, findJointsStructural, measureJoints, computeSkin, RigCore, POSES, skinApply, buildRoleOf, skinFromOriginal, armsLift } from './customchar-core.js?v=200';
export const H = 1.7;
// urutan pose menu; nama dipakai podium (mencari 'juara', 'hormat', 'tunjuk', 'siap', 'silang')
export const POSE_SET = [['Santai', 'Siaga'], ['Siap setir', 'Pegang setir'], ['Juara!', 'Juara!'], ['Hormat', 'Hormat'], ['Tunjuk', 'Tunjuk'], ['Silang', 'Silang'], ['Melambai', 'Melambai'], ['Berkacak', 'Berkacak']];

// hadap +Z, kaki di y=0, tengah x=z=0, tinggi H
export function normalize(parts, bones, yawFix = null, feet = false) {
  let total = 0; for (const p of parts) total += p.P.length / 3; const step = Math.max(1, Math.floor(total / 30000)), S = [];
  for (const p of parts) for (let i = 0; i < p.P.length / 3; i += step) S.push(p.P[3 * i], p.P[3 * i + 1], p.P[3 * i + 2]);
  const Sa = Float32Array.from(S), bp = new Float32Array(bones.length * 3); bones.forEach((b, i) => bp.set(b.pos, 3 * i));
  const yaw = yawFix === null || yawFix === undefined ? detectYaw(Sa) : yawFix; if (yaw) { for (const p of parts) { rotYInPlace(p.P, yaw); rotYInPlace(p.N, yaw); } rotYInPlace(Sa, yaw); rotYInPlace(bp, yaw); }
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

// pilih rig: skeleton + bobot asli -> skeleton + bobot otomatis -> siluet (tiap kandidat diuji: lengan harus terangkat)
export function filterParts(parts, opt = {}) {   // buang properti (senjata/tas yang melayang) atau pilih satu tokoh dari file berisi beberapa tokoh; file model tidak diubah
  let out = parts; if (opt.drop) { const rx = new RegExp(opt.drop, 'i'); out = out.filter(p => !rx.test(p.tag || '')); }
  if (opt.keepX) out = out.filter(p => { let s = 0; const n = p.P.length / 3; for (let i = 0; i < n; i++) s += p.P[3 * i]; const c = s / n; return c >= opt.keepX[0] && c <= opt.keepX[1]; });
  return out.length ? out : parts; }
export function makeRig(parts, bones, opt = {}) {
  const info = normalize(parts, bones, opt.yaw, opt.feet), cands = [], Js = [];
  if (!opt.silhouette && bones.length >= 12) { try { const a = findJoints(bones); if (a) Js.push(['nama', a]); } catch (e) { } try { const b = findJointsStructural(bones, H); if (b) Js.push(['struktur', b]); } catch (e) { } try { const c = findJoints(bones, true); if (c) Js.push(['nama2', c]); } catch (e) { } }
  for (const [src, J] of Js) { if (parts.some(p => p.sk0)) cands.push({ src: src + '+asli', J, orig: true }); cands.push({ src: src + '+auto', J, orig: false }); }
  const Jm = measureJoints(info.F, H);
  if (opt.arm) for (const [s, g] of [['L', 1], ['R', -1]]) for (const k of ['sh', 'el', 'wr']) Jm[k][s] = [g * opt.arm[k][0], opt.arm[k][1], Jm[k][s][2]];   // sendi lengan manual bila siluet salah tebak
  cands.push({ src: 'siluet', J: Jm, orig: false });
  let best = null;
  for (const c of cands) { const core = new RigCore(c.J, H), segs = core.segs(), roleOf = c.orig ? buildRoleOf(bones, c.J) : null;
    const skins = c.src === 'siluet' ? silhouetteSkins(parts, core) : parts.map(p => { const n = p.P.length / 3, d = computeSkin(p.P, segs); return c.orig && p.sk0 && (p.sk0.rigid === undefined || p.sk0.rigid >= 0) ? skinFromOriginal(p.sk0, roleOf, n, d) : d; });
    const r = armsLift(core, parts.map((p, i) => ({ P: p.P, sk: skins[i] })), H), score = r.moved / Math.max(1, r.total);
    if (!best || (r.ok && !best.r.ok) || (r.ok === best.r.ok && score > best.score)) best = { c, r, skins, score };
    if (r.ok) break; }
  parts.forEach((p, i) => { p.sk = best.skins[i]; });
  return { core: new RigCore(best.c.J, H), J: best.c.J, F: info.F, yaw: info.yaw, src: best.c.src, ok: best.r.ok };
}

// posisi + normal tiap part untuk tiap pose (dipakai sebagai morph target)
export function bakePoses(parts, core, soft = 1) {   // soft < 1: rotasi anggota badan diperkecil (model tanpa tulang, supaya baju tidak melar)
  return POSE_SET.map(([, rigName]) => { const pi = POSES.findIndex(p => p.name === rigName); core.first = true; if (soft < 1) { const solve = core.solve.bind(core); core.solve = (d, t) => { solve(d, t); for (let b = 5; b < 15; b++) { const q = core.T[b].tq, sg = q[3] < 0 ? -1 : 1, r = [q[0] * sg * soft, q[1] * sg * soft, q[2] * sg * soft, 1 - soft + q[3] * sg * soft], l = Math.hypot(...r); core.T[b].tq = r.map(v => v / l); } }; core.update(0, pi, 0); delete core.solve; } else core.update(0, pi, 0);
    let lo = 1e9; const out = parts.map(p => { const P = new Float32Array(p.P.length), N = new Float32Array(p.N.length); skinApply(p.P, p.N, p.sk, core.M, P, N); for (let i = 1; i < P.length; i += 3) if (P[i] < lo) lo = P[i]; return { P, N }; });
    if (lo < 1e8) for (const o of out) for (let i = 1; i < o.P.length; i += 3) o.P[i] -= lo;   // kaki tetap menapak
    return out; });
}

// ---------- driver kokpit: badan atas + kepala + lengan ASLI (lengan atas/bawah terpisah, digerakkan IK setir seperti driver bawaan) ----------
const ARM = { 6: 'upperP', 7: 'foreP', 8: 'foreP', 9: 'foreP', 11: 'upperN', 12: 'foreN', 13: 'foreN', 14: 'foreN' };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = a => Math.hypot(a[0], a[1], a[2]), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
// matriks rotasi 3x3 yang memutar vektor satuan a ke b
function rotTo(a, b) { const c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2], v = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  if (c < -0.9999) return [-1, 0, 0, 0, 1, 0, 0, 0, -1]; const k = 1 / (1 + c), [x, y, z] = v;
  return [x * x * k + c, x * y * k - z, x * z * k + y, x * y * k + z, y * y * k + c, y * z * k - x, x * z * k - y, y * z * k + x, z * z * k + c]; }
export function splitDriver(parts, J, byHeight = false) {
  const neck = byHeight ? [J.neck[0], Math.min(J.neck[1], 0.82 * H), J.neck[2]] : J.neck, neckY = neck[1], eyeY = neckY + 0.45 * Math.max(0.1, H - neckY), eyeZ = J.head[2] + 0.03;
  const shX = (Math.abs(J.sh.L[0]) + Math.abs(J.sh.R[0])) / 2;
  const k = Math.min(0.735 / Math.max(0.2, eyeY - J.hips[1]), 0.25 / Math.max(0.05, shX), 1.35);
  const hs = Math.min(1, 0.36 / (Math.max(0.05, H - neckY) * k));   // kepala besar (chibi/topi) diperkecil supaya muat di kokpit
  const origin = [0, eyeY, eyeZ], cutY = J.hips[1] - 0.02 * H, arms = {};
  for (const [s, sd, sg] of [['L', 'P', 1], ['R', 'N', -1]]) { const u = sub(J.el[s], J.sh[s]), f = sub(J.wr[s], J.el[s]);
    arms['upper' + sd] = { o: J.sh[s], R: rotTo(norm(u), [sg, 0, 0]), L: len(u) * k }; arms['fore' + sd] = { o: J.el[s], R: rotTo(norm(f), [sg, 0, 0]), L: len(f) * k * 1.25 }; }
  const pieces = [];
  parts.forEach((p, pi) => {
    const out = new Map(), { P, N, U, I, sk } = p, acc = new Float32Array(21);
    for (let t = 0; t < I.length; t += 3) {
      acc.fill(0); let cy = 0; for (let c = 0; c < 3; c++) { const v = I[t + c]; cy += P[3 * v + 1] / 3; for (let q = 0; q < 4; q++) acc[sk.idx[4 * v + q]] += sk.w[4 * v + q]; }
      let b = 0; for (let q = 1; q < 21; q++) if (acc[q] > acc[b]) b = q;
      let name = ARM[b]; if (!name) { if (b === 4 || (byHeight && b < 15 && cy > neckY)) name = 'head'; else if (b >= 15 || cy < cutY) continue; else name = 'torso'; }
      let o = out.get(name); if (!o) out.set(name, o = { map: new Map(), P: [], N: [], U: [], I: [] });
      for (let c = 0; c < 3; c++) { const v = I[t + c]; let j = o.map.get(v);
        if (j === undefined) { j = o.P.length / 3; o.map.set(v, j); let x = P[3 * v], y = P[3 * v + 1], z = P[3 * v + 2], nx = N[3 * v], ny = N[3 * v + 1], nz = N[3 * v + 2];
          const a = arms[name];
          if (a) { const R = a.R, dx = x - a.o[0], dy = y - a.o[1], dz = z - a.o[2]; x = (R[0] * dx + R[1] * dy + R[2] * dz) * k; y = (R[3] * dx + R[4] * dy + R[5] * dz) * k; z = (R[6] * dx + R[7] * dy + R[8] * dz) * k;
            const mx = R[0] * nx + R[1] * ny + R[2] * nz, my = R[3] * nx + R[4] * ny + R[5] * nz; nz = R[6] * nx + R[7] * ny + R[8] * nz; nx = mx; ny = my; }
          else if (name === 'head') { x = (x - neck[0]) * k * hs; y = (y - neck[1]) * k * hs; z = (z - neck[2]) * k * hs; }
          else { x = (x - origin[0]) * k; y = (y - origin[1]) * k; z = (z - origin[2]) * k; }
          o.P.push(x, y, z); o.N.push(nx, ny, nz); o.U.push(U[2 * v], U[2 * v + 1]); }
        o.I.push(j); }
    }
    for (const [name, o] of out) pieces.push({ name, part: pi, P: Float32Array.from(o.P), N: Float32Array.from(o.N), U: Float32Array.from(o.U), I: Uint32Array.from(o.I) });
  });
  if (!byHeight && !pieces.some(p => p.name === 'head' && p.I.length >= 300)) return splitDriver(parts, J, true);   // tulang kepala salah tebak: pisahkan kepala menurut tinggi leher
  const at = q => [(q[0] - origin[0]) * k, (q[1] - origin[1]) * k, (q[2] - origin[2]) * k];
  return { pieces, k, neck: at(neck), shP: at(J.sh.L), shN: at(J.sh.R), L1: (arms.upperP.L + arms.upperN.L) / 2, L2: (arms.foreP.L + arms.foreN.L) / 2 };
}
