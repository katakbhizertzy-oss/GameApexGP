// Mode garasi 2.5D (kamera samping lensa panjang + parallax + geser ganti mobil) dan tombol preset efek
const $ = id => document.getElementById(id);
const is25 = () => !!document.querySelector('#gViewMode .chip.on[data-v="25"]');
let tilt = 0, goal = 0, x0 = null;
export function gtCam(gv, psi, aspect) {
  tilt += (goal - tilt) * 0.12;
  gv.yaw = psi + Math.PI / 2 - 0.3 + tilt; gv.vel = 0; gv.px = 0; gv.py = 0;
  const dist = 11.5 * gv.dist / 6.2; // jarak tetap di dalam studio, layar sempit diatasi lewat fov
  const half = Math.max(Math.tan(12 * Math.PI / 180), 3.1 / (11.5 * aspect));
  return { pitch: 0.085, dist, fov: 2 * Math.atan(half) * 180 / Math.PI };
}
const g = $('s-garage');
g.addEventListener('pointerdown', e => { x0 = is25() && !e.target.closest('.chip,.gcam,.gbot,.gtopbar,.btn') ? e.clientX : null; });
addEventListener('pointermove', e => { if (x0 !== null) goal = Math.max(-0.28, Math.min(0.28, (x0 - e.clientX) / innerWidth)); });
addEventListener('pointercancel', () => { x0 = null; goal = 0; });
addEventListener('pointerup', e => {
  if (x0 === null) return; const d = e.clientX - x0; x0 = null; goal = 0;
  if (Math.abs(d) < 70) return;
  const m = [...$('gModels').children], i = m.findIndex(c => c.classList.contains('on')), next = m[i + (d < 0 ? 1 : -1)];
  if (next) next.click(); else $(d < 0 ? 'gNext' : 'gPrev').click();
});
new MutationObserver(() => { const s = $('gSweep'); s.classList.remove('run'); void s.offsetWidth; s.classList.add('run'); })
  .observe($('gInfoT'), { childList: true });
for (const [id, v] of [['fxOff', '0'], ['fxLite', '0.55'], ['fxOn', '1']])
  $(id).addEventListener('click', () => document.querySelectorAll(`#fxBox .chip[data-v="${v}"]`).forEach(c => c.click()));
