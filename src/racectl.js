// APEX GP v30 — KENDALI BALAPAN: bendera kuning/merah, safety car, pit lane + pitstop, steward (batas lintasan, tabrakan, SC), kerusakan.
// Modul murni (tanpa render) agar bisa diuji di Node. Dipasang oleh Race (ai.js) bila cfg.rules = true.
import { Track, P, PIT } from './sim.js';
import { aiPitCall, advise, fuelPlan, pickDry, COMP_NAME, maxWear } from './strategy.js';
import { bestFor } from './wxdyn.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const boxS = (T, slot) => T.pit.BOX0 + T.pit.BOXDX * slot;

export class RaceControl {
  constructor(race) { this.r = race; this.T = race.T; this.mode = 'green'; this.yellow = [0, 0, 0]; this.scLaps = 0; this.scN = 0; this.reds = 0; this.t = 0; this.ord = race.entries.slice(); this.ordT = 0; this.heavy = -99; this.heavyAt = -99;
    this.byCar = new Map(race.entries.map(e => [e.car, e])); this.lc = 0; this.redWait = 0; this.holdT = 0; this.cool = 0; this.pairCool = new Map(); this.stats = { sc: 0, red: 0, pen: 0, stops: 0, yellowT: 0 };
    race.entries.forEach(e => { e.stopT = 0; e.tl = 0; e.tlOn = false; e.scSpd = 0; e.pit = null; e.pitReq = null; e.stops = 0; e.pitBias = 0.92 + Math.random() * 0.2; e.rx = 0.5 + Math.random() * 3.5; e.gamble = Math.random() < 0.15; e.burn = 0; e.fuelLap = null; e.penLog = []; e.dPrev = 0; e.dd = 0; e.mmT = 0; e.advT = 0; }); }
  emit(type, text, o = {}) { const ev = this.r.events; ev.push({ t: this.r.raceT, type, text, ...o }); if (ev.length > 60) ev.splice(0, ev.length - 60); }
  pitOpen() { return this.mode !== 'red' && this.T.pitOK; }
  s(e) { const c = e.car, T = this.T, i = c.idx < 0 ? 0 : c.idx, al = (c.x - T.x[i]) * Math.sin(T.psi[i]) + (c.z - T.z[i]) * Math.cos(T.psi[i]); let s = i * T.ds + al; if (s > T.L / 2) s -= T.L; return s; }
  // ---- permintaan pit (pemain: tombol PIT; AI: strategi) ----
  pitCall(e, compound) { if (!this.pitOpen() || e.out || e.finished || e.pit) return false; e.pitReq = compound || e.car.setup.compound; if (e.isPlayer) this.emit('radio', `Box, box. Masuk pit lap ini, ban ${COMP_NAME[e.pitReq]}.`, { key: 'pitcall', prio: true }); return true; }
  pitCancel(e) { if (e.pitReq && !e.pit) { e.pitReq = null; return true; } return false; }
  // ---- kontrol masukan per mobil, dipanggil dari Race.step ----
  shape(e, i, dt, go) {
    if (!go || e.out) return i; const c = e.car; let o = i;
    if (this.mode === 'red') return { ...o, thr: 0, brk: clamp(c.u * 0.5, 0.25, 1), drs: false };
    if (e.pit) { o = this.pitDrive(e, dt); if (e.pit && e.pit.st === 'box') return o; }
    if (e.isPlayer && e.pitReq && !e.pit && this.T.pitOK && this.pitOpen()) { const s = this.s(e), En = this.T.pit.ENTRY; if (s > En - 170 && s < En + 45) this.steerTo(c, this.T.pit.side * 4.8, 16 + 0.45 * c.speed); } // bantuan arah: menuju sisi pit sebelum zona masuk
    const cap = this.cap(e, o); if (c.u > cap) o = { ...o, thr: 0, brk: Math.max(o.brk || 0, clamp((c.u - cap) * 0.25, 0, 1)), drs: false };
    return o; }
  cap(e) { const c = e.car; let cap = 1e9;
    if (this.mode === 'sc' && !(e.pit && e.pit.st !== 'req')) { const k = this.ord.indexOf(e); cap = k <= 0 ? PIT.SC : (() => { const a = this.ord[k - 1], gap = (this.r.prog(a) - this.r.prog(e)) * this.T.ds - 4; return clamp(Math.min(PIT.SC * 1.35, a.car.speed + (gap - 14) * 0.6), 4, PIT.SC * 1.35); })();
      if (e.isPlayer) { if (c.speed > cap * 1.12) e.scSpd += 0.0083; else e.scSpd = Math.max(0, e.scSpd - 0.0083); } }
    if (e.pitReq && !e.pit && this.T.pitOK && this.pitOpen()) { const s = this.s(e), En = this.T.pit.ENTRY; if (s < En && s > En - 220) cap = Math.min(cap, Math.sqrt(32 * 32 + 2 * 30 * (En - s)), Math.max(this.vCurve(c, 90), 26)); } // bersiap masuk pit: mengerem sebelum zona masuk
    if (!e.isPlayer && this.mode !== 'sc' && this.yellow[Math.floor(3 * Math.max(0, c.idx) / this.T.N)]) cap = Math.min(cap, 52);
    return cap; }
  // ---- autopilot pit lane (pemain dan AI): steering + kecepatan sepanjang jalur pit ----
  pitDrive(e, dt) { const p = e.pit, c = e.car, T = this.T, s = this.s(e), sp = c.speed; const bs = boxS(T, e.slot), Q = T.pit, sd = Q.side;
    let off, vt;
    if (p.st === 'in') {
      if (s < Q.ENTRY + 60) off = p.startOff + (PIT.FAST - p.startOff) * sm((s - Q.ENTRY) / 60); else if (s < bs - 14) off = PIT.FAST; else off = PIT.FAST + (PIT.BOXD - PIT.FAST) * sm((s - (bs - 14)) / 11);
      const toLim = Math.max(0, Q.LIMIT - s), vBrake = Math.sqrt(PIT.VLIM ** 2 + 2 * 26 * toLim), rem = bs - s, vStop = rem > 0 ? Math.sqrt(2 * 5 * Math.max(0, rem - 0.2)) : 0;
      vt = Math.min(s < Q.LIMIT ? vBrake : PIT.VLIM, vStop, 90); if (s < Q.ENTRY + 60) vt = Math.min(vt, 34); vt = Math.min(vt, Math.max(this.vCurve(c), PIT.VLIM)); if (rem < 0.35 && sp < 1.2) { p.st = 'box'; p.t = 0; p.dur = this.stopTime(e); this.emit('pit', `${e.name}: pit stop`, { id: e.id, box: true }); }
    } else if (p.st === 'box') { p.t += dt; c.setSteer(0); if (p.t >= p.dur) this.finishService(e); return { thr: 0, brk: 1, drs: false, up: false, down: false }; }
    if (p.st === 'out') {
      if (s < bs + 8) off = PIT.BOXD + (PIT.FAST - PIT.BOXD) * sm((s - (bs - 1)) / 9); else if (s < Q.EXIT) off = PIT.FAST; else off = PIT.FAST * (1 - sm((s - Q.EXIT) / (Q.EXIT2 - Q.EXIT)));
      vt = s < Q.EXIT ? PIT.VLIM : 60; if (s >= Q.EXIT2 - 3) { this.exitPit(e); return { thr: 0.6, brk: 0, drs: false, up: false, down: false }; } }
    for (const o of this.r.entries) { if (o === e || !o.pit || o.pit.st === 'box' || o.pit.st === 'req') continue; const gap = this.s(o) - s; if (gap > 0 && gap < 40 && Math.abs((o.car.d - c.d) * sd) < 2.6) vt = Math.min(vt ?? 20, Math.max(0, o.car.speed + (gap - 9) * 0.8)); } // antre di pit lane: jaga jarak dengan mobil di depan
    this.steerTo(c, (off ?? 0) * sd, 14 + 0.5 * sp);
    return { thr: clamp(((vt ?? 20) - c.u) * 0.5, 0, 1), brk: clamp((c.u - (vt ?? 20)) * 0.35, 0, 1), drs: false, up: false, down: false }; }
  vCurve(c, dist = 70) { const T = this.T, N = T.N, i0 = c.idx < 0 ? 0 : c.idx, n = Math.ceil(dist / T.ds); let kmax = 1e-4; for (let k = 0; k <= n; k++) kmax = Math.max(kmax, Math.abs(T.k[(i0 + k) % N])); return Math.sqrt(20 / kmax); } // kecepatan aman menurut tikungan terdekat di depan
  steerTo(c, off, Ld) { const T = this.T, N = T.N, i = c.idx < 0 ? 0 : c.idx, j = (i + Math.round(Ld / T.ds)) % N, px = T.x[j] + Math.cos(T.psi[j]) * off, pz = T.z[j] - Math.sin(T.psi[j]) * off;
    const e0 = Math.atan2(px - c.x, pz - c.z) - c.psi, e = Math.atan2(Math.sin(e0), Math.cos(e0)), dl = Math.atan(2 * P.L * Math.sin(e) / Ld); c.setSteer(dl / (0.3 / (1 + (c.u / 45) ** 2))); }
  stopTime(e) { const wing = e.car.dmg.wing > 0.25 ? 2.6 : 0, base = e.isPlayer ? 2.5 : 2.1; return base + Math.random() * (e.isPlayer ? 0.7 : 0.9) + (Math.random() < 0.06 ? 2.5 : 0) + wing; } // jarang ada baut macet
  finishService(e) { const p = e.pit, c = e.car; if (e.isPlayer) this.r.fullService(e, p.next); else { c.freshTyres(p.next, 72); if (c.dmg.wing > 0) c.repairWing(); e.stops++; this.stats.stops++; } p.st = 'out';
    if (e.isPlayer) this.emit('radio', `Ban ${COMP_NAME[p.next]} terpasang. Batas kecepatan pit lane, lalu gas.`, { key: 'pitdone', prio: true }); }
  exitPit(e) { e.pit = null; e.pitReq = null; if (e.drv) { e.drv.off = e.car.d; e.drv.passT = 0; } e.out_ = false; }
  // ---- langkah utama per sub-step fisika ----
  step(dt, go) { const r = this.r, T = this.T; if (!go) return; this.t += dt; this.ordT -= dt; this.cool -= dt;
    if (this.ordT <= 0) { this.ordT = 0.1; this.ord = r.order(); }
    const leader = this.ord[0]; if (leader && leader.cross !== this.lc) { this.lc = leader.cross; this.onLeaderLap(leader); }
    for (const e of r.entries) { const c = e.car; if (c.idx < 0) continue; e.dd = (c.d - e.dPrev) / Math.max(dt, 1e-4); e.dPrev = c.d;
      // berhenti di lintasan (bukan di pit)? = insiden
      if (!e.pit && !e.finished && r.raceT > 8 && c.speed < 2.5 && this.mode !== 'red' && !(T.pitOK && c.d * T.pit.side > Track.HW + 0.5 && T.inPit(c.idx))) e.stopT += dt; else e.stopT = 0; if (e.cross !== e.crossPrev) { e.crossPrev = e.cross; if (e.fuelLap != null && e.cross > 1) e.burn = e.burn ? 0.6 * e.burn + 0.4 * (e.fuelLap - c.fuelKg) : e.fuelLap - c.fuelKg; e.fuelLap = c.fuelKg; }
      if (e.pit && e.pit.st === 'in') { e.pit.stuck = c.speed < 1 && !(Math.abs(this.s(e) - boxS(T, e.slot)) < 1.5) ? (e.pit.stuck || 0) + dt : 0; if (e.pit.stuck > 8) { e.pit = null; e.pitReq = null; if (e.drv) e.drv.stuck = 7; } }
      // pit: transisi dari 'req' ke 'in' di zona masuk
      if (e.pitReq && !e.pit && T.pitOK) { const s = this.s(e); if (s >= T.pit.ENTRY && s < T.pit.ENTRY + 45 && this.pitOpen()) { e.pit = { st: 'in', next: e.pitReq, t: 0, dur: 0, startOff: clamp(c.d * T.pit.side, -6, PIT.FAST) }; if (e.drv) e.drv.off = c.d; } }
      // batas lintasan (steward)
      if (e.isPlayer && r.cfg.stewards !== false && this.mode === 'green') { const out = c.wd.every(d => Math.abs(d) > (T.real ? T.lim(c.idx, d) : Track.HW) + 0.1) && !T.inPit(c.idx) && !e.pit && c.speed > 8; if (out && !e.tlOn) { e.tl++; if (e.tl >= 3 && (e.tl - 3) % 3 === 0) this.penalize(e, 5, 'melewati batas lintasan berulang kali'); else if (e.isPlayer && e.tl <= 2) this.emit('radio', `Peringatan batas lintasan ${e.tl} dari 3.`, { key: 'tl' + e.tl, prio: true }); } e.tlOn = out; }
      if (e.isPlayer && e.scSpd > 3 && this.mode === 'sc') { e.scSpd = 0; e.scCount = (e.scCount || 0) + 1; if (e.scCount >= 2) this.penalize(e, 5, 'ngebut di bawah safety car'); else this.emit('radio', 'Kamu terlalu cepat di bawah safety car. Turunkan kecepatan.', { key: 'scspd', prio: true }); } }
    this.flagsAndIncidents(dt); this.modeStep(dt); this.aiDecisions(dt); }
  onLeaderLap(l) { const r = this.r; if (this.mode === 'sc') { this.scLaps--; if (this.scLaps === 1) this.emit('flag', 'Safety car masuk pit lane lap ini. Bersiap restart.', { key: 'scin', prio: true }); else if (this.scLaps <= 0) { this.mode = 'green'; this.yellow = [0, 0, 0]; this.emit('flag', 'Hijau! Balapan dilanjutkan.', { key: 'green', prio: true }); } } }
  flagsAndIncidents(dt) { const r = this.r, N = this.T.N; const y = [0, 0, 0]; let stopped = 0, leaderLastLap = (r.cfg.laps || 1) - (this.ord[0] ? this.ord[0].cross : 0) <= 0;
    for (const e of r.entries) { if (e.stopT > 2.5 && !e.pit && Math.abs(e.car.d) < 16) { y[Math.floor(3 * Math.max(0, e.car.idx) / N)] = 1; stopped++; if (e.stopT > 3.2 && !e.flagged) { e.flagged = true; if (this.mode === 'green') this.emit('flag', `Bendera kuning sektor ${Math.floor(3 * Math.max(0, e.car.idx) / N) + 1}.`, { key: 'yellow', prio: true }); }
        if (this.mode === 'green' && !leaderLastLap && !e.scDone && e.stopT > 7 && this.scN < 2 && this.cool <= 0) { e.scDone = true; this.deploySC(e.out ? 'mobil mogok' : 'mobil berhenti di lintasan'); } }
      else if (e.stopT === 0) e.flagged = false; }
    if (this.mode === 'green' || this.mode === 'sc') { if (y.some(Boolean) && !this.yellow.some(Boolean)) this.stats.yellowT += 0; this.yellow = this.mode === 'sc' ? [1, 1, 1] : y; }
    if (this.mode !== 'red' && this.reds < 1 && !r.entries.some(e => e.finished) && !leaderLastLap && (stopped >= 4 || r.raceT - this.heavyAt < 2.5 && this.heavy > 26 && stopped >= 2)) this.redFlag('kecelakaan besar'); }
  retire(e) { const c = e.car, T = this.T, i = Math.max(0, c.idx), sd = c.d >= 0 ? 1 : -1, mv = sd * 20.5 - c.d; c.x += Math.cos(T.psi[i]) * mv; c.z -= Math.sin(T.psi[i]) * mv; c.u = c.v = c.r = 0; } // mobil mogok disingkirkan marshal ke sisi lintasan
  deploySC(why) { this.mode = 'sc'; this.scN++; this.scLaps = 2; this.cool = 40; this.stats.sc++; this.yellow = [1, 1, 1]; this.emit('flag', `SAFETY CAR: ${why}. Pit lane terbuka, dilarang menyalip.`, { key: 'sc', prio: true }); }
  redFlag(why) { this.mode = 'red'; this.reds++; this.stats.red++; this.redWait = 0; this.holdT = 0; this.yellow = [1, 1, 1]; for (const e of this.r.entries) { e.pitReq = null; if (e.pit && e.pit.st === 'in' && this.s(e) < this.T.pit.ENTRY + 60) e.pit = null; } this.emit('flag', `BENDERA MERAH: ${why}. Hentikan mobil.`, { key: 'red', prio: true }); }
  modeStep(dt) { if (this.mode === 'sc') { this.scT = (this.scT || 0) + dt; if (this.scT > 8) for (const e of this.r.entries) if (e.out && Math.abs(e.car.d) < 16 && e.car.speed < 1) this.retire(e); } else this.scT = 0; if (this.mode !== 'red') return; const r = this.r; if (this.holdT > 0) { this.holdT -= dt; if (this.holdT <= 0) this.restart(); return; }
    if (r.entries.every(e => e.out || e.car.speed < 1.2 || e.pit && e.pit.st === 'box')) { this.redWait += dt; if (this.redWait > 3) { this.holdT = 10; this.emit('flag', 'Mobil berhenti. Restart standing dalam 10 detik. Ban gratis.', { key: 'redwait', prio: true }); } } else this.redWait = 0; }
  restart() { const r = this.r, T = this.T, N = T.N, ord = this.ord = r.order(), Lr = Math.max(1, ord[0].cross); let k = 0;
    for (const e of ord) { if (e.out) continue; const c = e.car, idx = (N - 2 - 2 * k + N) % N, off = k % 2 ? -2.2 : 2.2, keep = { fuel: c.fuelKg, wear: c.wear.slice(), Tt: c.T.slice(), Tc: c.Tc.slice(), flat: c.flat.slice(), grain: c.grain.slice(), dmg: c.dmg, punct: c.punct.slice(), env: c.env, ers: c.ers, ersMode: c.ersMode };
      c.reset(T.x[idx] + Math.cos(T.psi[idx]) * off, T.z[idx] - Math.sin(T.psi[idx]) * off, T.psi[idx]); c.idx = idx; c.fuelKg = keep.fuel; c.T = keep.Tt; c.Tc = keep.Tc; c.flat = keep.flat; c.grain = keep.grain; c.dmg = keep.dmg; c.punct = keep.punct; c.env = keep.env; c.wear = [0, 0, 0, 0]; c.ers = keep.ers; if (keep.ersMode != null) c.ersMode = keep.ersMode;
      e.cross = Lr - 1; e.prev = idx; e.lapStart = r.raceT; e.stopT = 0; e.flagged = false; e.pit = null; e.pitReq = null; e.scDone = false; if (e.drv) { e.drv.off = off; e.drv.goT = 0; e.drv.stuck = 0; } k++; }
    r.player.jump = false; this.mode = 'green'; this.yellow = [0, 0, 0]; this.restarts = (this.restarts || 0) + 1; this.lc = Lr - 1; r.state = 'lights'; r.lightT = 0; r.reds = 0; r.hold = 0.8 + Math.random() * 1.2; r.restarted = (r.restarted || 0) + 1; this.emit('flag', 'Restart standing. Lampu merah.', { key: 'restart', prio: true }); }
  // ---- keputusan AI (tiap 0.5 dtk) dan saran radio untuk pemain ----
  aiDecisions(dt) { const r = this.r; this.aiT = (this.aiT || 0) - dt; if (this.aiT > 0) return; this.aiT = 0.5;
    for (const e of r.entries) { if (e.out || e.finished) continue; if (!e.isPlayer) { if (!e.pit) { const call = aiPitCall(r, e); if (call) e.pitReq = call; } const fp = fuelPlan(r, e); if (e.car.setup.engine !== fp && (fp === 'lean' || e.car.setup.engine === 'lean')) e.car.setup.engine = fp; }
      else { e.advT -= 0.5; if (e.advT <= 0) { const a = advise(r, e); if (a.length) { const m = a[0]; this.emit('radio', m.text, { key: m.key, prio: m.prio }); e.advT = 12; } } } } }
  // ---- steward ----
  penalize(e, secs, why) { e.pen += secs; e.penLog.push({ secs, why, t: this.r.raceT }); this.stats.pen++; this.emit('penalty', `${e.name}: +${secs} dtk, ${why}`, { id: e.id, secs, player: !!e.isPlayer, key: 'pen' + (e.id || e.name) + this.stats.pen, prio: true }); }
  contact(A, B, sev, fa, fb) { const r = this.r, ea = this.byCar.get(A), eb = this.byCar.get(B); if (!ea || !eb) return; const dk = ea.slot * 64 + eb.slot, dl = this.dmgCool || (this.dmgCool = new Map()), ld = dl.get(dk); if (ld != null && r.raceT - ld < 0.4) return; dl.set(dk, r.raceT); this.damage(ea, sev, fa); this.damage(eb, sev, fb); if (sev > 14) { this.heavy = sev; this.heavyAt = r.raceT; }
    if (r.cfg.stewards === false || sev < (ea.isPlayer || eb.isPlayer ? 3.5 : 6)) return; const key = ea.slot < eb.slot ? ea.slot + '-' + eb.slot : eb.slot + '-' + ea.slot, last = this.pairCool.get(key); if (last != null && r.raceT - last < 5) return; this.pairCool.set(key, r.raceT);
    const N = this.T.N, ds = this.T.ds, al = (((A.idx - B.idx) % N + N + N / 2) % N - N / 2) * ds; // + : A di depan B
    let guilty = null; if (Math.abs(al) > 1.2) guilty = al > 0 ? eb : ea; // tabrak dari belakang
    else { const toward = (x, y) => x.dd * Math.sign(y.car.d - x.car.d); const ta = toward(ea, eb), tb = toward(eb, ea); if (ta > 0.9 && ta > tb + 0.5) guilty = ea; else if (tb > 0.9 && tb > ta + 0.5) guilty = eb; }
    if (!guilty) { if (ea.isPlayer || eb.isPlayer) this.emit('radio', 'Kontak, steward menilai insiden balapan. Tidak ada tindakan.', { key: 'racinginc', prio: false }); return; }
    this.penalize(guilty, sev > 12 ? 10 : 5, 'penyebab tabrakan'); }
  damage(e, sev, front) { if (sev < 4.5) return; this.r.damageCar(e, sev, front, 0); }
}
