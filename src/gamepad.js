// v116 GAMEPAD: dukungan controller (mapping standar: Xbox / PlayStation / Switch Pro / controller HP).
// - padRead(): dibaca main.js tiap frame untuk setir/gas/rem (stick kiri, D-pad, trigger).
// - Modul ini punya loop sendiri: tombol aksi balapan (dikirim sebagai tombol keyboard yang sama), navigasi menu, toast sambung/putus.
// Pemetaan balapan: RT gas · LT rem/mundur · stick kiri/D-pad kiri-kanan setir · RB gigi naik · LB gigi turun
//   A ERS · B tahan = lihat belakang · X kamera · Y manual/otomatis · Start jeda · Select setelan
// Saat memilih ban di pit: A/B/X/Y/RB = Soft/Medium/Hard/Inter/Wet. Menu: stick/D-pad pindah fokus, A pilih, B kembali, LB/RB ganti tim di garasi.
const DEAD = 0.12, B = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, SEL: 8, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
let idx = -1, foc = null, lastScr = '', prevBtn = [], held = {}, rep = { t: 0, dir: '' }, lastT = performance.now();
const toast = (t, s) => { try { window.__apexToast && window.__apexToast(t, s); } catch (e) { } };
const mode = () => window.__apexMode || 'menu';
const bv = (g, i) => { const b = g.buttons[i]; return b ? (b.value > 0 ? b.value : b.pressed ? 1 : 0) : 0; };

function active() {
  const l = (navigator.getGamepads && navigator.getGamepads()) || [];
  let first = null;
  for (const g of l) {
    if (!g || !g.connected) continue; first = first || g;
    if (g.buttons.some(b => b.pressed) || g.axes.some(a => Math.abs(a) > 0.6)) idx = g.index;
  }
  const cur = idx >= 0 && l[idx] && l[idx].connected ? l[idx] : null;
  return cur || first;
}

// dibaca main.js: { gp, ax (-1..1, kiri = positif seperti tombol A), dpad (-1/0/1), th, br }
export function padRead() {
  const gp = active(); if (!gp) return null;
  const x = gp.axes[0] || 0, y = gp.axes[1] || 0, m = Math.hypot(x, y); let ax = 0;
  if (m > DEAD) { const k = Math.min(1, (m - DEAD) / (1 - DEAD)); ax = Math.max(-1, Math.min(1, -(x / m) * k)); }
  const dpad = (bv(gp, B.LEFT) ? 1 : 0) - (bv(gp, B.RIGHT) ? 1 : 0);
  return { gp, ax, dpad, th: bv(gp, B.RT), br: bv(gp, B.LT) };
}

const fire = (code, type = 'keydown') => window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true }));
const tap = code => { fire(code, 'keydown'); fire(code, 'keyup'); };

// ---------- navigasi menu ----------
const SEL = '.btn,.chip,.gtile,.gf,.gm,button,[data-go],#tList>*,.ts>*';
function visible(el, root) {
  if (!root.contains(el)) return false; const r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4) return false;
  for (let e = el; e && e !== root; e = e.parentElement) { if (e.classList && e.classList.contains('hide')) return false; const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden') return false; }
  return true;
}
function screens() { return [...document.querySelectorAll('.scr.on')]; }
function cands() { const out = []; for (const s of screens()) for (const el of s.querySelectorAll(SEL)) if (visible(el, s)) out.push(el); return out; }
function setFocus(el) { if (foc && foc !== el) foc.classList.remove('padfocus'); foc = el; if (el) { el.classList.add('padfocus'); el.scrollIntoView && el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } }
function move(dir) {
  const c = cands(); if (!c.length) return;
  if (!foc || !c.includes(foc)) { setFocus(c.find(e => e.classList.contains('pri')) || c[0]); return; }
  const a = foc.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best = null, bs = 1e12;
  for (const e of c) {
    if (e === foc) continue; const r = e.getBoundingClientRect(), dx = r.left + r.width / 2 - ax, dy = r.top + r.height / 2 - ay;
    const main = dir === 'l' ? -dx : dir === 'r' ? dx : dir === 'u' ? -dy : dy, cross = dir === 'l' || dir === 'r' ? Math.abs(dy) : Math.abs(dx);
    if (main < 4) continue; const s = main + cross * 2.2; if (s < bs) { bs = s; best = e; }
  }
  if (best) setFocus(best);
}
function back() {
  if (mode() === 'paused') { const r = document.getElementById('pResume'); r && r.click(); return; }
  for (const s of screens()) for (const el of s.querySelectorAll('.btn')) { if (visible(el, s) && /^(kembali|keluar|batal|tutup|menu utama)/i.test(el.textContent.trim())) { el.click(); return; } }
}

function edge(g, i) { return bv(g, i) > 0.5 && !prevBtn[i]; }

function frame() {
  requestAnimationFrame(frame); const now = performance.now(), dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
  const g = active(); if (!g) { prevBtn = []; return; }
  const m = mode(), e = i => edge(g, i), down = i => bv(g, i) > 0.5;
  const any = g.buttons.some(b => b.pressed);
  // layar sambutan "ketuk untuk mulai"
  const sf = document.getElementById('startFs'); if (sf && any && !prevBtn.some(Boolean)) { sf.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); }
  if (m === 'race') {
    if (foc) { foc.classList.remove('padfocus'); foc = null; }
    const ps = document.getElementById('pitsel'), pit = ps && !ps.classList.contains('hide');
    if (pit) {
      [B.A, B.B, B.X, B.Y, B.RB].forEach((b, i) => { if (e(b)) tap('Digit' + (i + 1)); });
      if (e(B.START)) tap('Escape');
    } else {
      if (e(B.RB)) tap('KeyE'); if (e(B.LB)) tap('KeyQ');
      if (e(B.A)) tap('KeyG'); if (e(B.X)) tap('KeyC'); if (e(B.Y)) tap('KeyM');
      if (e(B.START)) tap('KeyP'); if (e(B.SEL)) tap('KeyO');
      const lb = down(B.B); if (lb && !held.look) { held.look = 1; fire('KeyH', 'keydown'); } else if (!lb && held.look) { held.look = 0; fire('KeyH', 'keyup'); }
    }
  } else {
    if (held.look) { held.look = 0; fire('KeyH', 'keyup'); }
    const scr = screens().map(s => s.id).join(','); if (scr !== lastScr) { lastScr = scr; if (foc) { foc.classList.remove('padfocus'); foc = null; } }
    const sx = g.axes[0] || 0, sy = g.axes[1] || 0; let dir = '';
    if (down(B.LEFT) || sx < -0.55) dir = 'l'; else if (down(B.RIGHT) || sx > 0.55) dir = 'r'; else if (down(B.UP) || sy < -0.55) dir = 'u'; else if (down(B.DOWN) || sy > 0.55) dir = 'd';
    if (!dir) rep.dir = ''; else if (dir !== rep.dir) { rep.dir = dir; rep.t = 0.38; move(dir); } else { rep.t -= dt; if (rep.t <= 0) { rep.t = 0.11; move(dir); } }
    if (e(B.A)) { if (!foc || !document.contains(foc)) move('d'); else foc.click(); }
    if (e(B.B)) back();
    if (e(B.START) && m === 'paused') back();
    const sg = document.getElementById('s-garage'); if (sg && sg.classList.contains('on')) { if (e(B.LB)) document.getElementById('gPrev')?.click(); if (e(B.RB)) document.getElementById('gNext')?.click(); }
    if (m === 'settle' && e(B.A)) document.getElementById('settleSkip')?.click();
  }
  prevBtn = g.buttons.map(b => b.value > 0.5 || b.pressed);
}

addEventListener('gamepadconnected', ev => { idx = ev.gamepad.index; const n = (ev.gamepad.id || 'Gamepad').replace(/\(.*?\)/g, '').replace(/Vendor.*$/i, '').trim().slice(0, 32); toast('Gamepad terhubung: ' + n + (ev.gamepad.mapping === 'standard' ? '' : ' (mapping non-standar)'), 2.6); });
addEventListener('gamepaddisconnected', () => { idx = -1; if (foc) { foc.classList.remove('padfocus'); foc = null; } toast('Gamepad terputus', 1.8); if (mode() === 'race') tap('KeyP'); });
['pointerdown', 'touchstart'].forEach(t => addEventListener(t, () => { if (foc) { foc.classList.remove('padfocus'); foc = null; } }, true));
requestAnimationFrame(frame);
