// v34 LIVERY STUDIO — inti: model data livery, tata letak atlas proyeksi, dan pelukis 2D (tanpa THREE, jadi bisa diuji di Node).
// Konsep: dekorasi = LAPISAN (layer). Tiap lapisan ditempel di salah satu dari 5 bidang proyeksi mobil (kiri, kanan, atas, depan, belakang).
// Semua model F1 di game ini memakai kerangka koordinat sama (jarak sumbu roda identik), jadi satu livery bisa dibawa ke mobil mana pun.
// Koordinat lapisan = meter pada bidangnya (asal = pojok kiri-atas gambar bidang dilihat dari LUAR mobil).
import { EL, ELEMENTS } from './livery-lib.js?v=94';

export const ZMIN = -2.8, ZMAX = 3.6, XH = 1.2, YMAX = 1.5; // kotak proyeksi (m): z depan(+)/belakang(-), x kiri(+)/kanan(-), y atas
export const PLANES = {
  L: { id: 'L', name: 'Kiri', long: 'Samping kiri', w: ZMAX - ZMIN, h: YMAX },
  R: { id: 'R', name: 'Kanan', long: 'Samping kanan', w: ZMAX - ZMIN, h: YMAX },
  T: { id: 'T', name: 'Atas', long: 'Bagian atas', w: ZMAX - ZMIN, h: 2 * XH },
  F: { id: 'F', name: 'Depan', long: 'Muka depan', w: 2 * XH, h: YMAX },
  B: { id: 'B', name: 'Belakang', long: 'Bagian belakang', w: 2 * XH, h: YMAX }
};
export const PLANE_IDS = ['L', 'R', 'T', 'F', 'B'];
// titik dunia (x kiri+, y atas, z depan+) -> koordinat bidang (m, dari kiri-atas gambar)
export function worldToPlane(pl, x, y, z) {
  switch (pl) { case 'L': return [ZMAX - z, YMAX - y]; case 'R': return [z - ZMIN, YMAX - y]; case 'T': return [z - ZMIN, XH - x]; case 'F': return [x + XH, YMAX - y]; default: return [XH - x, YMAX - y]; }
}
// posisi awal yang masuk akal per bidang (pusat sidepod / tutup mesin / hidung / sayap belakang)
export const HOME = { L: [ZMAX + 0.2, 0.92], R: [-ZMIN - 0.2, 0.92], T: [-ZMIN - 0.7, XH], F: [XH, 0.95], B: [XH, 0.8] };
HOME.L = [ZMAX - (-0.35), YMAX - 0.45]; HOME.R = [-0.35 - ZMIN, YMAX - 0.45]; HOME.T = [-0.9 - ZMIN, XH]; HOME.F = [XH, YMAX - 0.45]; HOME.B = [XH, YMAX - 0.75];

// atlas: 1 kanvas berisi 5 persegi panjang (dipisah jalur kosong agar mipmap tidak saling bocor). q = faktor kualitas (1 = 320 px/m).
export function layout(q = 1) {
  const k = 320 * q, G = Math.max(6, Math.round(16 * q)), r = Math.round, wz = r((ZMAX - ZMIN) * k), hy = r(YMAX * k), wx = r(2 * XH * k);
  const y4 = 2 * (hy + G) + wx + G;
  return { k, G, W: wz, H: y4 + hy, rect: { L: { x: 0, y: 0, w: wz, h: hy }, R: { x: 0, y: hy + G, w: wz, h: hy }, T: { x: 0, y: 2 * (hy + G), w: wz, h: wx }, F: { x: 0, y: y4, w: wx, h: hy }, B: { x: wx + G, y: y4, w: wx, h: hy } } };
}

// ---------- font ----------
export const FONTS = {
  cond: { n: 'Kondensasi', f: '"Barlow Condensed","Arial Narrow","Roboto Condensed",Impact,sans-serif', ital: true },
  sans: { n: 'Sans', f: 'Barlow,"Helvetica Neue",Arial,sans-serif' },
  heavy: { n: 'Tebal', f: 'Impact,"Arial Black","Barlow Condensed",sans-serif' },
  block: { n: 'Blok', f: '"Arial Black","Helvetica Neue",Arial,sans-serif' },
  mono: { n: 'Mono', f: '"Courier New",ui-monospace,monospace' },
  serif: { n: 'Serif', f: 'Georgia,"Times New Roman",serif' },
  script: { n: 'Tulis', f: '"Brush Script MT","Segoe Script","Snell Roundhand","Comic Sans MS",cursive' },
  fancy: { n: 'Dekor', f: 'Papyrus,"Chalkduster","Marker Felt",fantasy' }
};
export const PLATES = { none: 'Tanpa', round: 'Kotak bulat', pill: 'Kapsul', circle: 'Lingkaran', hex: 'Segi enam', diamond: 'Belah ketupat', slant: 'Miring', shield: 'Perisai', tag: 'Tag', ticket: 'Tiket', ring: 'Cincin', burst: 'Bintang' };
const CAPH = 0.72; // tinggi huruf besar ≈ 0.72 em

export const FILLS = { solid: 'Polos', lin: 'Gradasi', rad: 'Radial', metal: 'Logam', rain: 'Pelangi', twin: 'Dua warna', fade: 'Pudar' };
export const OPS = { n: 'Normal', e: 'Hapus', c: 'Dalam', a: 'Cahaya' };
export const FXM = { none: 'Tanpa', glow: 'Cahaya', drop: 'Bayangan' };
export const FINISHES = {
  asli: { n: 'Asli', w: 0 }, gloss: { n: 'Gloss', r: 0.16, m: 0.2, f: 0, w: 1 }, satin: { n: 'Satin', r: 0.42, m: 0.25, f: 0, w: 1 }, doff: { n: 'Doff', r: 0.88, m: 0.05, f: 0, w: 1 },
  metalik: { n: 'Metalik', r: 0.26, m: 0.72, f: 0.75, w: 1 }, pearl: { n: 'Pearl', r: 0.2, m: 0.45, f: 0.25, w: 1, pearl: 1 }, krom: { n: 'Krom', r: 0.05, m: 0.97, f: 0, w: 1 }
};
export const PAINT_MODES = { off: 'Cat asli', tint: 'Ganti warna', full: 'Cat penuh' };

// ---------- model data ----------
export const MAX_LAYERS = 90;
export function defaultLivery() { return { v: 1, name: 'Livery baru', seq: 0, paint: { mode: 'off', c1: '#d8141c', c2: '#2b4dff', finish: 'asli', cover: 0.55 }, wheels: { on: false, c: '#e8e8e8' }, layers: [] }; }
export function isBlank(L) { return !L || (L.paint.mode === 'off' && L.paint.finish === 'asli' && !L.wheels.on && !L.layers.length); }
export function newLayer(L, props) {
  const id = 'l' + (L.seq = (L.seq || 0) + 1);
  return Object.assign({ id, kind: 'el', el: 'st.bar', text: '', plane: 'L', x: 3, y: 1, s: 1, ar: 1, rot: 0, skx: 0, fx: false, fy: false, mir: false, c1: '#ffffff', c2: '#111111', c3: '#ffc83c', fill: 'solid', ga: 0, ol: '#000000', ow: 0, fxm: 'none', fxc: '#000000', fxs: 3, op: 'n', al: 1, vis: true, lock: false, p1: 0.5, p2: 0.5, p3: 0.5, seed: 1, name: '', km: 'n', kt: 0.25, mono: false, rd: 0 }, props);
}
// buat lapisan dari elemen pustaka, diletakkan di posisi awal bidang
export function layerFromElement(L, elId, plane, over) {
  const e = EL[elId]; if (!e) return null; const h = HOME[plane] || HOME.L, pr = {};
  (e.params || []).forEach(p => { pr[p[0]] = p[4]; });
  const base = { kind: 'el', el: elId, plane, x: h[0], y: h[1], s: Math.min(e.ds || 0.5, PLANES[plane].w * 0.9), c1: e.c ? e.c[0] : '#ffffff', c2: e.c ? e.c[1] : '#e10600', c3: e.c ? e.c[2] : '#ffc83c', name: e.name, seed: 1 + Math.floor(Math.random() * 9000) };
  return newLayer(L, Object.assign(base, pr, over));
}
const hexOk = s => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s);
const num = (v, a, b, d) => { v = +v; return isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
// bersihkan data (impor / simpanan lama / JSON dari pengguna): batasi jenis dan rentang agar tak ada nilai ganjil masuk ke pelukis
export function sanitize(o) {
  const D = defaultLivery(); if (!o || typeof o !== 'object') return D; const out = defaultLivery();
  out.name = String(o.name || D.name).slice(0, 28); const p = o.paint || {};
  out.paint = { mode: PAINT_MODES[p.mode] ? p.mode : 'off', c1: hexOk(p.c1) ? p.c1 : D.paint.c1, c2: hexOk(p.c2) ? p.c2 : D.paint.c2, finish: FINISHES[p.finish] ? p.finish : 'asli', cover: num(p.cover, 0, 1, 0.55) };
  const w = o.wheels || {}; out.wheels = { on: !!w.on, c: hexOk(w.c) ? w.c : D.wheels.c };
  const src = Array.isArray(o.layers) ? o.layers.slice(0, MAX_LAYERS) : []; let seq = Math.max(0, num(o.seq, 0, 1e6, 0));
  for (const a of src) {
    if (!a || typeof a !== 'object') continue; const kind = ['el', 'txt', 'ink', 'poly', 'img'].includes(a.kind) ? a.kind : 'el';
    if (kind === 'el' && !EL[a.el]) continue; if (kind === 'img' && !/^im\d{1,6}$/.test(a.img || '')) continue; const pl = PLANES[a.plane] ? a.plane : 'L', d = newLayer({ seq: seq }, {}); seq = Math.max(seq, +String(d.id).slice(1));
    const l = Object.assign(d, { kind, el: kind === 'el' ? a.el : '', plane: pl, text: String(a.text || '').slice(0, 40), name: String(a.name || '').slice(0, 24) });
    l.id = typeof a.id === 'string' && /^l\d{1,6}$/.test(a.id) ? a.id : 'l' + (++seq); seq = Math.max(seq, +l.id.slice(1));
    l.x = num(a.x, -2, 9, d.x); l.y = num(a.y, -2, 9, d.y); l.s = num(a.s, 0.02, 8, 1); l.ar = num(a.ar, 0.02, 8, 1); l.rot = num(a.rot, -360, 360, 0); l.skx = num(a.skx, -60, 60, 0);
    l.fx = !!a.fx; l.fy = !!a.fy; l.mir = !!a.mir; ['c1', 'c2', 'c3', 'ol', 'fxc'].forEach(k => { l[k] = hexOk(a[k]) ? a[k] : d[k]; });
    l.fill = FILLS[a.fill] ? a.fill : 'solid'; l.ga = num(a.ga, -360, 360, 0); l.ow = num(a.ow, 0, 12, 0); l.fxm = FXM[a.fxm] ? a.fxm : 'none'; l.fxs = num(a.fxs, 0, 30, 3);
    l.op = OPS[a.op] ? a.op : 'n'; l.al = num(a.al, 0.02, 1, 1); l.vis = a.vis !== false; l.lock = !!a.lock; l.p1 = num(a.p1, -50, 100, 0.5); l.p2 = num(a.p2, -50, 100, 0.5); l.p3 = num(a.p3, -50, 100, 0.5); l.seed = num(a.seed, 0, 99999, 1) | 0;
    if (kind === 'txt') { l.font = FONTS[a.font] ? a.font : 'cond'; l.fb = a.fb !== false; l.fi = !!a.fi; l.sp = num(a.sp, -0.2, 1, 0); l.arc = num(a.arc, -1, 1, 0); l.plate = PLATES[a.plate] ? a.plate : 'none'; }
    if (kind === 'img') { l.img = a.img; l.asp = num(a.asp, 0.05, 20, 1); l.km = ['n', 'w', 'b'].includes(a.km) ? a.km : 'n'; l.kt = num(a.kt, 0, 1, 0.25); l.mono = !!a.mono; l.rd = num(a.rd, 0, 1, 0); }
    if (kind === 'ink' || kind === 'poly') { const pts = Array.isArray(a.pts) ? a.pts.slice(0, 1600).map(v => num(v, -1.2, 1.2, 0)) : []; if (pts.length < 4) continue; l.pts = pts.slice(0, pts.length - (pts.length % 2)); l.asp = num(a.asp, 0.05, 20, 1); l.lw = num(a.lw, 0.3, 40, 3); l.sm = num(a.sm, 0, 1, 1); }
    out.layers.push(l);
  }
  out.seq = seq; return out;
}
export const clone = o => JSON.parse(JSON.stringify(o));

// ---------- warna ----------
export const hexRGB = h => { const n = parseInt(String(h).slice(1), 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const rgbHex = (r, g, b) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export function mixHex(a, b, t) { const A = hexRGB(a), B = hexRGB(b); return rgbHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); }
export const lighten = (h, t) => mixHex(h, '#ffffff', t), darken = (h, t) => mixHex(h, '#000000', t);
export const rgba = (h, a) => { const c = hexRGB(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
export function mulberry(seed) { let a = (seed | 0) + 0x6D2B79F5; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- foto pengguna: registri gambar + pemrosesan (hapus latar, satu warna) ----------
const IMGS = new Map(), IMG_L = new Set(), PROC = new Map();
export function registerImage(id, url) {
  if (IMGS.has(id)) return; const rec = { img: null, ready: false, w: 1, h: 1 }; IMGS.set(id, rec); if (typeof Image === 'undefined') return;
  const im = new Image(); im.onload = () => { rec.img = im; rec.ready = true; rec.w = im.naturalWidth || 1; rec.h = im.naturalHeight || 1; PROC.clear(); IMG_L.forEach(f => { try { f(id); } catch (e) { } }); }; im.onerror = () => { rec.bad = true; }; im.src = url;
}
export function dropImage(id) { IMGS.delete(id); PROC.clear(); }
export const onImage = f => { IMG_L.add(f); return () => IMG_L.delete(f); };
export const imageReady = id => { const r = IMGS.get(id); return !!(r && r.ready); };
export const imageAspect = id => { const r = IMGS.get(id); return r && r.ready ? r.w / r.h : 1; };
function imgSource(L) {
  const rec = IMGS.get(L.img); if (!rec || !rec.ready) return null; const km = L.km || 'n', mono = !!L.mono; if (km === 'n' && !mono) return rec.img;
  const key = [L.img, km, (L.kt || 0).toFixed(2), mono ? L.c1 : ''].join('|'); let c = PROC.get(key); if (c) return c;
  try {
    const sc = Math.min(1, 512 / Math.max(rec.w, rec.h)), w = Math.max(1, Math.round(rec.w * sc)), h = Math.max(1, Math.round(rec.h * sc)); c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(rec.img, 0, 0, w, h);
    const im = g.getImageData(0, 0, w, h), d = im.data, kt = L.kt == null ? 0.25 : L.kt, col = hexRGB(L.c1 || '#ffffff');
    for (let i = 0; i < d.length; i += 4) { let a = d[i + 3] / 255;
      if (km === 'w') { const v = Math.min(d[i], d[i + 1], d[i + 2]) / 255, e0 = 1 - kt - 0.08; a *= v >= 1 - kt ? 0 : v <= e0 ? 1 : (1 - kt - v) / 0.08; }
      else if (km === 'b') { const v = Math.max(d[i], d[i + 1], d[i + 2]) / 255, e1 = kt + 0.08; a *= v <= kt ? 0 : v >= e1 ? 1 : (v - kt) / 0.08; }
      if (mono) { d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; } d[i + 3] = Math.round(a * 255); }
    g.putImageData(im, 0, 0); if (PROC.size > 14) PROC.delete(PROC.keys().next().value); PROC.set(key, c); return c;
  } catch (e) { return rec.img; }
}
function drawPhoto(X, L, hw, hh) {
  const g = X.g, src = imgSource(L); if (!src) { g.beginPath(); g.rect(-hw, -hh, 2 * hw, 2 * hh); g.fillStyle = 'rgba(150,150,150,.25)'; g.fill(); return; }
  const r = Math.min(hw, hh) * (L.rd || 0), rr = (x0, y0, x1, y1) => { g.beginPath(); g.moveTo(x0 + r, y0); g.lineTo(x1 - r, y0); g.quadraticCurveTo(x1, y0, x1, y0 + r); g.lineTo(x1, y1 - r); g.quadraticCurveTo(x1, y1, x1 - r, y1); g.lineTo(x0 + r, y1); g.quadraticCurveTo(x0, y1, x0, y1 - r); g.lineTo(x0, y0 + r); g.quadraticCurveTo(x0, y0, x0 + r, y0); g.closePath(); };
  g.save(); if (r > 0.5) { rr(-hw, -hh, hw, hh); g.clip(); } g.drawImage(src, -hw, -hh, 2 * hw, 2 * hh); g.restore();
  if (X.olw > 0) { if (r > 0.5) rr(-hw, -hh, hw, hh); else { g.beginPath(); g.rect(-hw, -hh, 2 * hw, 2 * hh); } g.lineWidth = X.olw * 2; g.strokeStyle = X.ol; g.lineJoin = 'round'; g.save(); g.clip(); g.stroke(); g.restore(); }
}

// ---------- pengukur teks (kanvas kecil bersama; di Node jatuh ke perkiraan) ----------
let _mctx = null; export function setMeasureCtx(c) { _mctx = c; }
function measureCtx() { if (_mctx) return _mctx; try { if (typeof document !== 'undefined') { _mctx = document.createElement('canvas').getContext('2d'); return _mctx; } } catch (e) { } return null; }
export function fontStr(L, px) { const f = FONTS[L.font] || FONTS.cond; return `${L.fi ? 'italic ' : ''}${L.fb ? 800 : 500} ${px.toFixed(1)}px ${f.f}`; }
export function textWidthM(L) { // lebar teks (m) pada tinggi huruf L.s, termasuk jarak antar huruf
  const t = L.text || ' ', em = L.s / CAPH, c = measureCtx(); let w100;
  if (c) { c.font = fontStr(L, 100); w100 = c.measureText(t).width; } else w100 = t.length * 58;
  return (w100 / 100 + (L.sp || 0) * Math.max(0, t.length - 1)) * em;
}
// ukuran kotak lapisan (m) sebelum diputar
export function layerBox(L) {
  if (L.kind === 'txt') {
    const th = L.s, tw = Math.max(textWidthM(L), th * 0.3); let w = tw, h = th; const pad = th * 0.42;
    switch (L.plate || 'none') { case 'none': break; case 'circle': case 'ring': case 'burst': { const d = Math.max(tw * 1.12, th * 1.3) + pad; w = d; h = d; break; } case 'diamond': case 'hex': { const d = Math.max(tw * 1.25, th * 1.4) + pad; w = d; h = d * (L.plate === 'hex' ? 0.9 : 1); break; } default: w = tw + pad * 2.2; h = th + pad * 1.3; }
    return { w, h: h * L.ar };
  }
  if (L.kind === 'ink' || L.kind === 'poly' || L.kind === 'img') return { w: L.s, h: L.s / (L.asp || 1) * L.ar };
  const e = EL[L.el]; return { w: L.s, h: L.s / (e ? e.asp : 1) * L.ar };
}
// target gambar: lapisan asli + salinan cermin (kiri<->kanan; di bidang atas/depan/belakang: sumbu tengah mobil)
export function layerTargets(L) {
  const P = PLANES[L.plane], t = [{ plane: L.plane, x: L.x, y: L.y, rot: L.rot, skx: L.skx, refl: null }];
  if (L.mir) {
    const txt = L.kind === 'txt', neg = txt ? -1 : 1;
    if (L.plane === 'L' || L.plane === 'R') t.push({ plane: L.plane === 'L' ? 'R' : 'L', x: P.w - L.x, y: L.y, rot: L.rot * (txt ? -1 : 1), skx: L.skx * (txt ? -1 : 1), refl: txt ? null : 'x', m: 1 });
    else if (L.plane === 'T') t.push({ plane: 'T', x: L.x, y: P.h - L.y, rot: L.rot * (txt ? -1 : 1), skx: L.skx * (txt ? -1 : 1), refl: txt ? null : 'y', m: 1 });
    else t.push({ plane: L.plane, x: P.w - L.x, y: L.y, rot: L.rot * (txt ? -1 : 1), skx: L.skx * (txt ? -1 : 1), refl: txt ? null : 'x', m: 1 });
    void neg;
  }
  return t;
}

// ---------- pengisi (gradasi dll.) ----------
function fillFor(g, L, hw, hh) {
  const c1 = L.c1, c2 = L.c2, a = (L.ga || 0) * Math.PI / 180, dx = Math.cos(a), dy = Math.sin(a), len = Math.abs(dx) * hw + Math.abs(dy) * hh || 1;
  const lin = stops => { const gr = g.createLinearGradient(-dx * len, -dy * len, dx * len, dy * len); stops.forEach(s => gr.addColorStop(s[0], s[1])); return gr; };
  switch (L.fill) {
    case 'lin': return lin([[0, c1], [1, c2]]);
    case 'rad': { const gr = g.createRadialGradient(0, 0, 0, 0, 0, Math.max(hw, hh) || 1); gr.addColorStop(0, c1); gr.addColorStop(1, c2); return gr; }
    case 'metal': return lin([[0, lighten(c1, 0.7)], [0.16, c1], [0.36, darken(c1, 0.5)], [0.5, lighten(c1, 0.6)], [0.68, c1], [0.86, darken(c1, 0.55)], [1, lighten(c1, 0.35)]]);
    case 'rain': return lin([[0, '#ff2d2d'], [0.2, '#ffb02d'], [0.4, '#f0ff2d'], [0.6, '#2dff7a'], [0.8, '#2d8cff'], [1, '#b02dff']]);
    case 'twin': return lin([[0, c1], [0.5, c1], [0.5001, c2], [1, c2]]);
    case 'fade': return lin([[0, c1], [1, rgba(c1, 0)]]);
    default: return c1;
  }
}

// ---------- jalur mini (M L Q C Z, koordinat satuan -1..1) ----------
const PCACHE = new Map();
function parseD(d) {
  let a = PCACHE.get(d); if (a) return a; a = []; const re = /([MLQCZ])|(-?\d*\.?\d+(?:e[-+]?\d+)?)/gi; let m, cur = null;
  while ((m = re.exec(d))) { if (m[1]) { cur = [m[1].toUpperCase()]; a.push(cur); } else if (cur) cur.push(parseFloat(m[2])); }
  if (PCACHE.size > 600) PCACHE.clear(); PCACHE.set(d, a); return a;
}
export function tracePath(g, d, hw, hh) {
  g.beginPath();
  for (const n of parseD(d)) switch (n[0]) {
    case 'M': g.moveTo(n[1] * hw, n[2] * hh); break; case 'L': g.lineTo(n[1] * hw, n[2] * hh); break;
    case 'Q': g.quadraticCurveTo(n[1] * hw, n[2] * hh, n[3] * hw, n[4] * hh); break;
    case 'C': g.bezierCurveTo(n[1] * hw, n[2] * hh, n[3] * hw, n[4] * hh, n[5] * hw, n[6] * hh); break;
    case 'Z': g.closePath(); break;
  }
}

// ---------- konteks gambar elemen ----------
function makeX(g, L, hw, hh, k) {
  const rnd = mulberry(L.seed || 1), f = fillFor(g, L, hw, hh), olw = (L.ow || 0) * 0.01 * k, m = Math.min(hw, hh);
  const X = { g, hw, hh, k, L, c1: L.c1, c2: L.c2, c3: L.c3, f1: f, f2: L.c2, f3: L.c3, ol: L.ol, olw, p1: L.p1, p2: L.p2, p3: L.p3, rnd, m, seed: L.seed };
  X.col = s => s === 1 ? L.c1 : s === 2 ? L.c2 : s === 3 ? L.c3 : s;
  X.style = s => s === 1 ? X.f1 : s === 2 ? X.f2 : s === 3 ? X.f3 : s;
  const fin = o => { if (X.olw > 0 && !(o && o.o === false)) { g.lineWidth = X.olw; g.strokeStyle = X.ol; g.lineJoin = 'round'; g.stroke(); } };
  X.d = (d, slot = 1, o) => { tracePath(g, d, hw, hh); g.fillStyle = X.style(slot); g.fill(o && o.ev ? 'evenodd' : 'nonzero'); fin(o); };
  X.fn = (slot, build, o) => { g.beginPath(); build(g, hw, hh); g.fillStyle = X.style(slot); g.fill(o && o.ev ? 'evenodd' : 'nonzero'); fin(o); };
  X.line = (d, w, slot = 1) => { tracePath(g, d, hw, hh); g.lineWidth = w * m; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = X.style(slot); g.stroke(); };
  X.lineFn = (build, w, slot = 1, cap = 'round') => { g.beginPath(); build(g, hw, hh); g.lineWidth = w * m; g.lineCap = cap; g.lineJoin = 'round'; g.strokeStyle = X.style(slot); g.stroke(); };
  X.rect = (x0, y0, x1, y1, slot = 1, o) => { g.beginPath(); g.rect(x0 * hw, y0 * hh, (x1 - x0) * hw, (y1 - y0) * hh); g.fillStyle = X.style(slot); g.fill(); fin(o); };
  return X;
}

// ---------- pelukis satu lapisan pada satu target ----------
const COMP = { n: 'source-over', e: 'destination-out', c: 'source-atop', a: 'lighter' };
function drawText(X, L, bw, bh) { // bw/bh = kotak sebelum regang vertikal (ar); g sudah di-scale(1, ar)
  const g = X.g, k = X.k, th = L.s * k, em = th / CAPH, plate = L.plate || 'none', hw = bw / 2, hh = bh / 2, olw = X.olw;
  const PL = { round: 'M-.88-1L.88-1Q1-1 1-.88L1 .88Q1 1 .88 1L-.88 1Q-1 1-1 .88L-1-.88Q-1-1-.88-1Z', pill: 'M-.62-1L.62-1C.84-1 1-.78 1-.5L1 .5C1 .78 .84 1 .62 1L-.62 1C-.84 1-1 .78-1 .5L-1-.5C-1-.78-.84-1-.62-1Z', slant: 'M-.85-1L1-1L.85 1L-1 1Z', shield: 'M-1-1L1-1L1 .15C1 .6 .45 .88 0 1C-.45 .88-1 .6-1 .15Z', tag: 'M-1-1L.72-1L1 0L.72 1L-1 1Z', ticket: 'M-1-1L1-1L1-.3C.78-.3 .78 .3 1 .3L1 1L-1 1L-1 .3C-.78 .3-.78-.3-1-.3Z',
    hex: 'M-.5-1L.5-1L1 0L.5 1L-.5 1L-1 0Z', diamond: 'M0-1L1 0L0 1L-1 0Z', circle: 'M1 0C1 .5523 .5523 1 0 1C-.5523 1-1 .5523-1 0C-1-.5523-.5523-1 0-1C.5523-1 1-.5523 1 0Z' };
  if (plate !== 'none') {
    let pd = PL[plate] || PL.round;
    if (plate === 'ring') pd = PL.circle;
    else if (plate === 'burst') { const n = 14, p = []; for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, r = i % 2 ? 0.8 : 1; p.push((Math.cos(a) * r).toFixed(3) + ' ' + (Math.sin(a) * r).toFixed(3)); } pd = 'M' + p.join('L') + 'Z'; }
    X.d(pd, 2);
    if (plate === 'ring' || (L.p3 || 0) > 0.5) { g.save(); g.scale(plate === 'ring' ? 0.8 : 0.86, plate === 'ring' ? 0.8 : 0.86); tracePath(g, pd, hw, hh); g.lineWidth = Math.max(1, Math.min(hw, hh) * (plate === 'ring' ? 0.1 : 0.06)); g.strokeStyle = L.c3; g.lineJoin = 'round'; g.stroke(); g.restore(); }
  }
  const txt = L.text || ' ', sp = (L.sp || 0) * em; g.font = fontStr(L, em); g.textBaseline = 'alphabetic'; g.textAlign = 'center';
  const base = th * 0.5; // garis dasar: tengah tinggi huruf besar ada di y = 0
  const put = (c, x, y) => { if (olw > 0) { g.lineWidth = olw * 2; g.strokeStyle = L.ol; g.lineJoin = 'round'; g.strokeText(c, x, y); } g.fillStyle = X.f1; g.fillText(c, x, y); };
  if (!L.arc && !sp) { put(txt, 0, base); return; }
  const chars = [...txt], ws = chars.map(c => g.measureText(c).width), total = ws.reduce((a, b) => a + b, 0) + sp * Math.max(0, chars.length - 1);
  if (!L.arc) { let x = -total / 2; g.textAlign = 'left'; chars.forEach((c, i) => { put(c, x, base); x += ws[i] + sp; }); return; }
  const ang = Math.max(0.15, Math.abs(L.arc) * Math.PI * 0.9), R = total / ang, sgn = L.arc > 0 ? 1 : -1; let acc = 0; // + = lengkung cembung ke atas (∩), - = senyum (∪)
  chars.forEach((c, i) => { const mid = (acc + ws[i] / 2) / total; acc += ws[i] + sp; const a = (mid - 0.5) * ang; g.save(); g.translate(Math.sin(a) * R, sgn * R * (1 - Math.cos(a))); g.rotate(sgn * a); put(c, 0, base); g.restore(); });
}
function drawFreehand(X, L, hw, hh) {
  const g = X.g, p = L.pts || []; if (p.length < 4) return;
  const P = []; for (let i = 0; i + 1 < p.length; i += 2) P.push([p[i] * hw, p[i + 1] * hh]);
  const path = (close) => { g.beginPath(); g.moveTo(P[0][0], P[0][1]); if (L.sm !== 0 && P.length > 2) { for (let i = 1; i < P.length - 1; i++) { const mx = (P[i][0] + P[i + 1][0]) / 2, my = (P[i][1] + P[i + 1][1]) / 2; g.quadraticCurveTo(P[i][0], P[i][1], mx, my); } g.lineTo(P[P.length - 1][0], P[P.length - 1][1]); } else for (let i = 1; i < P.length; i++) g.lineTo(P[i][0], P[i][1]); if (close) g.closePath(); };
  if (L.kind === 'poly') { path(true); g.fillStyle = X.f1; g.fill(); if (X.olw > 0) { g.lineWidth = X.olw; g.strokeStyle = X.ol; g.lineJoin = 'round'; g.stroke(); } }
  else { const w = (L.lw || 3) * 0.01 * X.k; if (X.olw > 0) { path(false); g.lineWidth = w + X.olw * 2; g.strokeStyle = X.ol; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); } path(false); g.lineWidth = w; g.strokeStyle = X.f1; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); }
}
// gambar satu lapisan ke satu persegi panjang (rc: {x,y,w,h} px) dengan skala k px/m. Dipakai atlas 3D, papan 2D, dan kolase.
export function drawLayerTarget(g, L, tg, rc, k, o) {
  const box = layerBox(L), bw = box.w * k, bh = box.h * k; if (bw < 0.5 || bh < 0.5) return;
  g.save(); g.beginPath(); g.rect(rc.x, rc.y, rc.w, rc.h); g.clip();
  g.translate(rc.x + tg.x * k, rc.y + tg.y * k); if (tg.refl === 'x') g.scale(-1, 1); else if (tg.refl === 'y') g.scale(1, -1);
  if (tg.rot) g.rotate(tg.rot * Math.PI / 180); if (tg.skx) g.transform(1, 0, Math.tan(tg.skx * Math.PI / 180), 1, 0, 0);
  if (L.kind !== 'txt' && (L.fx || L.fy)) g.scale(L.fx ? -1 : 1, L.fy ? -1 : 1);
  g.globalCompositeOperation = COMP[L.op] || 'source-over'; g.globalAlpha = L.al == null ? 1 : L.al;
  const hw = bw / 2, hh = bh / 2, X = makeX(g, L, hw, L.kind === 'txt' ? hh / (L.ar || 1) : hh, k);
  if (L.fxm && L.fxm !== 'none' && L.op !== 'e') { const bl = (L.fxs || 3) * 0.01 * k; g.shadowColor = L.fxm === 'glow' ? L.fxc : L.fxc; g.shadowBlur = bl * (L.fxm === 'glow' ? 2.2 : 1.2); g.shadowOffsetX = L.fxm === 'drop' ? bl * 0.6 : 0; g.shadowOffsetY = L.fxm === 'drop' ? bl * 0.7 : 0; }
  try {
    if (L.kind === 'txt') { g.scale(1, L.ar || 1); drawText(X, L, bw, bh / (L.ar || 1)); }
    else if (L.kind === 'ink' || L.kind === 'poly') drawFreehand(X, L, hw, hh);
    else if (L.kind === 'img') drawPhoto(X, L, hw, hh);
    else { const e = EL[L.el]; if (e) e.draw(X); }
  } catch (err) { if (o && o.onError) o.onError(err, L); }
  g.restore();
}
// gambar semua lapisan yang jatuh di satu bidang ke persegi panjangnya
export function paintPlane(g, plane, layers, rc, k, o) {
  for (const L of layers) { if (!L.vis) continue; for (const tg of layerTargets(L)) if (tg.plane === plane) drawLayerTarget(g, L, tg, rc, k, o); }
}
export function paintAtlas(g, lay, layers, o) {
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, lay.W, lay.H); g.restore();
  for (const p of PLANE_IDS) paintPlane(g, p, layers, lay.rect[p], lay.k, o);
}
// tanda tangan ringan: berubah kalau lapisan berubah (untuk melewatkan pengecatan ulang yang tak perlu)
export function signature(layers) { return JSON.stringify(layers); }

// hit test: titik (m, koordinat bidang) -> lapisan paling atas di bidang itu (hanya lapisan asli, bukan salinan cermin)
export function pointInLayer(L, px, py) {
  const b = layerBox(L), a = -(L.rot || 0) * Math.PI / 180, dx = px - L.x, dy = py - L.y, c = Math.cos(a), s = Math.sin(a), lx = dx * c - dy * s, ly = dx * s + dy * c;
  const pad = 0.025; return Math.abs(lx) <= b.w / 2 + pad && Math.abs(ly) <= b.h / 2 + pad;
}
export function pickLayer(layers, plane, px, py) {
  for (let i = layers.length - 1; i >= 0; i--) { const L = layers[i]; if (L.vis && !L.lock && L.plane === plane && pointInLayer(L, px, py)) return L; }
  return null;
}
export { EL, ELEMENTS };
