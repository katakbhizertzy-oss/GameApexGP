// v34 Livery Studio — TEMPLATE: susunan lapisan buatan tangan sebagai titik awal. Semuanya tetap lapisan biasa yang bisa digeser, diwarnai, dihapus.
import { defaultLivery, layerFromElement, newLayer } from './livery-core.js?v=94';
import { MORE, TPL_CATS } from './livery-tpl2.js?v=94';
import { MORE3 } from './livery-tpl3.js?v=94';
const E = (id, plane, x, y, s, o) => ({ t: 'el', id, plane, x, y, s, o: o || {} });
const T = (text, plane, x, y, s, o) => ({ t: 'txt', text, plane, x, y, s, o: o || {} });
export const TEMPLATES = [
  { id: 'blank', name: 'Kosong', desc: 'Mulai dari nol', paint: { mode: 'off' }, layers: [] },
  { id: 'classic', name: 'Garis Balap Klasik', desc: 'Merah gloss, dua garis putih memanjang, nomor di hidung', paint: { mode: 'full', c1: '#c8102e', finish: 'gloss' }, layers: [
    E('st.dbl', 'T', 3.2, 1.2, 6.0, { ar: .2, c1: '#ffffff' }), E('st.dbl', 'F', 1.2, .55, 1.0, { ar: .9, c1: '#ffffff' }), E('st.bar', 'B', 1.2, .55, 2.0, { ar: .12, c1: '#ffffff' }),
    E('st.pin', 'L', 4.0, 1.02, 3.2, { ar: .6, c1: '#ffffff', c2: '#111111', mir: true }),
    T('7', 'L', 1.9, 1.0, .3, { plate: 'circle', c1: '#111111', c2: '#ffffff', font: 'heavy', mir: true })] },
  { id: 'chequer', name: 'Catur Hitam', desc: 'Hitam satin dengan pita catur di sidepod & sayap', paint: { mode: 'full', c1: '#141414', finish: 'satin' }, layers: [
    E('st.check', 'L', 4.1, 1.05, 3.3, { ar: .8, c1: '#ffffff', c2: '#141414', mir: true }), E('st.check', 'T', 1.7, 1.2, 2.2, { ar: 1.3, c1: '#ffffff', c2: '#141414', rot: 0 }),
    E('st.check', 'B', 1.2, .56, 2.1, { ar: .8, c1: '#ffffff', c2: '#141414' }), E('st.slash2', 'L', 2.2, 1.14, 1.0, { c1: '#e10600', mir: true }),
    T('44', 'T', 4.8, .66, .26, { plate: 'round', c1: '#ffffff', c2: '#e10600', font: 'cond', fi: true, mir: true })] },
  { id: 'neon', name: 'Neon Malam', desc: 'Ungu pearl berkilau, goresan neon bercahaya', paint: { mode: 'full', c1: '#2a0a5e', c2: '#00a6ff', finish: 'pearl' }, layers: [
    E('st.swoosh', 'L', 4.0, 1.0, 3.8, { ar: 1.1, c1: '#00f0ff', c2: '#ff2bd6', fill: 'lin', fxm: 'glow', fxc: '#00f0ff', fxs: 6, mir: true }), E('st.blade', 'L', 3.7, 1.14, 2.6, { ar: .45, c1: '#ff2bd6', fxm: 'glow', fxc: '#ff2bd6', fxs: 6, mir: true }),
    E('st.pin', 'T', 3.2, 1.2, 6.0, { ar: .5, c1: '#00f0ff', c2: '#ff2bd6', fxm: 'glow', fxc: '#00f0ff', fxs: 5 }), E('fx.spark', 'L', 2.0, 1.0, .35, { c1: '#ffffff', fxm: 'glow', fxc: '#00f0ff', fxs: 8, mir: true }),
    T('NOVA', 'L', 4.8, .66, .16, { font: 'cond', fi: true, c1: '#ffffff', fxm: 'glow', fxc: '#00f0ff', fxs: 5, sp: .15, mir: true })] },
  { id: 'hotrod', name: 'Hot Rod', desc: 'Hitam mengilap dengan lidah api di kedua sisi', paint: { mode: 'full', c1: '#0b0b0b', finish: 'gloss' }, layers: [
    E('fx.flames', 'L', 3.7, 1.12, .4, { rot: 90, ar: 5, mir: true, p1: 5, p2: .2, seed: 4 }), E('fx.fireedge', 'F', 1.2, 1.38, 1.6, { ar: .5, p1: 8 }), E('st.pin', 'T', 3.2, 1.2, 6.0, { ar: .35, c1: '#ff7a00', c2: '#ffd23c' }),
    T('666', 'T', 1.6, 1.2, .3, { font: 'heavy', c1: '#ff7a00', ow: 1.4, ol: '#000000', fxm: 'glow', fxc: '#ff4d00', fxs: 5 })] },
  { id: 'camo', name: 'Kamuflase Hijau', desc: 'Hijau doff dengan bercak kamuflase', paint: { mode: 'full', c1: '#4b5320', finish: 'doff' }, layers: [
    E('pt.camo', 'L', 4.0, 1.07, 2.9, { ar: .35, c1: '#4b5320', c2: '#2b3319', c3: '#9a8a52', p1: 18, seed: 12, mir: true }), E('pt.camo', 'T', 1.8, 1.2, 1.8, { ar: .5, c1: '#4b5320', c2: '#2b3319', c3: '#9a8a52', p1: 14, seed: 5 }),
    E('sh.star5', 'L', 2.0, 1.02, .28, { c1: '#e8e4cf', mir: true }), T('ALFA 3', 'L', 4.9, .67, .13, { font: 'mono', c1: '#e8e4cf', sp: .08, mir: true })] },
  { id: 'sunrise', name: 'Matahari Terbit', desc: 'Putih gloss, lingkaran merah dan sinar', paint: { mode: 'full', c1: '#f5f5f5', finish: 'gloss' }, layers: [
    E('fx.rays', 'L', 4.1, 1.0, 1.7, { c1: '#e10600', p1: 18, mir: true, ar: .6 }), E('sh.circle', 'L', 4.1, 1.0, .75, { c1: '#e10600', c2: '#ffffff', mir: true, fill: 'rad', ow: 1, ol: '#ffffff' }),
    E('st.pin', 'T', 3.2, 1.2, 6.0, { ar: .4, c1: '#e10600', c2: '#ffcf3c' }), E('sh.circle', 'F', 1.2, 1.0, .5, { c1: '#e10600' }), E('sh.circle', 'B', 1.2, .56, .35, { c1: '#e10600' })] },
  { id: 'shark', name: 'Hiu Predator', desc: 'Biru metalik, gigi hiu di hidung, mata garang', paint: { mode: 'full', c1: '#0a3c78', finish: 'metalik' }, layers: [
    E('st.fin', 'L', 4.0, 1.18, 4.6, { c1: '#e9f2fb', ar: .55, mir: true }), E('ic.teeth', 'F', 1.2, 1.2, 1.0, { c1: '#ffffff', c2: '#c0182c', ar: 1.2, p1: 7 }), E('ic.angry', 'L', 1.5, 1.05, .6, { c1: '#ffffff', c2: '#111111', mir: true, ar: .9 }),
    E('ic.teeth', 'L', 1.5, 1.2, .9, { c1: '#ffffff', c2: '#c0182c', mir: true, ar: .6, p1: 6 }), E('st.blade', 'T', 4.6, 1.2, 2.0, { c1: '#ffffff', ar: .3 })] },
  { id: 'gold', name: 'Karbon Emas', desc: 'Hitam doff, serat karbon dan pinstripe emas', paint: { mode: 'full', c1: '#101010', finish: 'doff' }, layers: [
    E('pt.carbon', 'T', 1.7, 1.2, 1.9, { ar: .55, c1: '#2b2b2b', c2: '#0f0f0f', p1: 24 }), E('st.pin', 'L', 4.0, 1.0, 3.6, { c1: '#d4af37', c2: '#d4af37', ar: .6, mir: true }), E('st.pin', 'T', 3.2, 1.2, 6.0, { ar: .45, c1: '#d4af37', c2: '#d4af37' }),
    E('ic.wings', 'F', 1.2, .72, 1.0, { c1: '#d4af37', fill: 'metal' }), E('ic.crown', 'L', 2.0, 1.05, .3, { mir: true, c1: '#d4af37', c2: '#d4af37', c3: '#e10600' })] },
  { id: 'merahputih', name: 'Merah Putih', desc: 'Merah gloss, pita putih bawah, bendera di sirip', paint: { mode: 'full', c1: '#e70011', finish: 'gloss' }, layers: [
    E('st.bar', 'L', 4.0, 1.29, 3.4, { c1: '#ffffff', ar: .16, mir: true }), E('fl.id', 'L', 4.6, .66, .34, { mir: true }), T('INDONESIA', 'L', 3.7, 1.04, .15, { font: 'cond', fi: true, c1: '#ffffff', sp: .1, mir: true }),
    E('st.bar', 'T', 3.2, 1.2, 6.0, { c1: '#ffffff', ar: .18 }), E('st.bar', 'F', 1.2, 1.35, 1.5, { c1: '#ffffff', ar: .1 })] }
];
// bangun livery penuh dari template
export function buildTemplate(tpl, base) {
  const L = defaultLivery(); if (base && base.paint) { L.paint.c1 = base.paint.c1; L.paint.c2 = base.paint.c2; }
  Object.assign(L.paint, tpl.paint || {}); L.name = tpl.name;
  for (const s of tpl.layers) { let l; if (s.t === 'poly' || s.t === 'ink') { l = newLayer(L, Object.assign({ kind: s.t, plane: s.plane, x: s.x, y: s.y, s: s.w, asp: s.w / s.h, ar: 1, pts: s.pts.flat(), lw: s.lw || 3, sm: s.t === 'ink' ? 1 : 0, name: s.name || (s.t === 'poly' ? 'Bentuk' : 'Coretan') }, s.o)); if (l) L.layers.push(l); continue; } if (s.t === 'el') l = layerFromElement(L, s.id, s.plane, Object.assign({ x: s.x, y: s.y, s: s.s }, s.o)); else l = newLayer(L, Object.assign({ kind: 'txt', text: s.text, plane: s.plane, x: s.x, y: s.y, s: s.s, font: 'cond', fb: true, fi: false, sp: 0, arc: 0, plate: 'none', name: s.text }, s.o)); if (l) { if (s.t === 'txt') l.name = s.text; L.layers.push(l); } }
  return L;
}

// semua template: 10 bawaan (kategori 'dasar') + 100+ koleksi baru (livery-tpl2.js)
export const ALL_TEMPLATES = TEMPLATES.map(x => Object.assign({ cat: 'dasar' }, x)).concat(MORE, MORE3);
export { TPL_CATS };
// profil siluet samping mobil (m, koordinat bidang kiri) untuk thumbnail
export const SIL_L = [0.44,1.39,0.53,1.34,0.62,1.21,0.71,1.21,0.79,1.2,0.89,1.16,0.97,1.14,1.06,1.1,1.15,1.06,1.24,1.03,1.33,1.01,1.41,0.96,1.51,0.66,1.59,0.66,1.69,0.88,1.77,0.86,1.86,0.85,1.95,0.84,2.04,0.84,2.13,0.84,2.21,0.84,2.31,0.83,2.39,0.78,2.49,0.71,2.57,0.66,2.66,0.64,2.75,0.63,2.84,0.64,2.93,0.65,3.01,0.67,3.11,0.69,3.19,0.7,3.28,0.71,3.37,0.7,3.46,0.39,3.55,0.4,3.64,0.49,3.73,0.48,3.81,0.48,3.9,0.48,3.99,0.48,4.08,0.48,4.17,0.48,4.26,0.49,4.35,0.49,4.44,0.49,4.52,0.49,4.61,0.52,4.7,0.55,4.79,0.58,4.88,0.61,4.97,0.64,5.06,0.66,5.14,0.69,5.24,0.88,5.32,0.68,5.41,0.51,5.5,0.51,5.59,0.51,5.68,0.51,5.76,0.54,5.86,0.54,5.94,0.54,5.94,0.66,5.86,1.11,5.76,1.14,5.68,1.14,5.59,1.14,5.5,1.36,5.41,1.44,5.32,1.49,5.24,1.5,5.14,1.49,5.06,1.45,4.97,1.36,4.88,1.33,4.79,1.34,4.7,1.34,4.61,1.34,4.52,1.34,4.44,1.35,4.35,1.35,4.26,1.36,4.17,1.36,4.08,1.36,3.99,1.36,3.9,1.36,3.81,1.36,3.73,1.37,3.64,1.37,3.55,1.37,3.46,1.38,3.37,1.38,3.28,1.39,3.19,1.39,3.11,1.39,3.01,1.39,2.93,1.39,2.84,1.39,2.75,1.39,2.66,1.39,2.57,1.39,2.49,1.39,2.39,1.39,2.31,1.39,2.21,1.39,2.13,1.39,2.04,1.36,1.95,1.28,1.86,1.4,1.77,1.47,1.69,1.49,1.59,1.5,1.51,1.47,1.41,1.41,1.33,1.26,1.24,1.29,1.15,1.39,1.06,1.39,0.97,1.39,0.89,1.39,0.79,1.39,0.71,1.39,0.62,1.39,0.53,1.39,0.44,1.39];
