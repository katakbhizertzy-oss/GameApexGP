// v52: inti hitung karakter kustom (tanpa THREE, bisa diuji di Node). Port dari tools/auto/tambah.py (detect_yaw, leher) + pemisah segitiga untuk driver kokpit.
export function percentile(vals, p) { const a = Float32Array.from(vals).sort(); if (!a.length) return 0; return a[Math.min(a.length - 1, Math.max(0, Math.floor(p * (a.length - 1))))]; }
const median = a => percentile(a, 0.5);
export function rotYInPlace(A, yaw) { if (!yaw) return; const ph = yaw * Math.PI / 180, c = Math.cos(ph), s = Math.sin(ph); for (let i = 0; i < A.length; i += 3) { const x = A[i], z = A[i + 2]; A[i] = c * x + s * z; A[i + 2] = -s * x + c * z; } }
// P = Float32Array xyz (Y atas). Hasil: yaw (0/90/180/270) yang membuat model menghadap +Z (kiri karakter = +X).
export function detectYaw(P) {
  const n = P.length / 3, ys = new Float32Array(n); for (let i = 0; i < n; i++) ys[i] = P[3 * i + 1];
  const lo = percentile(ys, 0.002), hi = percentile(ys, 0.998), H = Math.max(hi - lo, 1e-6), idx = [];
  for (let i = 0; i < n; i++) if (ys[i] > lo + 0.05 * H && ys[i] < lo + 0.92 * H) idx.push(i);
  if (idx.length < 30) return 0;
  // sumbu lebar (bahu/lengan) hampir selalu lebih besar dari sumbu kedalaman -> tentukan dulu sumbu depan dari rasio sebaran, simetri hanya sebagai pemutus seri
  const sx = [], sz = []; for (const i of idx) { sx.push(P[3 * i]); sz.push(P[3 * i + 2]); } const ex = percentile(sx, 0.995) - percentile(sx, 0.005), ez = percentile(sz, 0.995) - percentile(sz, 0.005), cands = ex > 1.25 * ez ? [0, 180] : ez > 1.25 * ex ? [90, 270] : [0, 90, 180, 270];
  let best = -1, by = cands[0];
  for (const yaw of cands) {
    const ph = yaw * Math.PI / 180, c = Math.cos(ph), s = Math.sin(ph), xs = new Float32Array(idx.length); let zmin = 1e30, zmax = -1e30;
    for (let k = 0; k < idx.length; k++) { const i = idx[k], x = P[3 * i], z = P[3 * i + 2]; xs[k] = c * x + s * z; const z2 = -s * x + c * z; if (z2 < zmin) zmin = z2; if (z2 > zmax) zmax = z2; }
    const xc = median(xs), A = new Float32Array(40 * 48);
    for (let k = 0; k < idx.length; k++) { const bx = Math.floor(((xs[k] - xc) / H + 0.5) * 40), byy = Math.floor((ys[idx[k]] - lo) / H * 48); if (bx < 0 || bx > 39 || byy < 0 || byy > 47) continue; A[bx * 48 + byy]++; }
    let mn = 0, mx = 0; for (let bx = 0; bx < 40; bx++) for (let b = 0; b < 48; b++) { const a = A[bx * 48 + b], f = A[(39 - bx) * 48 + b]; mn += Math.min(a, f); mx += Math.max(a, f); }
    const sym = (mn + 1e-9) / (mx + 1e-9), ext = (percentile(xs, 0.995) - percentile(xs, 0.005)) / Math.max(zmax - zmin, 1e-6), sc = sym + 0.05 * Math.min(ext, 3);
    if (sc > best) { best = sc; by = yaw; }
  }
  // depan vs belakang: ujung kaki menjorok ke depan (+Z)
  const ph = by * Math.PI / 180, c = Math.cos(ph), s = Math.sin(ph); let fz = 0, fn = 0; const tz = [];
  for (let i = 0; i < n; i++) { const y = ys[i], z2 = -s * P[3 * i] + c * P[3 * i + 2]; if (y < lo + 0.06 * H) { fz += z2; fn++; } else if (y > lo + 0.45 * H && y < lo + 0.70 * H) tz.push(z2); }
  if (fn > 10 && tz.length > 10 && fz / fn < median(tz) - 0.004 * H) by = (by + 180) % 360;
  return by;
}
// F = Float32Array xyz dalam PECAHAN tinggi (kaki y=0, tengah x=0, tinggi 1). Hasil: ketinggian leher (pecahan tinggi) = lebar minimum profil tengah (tanpa lengan).
export function neckFrac(F) {
  const n = F.length / 3, K = 24, lo = new Float32Array(K).fill(1e9), hi = new Float32Array(K).fill(-1e9), cnt = new Int32Array(K);
  for (let i = 0; i < n; i++) { const x = F[3 * i], y = F[3 * i + 1]; if (Math.abs(x) >= 0.10 || y < 0.68 || y >= 0.92) continue; const k = Math.floor((y - 0.68) / 0.01); if (k < 0 || k >= K) continue; cnt[k]++; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; }
  let bk = -1, bw = 9; for (let k = 0; k < K; k++) { if (cnt[k] > 8) { const w = hi[k] - lo[k]; if (w < bw) { bw = w; bk = k; } } }
  if (bk < 0) return 0.80; return Math.min(0.90, Math.max(0.70, 0.68 + bk * 0.01 + 0.005));
}
// Pisah segitiga mesh (P,N,U,I) menurut classify(cx,cy,cz) -> kelas (>=0) atau -1 (buang). Hasil: [{cls,P,N,U,I}] dengan vertex dire-indeks.
export function partition(P, N, U, I, classify) {
  const out = new Map(), nT = I.length / 3;
  for (let t = 0; t < nT; t++) {
    const a = I[3 * t], b = I[3 * t + 1], c = I[3 * t + 2];
    const k = classify((P[3 * a] + P[3 * b] + P[3 * c]) / 3, (P[3 * a + 1] + P[3 * b + 1] + P[3 * c + 1]) / 3, (P[3 * a + 2] + P[3 * b + 2] + P[3 * c + 2]) / 3); if (k < 0) continue;
    let o = out.get(k); if (!o) { o = { cls: k, map: new Map(), P: [], N: [], U: [], I: [] }; out.set(k, o); }
    for (const v of [a, b, c]) { let j = o.map.get(v); if (j === undefined) { j = o.P.length / 3; o.map.set(v, j); o.P.push(P[3 * v], P[3 * v + 1], P[3 * v + 2]); o.N.push(N[3 * v], N[3 * v + 1], N[3 * v + 2]); o.U.push(U[2 * v], U[2 * v + 1]); } o.I.push(j); }
  }
  return [...out.values()].map(o => ({ cls: o.cls, P: Float32Array.from(o.P), N: Float32Array.from(o.N), U: Float32Array.from(o.U), I: Uint32Array.from(o.I) }));
}
// "Nama @ Sumber #170" -> { name, sub, h (meter|null) }
export function parseName(s) {
  let base = String(s || '').replace(/\.(glb|gltf)$/i, ''), h = null; const m = base.match(/#\s*(\d+(?:[.,]\d+)?)/);
  if (m) { const v = parseFloat(m[1].replace(',', '.')); h = v > 3 ? v / 100 : v; base = base.replace(m[0], ''); }
  let sub = ''; const at = base.indexOf('@'); if (at >= 0) { sub = base.slice(at + 1).trim(); base = base.slice(0, at).trim(); }
  let nm = base.replace(/_+/g, ' ').replace(/\s+/g, ' ').trim(); if (nm && nm === nm.toLowerCase()) nm = nm.replace(/\b\w/g, c => c.toUpperCase());
  if (h !== null && (h < 0.5 || h > 3.5)) h = null;
  return { name: nm || 'Karakter', sub: sub.replace(/_/g, ' ').trim() || 'Karakter kustom', h };
}

// ================= v53: AUTO-RIG =================
// bones: [{name, parent (indeks | -1), pos:[x,y,z]}] dalam ruang ternormalisasi (meter, kaki y=0, hadap +Z, kiri karakter = +X).
// Mencari sendi lewat HIERARKI (tangan->lengan bawah->lengan atas, kaki->betis->paha, pinggul = leluhur bersama kedua paha), bukan nama lengan/kaki,
// jadi tahan terhadap penamaan beda (Mixamo, UE, Biped, MMD, Rigify, ...). Sisi kiri/kanan ditentukan dari posisi x, bukan nama. Gagal -> null.
const BADB = /twist|roll|helper|corrective|share|assist|ctrl|control|\bik\b|_ik|ik_|pole|nub|_end|\bend\b|tip|finger|thumb|index|middle|ring|pinky|little|hair|skirt|cloth|cape|tail|ribbon|(^|[^a-z])ear([^a-z]|$)|eye|brow|jaw|tongue|breast|bust|weapon|prop|sword|physics|spring|dummy|extra|xtra|ponytail|bag/;
const BADX = /fix|socket|(^|_)fx(_|$)|armor|offset|(^|_)wp(_|$)|_end_|holder|attach/;   // tulang bantu (mis. Marvel Rivals)
export function findJoints(bones, strict = false) {
  const n = bones.length, low = bones.map(b => String(b.name || '').toLowerCase()), okb = i => !BADB.test(low[i]) && !(strict && BADX.test(low[i])), P = bones.map(b => b.pos);
  const up = i => { let p = bones[i].parent; while (p >= 0 && !okb(p)) p = bones[p].parent; return p; };
  const idxs = rx => { const r = []; for (let i = 0; i < n; i++) if (rx.test(low[i]) && okb(i)) r.push(i); return r; };
  const extremes = c => { if (c.length < 2) return null; let a = c[0], b = c[0]; for (const i of c) { if (P[i][0] > P[a][0]) a = i; if (P[i][0] < P[b][0]) b = i; } return Math.abs(P[a][0] - P[b][0]) > 0.05 ? { L: a, R: b } : null; };
  const hands = extremes(idxs(/hand|wrist/)), feet = extremes(idxs(/foot|ankle/).filter(i => !/toe|ball/.test(low[i])));
  if (!hands || !feet) return null;
  const J = { sh: {}, el: {}, wr: {}, th: {}, kn: {}, an: {}, toe: {} }, ids = { up: {}, fo: {}, hand: {}, th: {}, ca: {}, ft: {}, clav: {} }, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const anc = i => { const s = []; for (let p = bones[i].parent; p >= 0; p = bones[p].parent) s.push(p); return s; };
  const thigh = {};
  for (const s of ['L', 'R']) {
    const h = hands[s], f = feet[s], fa = up(h), ua = fa >= 0 ? up(fa) : -1, ca = up(f), th = ca >= 0 ? up(ca) : -1; if (fa < 0 || ua < 0 || ca < 0 || th < 0) return null;
    J.sh[s] = P[ua].slice(); J.el[s] = P[fa].slice(); J.wr[s] = P[h].slice(); J.th[s] = P[th].slice(); J.kn[s] = P[ca].slice(); J.an[s] = P[f].slice(); thigh[s] = th; ids.up[s] = ua; ids.fo[s] = fa; ids.hand[s] = h; ids.th[s] = th; ids.ca[s] = ca; ids.ft[s] = f; ids.clav[s] = up(ua);
    const tc = bones.findIndex((b, i) => b.parent === f && /toe|ball/.test(low[i])); J.toe[s] = tc >= 0 ? P[tc].slice() : [P[f][0], Math.min(P[f][1], 0.03 * 1.7) * 0.5, P[f][2] + 0.1];
    if (dist(J.sh[s], J.el[s]) < 0.05 || dist(J.el[s], J.wr[s]) < 0.05 || dist(J.th[s], J.kn[s]) < 0.1 || dist(J.kn[s], J.an[s]) < 0.1) return null; }
  const aL = new Set(anc(thigh.L)); let hip = -1; for (const p of anc(thigh.R)) if (aL.has(p)) { hip = p; break; } if (hip < 0) return null;
  J.hips = P[hip].slice();
  const hc = idxs(/head/).filter(i => !/top|end|nub/.test(low[i])).sort((a, b) => low[a].length - low[b].length), head = hc.length ? hc[0] : -1; if (head < 0) return null;
  const nc = idxs(/neck/).sort((a, b) => low[a].length - low[b].length); let neck = nc.length ? nc[0] : bones[head].parent; if (neck < 0) return null;
  J.head = P[head].slice(); J.neck = P[neck].slice(); if (J.neck[1] >= J.head[1] - 0.01) { const pp = bones[head].parent; if (pp < 0) return null; neck = pp; J.neck = P[pp].slice(); if (J.neck[1] >= J.head[1] - 0.01) return null; }
  J.hips[0] = 0; J.neck[0] = 0; J.head[0] = 0;
  if (!(J.head[1] > J.neck[1] && J.neck[1] > J.hips[1] && J.hips[1] > J.an.L[1] + 0.2 && J.hips[1] > J.kn.L[1])) return null;
  ids.hips = hip; ids.neck = neck; ids.head = head; const an = anc(neck), kk = an.indexOf(hip), path = kk >= 0 ? an.slice(0, kk).reverse() : [];   // ruas badan antara pinggul dan leher
  for (const sd of ['L', 'R']) { const c = ids.clav[sd]; if (c < 0 || c === hip || c === neck || path.includes(c)) ids.clav[sd] = -1; }
  J.ids = ids; J.path = path; J.names = low; return J;
}
// F = titik model dalam PECAHAN tinggi (lihat neckFrac). Hasil: sendi (meter) dari siluet; dipakai bila tak ada skeleton yang bisa dibaca.
export function measureJoints(F, H) {
  const n = F.length / 3, neck = neckFrac(F), head = Math.min(neck + 0.055, 0.93);
  let crotch = null;
  for (let yy = 0.34; yy < 0.67; yy += 0.01) { let cnt = 0, mid = 0, pos = 0, neg = 0;
    for (let i = 0; i < n; i++) { const y = F[3 * i + 1]; if (y < yy || y >= yy + 0.012) continue; const x = F[3 * i]; cnt++; if (Math.abs(x) < 0.012) mid++; if (x > 0.015) pos++; if (x < -0.015) neg++; }
    if (cnt >= 6 && mid < Math.max(2, 0.01 * cnt) && pos > 3 && neg > 3) crotch = yy; }
  const hips = Math.min(0.65, Math.max(0.45, crotch !== null ? crotch + 0.03 : 0.50)), lg = [];
  for (let i = 0; i < n; i++) { const y = F[3 * i + 1], x = Math.abs(F[3 * i]); if (y > 0.12 && y < 0.30 && x > 0.01) lg.push(x); }
  const lx = Math.min(0.07, Math.max(0.025, lg.length > 10 ? percentile(lg, 0.5) : 0.04)), tips = [];
  for (const sg of [1, -1]) { const idx = []; for (let i = 0; i < n; i++) { const y = F[3 * i + 1], x = F[3 * i] * sg; if (y > 0.30 && y < 0.95 && x > 0.06) idx.push(i); }
    if (idx.length < 20) { tips.push([0.12, 0.50]); continue; } idx.sort((a, b) => F[3 * b] * sg - F[3 * a] * sg); const top = idx.slice(0, Math.max(40, Math.floor(idx.length / 300)));
    tips.push([top.reduce((s, i) => s + F[3 * i] * sg, 0) / top.length, top.reduce((s, i) => s + F[3 * i + 1], 0) / top.length]); }
  const tx = Math.min(0.62, Math.max(0.14, (tips[0][0] + tips[1][0]) / 2)), ty = Math.min(0.86, Math.max(0.40, (tips[0][1] + tips[1][1]) / 2));
  const tpose = ty > 0.70 && tx > 0.30, shy = tpose ? Math.min(0.92, ty + 0.02) : Math.min(neck - 0.045, 0.82), sx = tpose ? 0.115 : 0.085; let tip = [tx, ty];
  if (Math.hypot(tip[0] - sx, tip[1] - shy) < 0.15) tip = [sx + 0.04, shy - 0.30];
  const at = t => [sx + t * (tip[0] - sx), shy + t * (tip[1] - shy)], el = at(0.5), wr = at(0.83), S = (x, y, z = 0) => [x * H, y * H, z * H];
  const J = { hips: S(0, hips), neck: S(0, neck), head: S(0, head), sh: {}, el: {}, wr: {}, th: {}, kn: {}, an: {}, toe: {} };
  for (const [s, g] of [['L', 1], ['R', -1]]) { J.sh[s] = S(g * sx, shy); J.el[s] = S(g * el[0], el[1]); J.wr[s] = S(g * wr[0], wr[1]); J.th[s] = S(g * lx, hips); J.kn[s] = S(g * lx, 0.07 + 0.53 * (hips - 0.07)); J.an[s] = S(g * lx, 0.07); J.toe[s] = S(g * lx, 0.03, 0.04); }
  return J;
}
// Bobot kulit otomatis: tiap titik mengikuti 2 tulang terdekat (jarak ke ruas tulang / jari-jari ruas). segs: [{bone, p:[x,y,z], q:[x,y,z], r}]
export function computeSkin(P, segs) {
  const n = P.length / 3, idx = new Uint16Array(n * 4), w = new Float32Array(n * 4), best = new Map(), ns = segs.length;
  const sx = segs.map(s => s.p[0]), sy = segs.map(s => s.p[1]), sz = segs.map(s => s.p[2]), dx = segs.map(s => s.q[0] - s.p[0]), dy = segs.map(s => s.q[1] - s.p[1]), dz = segs.map(s => s.q[2] - s.p[2]), l2 = segs.map((s, i) => dx[i] * dx[i] + dy[i] * dy[i] + dz[i] * dz[i] + 1e-12);
  const bones = [...new Set(segs.map(s => s.bone))], bi = new Map(bones.map((b, i) => [b, i])), sc = new Float32Array(bones.length);
  for (let v = 0; v < n; v++) {
    sc.fill(1e9); const x = P[3 * v], y = P[3 * v + 1], z = P[3 * v + 2];
    for (let k = 0; k < ns; k++) { let t = ((x - sx[k]) * dx[k] + (y - sy[k]) * dy[k] + (z - sz[k]) * dz[k]) / l2[k]; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = x - (sx[k] + t * dx[k]), ey = y - (sy[k] + t * dy[k]), ez = z - (sz[k] + t * dz[k]), s = Math.sqrt(ex * ex + ey * ey + ez * ez) / segs[k].r, b = bi.get(segs[k].bone); if (s < sc[b]) sc[b] = s; }
    let a = 0, b = -1; for (let j = 1; j < bones.length; j++) if (sc[j] < sc[a]) a = j; for (let j = 0; j < bones.length; j++) if (j !== a && (b < 0 || sc[j] < sc[b])) b = j;
    const wa = 1 / Math.pow(sc[a] + 0.2, 4), wb = 1 / Math.pow(sc[b] + 0.2, 4), tot = wa + wb;
    idx[4 * v] = bones[a]; idx[4 * v + 1] = bones[b]; w[4 * v] = wa / tot; w[4 * v + 1] = wb / tot; }
  return { idx, w };
}

// ================= v54: RIG MURNI JS (tanpa SkinnedMesh/GPU skinning): 21 tulang, pose, skinning CPU =================
// Quaternion [x,y,z,w]
const qmul = (a, b) => [a[0] * b[3] + a[3] * b[0] + a[1] * b[2] - a[2] * b[1], a[1] * b[3] + a[3] * b[1] + a[2] * b[0] - a[0] * b[2], a[2] * b[3] + a[3] * b[2] + a[0] * b[1] - a[1] * b[0], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qinv = q => [-q[0], -q[1], -q[2], q[3]], qnorm = q => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
const vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], vnorm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], vadd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], vsc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const qrot = (v, q) => { const t = vsc(vcross([q[0], q[1], q[2]], v), 2), c = vcross([q[0], q[1], q[2]], t); return [v[0] + q[3] * t[0] + c[0], v[1] + q[3] * t[1] + c[1], v[2] + q[3] * t[2] + c[2]]; };
const qUnit = (a, b) => { let r = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + 1, q; if (r < 1e-6) { r = 0; q = Math.abs(a[0]) > Math.abs(a[2]) ? [-a[1], a[0], 0, 0] : [0, -a[2], a[1], 0]; } else q = [...vcross(a, b), r]; return qnorm(q); };
const qAxis = (ax, ang) => { const s = Math.sin(ang / 2), a = vnorm(ax); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(ang / 2)]; };
const qEulerYXZ = (x, y, z) => { const c1 = Math.cos(x / 2), c2 = Math.cos(y / 2), c3 = Math.cos(z / 2), s1 = Math.sin(x / 2), s2 = Math.sin(y / 2), s3 = Math.sin(z / 2); return [s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 - s1 * s2 * c3, c1 * c2 * c3 + s1 * s2 * s3]; };
const qNlerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = d < 0 ? -1 : 1; return qnorm([a[0] + (s * b[0] - a[0]) * t, a[1] + (s * b[1] - a[1]) * t, a[2] + (s * b[2] - a[2]) * t, a[3] + (s * b[3] - a[3]) * t]); };
const qMat = q => { const [x, y, z, w] = q; return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]; };

export const RIG_BONES = [['hips', -1], ['spine', 0], ['chest', 1], ['neck', 2], ['head', 3], ['clavL', 2], ['upL', 5], ['foL', 6], ['handL', 7], ['fingL', 8], ['clavR', 2], ['upR', 10], ['foR', 11], ['handR', 12], ['fingR', 13], ['thL', 0], ['caL', 15], ['ftL', 16], ['thR', 0], ['caR', 18], ['ftR', 19]];
const BI = {}; RIG_BONES.forEach((b, i) => BI[b[0]] = i);
const mir = a => [-a[0], a[1], a[2]], sym = (u, f) => ({ L: { u, f }, R: { u: mir(u), f: mir(f) } }), legs = w => ({ L: { t: [w, -1, 0], c: [w, -1, 0] }, R: { t: [-w, -1, 0], c: [-w, -1, 0] } });
// Arah sasaran anggota badan di kerangka tubuh (+Y atas, +Z depan, +X kiri). cl = angkat bahu (y) / maju (z); fist = genggam 0..1; wr = putar pergelangan (rad).
export const POSES = [
  { name: 'Siaga', f: t => ({ hips: { ry: -0.12 }, head: { ry: 0.12 }, arm: sym([0.3, -1, 0.1], [0.18, -0.75, 0.7]), leg: { L: { t: [0.1, -1, 0], c: [0.1, -1, -0.03] }, R: { t: [-0.1, -1, 0.03], c: [-0.1, -1, 0.03] } }, fist: { L: 0.35, R: 0.35 } }) },
  { name: 'Pegang setir', f: t => ({ spine: { rx: -0.08 }, head: { rx: 0.06 }, arm: sym([0.35, -0.7, 0.6], [0.12, -0.15 + Math.sin(t * 1.3) * 0.05, 1]), leg: legs(0.08), fist: { L: 1, R: 1 }, cl: { L: [0, 0.1], R: [0, 0.1] } }) },
  { name: 'Melambai', f: t => ({ hips: { ry: 0.1 }, head: { rz: 0.08, ry: -0.1 }, arm: { L: { u: [0.3, -1, 0.1], f: [0.2, -0.8, 0.4] }, R: { u: [-0.95, 0.45, 0], f: [-0.35 + Math.sin(t * 7) * 0.6, 1, 0.05] } }, leg: legs(0.09), fist: { L: 0.3, R: 0 }, cl: { R: [0.25, 0] } }) },
  { name: 'Juara!', f: t => ({ spine: { rx: -0.12 }, head: { rx: -0.18 }, arm: { L: { u: [0.55, 1, 0], f: [0.35 + Math.sin(t * 5) * 0.06, 1, 0] }, R: { u: [-0.55, 1, 0], f: [-0.35 - Math.sin(t * 5) * 0.06, 1, 0] } }, leg: legs(0.15), fist: { L: 1, R: 1 }, cl: { L: [0.35, 0], R: [0.35, 0] }, py: Math.max(0, Math.sin(t * 5)) * 0.05 }) },
  { name: 'Hormat', f: t => ({ hips: { ry: -0.1 }, head: { rz: -0.06 }, arm: { L: { u: [0.3, -1, 0.05], f: [0.2, -0.9, 0.2] }, R: { u: [-0.8, 0.35, 0.3], f: [0.55, 0.55, 0.45] } }, leg: legs(0.06), fist: { L: 0.2, R: 0 }, cl: { R: [0.15, 0.1] } }) },
  { name: 'Berkacak', f: t => ({ hips: { ry: 0.14 }, head: { ry: -0.14, rx: -0.05 }, arm: { L: { u: [0.6, -0.75, -0.25], f: [-0.6, -0.65, 0.25] }, R: { u: [-0.6, -0.75, -0.25], f: [0.6, -0.65, 0.25] } }, leg: legs(0.17), fist: { L: 0.7, R: 0.7 } }) },
  { name: 'Tunjuk', f: t => ({ hips: { ry: 0.08 }, head: { ry: -0.05 }, arm: { L: { u: [0.3, -1, 0.05], f: [0.2, -0.9, 0.2] }, R: { u: [-0.35, -0.05, 1], f: [-0.1, 0.05, 1] } }, leg: legs(0.11), fist: { L: 0.5, R: 0.6 } }) },
  { name: 'Silang', f: t => ({ hips: { ry: -0.14 }, head: { ry: 0.14, rx: -0.06 }, arm: { L: { u: [0.3, -0.9, 0.3], f: [-1, 0.2, 0.55] }, R: { u: [-0.3, -0.9, 0.3], f: [1, 0.08, 0.7] } }, leg: legs(0.12), fist: { L: 0.6, R: 0.6 } }) }];
export class RigCore {
  constructor(J, H) {
    this.H = H; const n = RIG_BONES.length, lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), s1 = lerp(J.hips, J.neck, 0.33), s2 = lerp(J.hips, J.neck, 0.66), B = {};
    B.hips = J.hips; B.spine = s1; B.chest = s2; B.neck = J.neck; B.head = J.head; this.tipPt = {}; this.toeT = {}; this.knuck = {};
    for (const s of ['L', 'R']) { const hl = vsc(vsub(J.wr[s], J.el[s]), 0.38); this.tipPt[s] = vadd(J.wr[s], hl); this.knuck[s] = vadd(J.wr[s], vsc(hl, 0.45)); this.toeT[s] = vadd(J.toe[s], vsc(vsub(J.toe[s], J.an[s]), 0.5));
      B['clav' + s] = [J.sh[s][0] * 0.35, J.sh[s][1] + (J.neck[1] - J.sh[s][1]) * 0.35, J.sh[s][2]]; B['up' + s] = J.sh[s]; B['fo' + s] = J.el[s]; B['hand' + s] = J.wr[s]; B['fing' + s] = this.knuck[s]; B['th' + s] = J.th[s]; B['ca' + s] = J.kn[s]; B['ft' + s] = J.an[s]; }
    this.J = J; this.bind = RIG_BONES.map(b => B[b[0]].slice()); this.par = RIG_BONES.map(b => b[1]); this.off = this.bind.map((p, i) => this.par[i] < 0 ? [0, 0, 0] : vsub(p, this.bind[this.par[i]]));
    const dir = (a, b) => vnorm(vsub(b, a)); this.rest = {};
    for (const s of ['L', 'R']) { this.rest['clav' + s] = dir(B['clav' + s], J.sh[s]); this.rest['up' + s] = dir(J.sh[s], J.el[s]); this.rest['fo' + s] = dir(J.el[s], J.wr[s]); this.rest['th' + s] = dir(J.th[s], J.kn[s]); this.rest['ca' + s] = dir(J.kn[s], J.an[s]); this.rest['ft' + s] = dir(J.an[s], J.toe[s]);
      const fd = this.rest['fo' + s], t = vnorm([-(s === 'L' ? 1 : -1) * 0.2, -0.7, 0.5]); let ax = vcross(fd, t); if (Math.hypot(...ax) < 1e-3) ax = vcross(fd, [0, 0, 1]); this.curlAxis = this.curlAxis || {}; this.curlAxis[s] = vnorm(ax); }
    this.q = RIG_BONES.map(() => [0, 0, 0, 1]); this.M = new Float32Array(n * 12); this.first = true; this.hipY = 0; this.T = []; this.pose = 0;
  }
  segs() {   // ruas tulang untuk bobot kulit: {bone, p, q, r}
    const H = this.H, J = this.J, b = this.bind, S = [{ bone: 0, p: [0, J.hips[1] - 0.06 * H, 0], q: b[1], r: 0.12 * H }, { bone: 1, p: b[1], q: b[2], r: 0.11 * H }, { bone: 2, p: b[2], q: J.neck, r: 0.12 * H }, { bone: 3, p: J.neck, q: J.head, r: 0.05 * H }, { bone: 4, p: J.head, q: [J.head[0], H, J.head[2]], r: 0.10 * H }];
    for (const s of ['L', 'R']) { const i = n => BI[n + s];
      S.push({ bone: i('clav'), p: b[i('clav')], q: J.sh[s], r: 0.05 * H }, { bone: i('up'), p: J.sh[s], q: J.el[s], r: 0.04 * H }, { bone: i('fo'), p: J.el[s], q: J.wr[s], r: 0.035 * H }, { bone: i('hand'), p: J.wr[s], q: this.knuck[s], r: 0.03 * H }, { bone: i('fing'), p: this.knuck[s], q: this.tipPt[s], r: 0.025 * H },
        { bone: i('th'), p: J.th[s], q: J.kn[s], r: 0.065 * H }, { bone: i('ca'), p: J.kn[s], q: J.an[s], r: 0.05 * H }, { bone: i('ft'), p: J.an[s], q: J.toe[s], r: 0.045 * H }, { bone: i('ft'), p: J.toe[s], q: this.toeT[s], r: 0.04 * H }); }
    return S;
  }
  solve(def, t) {
    const T = this.T, E = (n, par, e = {}) => { const tq = qEulerYXZ(e.rx || 0, e.ry || 0, e.rz || 0); T[BI[n]] = { tq, wq: qmul(par, tq) }; }, I = [0, 0, 0, 1];
    E('hips', I, def.hips); E('spine', T[0].wq, Object.assign({}, def.spine, { rx: ((def.spine || {}).rx || 0) + Math.sin(t * 1.7) * 0.012 })); E('chest', T[1].wq, def.chest); E('neck', T[2].wq, def.neck); E('head', T[3].wq, Object.assign({}, def.head, { ry: ((def.head || {}).ry || 0) + Math.sin(t * 0.6) * 0.05 }));
    const limb = (n, parent, ref, d) => { const wd = qrot(vnorm(d), T[BI[ref]].wq), qw = qUnit(this.rest[n], wd); T[BI[n]] = { tq: qmul(qinv(T[BI[parent]].wq), qw), wq: qw }; };
    for (const s of ['L', 'R']) { const a = def.arm[s], l = def.leg[s], cl = (def.cl && def.cl[s]) || [0, 0], rc = this.rest['clav' + s];
      limb('clav' + s, 'chest', 'chest', [rc[0], rc[1] + cl[0], rc[2] + cl[1]]); limb('up' + s, 'clav' + s, 'chest', a.u); limb('fo' + s, 'up' + s, 'chest', a.f);
      const wf = def.wr && def.wr[s] ? def.wr[s] : 0, wtq = qAxis([0, 0, 1], wf); T[BI['hand' + s]] = { tq: wtq, wq: qmul(T[BI['fo' + s]].wq, wtq) };
      const fist = (def.fist && def.fist[s]) || 0, ftq = qAxis(this.curlAxis[s], fist * 1.25); T[BI['fing' + s]] = { tq: ftq, wq: qmul(T[BI['hand' + s]].wq, ftq) };
      limb('th' + s, 'hips', 'hips', l.t); limb('ca' + s, 'th' + s, 'hips', l.c); limb('ft' + s, 'ca' + s, 'hips', this.rest['ft' + s]); } }
  update(dt, pi, t) {
    const def = POSES[(pi | 0) % POSES.length].f(t); this.solve(def, t); const k = this.first ? 1 : 1 - Math.exp(-Math.min(dt, 0.05) * 7); this.first = false; this.hipY += ((def.py || 0) - this.hipY) * (k > 0.999 ? 1 : Math.min(1, k * 1.5));
    const n = RIG_BONES.length, R = new Array(n), P = new Array(n);
    for (let i = 0; i < n; i++) {
      this.q[i] = qNlerp(this.q[i], this.T[i].tq, k); const par = this.par[i];
      if (par < 0) { R[i] = this.q[i]; P[i] = [this.bind[i][0], this.bind[i][1] + this.hipY + Math.sin(t * 1.7) * 0.004 * this.H, this.bind[i][2]]; }
      else { R[i] = qmul(R[par], this.q[i]); P[i] = vadd(P[par], qrot(this.off[i], R[par])); }
      const m = qMat(R[i]), b = this.bind[i], tr = [P[i][0] - (m[0] * b[0] + m[1] * b[1] + m[2] * b[2]), P[i][1] - (m[3] * b[0] + m[4] * b[1] + m[5] * b[2]), P[i][2] - (m[6] * b[0] + m[7] * b[1] + m[8] * b[2])], o = i * 12;
      for (let j = 0; j < 9; j++) this.M[o + j] = m[j]; this.M[o + 9] = tr[0]; this.M[o + 10] = tr[1]; this.M[o + 11] = tr[2]; }
    this.pose = pi; this.worldP = P; }
}
// Skinning CPU: v' = sum_i w_i (R_i v + t_i). P0/N0 = posisi/normal diam; sk = {idx,w} dari computeSkin; M dari RigCore.
export function skinApply(P0, N0, sk, M, outP, outN) {
  const n = P0.length / 3, idx = sk.idx, w = sk.w;
  for (let v = 0; v < n; v++) {
    const x = P0[3 * v], y = P0[3 * v + 1], z = P0[3 * v + 2], nx = N0[3 * v], ny = N0[3 * v + 1], nz = N0[3 * v + 2]; let px = 0, py = 0, pz = 0, qx = 0, qy = 0, qz = 0;
    for (let k = 0; k < 4; k++) { const wk = w[4 * v + k]; if (wk === 0) continue; const o = idx[4 * v + k] * 12;
      px += wk * (M[o] * x + M[o + 1] * y + M[o + 2] * z + M[o + 9]); py += wk * (M[o + 3] * x + M[o + 4] * y + M[o + 5] * z + M[o + 10]); pz += wk * (M[o + 6] * x + M[o + 7] * y + M[o + 8] * z + M[o + 11]);
      qx += wk * (M[o] * nx + M[o + 1] * ny + M[o + 2] * nz); qy += wk * (M[o + 3] * nx + M[o + 4] * ny + M[o + 5] * nz); qz += wk * (M[o + 6] * nx + M[o + 7] * ny + M[o + 8] * nz); }
    outP[3 * v] = px; outP[3 * v + 1] = py; outP[3 * v + 2] = pz; const l = Math.sqrt(qx * qx + qy * qy + qz * qz) || 1; outN[3 * v] = qx / l; outN[3 * v + 1] = qy / l; outN[3 * v + 2] = qz / l; }
}

// ================= v55: bobot kulit ASLI model -> 21 tulang kita, + validasi =================
export const RIG_INDEX = BI;
const FINGER = /finger|thumb|index|middle|ring|pinky|little|(^|[_.\s-])f\d|digit/;
// peta tulang asli -> tulang kita (lewat jangkar hasil findJoints; sisanya mewarisi jangkar leluhur terdekat; jari -> fing*, lainnya di bawah tangan -> hand*)
export function buildRoleOf(bones, J) {
  const n = bones.length, id = J.ids, anchor = new Int16Array(n).fill(-1), set = (i, name) => { if (i >= 0 && i < n) anchor[i] = BI[name]; };
  set(id.hips, 'hips'); set(id.neck, 'neck'); set(id.head, 'head'); (J.path || []).forEach((b, i, a) => set(b, i < a.length / 2 ? 'spine' : 'chest'));
  for (const s of ['L', 'R']) { set(id.up[s], 'up' + s); set(id.fo[s], 'fo' + s); set(id.hand[s], 'hand' + s); set(id.th[s], 'th' + s); set(id.ca[s], 'ca' + s); set(id.ft[s], 'ft' + s); set(id.clav[s], 'clav' + s); }
  const role = new Int16Array(n), low = bones.map(b => String(b.name || '').toLowerCase());
  for (let i = 0; i < n; i++) { if (anchor[i] >= 0) { role[i] = anchor[i]; continue; } let p = bones[i].parent, g = 0; while (p >= 0 && anchor[p] < 0 && g++ < 200) p = bones[p].parent; let r = p >= 0 ? anchor[p] : 0;
    if (r === BI.handL) r = BI.fingL; else if (r === BI.handR) r = BI.fingR; role[i] = r; }   // semua turunan tangan = jari (nama tulang jari tak perlu dikenali)
  return role;
}
// orig = {idx: Int16Array(4n) indeks tulang asli (global), w: Float32Array(4n)} | {rigid: indeksTulang}. fallback = hasil computeSkin untuk titik tanpa bobot.
export function skinFromOriginal(orig, roleOf, n, fallback) {
  const idx = new Uint16Array(n * 4), w = new Float32Array(n * 4);
  for (let v = 0; v < n; v++) {
    let ids = [], ws = [];
    if (orig.rigid !== undefined) { ids = [roleOf[orig.rigid]]; ws = [1]; }
    else for (let k = 0; k < 4; k++) { const wk = orig.w[4 * v + k]; if (wk <= 0) continue; const b = orig.idx[4 * v + k]; if (b < 0) continue; const r = roleOf[b], j = ids.indexOf(r); if (j >= 0) ws[j] += wk; else { ids.push(r); ws.push(wk); } }
    let tot = 0; for (const x of ws) tot += x;
    if (tot < 1e-3) { for (let k = 0; k < 4; k++) { idx[4 * v + k] = fallback.idx[4 * v + k]; w[4 * v + k] = fallback.w[4 * v + k]; } continue; }
    const ord = ids.map((b, i) => i).sort((a, b) => ws[b] - ws[a]).slice(0, 4); let t2 = 0; for (const i of ord) t2 += ws[i]; ord.forEach((i, k) => { idx[4 * v + k] = ids[i]; w[4 * v + k] = ws[i] / t2; });
  }
  return { idx, w };
}
// posisi satu titik setelah skinning (untuk validasi)
export function skinPoint(P0, sk, M, v, out) { const x = P0[3 * v], y = P0[3 * v + 1], z = P0[3 * v + 2]; let px = 0, py = 0, pz = 0; for (let k = 0; k < 4; k++) { const wk = sk.w[4 * v + k]; if (!wk) continue; const o = sk.idx[4 * v + k] * 12; px += wk * (M[o] * x + M[o + 1] * y + M[o + 2] * z + M[o + 9]); py += wk * (M[o + 3] * x + M[o + 4] * y + M[o + 5] * z + M[o + 10]); pz += wk * (M[o + 6] * x + M[o + 7] * y + M[o + 8] * z + M[o + 11]); } out[0] = px; out[1] = py; out[2] = pz; return out; }
// Uji rig: pada pose "Juara!" (lengan naik) titik-titik lengan (|x|>.2H, y .55-.9H saat diam) harus benar-benar naik. true = rig efektif.
export function armsLift(core, items, H) {
  core.update(1 / 60, 3, 0); let total = 0, moved = 0; const o = [0, 0, 0];
  for (const { P, sk } of items) { const n = P.length / 3; for (let v = 0; v < n; v += 3) { const x = Math.abs(P[3 * v]), y = P[3 * v + 1]; if (x < 0.2 * H || y < 0.55 * H || y > 0.9 * H) continue; total++; skinPoint(P, sk, core.M, v, o); if (o[1] - y > 0.05 * H) moved++; } }
  return { total, moved, ok: total < 30 || moved / total > 0.5 };
}

// ================= v56: pencari sendi BERBASIS STRUKTUR (tanpa nama tulang) =================
// Kaki: dua tulang terendah kiri/kanan -> rantai ke atas, pertemuan kedua rantai = pinggul. Lengan: tulang terjauh kiri/kanan -> naik sampai simpul bercabang >=3 (pergelangan, tempat jari bermula)
// -> lengan bawah -> lengan atas -> (bahu). Leher/kepala: anak tengah dari ruas badan teratas. bones: [{name,parent,pos}] ruang ternormalisasi (meter), kaki y~0, hadap +Z, kiri = +X. H = tinggi.
export function findJointsStructural(bones, H) {
  const n = bones.length; if (n < 12) return null;
  const P = bones.map(b => b.pos), kids = bones.map(() => []); bones.forEach((b, i) => { if (b.parent >= 0 && b.parent < n) kids[b.parent].push(i); });
  const anc = i => { const r = []; for (let p = bones[i].parent, g = 0; p >= 0 && g < 300; p = bones[p].parent, g++) r.push(p); return r; };
  const best = (idxs, f) => { let b = -1, bv = -1e18; for (const i of idxs) { const v = f(i); if (v > bv) { bv = v; b = i; } } return b; };
  const all = bones.map((b, i) => i), J = { sh: {}, el: {}, wr: {}, th: {}, kn: {}, an: {}, toe: {} }, ids = { up: {}, fo: {}, hand: {}, th: {}, ca: {}, ft: {}, clav: {} }, side = { L: 1, R: -1 }, chain = {};
  // --- kaki
  for (const s of ['L', 'R']) { const sg = side[s], low = best(all.filter(i => P[i][0] * sg > 0.02 * H), i => -P[i][1]); if (low < 0) return null; chain[s] = [low, ...anc(low)]; }
  const setR = new Set(chain.R); let hip = chain.L.find(i => setR.has(i)); if (hip === undefined) return null;
  const legs = {}; for (const s of ['L', 'R']) { const c = chain[s].slice(0, chain[s].indexOf(hip)).reverse(); if (c.length < 3) return null; legs[s] = c; }
  for (const s of ['L', 'R']) { const c = legs[s], ay = 0.07 * H, hy = P[hip][1], ank = best(c, i => -Math.abs(P[i][1] - ay) - (P[i][1] < ay * 0.4 ? 1 : 0)), ankI = c.indexOf(ank), ky = P[ank][1] + 0.53 * (hy - P[ank][1]), kn = best(c.slice(0, ankI), i => -Math.abs(P[i][1] - ky)); if (kn === undefined || kn < 0) return null;
    const th = c[0] === kn ? null : c[0]; if (th === null) return null; const toe = c[ankI + 1];
    J.th[s] = P[th].slice(); J.kn[s] = P[kn].slice(); J.an[s] = P[ank].slice(); J.toe[s] = toe !== undefined ? P[toe].slice() : [P[ank][0], P[ank][1] * 0.4, P[ank][2] + 0.1 * H]; ids.th[s] = th; ids.ca[s] = kn; ids.ft[s] = ank; }
  // --- lengan
  const fan = i => kids[i].length;
  for (const s of ['L', 'R']) { const sg = side[s], cand = all.filter(i => P[i][0] * sg > 0.15 * H && P[i][1] > 0.4 * H); if (!cand.length) return null; const tip = best(cand, i => P[i][0] * sg), up = [tip, ...anc(tip)]; let hand = up.find(i => fan(i) >= 3 && Math.abs(P[i][0]) > 0.15 * H);
    if (hand === undefined) hand = best(up.filter(i => Math.abs(P[i][0]) > 0.2 * H), i => -Math.abs(Math.abs(P[i][0]) - 0.8 * Math.abs(P[tip][0]))); if (hand === undefined) return null;
    const fo = bones[hand].parent, ua = fo >= 0 ? bones[fo].parent : -1; if (fo < 0 || ua < 0) return null; const cl = bones[ua].parent;
    J.sh[s] = P[ua].slice(); J.el[s] = P[fo].slice(); J.wr[s] = P[hand].slice(); ids.up[s] = ua; ids.fo[s] = fo; ids.hand[s] = hand; ids.clav[s] = cl; }
  // --- badan: pinggul, ruas badan, leher, kepala
  const top = bones[ids.clav.L] ? bones[ids.clav.L].parent : -1; let spTop = top; const cl = ids.clav.L; if (cl >= 0 && bones[cl].parent >= 0 && Math.abs(P[cl][0]) < 0.06 * H && fan(cl) < 3) spTop = bones[cl].parent; if (spTop < 0) spTop = bones[ids.up.L].parent;
  const armSet = new Set([ids.clav.L, ids.clav.R, ids.up.L, ids.up.R]); const centre = i => Math.abs(P[i][0]) < 0.05 * H && !armSet.has(i);
  let neck = best(kids[spTop].filter(centre), i => P[i][1]); if (neck === undefined || neck < 0) return null; let hk = kids[neck].filter(centre), head = hk.length ? best(hk, i => P[i][1]) : -1;
  if (head < 0) { head = neck; neck = spTop; }
  J.hips = P[hip].slice(); J.neck = P[neck].slice(); J.head = P[head].slice(); J.hips[0] = 0; J.neck[0] = 0; J.head[0] = 0;
  const path = anc(neck), kk = path.indexOf(hip); const sp = kk >= 0 ? path.slice(0, kk).reverse() : [];
  for (const sd of ['L', 'R']) { const c = ids.clav[sd]; if (c < 0 || c === hip || c === neck || sp.includes(c)) ids.clav[sd] = -1; }
  ids.hips = hip; ids.neck = neck; ids.head = head; J.ids = ids; J.path = sp; J.names = bones.map(b => String(b.name || '').toLowerCase());
  return jointsSane(J, H) ? J : null;
}
// pemeriksaan kewajaran sendi (urutan tinggi, panjang anggota badan)
export function jointsSane(J, H) {
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  if (!(J.head[1] > J.neck[1] && J.neck[1] > J.hips[1] && J.hips[1] > J.kn.L[1] && J.kn.L[1] > J.an.L[1])) return false;
  for (const s of ['L', 'R']) { const al = d(J.sh[s], J.el[s]) + d(J.el[s], J.wr[s]), ll = d(J.th[s], J.kn[s]) + d(J.kn[s], J.an[s]); if (al < 0.15 * H || al > 0.6 * H || ll < 0.25 * H || ll > 0.75 * H) return false; }
  return J.wr.L[0] > J.wr.R[0];
}
