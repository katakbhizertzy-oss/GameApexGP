// 8 fitur tambahan: foto, mobil acak, favorit, satuan kecepatan, mode HUD, top speed, FPS, layar penuh
const $ = id => document.getElementById(id);
const get = (k, d) => { try { return JSON.parse(localStorage.getItem('apex-x-' + k)) ?? d; } catch (e) { return d; } };
const set = (k, v) => { try { localStorage.setItem('apex-x-' + k, JSON.stringify(v)); } catch (e) { } };
const el = (tag, props, parent) => parent.appendChild(Object.assign(document.createElement(tag), props));
const toast = t => { const n = $('xToast'); n.textContent = t; n.classList.add('on'); clearTimeout(n.t); n.t = setTimeout(() => n.classList.remove('on'), 1800); };
el('div', { id: 'xToast' }, document.body);

const bar = el('div', { id: 'xBar' }, $('s-garage').querySelector('.gwrap'));
const button = (text, fn) => el('button', { className: 'chip', textContent: text, onclick: fn }, bar);

// 1. Mode foto: sembunyikan UI sekejap lalu simpan PNG
button('📷 Foto', () => requestAnimationFrame(() => {
  if (!window.apexShot) return;
  const a = el('a', { href: window.apexShot(), download: 'apexgp-' + Date.now() + '.png' }, document.body);
  a.click(); a.remove(); toast('Foto disimpan');
}));
// 2. Mobil acak
button('🎲 Acak', () => {
  const t = [...$('gList').querySelectorAll('.gtile:not(.empty):not(.on)')];
  if (t.length) t[Math.floor(Math.random() * t.length)].click();
});
// 3. Favorit: tandai tim, tekan ★ untuk lompat antar favorit
let fav = get('fav', []);
const teamNow = () => $('gList').querySelector('.gtile.on')?.dataset.t;
const mark = () => { $('gList').querySelectorAll('.gtile').forEach(t => t.classList.toggle('fav', fav.includes(t.dataset.t))); };
button('☆ Tandai', () => {
  const id = teamNow(); if (!id) return;
  fav = fav.includes(id) ? fav.filter(f => f !== id) : [...fav, id]; set('fav', fav); mark();
  toast(fav.includes(id) ? 'Masuk favorit' : 'Dihapus dari favorit');
});
button('★ Favorit', () => {
  const t = [...$('gList').querySelectorAll('.gtile.fav:not(.on)')];
  if (!t.length) return toast('Belum ada favorit lain di filter ini');
  const all = [...$('gList').children], cur = all.findIndex(c => c.classList.contains('on'));
  (t.find(c => all.indexOf(c) > cur) || t[0]).click();
});
new MutationObserver(mark).observe($('gList'), { childList: true });

// 4-8. Opsi tambahan di layar Opsi
const box = el('div', { id: 'xOpts' }, $('fxBox').parentNode);
$('fxBox').after(box);
function choice(label, key, options, def, apply) {
  const wrap = el('div', {}, box); el('div', { className: 'lbl', textContent: label }, wrap);
  const row = el('div', { className: 'chips' }, wrap);
  const pick = v => { set(key, v); [...row.children].forEach(c => c.classList.toggle('on', c.dataset.v === v)); apply(v); };
  for (const [v, text] of options) el('div', { className: 'chip', textContent: text, onclick: () => pick(v) }, row).dataset.v = v;
  pick(get(key, def));
}
const onOff = [['0', 'Mati'], ['1', 'Nyala']];
// 4. km/h atau mph
choice('Satuan kecepatan', 'unit', [['kmh', 'km/h'], ['mph', 'mph']], 'kmh', v => {
  window.apexUnit = v; const s = $('spd').querySelector('small'); if (s) s.textContent = v === 'mph' ? 'mph' : 'km/h';
});
// 5. Mode HUD (tombol H saat balapan)
const HUDS = [['full', 'Lengkap'], ['mini', 'Minimal'], ['off', 'Sembunyi']];
choice('Tampilan HUD (tombol H)', 'hud', HUDS, 'full', v => { document.body.dataset.hud = v; });
addEventListener('keydown', e => {
  if (e.code !== 'KeyH' || e.repeat || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  const i = HUDS.findIndex(h => h[0] === document.body.dataset.hud), v = HUDS[(i + 1) % 3][0];
  document.body.dataset.hud = v; set('hud', v); toast('HUD: ' + HUDS[(i + 1) % 3][1]);
});
// 6. Top speed
const top = el('div', { id: 'xTop' }, $('dash'));
let best = 0, showTop = true;
choice('Catatan top speed', 'top', onOff, '1', v => { showTop = v === '1'; top.hidden = !showTop; });
new MutationObserver(() => {
  const n = parseInt($('spd').firstChild.textContent, 10) || 0;
  const kmh = window.apexUnit === 'mph' ? n * 1.60934 : n;
  if ($('hud').classList.contains('hide')) { best = 0; return; }
  if (kmh > best) best = kmh;
  const text = 'Top ' + Math.round(window.apexUnit === 'mph' ? best / 1.60934 : best);
  if (top.textContent !== text) top.textContent = text;
}).observe($('spd'), { childList: true, characterData: true, subtree: true });
// 7. Penghitung FPS
const fps = el('div', { id: 'xFps', hidden: true }, document.body);
let frames = 0, since = performance.now();
(function tick(now) {
  frames++;
  if (now - since >= 500) { fps.textContent = Math.round(frames * 1000 / (now - since)) + ' FPS'; frames = 0; since = now; }
  requestAnimationFrame(tick);
})(since);
choice('Penghitung FPS', 'fps', onOff, '0', v => { fps.hidden = v !== '1'; });
// 8. Layar penuh
el('div', { className: 'btn sm2', textContent: 'Layar penuh / keluar', onclick: () => {
  const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
  p?.catch(() => toast('Browser menolak layar penuh'));
} }, box);
