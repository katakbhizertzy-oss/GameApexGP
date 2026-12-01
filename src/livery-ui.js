// v34 LIVERY STUDIO — antarmuka: panel tab (Cat, Template, Stiker, Teks, Pena, Layer, Atur, Simpan), papan desain 2D (geser/skala/putar/pena/poligon)
// dan pratinjau 3D langsung. Semua perubahan -> undo/redo, tersimpan otomatis per mobil di localStorage ('apex-livery34').
import * as C from './livery-core.js?v=94';
import { ELEMENTS, CATS, EL } from './livery-lib.js?v=94';
import { ALL_TEMPLATES, TPL_CATS, SIL_L, buildTemplate } from './livery-tpl.js?v=94';
import { rasterBlueprint, tintBlueprint } from './livery-bp.js?v=94';
import { collectMeshes } from './livery3d.js?v=94';
import * as W from './livery-wrap.js?v=2'; // livery sendiri (gambar UV penuh) — @Zakhwaz

const KEY = 'apex-livery34';
let store = { cars: {}, slots: {} }; try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); if (s && s.cars) store = { cars: s.cars || {}, slots: s.slots || {} }; } catch (e) { }
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { } };
// foto pengguna: disimpan terpisah (dataURL kecil, maks 512 px) agar livery tetap ringan; id 'imN'
const IKEY = 'apex-livery34-img'; let imgs = {}; try { const o = JSON.parse(localStorage.getItem(IKEY) || '{}'); if (o && typeof o === 'object') imgs = o; } catch (e) { }
let imgSeq = Object.keys(imgs).reduce((m, k) => Math.max(m, +k.slice(2) || 0), 0); Object.keys(imgs).forEach(k => { if (!/^im\d+$/.test(k) || typeof imgs[k] !== 'string' || !imgs[k].startsWith('data:image/')) delete imgs[k]; else C.registerImage(k, imgs[k]); });
const persistImgs = () => { try { localStorage.setItem(IKEY, JSON.stringify(imgs)); return true; } catch (e) { return false; } };
const MAX_IMGS = 16;
let _active = null; // { carId, L } saat studio terbuka
// livery yang harus dipakai pada mobil id (null = pakai asli)
export function liveryForCar(id) {
  let L = null; if (_active && _active.carId === id) L = _active.L; else { const s = store.cars[id]; if (s) { const x = C.sanitize(s); L = C.isBlank(x) ? null : x; } }
  const w = W.activeWrap(id); if (!w) return L;
  L = L ? JSON.parse(JSON.stringify(L)) : C.defaultLivery(); L.paint.mode = 'off'; L.paint.finish = 'asli'; L.wrap = { id: w.id, t: w.t | 0 }; return L; // livery unggahan aktif: cat dasar dimatikan, stiker tetap di atasnya
}
export function hasLivery(id) { if (W.activeWrap(id)) return true; const s = store.cars[id]; return !!s && !C.isBlank(C.sanitize(s)); }
export const attachWrapTo = (vis, id) => W.attachWrap(vis, id); // dipanggil main.js setelah visual pratinjau/balapan dibuat

const PALETTE = ['#ffffff', '#d9dde2', '#8a929b', '#3a3f46', '#111111', '#e10600', '#ff3b30', '#ff7a00', '#ffb300', '#ffd800', '#c6e600', '#2ecc40', '#00a86b', '#00d2be', '#00e5ff', '#1e90ff', '#0a3c9e', '#0b1f66', '#6a35ff', '#b13cff', '#ff2bd6', '#ff6fa8', '#7a4b2a', '#d4af37', '#c0c6cc', '#4b5320', '#e8e4cf', '#ff4d00'];
const PLN = { L: 'Kiri', R: 'Kanan', T: 'Atas', F: 'Depan', B: 'Belakang' };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clampN = (v, a, b) => Math.min(b, Math.max(a, v));

export function createLiveryStudio(ctx) {
  const $ = ctx.$, root = $('s-livery'); let S = null, built = false;
  const q = () => ctx.quality ? ctx.quality() : 1;
  const el = {};
  // ---------- kerangka DOM ----------
  function build() {
    if (built) return; built = true;
    root.innerHTML = `<div class="lvwrap">
 <div class="lvtop"><div class="btn sm2 ghost" id="lvBack">‹ Garasi</div><div class="lvtitle"><div class="cname">Livery Studio</div><div class="sub" id="lvSub"></div></div>
  <div class="lvtools"><div class="btn sm2 ghost" id="lvUndo">↶</div><div class="btn sm2 ghost" id="lvRedo">↷</div><div class="btn sm2 ghost" id="lvMode">Papan 2D</div></div></div>
 <canvas id="lvBoard" class="lvboard hide"></canvas>
 <div class="lvbar" id="lvBar"><div class="lvplanes" id="lvPlanes"></div><div class="lvbtools hide" id="lvBTools"><div class="chip on" data-tool="sel">✥ Pilih</div><div class="chip" data-tool="pen">✎ Pena</div><div class="chip" data-tool="poly">⬠ Poligon</div><div class="chip" data-z="-1">－</div><div class="chip" data-z="1">＋</div><div class="chip" data-z="0">Pas</div></div></div>
 <div class="lvpanel" id="lvPanel"><div class="lvtabs" id="lvTabs"></div><div class="lvbody scroll" id="lvBody"></div>
  <div class="lvpal hide" id="lvPal"><div class="lvpalh"><span id="lvPalT">Warna</span><span class="lvx" id="lvPalX">✕</span></div><div class="lvpalg" id="lvPalG"></div><label class="lvnative">Warna bebas…<input type="color" id="lvNative" value="#ff0000"></label></div></div>
 <div class="lvmsg hide" id="lvMsg"></div><input type="file" id="lvFile" accept="image/*" class="hide"><input type="file" id="lvWrapFile" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp" class="hide"></div>`;
    ['lvBack', 'lvSub', 'lvUndo', 'lvRedo', 'lvMode', 'lvBoard', 'lvPlanes', 'lvBTools', 'lvPanel', 'lvTabs', 'lvBody', 'lvPal', 'lvPalT', 'lvPalX', 'lvPalG', 'lvNative', 'lvMsg', 'lvBar'].forEach(k => { el[k] = $(k); });
    el.lvTabs.innerHTML = TABS.map(t => `<div class="chip lvtab" data-tab="${t[0]}">${t[1]}</div>`).join('');
    el.lvPalG.innerHTML = PALETTE.map(c => `<i data-c="${c}" style="background:${c}"></i>`).join('');
    bind(); $('lvFile').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (f) loadPhoto(f); }); $('lvWrapFile').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) onWrapFile(f); });
  }
  const TABS = [['cat', 'Cat'], ['tpl', 'Template'], ['add', 'Stiker'], ['txt', 'Teks'], ['pen', 'Pena'], ['lay', 'Layer'], ['set', 'Atur'], ['save', 'Simpan']];

  // ---------- keadaan ----------
  const sel = () => S && S.L.layers.find(l => l.id === S.sel) || null;
  const snap = () => JSON.stringify(S.L);
  function push() { S.undo.push(snap()); if (S.undo.length > 70) S.undo.shift(); S.redo.length = 0; updUR(); }
  let lastKey = '', lastT = 0;
  function mutate(fn, key) { const now = performance.now(); if (!(key && key === lastKey && now - lastT < 900)) push(); lastKey = key || ''; lastT = now; fn(); commit(); }
  let saveT = 0, ctlOK = false;
  const effL = L => { const w = W.activeWrap(S.carId); if (!w) return L; const x = JSON.parse(JSON.stringify(L)); x.paint.mode = 'off'; x.paint.finish = 'asli'; return x; };
  function apply3D() { const v = ctx.getPvVis(); const c = v && v.livery; if (c) { c.update(effL(S.L)); S.ctl = c; ctlOK = true; } else ctlOK = false; }
  function commit(noBoard) { _active.L = S.L; apply3D(); if (!noBoard) drawBoard(); clearTimeout(saveT); saveT = setTimeout(() => { store.cars[S.carId] = JSON.parse(JSON.stringify(S.L)); persist(); }, 350); }
  function updUR() { if (!el.lvUndo) return; el.lvUndo.style.opacity = S && S.undo.length ? 1 : .35; el.lvRedo.style.opacity = S && S.redo.length ? 1 : .35; }
  function undo() { if (!S || !S.undo.length) return; S.redo.push(snap()); S.L = C.sanitize(JSON.parse(S.undo.pop())); fixSel(); commit(); renderTab(); updUR(); }
  function redo() { if (!S || !S.redo.length) return; S.undo.push(snap()); S.L = C.sanitize(JSON.parse(S.redo.pop())); fixSel(); commit(); renderTab(); updUR(); }
  function fixSel() { if (S.sel && !S.L.layers.some(l => l.id === S.sel)) S.sel = null; }
  const say = (t, ms = 1800) => { if (ctx.toast) ctx.toast(t, ms / 1000); };

  // ---------- buka / tutup ----------
  async function open() {
    build(); const id = ctx.getCarId(); const meta = ctx.getCarMeta(id) || { name: id, color: '#c0c0c0' };
    let L; try { L = store.cars[id] ? C.sanitize(store.cars[id]) : C.defaultLivery(); } catch (e) { L = C.defaultLivery(); }
    S = { carId: id, meta, L, sel: null, tab: 'cat', mode: '3d', plane: 'L', tool: 'sel', cat: 'garis', undo: [], redo: [], active: null, pen: { c: '#ffffff', w: 3, op: 'n', sm: 1 }, poly: [], view: { z: 100, ox: 0, oy: 0 }, bp: null, bpBusy: false, ctl: null };
    _active = { carId: id, L }; if (!S.offImg) S.offImg = C.onImage(() => { if (S) { drawBoard(); if (S.ctl) S.ctl.schedule(true); } }); el.lvSub.textContent = meta.name + ' · ' + meta.year; ctx.enter(); setMode('3d'); ctx.rebuildPreview(); apply3D(); renderPlanes(); renderTab(); updUR(); snapCam(S.plane, true);
    if (!ctlOK) say('Pratinjau 3D belum siap, coba lagi sebentar', 2500);
  }
  function close() { if (!S) return; S.offImg && S.offImg(); clearTimeout(saveT); store.cars[S.carId] = JSON.parse(JSON.stringify(S.L)); persist(); _active = null; const id = S.carId; S = null; ctx.leave(id); }

  // ---------- kamera pratinjau ----------
  function snapCam(p, soft) {
    const gv = ctx.gv, psi = ctx.getPsi(), PI = Math.PI;
    const set = { L: [psi + PI / 2, 0.12, 8.6], R: [psi - PI / 2, 0.12, 8.6], F: [psi, 0.1, 6.4], B: [psi + PI, 0.1, 6.4], T: [gv.yaw, 1.38, 9.2] }[p]; if (!set) return;
    if (p === 'T') set[0] = psi + PI / 2 * 0 + PI; // atas: depan mobil ke arah kanan layar tidak diwajibkan; cukup dari belakang
    let a = set[0]; const d = ((a - gv.yaw + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; gv.yaw += d; gv.pitch = set[1]; gv.dist = set[2]; gv.vel = 0; gv.idle = 0;
  }
  function viewOffset() { if (!S) return; const w = innerWidth, h = innerHeight, cam = ctx.getCam(); if (S.mode === 'board') { cam.clearViewOffset && cam.clearViewOffset(); return; } const pr = el.lvPanel.getBoundingClientRect(); if (innerWidth / innerHeight >= 1) cam.setViewOffset(w, h, pr.width * 0.5, 0, w, h); else cam.setViewOffset(w, h, 0, pr.height * 0.5, w, h); }
  addEventListener('resize', () => { if (S) { viewOffset(); sizeBoard(); drawBoard(); } });

  // ---------- mode 3D / papan ----------
  function setMode(m) {
    S.mode = m; el.lvBoard.classList.toggle('hide', m !== 'board'); el.lvBTools.classList.toggle('hide', m !== 'board'); el.lvMode.textContent = m === 'board' ? 'Lihat 3D' : 'Papan 2D'; root.classList.toggle('lvb', m === 'board'); ctx.setBoardMode && ctx.setBoardMode(m === 'board');
    if (m === 'board') { sizeBoard(); fitView(); drawBoard(); ensureBP(); } viewOffset(); renderPlanes();
  }
  async function ensureBP() {
    if (S.bp || S.bpBusy) return; const v = ctx.getPvVis(); if (!v) return; S.bpBusy = true; showMsg('Menyiapkan papan desain…');
    try { const meshes = collectMeshes(v.model); const sid = S.carId; const bp = await rasterBlueprint(meshes, 90, async () => { await new Promise(r => setTimeout(r, 0)); }); if (S && S.carId === sid) { S.bp = bp; S.bpCan = {}; tintAll(); } } catch (e) { console.warn('papan:', e); }
    S && (S.bpBusy = false); showMsg(''); if (S) drawBoard();
  }
  function tintAll() { if (!S || !S.bp) return; const p = S.L.paint, hex = p.mode === 'off' ? (S.meta.color || '#c0c0c0') : p.c1, rgb = C.hexRGB(hex); for (const id of C.PLANE_IDS) { const B = S.bp[id], cv = S.bpCan[id] || (S.bpCan[id] = document.createElement('canvas')); cv.width = B.w; cv.height = B.h; const d = C.PLANES[id] && tintBlueprint(B, rgb); cv.getContext('2d').putImageData(new ImageData(d, B.w, B.h), 0, 0); } drawBoard(); }
  function showMsg(t) { el.lvMsg.textContent = t; el.lvMsg.classList.toggle('hide', !t); }

  // ---------- papan 2D ----------
  let bctx = null, bw = 0, bh = 0, dpr = 1;
  function sizeBoard() { if (!S || S.mode !== 'board') return; const r = el.lvBoard.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); bw = Math.max(50, r.width); bh = Math.max(50, r.height); el.lvBoard.width = Math.round(bw * dpr); el.lvBoard.height = Math.round(bh * dpr); bctx = el.lvBoard.getContext('2d'); }
  function fitView() { const P = C.PLANES[S.plane], z = Math.min((bw - 24) / P.w, (bh - 24) / P.h); S.view.z = z; S.view.ox = (bw - P.w * z) / 2; S.view.oy = (bh - P.h * z) / 2; }
  const toScr = (x, y) => [S.view.ox + x * S.view.z, S.view.oy + y * S.view.z], toM = (px, py) => [(px - S.view.ox) / S.view.z, (py - S.view.oy) / S.view.z];
  function drawBoard() {
    if (!S || S.mode !== 'board' || !bctx) return; const g = bctx, V = S.view, P = C.PLANES[S.plane]; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, bw, bh); g.fillStyle = '#0c0e12'; g.fillRect(0, 0, bw, bh);
    const x0 = V.ox, y0 = V.oy, W = P.w * V.z, H = P.h * V.z; g.fillStyle = '#171b22'; g.fillRect(x0, y0, W, H);
    const can = S.bpCan && S.bpCan[S.plane]; if (can) { g.imageSmoothingEnabled = true; g.drawImage(can, x0, y0, W, H); }
    g.save(); g.beginPath(); g.rect(x0, y0, W, H); g.clip(); g.lineWidth = 1; g.font = '10px sans-serif'; g.fillStyle = 'rgba(255,255,255,.35)';
    const step = V.z > 120 ? 0.25 : 0.5; for (let m = 0; m <= P.w + 1e-6; m += step) { const x = x0 + m * V.z; g.strokeStyle = Math.abs(m % 1) < 1e-6 ? 'rgba(120,160,255,.28)' : 'rgba(120,160,255,.12)'; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y0 + H); g.stroke(); if (Math.abs(m % 1) < 1e-6) g.fillText(m.toFixed(0) + 'm', x + 2, y0 + 10); }
    for (let m = 0; m <= P.h + 1e-6; m += step) { const y = y0 + m * V.z; g.strokeStyle = Math.abs(m % 1) < 1e-6 ? 'rgba(120,160,255,.28)' : 'rgba(120,160,255,.12)'; g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + W, y); g.stroke(); }
    g.restore();
    // lapisan (sama persis dengan atlas 3D)
    C.paintPlane(g, S.plane, S.L.layers, { x: x0, y: y0, w: W, h: H }, V.z, {});
    g.save(); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1; g.strokeRect(x0 + .5, y0 + .5, W, H); g.restore();
    // arah depan mobil
    g.fillStyle = 'rgba(255,255,255,.55)'; g.font = '700 11px sans-serif'; const fl = S.plane === 'L' ? 'DEPAN ◀' : S.plane === 'R' || S.plane === 'T' ? 'DEPAN ▶' : S.plane === 'F' ? 'MUKA DEPAN' : 'BELAKANG'; g.fillText(fl, x0 + 6, y0 + H - 6);
    const l = sel(); if (l && l.plane === S.plane && l.vis) drawHandles(g, l);
    if (S.stroke && S.stroke.length > 1) { g.save(); g.strokeStyle = S.pen.op === 'e' ? '#ff5555' : S.pen.c; g.lineWidth = Math.max(1, S.pen.w * 0.01 * V.z); g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); S.stroke.forEach((p, i) => { const s = toScr(p[0], p[1]); i ? g.lineTo(s[0], s[1]) : g.moveTo(s[0], s[1]); }); g.stroke(); g.restore(); }
    if (S.poly.length) { g.save(); g.strokeStyle = '#ffd23c'; g.fillStyle = 'rgba(255,210,60,.18)'; g.lineWidth = 2; g.beginPath(); S.poly.forEach((p, i) => { const s = toScr(p[0], p[1]); i ? g.lineTo(s[0], s[1]) : g.moveTo(s[0], s[1]); }); g.stroke(); if (S.poly.length > 2) { g.closePath(); g.fill(); } S.poly.forEach(p => { const s = toScr(p[0], p[1]); g.beginPath(); g.arc(s[0], s[1], 5, 0, 7); g.fillStyle = '#ffd23c'; g.fill(); }); g.restore(); }
  }
  function handleGeom(l) { const b = C.layerBox(l), a = (l.rot || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), Z = S.view.z, ctr = toScr(l.x, l.y), loc = (x, y) => [ctr[0] + (x * c - y * s) * Z, ctr[1] + (x * s + y * c) * Z]; return { ctr, hw: b.w / 2, hh: b.h / 2, corners: [loc(-b.w / 2, -b.h / 2), loc(b.w / 2, -b.h / 2), loc(b.w / 2, b.h / 2), loc(-b.w / 2, b.h / 2)], rot: loc(0, -b.h / 2 - 34 / Z), top: loc(0, -b.h / 2), scale: loc(b.w / 2, b.h / 2) }; }
  function drawHandles(g, l) { const h = handleGeom(l); g.save(); g.strokeStyle = '#4aa8ff'; g.lineWidth = 1.5; g.setLineDash([5, 4]); g.beginPath(); h.corners.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.stroke(); g.setLineDash([]); g.beginPath(); g.moveTo(h.top[0], h.top[1]); g.lineTo(h.rot[0], h.rot[1]); g.stroke(); g.fillStyle = '#4aa8ff'; g.beginPath(); g.arc(h.rot[0], h.rot[1], 9, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(h.scale[0] - 8, h.scale[1] - 8, 16, 16); g.strokeStyle = '#4aa8ff'; g.strokeRect(h.scale[0] - 8, h.scale[1] - 8, 16, 16); g.restore(); }

  // gestur papan
  const ptrs = new Map(); let drag = null, pinch = null, moved = 0;
  function bpt(e) { const r = el.lvBoard.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function bind() {
    const B = el.lvBoard; B.style.touchAction = 'none';
    B.addEventListener('pointerdown', e => {
      if (!S) return; B.setPointerCapture(e.pointerId); const p = bpt(e); ptrs.set(e.pointerId, p); moved = 0;
      if (ptrs.size === 2) { drag = null; S.stroke = null; const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, z: S.view.z, c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], ox: S.view.ox, oy: S.view.oy }; return; }
      if (S.tool === 'pen') { S.stroke = [toM(p[0], p[1])]; return; }
      if (S.tool === 'poly') { drag = { kind: 'pan', p0: p, ox: S.view.ox, oy: S.view.oy, tap: true }; return; }
      const l = sel(); if (l && l.plane === S.plane && !l.lock) { const h = handleGeom(l); if (Math.hypot(p[0] - h.scale[0], p[1] - h.scale[1]) < 20) { push(); drag = { kind: 'scale', l, d0: Math.hypot(p[0] - h.ctr[0], p[1] - h.ctr[1]) || 1, s0: l.s }; return; } if (Math.hypot(p[0] - h.rot[0], p[1] - h.rot[1]) < 20) { push(); drag = { kind: 'rot', l }; return; } }
      const m = toM(p[0], p[1]), hit = C.pickLayer(S.L.layers, S.plane, m[0], m[1]);
      if (hit) { S.sel = hit.id; push(); drag = { kind: 'move', l: hit, dx: hit.x - m[0], dy: hit.y - m[1] }; renderTab(); drawBoard(); }
      else { drag = { kind: 'pan', p0: p, ox: S.view.ox, oy: S.view.oy, tap: true }; }
    });
    B.addEventListener('pointermove', e => {
      if (!S || !ptrs.has(e.pointerId)) return; const p = bpt(e), prev = ptrs.get(e.pointerId); ptrs.set(e.pointerId, p); moved += Math.abs(p[0] - prev[0]) + Math.abs(p[1] - prev[1]);
      if (ptrs.size >= 2 && pinch) { const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], z = clampN(pinch.z * d / pinch.d, 20, 900), k = z / pinch.z; S.view.z = z; S.view.ox = c[0] - (pinch.c[0] - pinch.ox) * k; S.view.oy = c[1] - (pinch.c[1] - pinch.oy) * k; drawBoard(); return; }
      if (S.stroke) { const m = toM(p[0], p[1]), l = S.stroke[S.stroke.length - 1]; if (Math.hypot(m[0] - l[0], m[1] - l[1]) > 0.008) { S.stroke.push(m); drawBoard(); } return; }
      if (!drag) return;
      if (drag.kind === 'pan') { S.view.ox = drag.ox + p[0] - drag.p0[0]; S.view.oy = drag.oy + p[1] - drag.p0[1]; drawBoard(); }
      else if (drag.kind === 'move') { const m = toM(p[0], p[1]); drag.l.x = +(m[0] + drag.dx).toFixed(4); drag.l.y = +(m[1] + drag.dy).toFixed(4); commit(); }
      else if (drag.kind === 'scale') { const h = handleGeom(drag.l), d = Math.hypot(p[0] - h.ctr[0], p[1] - h.ctr[1]); drag.l.s = clampN(drag.s0 * d / drag.d0, 0.03, 8); commit(); }
      else if (drag.kind === 'rot') { const c = toScr(drag.l.x, drag.l.y); let a = Math.atan2(p[1] - c[1], p[0] - c[0]) * 180 / Math.PI + 90; if (a > 180) a -= 360; const sn = Math.round(a / 15) * 15; if (Math.abs(a - sn) < 4) a = sn; drag.l.rot = +a.toFixed(1); commit(); }
    });
    const up = e => {
      if (!S) return; const was = ptrs.has(e.pointerId), p = ptrs.get(e.pointerId); ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
      if (!was) return;
      if (S.stroke) { finishStroke(); }
      else if (drag && drag.kind === 'pan' && drag.tap && moved < 8 && ptrs.size === 0) { const m = toM(p[0], p[1]); if (S.tool === 'poly') { S.poly.push(m); renderTab(); drawBoard(); } else if (S.sel) { S.sel = null; renderTab(); drawBoard(); } }
      else if (drag && drag.kind !== 'pan') { if (drag.kind === 'move' || drag.kind === 'scale' || drag.kind === 'rot') { renderTab(); } }
      if (!ptrs.size) drag = null;
    };
    B.addEventListener('pointerup', up); B.addEventListener('pointercancel', up);
    B.addEventListener('wheel', e => { if (!S) return; e.preventDefault(); const p = bpt(e), k = e.deltaY < 0 ? 1.15 : 1 / 1.15, z = clampN(S.view.z * k, 20, 900), r = z / S.view.z; S.view.ox = p[0] - (p[0] - S.view.ox) * r; S.view.oy = p[1] - (p[1] - S.view.oy) * r; S.view.z = z; drawBoard(); }, { passive: false });
    // tombol atas & bawah
    el.lvBack.addEventListener('click', () => { ctx.sfx && ctx.sfx.ui('tap'); close(); });
    el.lvUndo.addEventListener('click', undo); el.lvRedo.addEventListener('click', redo);
    el.lvMode.addEventListener('click', () => { ctx.sfx && ctx.sfx.ui('tap'); setMode(S.mode === 'board' ? '3d' : 'board'); });
    el.lvPlanes.addEventListener('click', e => { const c = e.target.closest('[data-pl]'); if (!c) return; S.plane = c.dataset.pl; if (S.mode === 'board') { fitView(); drawBoard(); } else snapCam(S.plane); renderPlanes(); if (S.tab === 'add') renderTab(); });
    el.lvBTools.addEventListener('click', e => { const c = e.target.closest('.chip'); if (!c) return; if (c.dataset.tool) { setTool(c.dataset.tool); } else if (c.dataset.z) { const z = +c.dataset.z; if (!z) fitView(); else { const k = z > 0 ? 1.3 : 1 / 1.3, cx = bw / 2, cy = bh / 2, nz = clampN(S.view.z * k, 20, 900), r = nz / S.view.z; S.view.ox = cx - (cx - S.view.ox) * r; S.view.oy = cy - (cy - S.view.oy) * r; S.view.z = nz; } drawBoard(); } });
    el.lvTabs.addEventListener('click', e => { const c = e.target.closest('[data-tab]'); if (!c) return; S.tab = c.dataset.tab; renderTab(); });
    el.lvBody.addEventListener('click', onBodyClick); el.lvBody.addEventListener('input', onBodyInput); el.lvBody.addEventListener('change', onBodyChange);
    el.lvPalG.addEventListener('click', e => { const c = e.target.closest('[data-c]'); if (c) setActiveColor(c.dataset.c); });
    el.lvNative.addEventListener('input', () => setActiveColor(el.lvNative.value, true)); el.lvPalX.addEventListener('click', () => { S.active = null; renderPal(); });
  }
  function setTool(t) { S.tool = t; S.poly = []; S.stroke = null; el.lvBTools.querySelectorAll('[data-tool]').forEach(c => c.classList.toggle('on', c.dataset.tool === t)); if (S.mode !== 'board' && t !== 'sel') setMode('board'); if (S.tab !== 'pen' && t !== 'sel') { S.tab = 'pen'; } renderTab(); drawBoard(); }
  function finishStroke() {
    const pts = S.stroke; S.stroke = null; if (!pts || pts.length < 2) { drawBoard(); return; }
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), w = Math.max(0.03, x1 - x0), h = Math.max(0.03, y1 - y0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, flat = [];
    pts.forEach(p => { flat.push(+((p[0] - cx) / (w / 2)).toFixed(4), +((p[1] - cy) / (h / 2)).toFixed(4)); }); addFreehand('ink', flat, cx, cy, w, h);
  }
  function addFreehand(kind, flat, cx, cy, w, h) { if (S.L.layers.length >= C.MAX_LAYERS) { say('Maksimum ' + C.MAX_LAYERS + ' lapisan'); return; } push(); const l = C.newLayer(S.L, { kind, plane: S.plane, x: cx, y: cy, s: w, asp: w / h, ar: 1, pts: flat.slice(0, 1600), lw: S.pen.w, sm: S.pen.sm ? 1 : 0, c1: S.pen.c, c2: '#111111', op: S.pen.op, name: kind === 'ink' ? 'Coretan' : 'Poligon' }); S.L.layers.push(l); S.sel = l.id; commit(); renderTab(); }
  function finishPoly() { const pts = S.poly; if (pts.length < 3) return; const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), w = Math.max(0.03, x1 - x0), h = Math.max(0.03, y1 - y0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, flat = []; pts.forEach(p => flat.push(+((p[0] - cx) / (w / 2)).toFixed(4), +((p[1] - cy) / (h / 2)).toFixed(4))); const sm = S.pen.sm; S.pen.sm = 0; addFreehand('poly', flat, cx, cy, w, h); S.pen.sm = sm; S.poly = []; renderTab(); drawBoard(); }

  // ---------- warna aktif + palet ----------
  const getCol = a => a.t === 'layer' ? (sel() || {})[a.k] : a.t === 'paint' ? S.L.paint[a.k] : a.t === 'wheel' ? S.L.wheels.c : a.t === 'pen' ? S.pen.c : null;
  function setActiveColor(c, live) {
    const a = S.active; if (!a) return; const key = 'col' + a.t + a.k;
    if (a.t === 'pen') { S.pen.c = c; } else if (a.t === 'paint') mutate(() => { S.L.paint[a.k] = c; if (a.k === 'c1' && S.L.paint.mode === 'off') S.L.paint.mode = 'full'; tintAll(); }, key); else if (a.t === 'wheel') mutate(() => { S.L.wheels.c = c; S.L.wheels.on = true; }, key); else if (a.t === 'layer') { const l = sel(); if (l) mutate(() => { l[a.k] = c; }, key); }
    renderTabSoft(); renderPal();
  }
  function renderPal() { if (!S) return; const a = S.active; el.lvPal.classList.toggle('hide', !a); if (!a) return; const lab = { c1: 'Warna 1', c2: 'Warna 2', c3: 'Warna 3', ol: 'Warna tepi', fxc: 'Warna efek' }[a.k] || 'Warna'; el.lvPalT.textContent = (a.t === 'paint' ? (a.k === 'c1' ? 'Cat utama' : 'Cat kedua') : a.t === 'wheel' ? 'Warna velg' : lab); const cur = (getCol(a) || '#ffffff').toLowerCase(); el.lvPalG.querySelectorAll('i').forEach(i => i.classList.toggle('on', i.dataset.c === cur)); if (/^#[0-9a-f]{6}$/.test(cur)) el.lvNative.value = cur; }
  const sw = (t, k, label, val) => `<div class="lvsw ${S.active && S.active.t === t && S.active.k === k ? 'on' : ''}" data-act="pick" data-t="${t}" data-k="${k}"><i style="background:${val}"></i><span>${label}</span></div>`;

  // ---------- bidang & tab ----------
  function renderPlanes() { if (!S) return; el.lvPlanes.innerHTML = C.PLANE_IDS.map(p => `<div class="chip ${S.plane === p ? 'on' : ''}" data-pl="${p}">${PLN[p]}</div>`).join(''); }
  function renderTabSoft() { // perbarui swatch tanpa membangun ulang (menjaga fokus slider)
    const l = sel(); el.lvBody.querySelectorAll('.lvsw').forEach(s => { const t = s.dataset.t, k = s.dataset.k, c = t === 'paint' ? S.L.paint[k] : t === 'wheel' ? S.L.wheels.c : t === 'pen' ? S.pen.c : l ? l[k] : null; if (c) s.firstChild.style.background = c; s.classList.toggle('on', !!S.active && S.active.t === t && S.active.k === k); });
  }
  const chips = (t, k, opts, cur, extra = '') => `<div class="chips">${Object.entries(opts).map(([v, n]) => `<div class="chip ${String(cur) === String(v) ? 'on' : ''}" data-act="set" data-t="${t}" data-k="${k}" data-v="${v}">${esc(typeof n === 'object' ? n.n : n)}</div>`).join('')}${extra}</div>`;
  const slider = (t, k, label, min, max, step, val, fmt) => `<div class="lvrow"><span>${label}</span><input type="range" data-t="${t}" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${val}"><b>${fmt ? fmt(val) : (+val).toFixed(step < 0.1 ? 2 : step < 1 ? 1 : 0)}</b></div>`;
  const tog = (t, k, label, on) => `<div class="chip ${on ? 'on' : ''}" data-act="tog" data-t="${t}" data-k="${k}">${label}</div>`;
  function renderTab() {
    if (!S) return; el.lvTabs.querySelectorAll('.lvtab').forEach(c => c.classList.toggle('on', c.dataset.tab === S.tab)); const f = TABF[S.tab]; el.lvBody.innerHTML = f ? f() : ''; renderPal();
    if (S.tab === 'add') drawThumbs(); if (S.tab === 'tpl') drawTplThumbs(); if (S.tab === 'lay') { const a = el.lvBody.querySelector('.lvl.on'); a && a.scrollIntoView({ block: 'nearest' }); }
  }
  const TABF = {
    cat() {
      const p = S.L.paint, hasW = S.ctl ? S.ctl.hasWheels : false;
      return `<div class="lbl">Mode cat</div>${chips('paint', 'mode', C.PAINT_MODES, p.mode)}
<div class="lvhint">${p.mode === 'off' ? 'Cat bawaan model dipakai. Pilih “Ganti warna” atau “Cat penuh” untuk mengecat ulang.' : p.mode === 'tint' ? 'Mengganti warna dominan bodi dan mempertahankan sponsor/detail asli.' : 'Cat polos menyeluruh (sponsor bawaan hilang) — kanvas kosong untuk desainmu.'}</div>
<div class="lvgrid2">${sw('paint', 'c1', 'Warna utama', p.c1)}${sw('paint', 'c2', 'Warna kedua (pearl)', p.c2)}</div>
<div class="lbl">Lapisan akhir</div>${chips('paint', 'finish', C.FINISHES, p.finish)}
${p.mode === 'tint' ? slider('paint', 'cover', 'Cakupan warna', 0, 1, 0.01, p.cover, v => Math.round(v * 100) + '%') : ''}
<div class="lbl">Velg</div>${hasW ? `<div class="chips">${tog('wheel', 'on', 'Cat velg', S.L.wheels.on)}${sw('wheel', 'c', 'Warna velg', S.L.wheels.c)}</div>` : '<div class="lvhint">Model ini tidak punya material velg yang bisa diwarnai terpisah.</div>'}
<div class="lvhint">Tip: kombinasikan cat dasar dengan stiker, pola, dan coretan bebas di tab lain. Semuanya bisa diubah kapan saja.</div>`;
    },
    tpl() {
      const cats = [['all', 'Semua'], ['dasar', 'Dasar']].concat(TPL_CATS), n = c => c === 'all' ? ALL_TEMPLATES.length : ALL_TEMPLATES.filter(t => t.cat === c).length;
      return `${wrapCard()}<div class="lvhint">${ALL_TEMPLATES.length} template siap pakai. Setelah diterapkan semuanya tetap bisa kamu geser, ubah warna, hapus, atau tambahi. (Bisa di-undo.)</div>
<input type="text" class="lvin" data-t="tplq" data-k="q" placeholder="Cari template… (mis. neon, anime, hitam)" value="${esc(S.tplQ || '')}">
<div class="chips lvtcats">${cats.map(c => `<div class="chip ${(S.tplCat || 'all') === c[0] ? 'on' : ''}" data-act="tplcat" data-v="${c[0]}">${c[1]} <small>${n(c[0])}</small></div>`).join('')}</div>
<div class="lvtpl" id="lvTplGrid">${tplCards()}</div>`;
    },
    add() {
      return `<div class="lbl">Tempel di bidang</div><div class="chips">${C.PLANE_IDS.map(p => `<div class="chip ${S.plane === p ? 'on' : ''}" data-act="plane" data-v="${p}">${PLN[p]}</div>`).join('')}</div>
<div class="lbl">Kategori</div><div class="chips">${[['foto', '📷 Foto']].concat(CATS).map(c => `<div class="chip ${S.cat === c[0] ? 'on' : ''}" data-act="cat" data-v="${c[0]}">${c[1]}</div>`).join('')}</div>
${S.cat === 'foto' ? photoPane() : ''}<div class="lvel">${S.cat === 'foto' ? '' : ELEMENTS.filter(e => e.cat === S.cat).map(e => `<div class="lvit" data-act="addel" data-id="${e.id}" title="${esc(e.name)}"><canvas width="84" height="52" data-id="${e.id}"></canvas><small>${esc(e.name)}</small></div>`).join('')}</div>`;
    },
    txt() {
      const t = S.txt || (S.txt = { text: 'APEX', font: 'cond', plate: 'none', fb: true, fi: true, num: '7' });
      return `<div class="lbl">Teks</div><input type="text" class="lvin" data-t="txt" data-k="text" maxlength="28" value="${esc(t.text)}">
<div class="lbl">Huruf</div>${chips('txt', 'font', Object.fromEntries(Object.entries(C.FONTS).map(([k, v]) => [k, v.n])), t.font)}
<div class="chips" style="margin-top:6px">${tog('txt', 'fb', 'Tebal', t.fb)}${tog('txt', 'fi', 'Miring', t.fi)}</div>
<div class="lbl">Alas (plat)</div>${chips('txt', 'plate', C.PLATES, t.plate)}
<div class="lvgrid2"><div class="btn sm2 pri" data-act="addtxt">+ Tambah teks</div></div>
<div class="lbl">Nomor balap</div><div class="lvrow"><input type="number" class="lvin" data-t="txt" data-k="num" min="0" max="99" value="${esc(t.num)}"><div class="btn sm2 pri" data-act="addnum">+ Nomor</div></div>
<div class="lvhint">Nomor ditempel dengan alas lingkaran di sisi kiri &amp; kanan. Setelah ditambahkan, ubah warna, ukuran, lengkungan, dan efek di tab Atur.</div>`;
    },
    pen() {
      const t = S.tool; return `<div class="lvhint"><b>Gambar bebas.</b> Buka Papan 2D, pilih alat, lalu gambar langsung di bidang. Hasilnya jadi lapisan yang bisa digeser/diskalakan/diwarnai.</div>
<div class="chips"><div class="chip ${t === 'sel' ? 'on' : ''}" data-act="tool" data-v="sel">✥ Pilih</div><div class="chip ${t === 'pen' ? 'on' : ''}" data-act="tool" data-v="pen">✎ Pena (garis)</div><div class="chip ${t === 'poly' ? 'on' : ''}" data-act="tool" data-v="poly">⬠ Poligon isi</div></div>
<div class="lvgrid2">${sw('pen', 'c', 'Warna pena', S.pen.c)}</div>
${slider('pen', 'w', 'Tebal garis (cm)', 0.5, 20, 0.5, S.pen.w)}
<div class="lbl">Mode</div>${chips('pen', 'op', { n: 'Normal', e: 'Hapus (potong lapisan bawah)' }, S.pen.op)}
<div class="chips" style="margin-top:6px">${tog('pen', 'sm', 'Haluskan garis', S.pen.sm)}</div>
${t === 'poly' ? `<div class="lvhint">Ketuk papan untuk menaruh titik (${S.poly.length}). Minimal 3 titik.</div><div class="lvgrid2"><div class="btn sm2 pri" data-act="polydone">Selesai &amp; isi</div><div class="btn sm2" data-act="polyundo">Hapus titik terakhir</div></div>` : ''}`;
    },
    lay() {
      const ls = S.L.layers; if (!ls.length) return '<div class="lvhint">Belum ada lapisan. Buka tab Stiker, Teks, atau Template untuk memulai.</div>';
      return `<div class="lvlist">${ls.slice().reverse().map(l => `<div class="lvl ${l.id === S.sel ? 'on' : ''}" data-act="selL" data-id="${l.id}"><span class="lvic" data-act="vis" data-id="${l.id}">${l.vis ? '👁' : '—'}</span><span class="lvic" data-act="lock" data-id="${l.id}">${l.lock ? '🔒' : '🔓'}</span><b>${esc(l.name || l.text || (EL[l.el] && EL[l.el].name) || 'Lapisan')}</b><small>${PLN[l.plane]}${l.mir ? ' ⇄' : ''}</small></div>`).join('')}</div>
<div class="lvgrid2"><div class="btn sm2" data-act="up">▲ Naik</div><div class="btn sm2" data-act="down">▼ Turun</div><div class="btn sm2" data-act="dup">Duplikat</div><div class="btn sm2" data-act="del">Hapus</div></div>`;
    },
    set() {
      const l = sel(); if (!l) return '<div class="lvhint">Pilih lapisan dulu (ketuk di Papan 2D atau di tab Layer).</div>'; const e = EL[l.el], P = C.PLANES[l.plane], cols = l.kind === 'txt' ? ['Teks', 'Alas', 'Aksen'] : l.kind === 'el' && e ? e.cols : l.kind === 'img' ? (l.mono ? ['Warna'] : []) : ['Warna'];
      let h = `<div class="lvname"><input class="lvin" data-t="layer" data-k="name" maxlength="24" value="${esc(l.name || '')}" placeholder="Nama lapisan"></div>`;
      if (l.kind === 'txt') h += `<div class="lbl">Teks</div><input type="text" class="lvin" data-t="layer" data-k="text" maxlength="28" value="${esc(l.text)}">${chips('layer', 'font', Object.fromEntries(Object.entries(C.FONTS).map(([k, v]) => [k, v.n])), l.font)}<div class="chips" style="margin:6px 0">${tog('layer', 'fb', 'Tebal', l.fb)}${tog('layer', 'fi', 'Miring', l.fi)}</div>${chips('layer', 'plate', C.PLATES, l.plate)}${slider('layer', 'arc', 'Lengkung', -1, 1, 0.01, l.arc)}${slider('layer', 'sp', 'Jarak huruf', -0.1, 0.6, 0.01, l.sp)}`;
      h += `<div class="lbl">Bidang</div><div class="chips">${C.PLANE_IDS.map(p => `<div class="chip ${l.plane === p ? 'on' : ''}" data-act="lplane" data-v="${p}">${PLN[p]}</div>`).join('')}${tog('layer', 'mir', '⇄ Cermin', l.mir)}</div>`;
      h += `<div class="lbl">Posisi</div><div class="lvpad"><div data-act="nud" data-dx="-1" data-dy="0">◀</div><div data-act="nud" data-dx="0" data-dy="-1">▲</div><div data-act="nud" data-dx="0" data-dy="1">▼</div><div data-act="nud" data-dx="1" data-dy="0">▶</div></div>${slider('layer', 'x', 'X', 0, P.w, 0.005, l.x)}${slider('layer', 'y', 'Y', 0, P.h, 0.005, l.y)}`;
      h += `<div class="lbl">Bentuk</div>${slider('layer', 's', l.kind === 'txt' ? 'Tinggi huruf' : 'Ukuran', 0.03, 6.5, 0.01, l.s)}${slider('layer', 'ar', 'Regang tinggi', 0.03, 4, 0.01, l.ar)}${slider('layer', 'rot', 'Putar°', -180, 180, 1, l.rot)}${slider('layer', 'skx', 'Miring°', -45, 45, 1, l.skx)}<div class="chips">${tog('layer', 'fx', 'Balik ↔', l.fx)}${tog('layer', 'fy', 'Balik ↕', l.fy)}</div>`;
      if (l.kind === 'img') h += `<div class="lbl">Foto</div><div class="lvhint">Hapus latar</div>${chips('layer', 'km', { n: 'Tidak', w: 'Putih', b: 'Hitam' }, l.km)}${l.km !== 'n' ? slider('layer', 'kt', 'Toleransi', 0.02, 0.9, 0.01, l.kt) : ''}${slider('layer', 'rd', 'Sudut bulat', 0, 1, 0.01, l.rd)}<div class="chips" style="margin-top:6px">${tog('layer', 'mono', 'Satu warna (siluet)', l.mono)}</div>`;
      if (cols.length) h += `<div class="lbl">Warna</div><div class="lvgrid2">${cols.map((n, i) => sw('layer', 'c' + (i + 1), n, l['c' + (i + 1)])).join('')}</div>${l.kind === 'img' ? '' : chips('layer', 'fill', C.FILLS, l.fill)}${l.kind !== 'img' && l.fill !== 'solid' && l.fill !== 'rad' && l.fill !== 'rain' ? slider('layer', 'ga', 'Arah gradasi°', -180, 180, 1, l.ga) : ''}`;
      if (e && e.params) h += e.params.map(p => slider('layer', p[0], p[1], p[2], p[3], Number.isInteger(p[2]) && Number.isInteger(p[3]) ? 1 : 0.01, l[p[0]])).join('');
      if ((e && e.seed) || (l.kind === 'el' && e && /camo|splat|crack|glitch|brush|smoke|drip|bolt|flames|fireedge|poly|stars|circuit|noise|speed|bars/.test(e.id))) h += `<div class="chips" style="margin-top:6px"><div class="chip" data-act="reroll">🎲 Variasi baru</div></div>`;
      if (l.kind === 'ink' || l.kind === 'poly') h += slider('layer', 'lw', 'Tebal garis (cm)', 0.5, 30, 0.5, l.lw);
      h += `<div class="lbl">Tepi &amp; efek</div><div class="lvgrid2">${sw('layer', 'ol', 'Warna tepi', l.ol)}</div>${slider('layer', 'ow', 'Tebal tepi (cm)', 0, 10, 0.1, l.ow)}${chips('layer', 'fxm', C.FXM, l.fxm)}${l.fxm !== 'none' ? `<div class="lvgrid2">${sw('layer', 'fxc', 'Warna efek', l.fxc)}</div>${slider('layer', 'fxs', 'Besar efek (cm)', 0, 25, 0.5, l.fxs)}` : ''}`;
      h += `<div class="lbl">Pencampur</div>${chips('layer', 'op', C.OPS, l.op)}<div class="lvhint">${{ n: 'Normal: menimpa.', e: 'Hapus: melubangi lapisan di bawahnya.', c: 'Dalam: hanya tampil di atas lapisan di bawahnya (masking).', a: 'Cahaya: menambah terang.' }[l.op]}</div>${slider('layer', 'al', 'Keburaman', 0.05, 1, 0.01, l.al, v => Math.round(v * 100) + '%')}`;
      h += `<div class="lvgrid2"><div class="btn sm2" data-act="dup">Duplikat</div><div class="btn sm2" data-act="del">Hapus</div></div>`; return h;
    },
    save() {
      const sl = store.slots[S.carId] || []; let h = `<div class="lbl">Nama livery</div><input class="lvin" data-t="name" data-k="name" maxlength="28" value="${esc(S.L.name)}">`;
      h += `<div class="lbl">Slot simpanan (mobil ini)</div><div class="lvslots">${[0, 1, 2, 3, 4, 5].map(i => { const s = sl[i]; return `<div class="lvslot"><b>${i + 1}. ${s ? esc(s.name) : '— kosong —'}</b><div class="chip" data-act="slotsave" data-i="${i}">Simpan</div>${s ? `<div class="chip" data-act="slotload" data-i="${i}">Muat</div>` : ''}</div>`; }).join('')}</div>`;
      h += `<div class="lbl">Bagikan / pindahkan</div><div class="chips"><div class="chip" data-act="export">Salin kode</div><div class="chip" data-act="import">Tempel kode</div></div><textarea class="lvin lvta" id="lvTA" rows="3" placeholder="Kode livery (JSON)…"></textarea>`;
      h += `<div class="lbl">Salin ke mobil lain</div><div class="chips">${(ctx.listCars ? ctx.listCars() : []).filter(c => c.id !== S.carId).slice(0, 400).map(c => `<div class="chip" data-act="copyto" data-id="${c.id}">${esc(c.name)}</div>`).join('')}</div>`;
      h += `<div class="lvgrid2"><div class="btn sm2" data-act="reset">Reset livery mobil ini</div></div>`; return h;
    }
  };
  function photoPane() {
    const ids = Object.keys(imgs);
    return `<div class="lvhint"><b>Foto sendiri.</b> Pilih gambar dari galeri HP (logo, foto, gambar buatanmu). Lalu atur seperti stiker lain: geser, skala, putar, cermin. Di tab Atur ada <i>Hapus latar</i> (putih/hitam), <i>Satu warna</i>, dan <i>Sudut bulat</i>.</div>
<div class="lvgrid2"><div class="btn sm2 pri" data-act="pickfile">📷 Pilih foto…</div></div>
<div class="lvphotos">${ids.length ? ids.map(id => `<div class="lvph"><img src="${imgs[id]}" data-act="addimg" data-id="${id}" alt=""><span class="lvx2" data-act="delimg" data-id="${id}">✕</span></div>`).join('') : '<div class="lvhint">Belum ada foto. Foto disimpan di perangkat ini saja (maks ' + MAX_IMGS + ').</div>'}</div>`;
  }
  const imgUsed = id => { const chk = L => L && Array.isArray(L.layers) && L.layers.some(l => l && l.img === id); if (S && chk(S.L)) return true; for (const k in store.cars) if (chk(store.cars[k])) return true; for (const k in store.slots) if ((store.slots[k] || []).some(chk)) return true; return false; };
  // baca file -> perkecil (sisi terpanjang 512 px) -> simpan -> tambahkan sebagai lapisan
  async function loadPhoto(file) {
    if (!file || !/^image\//.test(file.type || 'image/')) { say('Itu bukan gambar'); return; } if (file.size > 25 * 1048576) { say('Foto terlalu besar (maks 25 MB)'); return; }
    if (Object.keys(imgs).length >= MAX_IMGS) { say('Galeri penuh — hapus foto lama dulu', 2600); return; }
    let bmp = null; try { bmp = await createImageBitmap(file); } catch (e) { try { bmp = await new Promise((res, rej) => { const im = new Image(), u = URL.createObjectURL(file); im.onload = () => { URL.revokeObjectURL(u); res(im); }; im.onerror = rej; im.src = u; }); } catch (e2) { say('Gambar tidak bisa dibaca'); return; } }
    const w0 = bmp.width || bmp.naturalWidth, h0 = bmp.height || bmp.naturalHeight; if (!w0 || !h0) { say('Gambar kosong'); return; }
    const build = (max, q) => { const sc = Math.min(1, max / Math.max(w0, h0)), w = Math.max(1, Math.round(w0 * sc)), h = Math.max(1, Math.round(h0 * sc)), cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0, w, h); let alpha = false; try { const d = g.getImageData(0, 0, w, h).data; for (let i = 3; i < d.length; i += 4 * 7) if (d[i] < 250) { alpha = true; break; } } catch (e) { } return { url: alpha ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', q), w, h }; };
    let r = build(512, 0.88); if (r.url.length > 700000) r = build(384, 0.78); if (r.url.length > 700000) r = build(256, 0.7);
    const id = 'im' + (++imgSeq); imgs[id] = r.url; if (!persistImgs()) say('Penyimpanan penuh: foto hanya aktif sesi ini', 3000); C.registerImage(id, r.url); if (bmp.close) bmp.close(); addPhotoLayer(id, r.w / r.h); renderTab();
  }
  function addPhotoLayer(id, asp) { const h = C.HOME[S.plane]; const s = Math.min(asp >= 1 ? 0.7 : 0.7 * asp, C.PLANES[S.plane].w * 0.5); addLayer(C.newLayer(S.L, { kind: 'img', img: id, asp, plane: S.plane, x: h[0], y: h[1], s: Math.max(0.1, s), name: 'Foto' })); }
  const tplMatch = t => { const q = (S.tplQ || '').trim().toLowerCase(), c = S.tplCat || 'all'; return (c === 'all' || t.cat === c) && (!q || (t.name + ' ' + t.desc + ' ' + t.cat).toLowerCase().includes(q)); };
  function tplCards() { const l = ALL_TEMPLATES.filter(tplMatch); return l.length ? l.map(t => `<div class="lvtc" data-act="tpl" data-id="${t.id}"><canvas width="204" height="48" data-tpl="${t.id}"></canvas><b>${esc(t.name)}</b><small>${esc(t.desc)}</small></div>`).join('') : '<div class="lvhint">Tidak ada template yang cocok.</div>'; }
  // thumbnail template: siluet samping mobil + cat + semua lapisan sisi kiri (gambar nyata dari painter yang sama dengan atlas 3D)
  function drawTplThumbs() {
    const grid = $('lvTplGrid'); if (!grid) return; const cv = [...grid.querySelectorAll('canvas[data-tpl]')]; let i = 0;
    const step = () => { const t0 = performance.now(); while (i < cv.length && performance.now() - t0 < 14) { const c = cv[i++], t = ALL_TEMPLATES.find(x => x.id === c.dataset.tpl); if (!t || !c.isConnected) continue; try { thumbOne(c, t); } catch (e) { } } if (i < cv.length) requestAnimationFrame(step); };
    step();
  }
  function thumbOne(cv, t) {
    const g = cv.getContext('2d'), W = cv.width, H = cv.height, k = W / 6.4, L = buildTemplate(t, S.L), p = L.paint; g.clearRect(0, 0, W, H);
    g.save(); g.beginPath(); for (let i = 0; i < SIL_L.length; i += 2) { const x = SIL_L[i] * k, y = SIL_L[i + 1] * k; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); g.clip();
    g.fillStyle = p.mode === 'off' ? '#8a929b' : p.c1; g.fillRect(0, 0, W, H); C.paintPlane(g, 'L', L.layers, { x: 0, y: 0, w: W, h: H }, k, {});
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(255,255,255,.28)'); gr.addColorStop(.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,.38)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.restore();
    g.fillStyle = '#0d0f12'; for (const wx of [1.64, 5.24]) { g.beginPath(); g.arc(wx * k, 1.12 * k, 0.37 * k, 0, 7); g.fill(); g.beginPath(); g.arc(wx * k, 1.12 * k, 0.17 * k, 0, 7); g.fillStyle = '#9aa0a8'; g.fill(); g.fillStyle = '#0d0f12'; }
  }
  function drawThumbs() {
    el.lvBody.querySelectorAll('canvas[data-id]').forEach(cv => { const e = EL[cv.dataset.id]; if (!e) return; try { const g = cv.getContext('2d'), L = C.layerFromElement({ seq: 0 }, e.id, 'L', {}); const pw = cv.width - 10, ph = cv.height - 10, s = Math.min(pw, ph * e.asp), k = 100; L.s = s / k; L.x = 0; L.y = 0; if (!e.c) { L.c1 = '#ff3b30'; L.c2 = '#f4f4f4'; L.c3 = '#ffc83c'; } g.clearRect(0, 0, cv.width, cv.height); C.drawLayerTarget(g, L, { plane: 'L', x: cv.width / 2 / k, y: cv.height / 2 / k, rot: 0, skx: 0, refl: null }, { x: 0, y: 0, w: cv.width, h: cv.height }, k, {}); } catch (err) { } });
  }


  // ---------- LIVERY SENDIRI (gambar UV penuh) — @Zakhwaz ----------
  function wrapCard() {
    const m = W.getWrap(S.carId), vis = ctx.getPvVis(); let tg = []; try { tg = vis ? W.listTargets(vis) : []; } catch (e) { } const t = m ? Math.min(m.t | 0, Math.max(0, tg.length - 1)) : 0;
    const st = m ? `<div class="lvhint"><b>${esc(m.name)}</b> · ${m.w}×${m.h}px · ${m.on ? 'AKTIF di mobil ini' : 'dimatikan'}${S.wrapWarn ? '<br>⚠ ' + esc(S.wrapWarn) : ''}</div>` : '';
    const tgt = m && tg.length > 1 ? `<div class="lbl">Bagian tekstur yang diganti</div><div class="chips">${tg.map(x => `<div class="chip ${x.i === t ? 'on' : ''}" data-act="wrapt" data-v="${x.i}">${x.i === 0 ? 'Utama' : 'Bagian ' + (x.i + 1)} <small>${x.w}×${x.h}</small></div>`).join('')}</div><div class="lvhint">Kalau hasilnya acak-acakan, coba pindah ke bagian lain.</div>` : '';
    return `<div class="lbl">Livery sendiri (gambar UV penuh)</div>
<div class="lvhint">Unggah gambar livery lengkap untuk mobil ini (PNG/JPG/WebP, seperti tekstur UV dari komunitas). Otomatis menutupi seluruh bodi. Stiker, teks, dan pena dari tab lain tetap bisa ditumpuk di atasnya.</div>
<div class="chips"><div class="chip on" data-act="wrapup">⬆ Unggah livery</div>${m ? `<div class="chip" data-act="wraptog">${m.on ? 'Matikan' : 'Aktifkan'}</div><div class="chip" data-act="wraprm">Hapus</div><div class="chip" data-act="wrapflip">↔ Balik panel${W.getFlips(S.carId).length ? ' (' + W.getFlips(S.carId).length + ')' : ''}</div>` : ''}</div>${st}${tgt}
<div class="chips"><div class="chip" data-act="wrapdl" data-v="uv">⬇ Template garis UV</div><div class="chip" data-act="wrapdl" data-v="tex">⬇ Tekstur asli</div></div>
<div class="lvhint">Gambar harus mengikuti tata letak UV model mobil ini (bukan sembarang foto mobil). Ambil template di atas, lukis/ganti desainnya (Photopea, Canva, atau AI gambar), lalu unggah. Livery dari komunitas hanya cocok kalau dibuat untuk model yang sama. Hasil AI sering menggeser posisi bagian, jadi paling aman mengedit "Tekstur asli".</div>`;
  }
  async function onWrapFile(f) {
    if (!S) return; const id = S.carId;
    try { say('Memproses livery…', 4000); const m = await W.setWrapFromFile(id, f); S.wrapWarn = m.scaled ? 'Gambar diperkecil otomatis ke ' + m.w + '×' + m.h + ' agar HP tidak kehabisan memori.' : ''; await refreshWrap(); say('Livery terpasang ✓', 2200); }
    catch (e) { say(String(e && e.message || e), 4200); }
  }
  async function refreshWrap() { // bangun ulang pratinjau (setPreview memasang livery unggahan), lalu sinkronkan studio
    ctx.rebuildPreview(); apply3D(); const v = ctx.getPvVis(), r = v ? await W.attachWrap(v, S.carId) : null;
    if (r && r.ok && r.mismatch) S.wrapWarn = (S.wrapWarn ? S.wrapWarn + ' ' : '') + 'Rasio gambar berbeda dari tekstur asli, hasil bisa melar.'; else if (r && !r.ok && r.why) say(r.why, 3500);
    if (S.tab === 'tpl') renderTab();
  }
  // v124: editor "Balik panel" — pilih kotak di gambar livery lalu cerminkan (tulisan terbalik di sisi yang UV-nya tercermin)
  async function openFlip() {
    const id = S.carId, m = W.getWrap(id); if (!m) { say('Unggah livery dulu', 2000); return; }
    let base = await W.previewCanvas(id); if (!base) { say('Gambar livery tidak ditemukan (unggah ulang)', 3000); return; }
    let changed = false, sel = null, showUV = false, uvC = null;
    const ov = document.createElement('div'); ov.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(5,6,8,.97);display:flex;flex-direction:column;align-items:center;gap:6px;padding:8px;box-sizing:border-box;color:#f3f5f7;font:600 13px system-ui,sans-serif;touch-action:none;user-select:none';
    const hint = document.createElement('div'); hint.style.cssText = 'text-align:center;line-height:1.35;max-width:96vw'; ov.appendChild(hint);
    const stage = document.createElement('div'); stage.style.cssText = 'position:relative;flex:1 1 auto;min-height:0;display:flex;align-items:center;justify-content:center;width:100%'; ov.appendChild(stage);
    const box = document.createElement('div'); box.style.cssText = 'position:relative'; stage.appendChild(box);
    const cv = document.createElement('canvas'), top = document.createElement('canvas'); for (const c of [cv, top]) c.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%'; top.style.touchAction = 'none'; cv.style.background = '#111 repeating-conic-gradient(#1b1f24 0 25%,#14171b 0 50%) 0 0/16px 16px'; box.append(cv, top);
    const bar = document.createElement('div'); bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;justify-content:center'; ov.appendChild(bar);
    const mk = (t, f, hi) => { const b = document.createElement('div'); b.textContent = t; b.style.cssText = 'padding:9px 13px;background:' + (hi ? '#ee2a1f' : '#232830') + ';color:#fff;border-radius:6px;font-weight:700;cursor:pointer'; b.addEventListener('click', f); bar.appendChild(b); return b; };
    let DW = 0, DH = 0;
    const fit = () => { const r = base.width / base.height, aw = innerWidth - 16, ah = innerHeight - 140; DW = Math.min(aw, ah * r); DH = DW / r; if (DW < 50) { DW = 50; DH = 50 / r; } box.style.width = DW + 'px'; box.style.height = DH + 'px'; const k = Math.min(devicePixelRatio || 1, 2); cv.width = top.width = Math.round(DW * k); cv.height = top.height = Math.round(DH * k); uvC = null; };
    const text = () => { const n = W.getFlips(id).length; hint.innerHTML = 'Geser jari di gambar untuk memilih <b>satu panel</b> (kotak merah), lalu tekan balik.<br><span style="color:#8c96a1">Tulisan mendatar → ↔ · tulisan tegak/vertikal → ↕ · sekarang ' + n + ' panel dibalik</span>'; };
    const draw = () => {
      const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); g.drawImage(base, 0, 0, cv.width, cv.height);
      const t = top.getContext('2d'); t.clearRect(0, 0, top.width, top.height);
      if (showUV) { if (!uvC) { try { uvC = W.uvLines(ctx.getPvVis(), m.t | 0, top.width, top.height); } catch (e) { uvC = null; } } if (uvC) t.drawImage(uvC, 0, 0); }
      if (sel) { const x = sel.x * top.width, y = sel.y * top.height, w = sel.w * top.width, h = sel.h * top.height; t.fillStyle = 'rgba(238,42,31,.28)'; t.fillRect(x, y, w, h); t.strokeStyle = '#ff3b30'; t.lineWidth = 2; t.strokeRect(x, y, w, h); }
      text();
    };
    let p0 = null; const pt = e => { const r = top.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]; };
    top.addEventListener('pointerdown', e => { e.preventDefault(); try { top.setPointerCapture(e.pointerId); } catch (x) { } p0 = pt(e); sel = null; draw(); });
    top.addEventListener('pointermove', e => { if (!p0) return; const p = pt(e); sel = { x: Math.min(p0[0], p[0]), y: Math.min(p0[1], p[1]), w: Math.abs(p[0] - p0[0]), h: Math.abs(p[1] - p0[1]) }; draw(); });
    const up = () => { p0 = null; if (sel && (sel.w < 0.01 || sel.h < 0.01)) { sel = null; draw(); } }; top.addEventListener('pointerup', up); top.addEventListener('pointercancel', up);
    const doFlip = async ax => { if (!sel) { say('Pilih dulu satu panel di gambar', 2200); return; } W.addFlip(id, [sel.x, sel.y, sel.w, sel.h], ax); changed = true; sel = null; base = await W.previewCanvas(id) || base; draw(); };
    mk('↔ Balik kiri-kanan', () => doFlip('h'), true); mk('↕ Balik atas-bawah', () => doFlip('v'), true);
    mk('↶ Urungkan', async () => { W.undoFlip(id); changed = true; base = await W.previewCanvas(id) || base; draw(); });
    mk('Reset', async () => { W.clearFlips(id); changed = true; sel = null; base = await W.previewCanvas(id) || base; draw(); });
    const uvb = mk('Garis UV: mati', () => { showUV = !showUV; uvb.textContent = 'Garis UV: ' + (showUV ? 'nyala' : 'mati'); draw(); });
    mk('Selesai ✓', () => { removeEventListener('resize', onR); ov.remove(); if (changed) { S.wrapWarn = ''; refreshWrap(); say('Panel dibalik ✓', 1800); } });
    const onR = () => { fit(); draw(); }; addEventListener('resize', onR);
    document.body.appendChild(ov); fit(); draw();
  }
  async function wrapDownload(kind) {
    try { const v = ctx.getPvVis(); if (!v) throw new Error('Pratinjau belum siap'); const m = W.getWrap(S.carId); say('Membuat gambar…', 4000); const b = await W.exportTemplate(v, m ? m.t : 0, kind); W.download(b, (kind === 'uv' ? 'template-uv-' : 'tekstur-asli-') + S.carId + '.png'); say('Gambar diunduh', 2000); }
    catch (e) { say(String(e && e.message || e), 4000); }
  }

  // ---------- aksi ----------
  function addLayer(l) { if (!l) return; if (S.L.layers.length >= C.MAX_LAYERS) { say('Maksimum ' + C.MAX_LAYERS + ' lapisan'); return; } push(); S.L.layers.push(l); S.sel = l.id; commit(); renderTab(); }
  function onBodyClick(e) {
    const t = e.target.closest('[data-act]'); if (!t || !S) return; const a = t.dataset.act, d = t.dataset; ctx.sfx && ctx.sfx.ui('tap'); const l = sel();
    switch (a) {
      case 'pick': S.active = { t: d.t, k: d.k }; if (d.t === 'wheel' && S.ctl && !S.L.wheels.on) { } renderPal(); renderTabSoft(); break;
      case 'set': { if (d.t === 'paint') mutate(() => { S.L.paint[d.k] = d.v; if (d.k === 'finish' && S.L.paint.mode === 'off' && d.v !== 'asli' && false) { } tintAll(); }); else if (d.t === 'layer' && l) mutate(() => { l[d.k] = d.v; }); else if (d.t === 'txt') { S.txt[d.k] = d.v; } else if (d.t === 'pen') { S.pen[d.k] = d.v; } renderTab(); break; }
      case 'tog': { if (d.t === 'layer' && l) mutate(() => { l[d.k] = !l[d.k]; }); else if (d.t === 'wheel') mutate(() => { S.L.wheels.on = !S.L.wheels.on; }); else if (d.t === 'txt') S.txt[d.k] = !S.txt[d.k]; else if (d.t === 'pen') S.pen[d.k] = S.pen[d.k] ? 0 : 1; renderTab(); break; }
      case 'tpl': { push(); const keepName = S.L.name; S.L = buildTemplate(ALL_TEMPLATES.find(x => x.id === d.id), S.L); if (d.id === 'blank') S.L.name = keepName; S.sel = null; commit(); tintAll(); renderTab(); say('Template diterapkan'); break; }
      case 'plane': S.plane = d.v; renderPlanes(); if (S.mode === 'board') { fitView(); drawBoard(); } else snapCam(S.plane); renderTab(); break;
      case 'cat': S.cat = d.v; renderTab(); break;
      case 'tplcat': S.tplCat = d.v; renderTab(); break;
      case 'wrapup': { const f = $('lvWrapFile'); if (f) { f.value = ''; f.click(); } break; }
      case 'wraptog': { const m = W.getWrap(S.carId); if (m) { W.setOn(S.carId, !m.on); S.wrapWarn = ''; refreshWrap(); } break; }
      case 'wraprm': { if (W.getWrap(S.carId)) { W.removeWrap(S.carId).then(() => { S.wrapWarn = ''; refreshWrap(); say('Livery unggahan dihapus', 1800); }); } break; }
      case 'wrapt': { W.setTarget(S.carId, +d.v || 0); S.wrapWarn = ''; refreshWrap(); break; }
      case 'wrapdl': wrapDownload(d.v === 'tex' ? 'tex' : 'uv'); break; case 'wrapflip': openFlip(); break;
      case 'pickfile': { const f = $('lvFile'); if (f) { f.value = ''; f.click(); } break; }
      case 'addimg': { if (!C.imageReady(d.id)) { say('Foto masih dimuat, coba lagi'); break; } addPhotoLayer(d.id, C.imageAspect(d.id)); break; }
      case 'delimg': { if (imgUsed(d.id)) { say('Dipakai di livery — hapus lapisannya dulu', 2600); break; } delete imgs[d.id]; C.dropImage(d.id); persistImgs(); renderTab(); break; }
      case 'addel': { const l2 = C.layerFromElement(S.L, d.id, S.plane, { mir: S.plane === 'L' || S.plane === 'R' ? false : false }); addLayer(l2); if (S.mode === 'board') drawBoard(); break; }
      case 'addtxt': { const x = S.txt; if (!x.text.trim()) { say('Isi teksnya dulu'); break; } const h = C.HOME[S.plane]; addLayer(C.newLayer(S.L, { kind: 'txt', text: x.text, plane: S.plane, x: h[0], y: h[1], s: 0.14, font: x.font, fb: x.fb, fi: x.fi, plate: x.plate, sp: 0, arc: 0, c1: '#ffffff', c2: '#111111', c3: '#ffc83c', name: x.text })); break; }
      case 'addnum': { const x = S.txt, n = String(x.num || '7').replace(/\D/g, '').slice(0, 2) || '7', h = C.HOME[S.plane === 'T' ? 'L' : S.plane]; addLayer(C.newLayer(S.L, { kind: 'txt', text: n, plane: S.plane === 'T' ? 'L' : S.plane, x: h[0] - (S.plane === 'L' ? 1.6 : S.plane === 'R' ? -1.6 : 0), y: h[1], s: 0.26, font: x.font === 'cond' ? 'heavy' : x.font, fb: true, fi: x.fi, plate: x.plate === 'none' ? 'circle' : x.plate, mir: S.plane === 'L' || S.plane === 'R', c1: '#111111', c2: '#ffffff', c3: '#e10600', name: 'No. ' + n })); break; }
      case 'tool': setTool(d.v); break;
      case 'polydone': finishPoly(); break; case 'polyundo': S.poly.pop(); renderTab(); drawBoard(); break;
      case 'selL': { const id = d.id; if (e.target.closest('[data-act="vis"],[data-act="lock"]')) break; S.sel = id; const L2 = S.L.layers.find(x => x.id === id); if (L2) { S.plane = L2.plane; renderPlanes(); if (S.mode === 'board') { fitView(); } else snapCam(S.plane); } renderTab(); drawBoard(); break; }
      case 'vis': { const L2 = S.L.layers.find(x => x.id === d.id); if (L2) mutate(() => { L2.vis = !L2.vis; }); renderTab(); e.stopPropagation(); break; }
      case 'lock': { const L2 = S.L.layers.find(x => x.id === d.id); if (L2) mutate(() => { L2.lock = !L2.lock; }); renderTab(); break; }
      case 'up': case 'down': { if (!l) break; const i = S.L.layers.indexOf(l), j = a === 'up' ? i + 1 : i - 1; if (j < 0 || j >= S.L.layers.length) break; mutate(() => { S.L.layers.splice(i, 1); S.L.layers.splice(j, 0, l); }); renderTab(); break; }
      case 'dup': { if (!l) break; if (S.L.layers.length >= C.MAX_LAYERS) { say('Maksimum lapisan'); break; } push(); const c = JSON.parse(JSON.stringify(l)); c.id = 'l' + (++S.L.seq); c.x += 0.15; c.y += 0.1; c.name = (l.name || '') + ' 2'; S.L.layers.splice(S.L.layers.indexOf(l) + 1, 0, c); S.sel = c.id; commit(); renderTab(); break; }
      case 'del': { if (!l) break; push(); S.L.layers.splice(S.L.layers.indexOf(l), 1); S.sel = null; commit(); renderTab(); break; }
      case 'lplane': { if (!l) break; mutate(() => { l.plane = d.v; const P = C.PLANES[d.v]; l.x = clampN(l.x, 0.05, P.w - 0.05); l.y = clampN(l.y, 0.05, P.h - 0.05); }); S.plane = d.v; renderPlanes(); if (S.mode === 'board') fitView(); else snapCam(d.v); renderTab(); drawBoard(); break; }
      case 'nud': { if (!l) break; const st = 0.02; mutate(() => { l.x = +(l.x + (+d.dx) * st).toFixed(4); l.y = +(l.y + (+d.dy) * st).toFixed(4); }, 'nud'); const r = el.lvBody.querySelectorAll('input[data-k="x"],input[data-k="y"]'); r.forEach(i => { i.value = l[i.dataset.k]; i.nextElementSibling.textContent = (+l[i.dataset.k]).toFixed(2); }); break; }
      case 'reroll': if (l) mutate(() => { l.seed = 1 + Math.floor(Math.random() * 9000); }); break;
      case 'slotsave': { const sl = store.slots[S.carId] || (store.slots[S.carId] = []); sl[+d.i] = JSON.parse(JSON.stringify(S.L)); persist(); renderTab(); say('Tersimpan di slot ' + (+d.i + 1)); break; }
      case 'slotload': { const s = (store.slots[S.carId] || [])[+d.i]; if (!s) break; push(); S.L = C.sanitize(s); S.sel = null; commit(); tintAll(); renderTab(); say('Slot dimuat'); break; }
      case 'export': { const ta = $('lvTA'); if (ta) { const used = {}; S.L.layers.forEach(l => { if (l.img && imgs[l.img]) used[l.img] = imgs[l.img]; }); ta.value = JSON.stringify(Object.assign({}, S.L, Object.keys(used).length ? { _imgs: used } : {})); ta.select(); try { navigator.clipboard && navigator.clipboard.writeText(ta.value); say('Kode disalin'); } catch (er) { } } break; }
      case 'import': { const ta = $('lvTA'); if (!ta || !ta.value.trim()) { say('Tempel kodenya dulu'); break; } try { const o = JSON.parse(ta.value); const map = {}; if (o && o._imgs && typeof o._imgs === 'object') for (const k of Object.keys(o._imgs).slice(0, 10)) { const u = o._imgs[k]; if (/^im\d{1,6}$/.test(k) && typeof u === 'string' && u.startsWith('data:image/') && u.length < 900000 && Object.keys(imgs).length < MAX_IMGS) { const nid = 'im' + (++imgSeq); imgs[nid] = u; C.registerImage(nid, u); map[k] = nid; } } if (Array.isArray(o.layers)) o.layers.forEach(l => { if (l && l.img) l.img = map[l.img] || (imgs[l.img] ? l.img : 'im0'); }); persistImgs(); push(); S.L = C.sanitize(o); S.sel = null; commit(); tintAll(); renderTab(); say('Livery diimpor'); } catch (er) { say('Kode tidak valid'); } break; }
      case 'copyto': { const c = JSON.parse(JSON.stringify(S.L)); store.cars[d.id] = c; persist(); say('Disalin ke ' + ((ctx.getCarMeta(d.id) || {}).name || d.id)); break; }
      case 'reset': { push(); S.L = C.defaultLivery(); S.sel = null; commit(); tintAll(); renderTab(); say('Livery direset'); break; }
    }
  }
  function onBodyInput(e) {
    const t = e.target; if (!S || !t.dataset.k) return; const k = t.dataset.k, tt = t.dataset.t;
    if (t.type === 'range') {
      const v = +t.value, b = t.nextElementSibling; const l = sel();
      if (tt === 'layer' && l) { mutate(() => { l[k] = v; }, 'sl' + k); } else if (tt === 'paint') { mutate(() => { S.L.paint[k] = v; }, 'slp' + k); } else if (tt === 'pen') { S.pen[k] = v; }
      if (b) { const st = +t.step; b.textContent = k === 'al' || k === 'cover' ? Math.round(v * 100) + '%' : v.toFixed(st < 0.1 ? 2 : st < 1 ? 1 : 0); }
    } else if (t.type === 'text' || t.type === 'number' || t.tagName === 'INPUT') {
      if (tt === 'tplq') { S.tplQ = t.value; const gr = $('lvTplGrid'); if (gr) { gr.innerHTML = tplCards(); drawTplThumbs(); } return; } if (tt === 'txt') { S.txt[k] = t.value; } else if (tt === 'layer') { const l = sel(); if (l) mutate(() => { l[k] = t.value; }, 'tx' + k); } else if (tt === 'name') { mutate(() => { S.L.name = t.value.slice(0, 28); }, 'nm'); }
    }
  }
  function onBodyChange(e) { const t = e.target; if (t.type === 'range' && S && S.tab === 'set') { /* tidak membangun ulang agar fokus tidak hilang */ } }

  return { open, close, isOpen: () => !!S, viewOffset, redraw: () => { if (S) drawBoard(); }, store: () => store };
}
