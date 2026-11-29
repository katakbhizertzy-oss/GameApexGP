// APEX GP v33 — ANIMASI DRIVER TAMBAHAN. Memilih gestur untuk tiap driver dari keadaan balapan; gestur dimainkan oleh rig di cars.js lewat v.gest = {name, side}.
// Gestur: wave (melambai ke tribun), fist (mengepal ke lawan), thumb (jempol), point (menunjuk), visor (menyapu visor saat hujan), tap (mengetuk helm), neck (meregang leher), raise (tangan diangkat saat mobil mati).
// Pemicu: di grid (acak, tiap 3-8 dtk), kontak (tinju), menyalip/disalip (jempol/tunjuk/tinju), hujan (sapu visor tiap 10-18 dtk), mobil berhenti, servis pit selesai (jempol).
const st = new WeakMap(), R = Math.random;
export const GESTURES = ['wave', 'fist', 'thumb', 'point', 'visor', 'tap', 'neck', 'raise'];
export function updateGestures(race, playerVis, dt, o = {}) {
  if (!race) return; const grid = race.state === 'grid' || race.state === 'lights', order = race.order ? race.order() : [], rk = new Map(order.map((e, i) => [e, i]));
  for (const e of race.entries) { const v = e.isPlayer ? playerVis : e.vis && e.vis.cur; if (!v || !v.driver) continue; let s = st.get(e); if (!s) { s = { t: R() * 4, g: null, left: 0, rank: rk.get(e), hit: 0, rain: 8 + R() * 8, svc: false }; st.set(e, s); }
    const c = e.car; if (!e.isPlayer && v.near === false && !grid) { v.gest = null; continue; }
    s.left -= dt; if (s.left <= 0) { s.g = null; v.gest = null; } const play = (name, dur, side) => { if (s.g === 'raise') return; s.g = name; s.left = dur; v.gest = { name, side: side || (R() < 0.5 ? 1 : -1) }; };
    if (e.out && c.speed < 2) { if (s.g !== 'raise') { s.g = 'raise'; s.left = 1e9; v.gest = { name: 'raise', side: 1 }; } continue; }
    if (s.g === 'raise' && !e.out) { s.g = null; s.left = 0; v.gest = null; }
    if (grid) { s.t -= dt; if (s.t <= 0 && s.left <= 0) { s.t = 3 + R() * 5; play(['neck', 'visor', 'tap', 'wave', 'neck'][Math.floor(R() * 5)], 1.8 + R()); } continue; }
    if (c.hit && !s.hit && c.speed > 8) play('fist', 1.5); s.hit = c.hit ? 1 : 0;
    const r = rk.get(e); if (s.rank !== undefined && r !== undefined && r !== s.rank && s.left <= 0 && c.speed > 20) { if (r < s.rank) { if (R() < 0.7) play('thumb', 1.1); } else if (R() < 0.35) play(R() < 0.5 ? 'fist' : 'point', 1.2); } s.rank = r;
    if (o.wet > 0.3 && s.left <= 0) { s.rain -= dt; if (s.rain <= 0) { s.rain = 10 + R() * 8; play('visor', 1.4); } }
    const sv = !!(e.svc || (e.pit && e.pit.st === 'box')); if (s.svc && !sv && s.left <= 0) play('thumb', 1.2); s.svc = sv;
    if (e.finished && c.speed < 70 && s.left <= 0 && !e.isPlayer) play('wave', 2);
  }
}
export const clearGestures = race => { if (!race) return; for (const e of race.entries) { const v = e.vis && e.vis.cur; if (v) v.gest = null; } };
