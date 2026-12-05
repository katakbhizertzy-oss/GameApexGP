// APEX GP v33 — SUARA SEKITAR: (1) KERUMUNAN: dengung tribun yang mengeras mendekati tribun (garis start + tiga titik lain), sorak saat pemain menyalip, finis, dan terkejut saat tabrakan;
// (2) PIT: pistol angin roda (4 roda, lepas lalu pasang), dentuman dongkrak, bunyi batas kecepatan pit lane, semua diposisikan menurut jarak dan sisi dari kamera;
// (3) LAWAN: decit ban lawan terdekat (3 suara), pindah gigi dan letupan lawan, hantaman antar-mobil, getar kerb, gemuruh guntur mengikuti kilat. Semua sintetis lewat WebAudio.
import { noise, burst, tone, shift as fxShift, backfire } from './fxsound.js?v=86';
import { engineSpec } from './carspec.js?v=151';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export function createAmbience(AC, out, camera) {
  const pan = AC.createStereoPanner ? () => AC.createStereoPanner() : null, bus = AC.createGain(); bus.gain.value = 1; bus.connect(out);
  // ---- kerumunan: noise -> bandpass 500 + 1400 -> gain
  const mkLoop = (f, q, type = 'bandpass') => { const s = AC.createBufferSource(); s.buffer = noise(AC); s.loop = true; s.loopStart = Math.random(); const fl = AC.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = AC.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(bus); s.start(); return { fl, g, s }; };
  const crowdA = mkLoop(520, 0.7), crowdB = mkLoop(1500, 1.1), squeal = [0, 1, 2].map(() => { const l = mkLoop(2100, 6); const p = pan ? pan() : null; if (p) { l.g.disconnect(); l.g.connect(p); p.connect(bus); } l.p = p; return l; });
  let cheer = 0, gasp = 0, cheerPrev = 0, thunderQ = [], pitT = new WeakMap(), lim = 0, prevGear = new WeakMap(), prevHit = new Map(), flashPrev = 0, tt = 0, stands = null, standsT = null, gunQ = [];
  const at = (x, z) => { const r = [1, 0, 0]; const q = camera.quaternion, vx = 1 - 2 * (q.y * q.y + q.z * q.z), vz = 2 * (q.x * q.z - q.w * q.y); const dx = x - camera.position.x, dz = z - camera.position.z, d = Math.hypot(dx, dz) || 1; return { d, pan: clamp((dx * vx + dz * vz) / d, -1, 1), g: 1 / (1 + d / 14) }; };
  function emit(x, z, fn, base = 1) { const a = at(x, z); if (a.g < 0.03) return; const g = AC.createGain(); g.gain.value = base * a.g; let p = null; if (pan) { p = pan(); p.pan.value = a.pan; g.connect(p); p.connect(bus); } else g.connect(bus); try { fn(g); } catch (e) { } setTimeout(() => { try { g.disconnect(); p && p.disconnect(); } catch (e) { } }, 1500); }
  const cheerBurst = k => { const t = AC.currentTime; for (const [f, q] of [[760, 2.2], [1180, 2.6], [1900, 1.8]]) { const s = AC.createBufferSource(); s.buffer = noise(AC); const fl = AC.createBiquadFilter(), g = AC.createGain(); fl.type = 'bandpass'; fl.frequency.setValueAtTime(f * 0.9, t); fl.frequency.linearRampToValueAtTime(f * 1.1, t + 1.2); fl.Q.value = q; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16 * k, t + 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2); s.connect(fl); fl.connect(g); g.connect(bus); s.start(t, Math.random(), 2.4); } };
  const gaspBurst = () => { const t = AC.currentTime, s = AC.createBufferSource(); s.buffer = noise(AC); const fl = AC.createBiquadFilter(), g = AC.createGain(); fl.type = 'bandpass'; fl.Q.value = 3; fl.frequency.setValueAtTime(1400, t); fl.frequency.exponentialRampToValueAtTime(600, t + 0.6); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.14, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9); s.connect(fl); fl.connect(g); g.connect(bus); s.start(t, Math.random(), 1); };
  const thunder = delay => setTimeout(() => { const t = AC.currentTime, s = AC.createBufferSource(); s.buffer = noise(AC); const fl = AC.createBiquadFilter(), g = AC.createGain(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(380, t); fl.frequency.exponentialRampToValueAtTime(70, t + 3); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t + 0.15); g.gain.setTargetAtTime(0.0001, t + 0.4, 0.9); s.connect(fl); fl.connect(g); g.connect(bus); s.start(t, Math.random(), 4); }, delay);
  const gun = (x, z, k = 1) => emit(x, z, g => { const t = AC.currentTime; for (let i = 0; i < 4; i++) { const t0 = t + i * 0.085; burst(AC, g, t0, { f: 2400, q: 1.6, peak: 0.34 * k, att: 0.004, dec: 0.06 }); tone(AC, g, t0, { f0: 190, f1: 150, type: 'sawtooth', peak: 0.12 * k, att: 0.004, dec: 0.06 }); } burst(AC, g, t + 0.4, { f: 900, q: 0.8, peak: 0.1 * k, dec: 0.1 }); }, 1);
  const clunk = (x, z) => emit(x, z, g => { const t = AC.currentTime; tone(AC, g, t, { f0: 120, f1: 40, peak: 0.5, dec: 0.18 }); burst(AC, g, t, { f: 1800, q: 1, peak: 0.25, dec: 0.05 }); });
  const crash = (x, z, k) => emit(x, z, g => { const t = AC.currentTime; burst(AC, g, t, { f: 900, q: 0.7, type: 'lowpass', peak: 0.6 * k, dec: 0.22 }); burst(AC, g, t, { f: 3000, q: 1, peak: 0.3 * k, dec: 0.06 }); tone(AC, g, t, { f0: 130, f1: 40, peak: 0.6 * k, dec: 0.2 }); });
  function buildStands(T) { const N = T.N, pts = []; for (const f of [0, 0.25, 0.5, 0.75]) { const i = Math.floor(N * f) % N; pts.push({ x: T.x[i] + Math.cos(T.psi[i]) * 40, z: T.z[i] - Math.sin(T.psi[i]) * 40, big: f === 0 }); } stands = pts; standsT = T; }
  return {
    cheer(k = 1) { cheerBurst(k); cheer = 3; }, gasp() { gaspBurst(); },
    update(dt, race, player, on, o = {}) {
      const now = AC.currentTime; tt += dt;
      if (!on || !race || !player) { crowdA.g.gain.setTargetAtTime(0, now, 0.2); crowdB.g.gain.setTargetAtTime(0, now, 0.2); for (const q of squeal) q.g.gain.setTargetAtTime(0, now, 0.05); return; }
      const T = race.T; if (standsT !== T) buildStands(T);
      // kerumunan
      let dmin = 1e9, big = 0; for (const s of stands) { const d = Math.hypot(s.x - camera.position.x, s.z - camera.position.z); if (d < dmin) { dmin = d; big = s.big ? 1 : 0.7; } }
      cheer = Math.max(0, cheer - dt); const lvl = (0.02 + 0.075 * clamp(1 - dmin / 200, 0, 1) * big) * (1 + (cheer > 0 ? 0.8 : 0)) * (o.rain > 0.5 ? 0.6 : 1); crowdA.g.gain.setTargetAtTime(lvl, now, 0.4); crowdB.g.gain.setTargetAtTime(lvl * 0.5 * (0.7 + 0.3 * Math.sin(tt * 0.9)), now, 0.4);
      // guntur mengikuti kilat (lonjakan main.js 'flash')
      const fl = o.flash || 0; if (fl > 0.5 && flashPrev <= 0.5) thunder(500 + Math.random() * 2500); flashPrev = fl;
      const ents = race.entries, cx = camera.position.x, cz = camera.position.z;
      // pit: pistol angin saat servis
      for (const e of ents) { const c = e.car; let ph = null; if (e.isPlayer && e.svc) ph = { t: e.svc.t, dur: e.svc.dur }; else if (e.pit && e.pit.st === 'box') ph = { t: e.pit.t, dur: e.pit.dur }; const st = pitT.get(e) || { a: false, b: false, c: false };
        if (ph) { if (!st.a && ph.t > 0.05) { st.a = true; clunk(c.x, c.z); } if (!st.b && ph.t > ph.dur * 0.18) { st.b = true; gun(c.x, c.z); } if (!st.c && ph.t > ph.dur * 0.62) { st.c = true; gun(c.x, c.z, 0.9); } if (ph.t > ph.dur - 0.12 && !st.d) { st.d = true; clunk(c.x, c.z); } } else { st.a = st.b = st.c = st.d = false; } pitT.set(e, st); }
      const me = player; lim -= dt; if (race.T.inPit && race.T.inPit(me.idx) && me.speed > 15 && lim <= 0) { lim = 0.55; tone(AC, bus, now, { f0: 1250, f1: 1250, peak: 0.05, att: 0.005, dec: 0.09 }); }
      // lawan: gigi, letupan, tabrakan, decit
      let sq = []; for (const e of ents) { if (e.isPlayer) continue; const c = e.car, dx = c.x - cx, dz = c.z - cz, d2 = dx * dx + dz * dz; if (d2 > 90 * 90) continue; const pg = prevGear.get(e); if (pg !== undefined && c.gear !== pg && !e.out) emit(c.x, c.z, g => fxShift(AC, g, c.gear > pg, 0.8), 0.7); prevGear.set(e, c.gear);
        const ph = prevHit.get(e) || 0; if (c.hit && !ph) crash(c.x, c.z, 1); prevHit.set(e, c.hit ? 1 : 0); if (c.thrS < 0.1 && c.speed > 60 && c.rpm > 11000 && Math.random() < dt * 0.3) emit(c.x, c.z, g => backfire(AC, g, engineSpec(e.carId).ev === 4 ? 1 : 0.6), 0.6);
        const sl = Math.max(Math.abs(c.alp ? c.alp[0] : 0), Math.abs(c.alp ? c.alp[1] : 0), c.lockN ? 0.2 : 0); if (sl > 0.09 && c.speed > 12) sq.push({ e, d2, sl }); }
      if (player.hit && !prevHit.get('p')) { crash(player.x, player.z, 1.2); gaspBurst(); } prevHit.set('p', player.hit ? 1 : 0);
      sq.sort((a, b) => a.d2 - b.d2); squeal.forEach((q, i) => { const s = sq[i]; if (!s) { q.g.gain.setTargetAtTime(0, now, 0.06); return; } const a = at(s.e.car.x, s.e.car.z); q.fl.frequency.setTargetAtTime(1700 + 900 * clamp(s.sl * 4, 0, 1), now, 0.05); q.g.gain.setTargetAtTime(clamp((s.sl - 0.08) * 1.4, 0, 0.12) * a.g * (o.wet ? 0.5 : 1), now, 0.05); if (q.p) q.p.pan.setTargetAtTime(a.pan, now, 0.05); });
    },
    // peristiwa dari main.js
    onOvertake() { this.cheer(0.8); }, onFinish(win) { this.cheer(win ? 1.6 : 1); },
    dispose() { try { crowdA.s.stop(); crowdB.s.stop(); squeal.forEach(q => q.s.stop()); bus.disconnect(); } catch (e) { } },
  };
}
