// APEX GP v29 — KESADARAN SEKITAR: driver menoleh ke arah lawan yang menyalip / sejajar. Dua pemicu: (1) lawan yang baru melewati kita (selisih peringkat) ditatap 1,8 detik,
// (2) mobil di samping (selisih jarak < 4,5 m, lateral 0,9-5 m) ditatap selama sejajar. v.glance = sudut yaw kepala (+ kiri / - kanan); v.near = dekat kamera (rig penuh tiap frame).
const st = new WeakMap();
export function updateAwareness(race, playerVis, dt, camPos) { let s = st.get(race); if (!s) { s = { t: 0, rank: new Map(), hold: new Map() }; st.set(race, s); }
  s.t -= dt; if (s.t > 0) return; s.t = 0.1; const now = race.raceT || 0, ents = race.entries, T = race.T, N = T.N, order = race.order(), rk = new Map(order.map((e, i) => [e, i]));
  if (s.rank.size) for (const e of ents) { const a = rk.get(e), b = s.rank.get(e); if (b !== undefined && a < b) for (const o of ents) { const ob = s.rank.get(o), oa = rk.get(o); if (ob !== undefined && ob < b && oa > a) s.hold.set(o, { tgt: e, until: now + 1.8 }); } }
  s.rank = rk;
  for (const e of ents) { const v = e.isPlayer ? playerVis : (e.vis && e.vis.cur); if (!v) continue; const c = e.car; let yaw = 0;
    if (c.speed > 10 && !e.finished) { let tgt = null; const h = s.hold.get(e); if (h && h.until > now) tgt = h.tgt; else { if (h) s.hold.delete(e); let best = 1e9;
        for (const o of ents) { if (o === e) continue; let da = o.car.idx - c.idx; if (da > N / 2) da -= N; if (da < -N / 2) da += N; const along = da * T.ds, dl = o.car.d - c.d; if (Math.abs(along) < 4.5 && Math.abs(dl) > 0.9 && Math.abs(dl) < 5) { const sc = Math.abs(along) + Math.abs(dl); if (sc < best) { best = sc; tgt = o; } } } }
      if (tgt) { const dl = tgt.car.d - c.d; yaw = (dl >= 0 ? 1 : -1) * (0.55 + 0.35 * Math.min(1, Math.abs(dl) / 3)); } }
    v.glance = yaw; if (!e.isPlayer && camPos) { const dx = c.x - camPos.x, dz = c.z - camPos.z; v.near = dx * dx + dz * dz < 900; } } }
