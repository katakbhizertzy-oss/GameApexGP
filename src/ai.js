// AI drivers + race management. Pure JS (no rendering) so it can be tested in Node.
// v31: SERVIS BOX OTOMATIS - berhenti di zona hijau pit box (semua sirkuit/mode) = ban baru, perbaikan total, bahan bakar & ERS penuh.
import { Car, Track, P, PIT } from "./sim.js";
import { RaceControl } from "./racectl.js?v=130";
import { WeatherDyn, bestFor } from "./wxdyn.js";
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const plans = new Map();
export let A0 = 9.5, C2 = 0.0026; export const tune = (a0, c2) => { A0 = a0; C2 = c2; plans.clear(); };      // planner: lateral accel budget = A0*pace^2 + C2*hs*v^2 (aero grows with v^2); tuned in tests/race-test.mjs
// 11 rivals, each with their own traits: pace, braking nerve, high-speed commitment, aggression (overtake/defend), consistency, start reaction
export const DRIVERS = [
  { name: 'Alvarez', num: 7, pace: 1.00, brake: 1.05, hs: 1.02, aggr: 0.5, incons: 0.008, start: 0.9, hue: 4.19, note: 'konsisten, jarang salah' },
  { name: 'Brandt', num: 11, pace: 0.99, brake: 1.10, hs: 0.98, aggr: 0.95, incons: 0.016, start: 0.8, hue: 1.05, note: 'agresif, rem sangat telat' },
  { name: 'Okafor', num: 23, pace: 0.99, brake: 1.00, hs: 1.06, aggr: 0.6, incons: 0.032, start: 0.6, hue: 2.30, note: 'cepat tapi sering salah' },
  { name: 'Tanaka', num: 14, pace: 0.97, brake: 0.98, hs: 1.04, aggr: 0.3, incons: 0.008, start: 0.7, hue: 5.20, note: 'tenang, kuat di tikungan cepat' },
  { name: 'Moreau', num: 3, pace: 0.96, brake: 1.04, hs: 0.97, aggr: 0.7, incons: 0.020, start: 1.0, hue: 3.10, note: 'start terbaik' },
  { name: 'Lindqvist', num: 16, pace: 0.95, brake: 0.96, hs: 1.05, aggr: 0.4, incons: 0.012, start: 0.5, hue: 0.45, note: 'halus, hemat ban' },
  { name: 'Costa', num: 55, pace: 0.94, brake: 1.08, hs: 0.95, aggr: 0.85, incons: 0.024, start: 0.8, hue: 5.80, note: 'nekat saat menyalip' },
  { name: 'Novak', num: 44, pace: 0.93, brake: 1.00, hs: 1.00, aggr: 0.5, incons: 0.015, start: 0.6, hue: 2.70, note: 'seimbang' },
  { name: 'Haddad', num: 27, pace: 0.92, brake: 0.95, hs: 1.02, aggr: 0.35, incons: 0.010, start: 0.4, hue: 3.60, note: 'hati-hati' },
  { name: 'Ivanov', num: 77, pace: 0.91, brake: 1.02, hs: 0.96, aggr: 0.75, incons: 0.028, start: 0.7, hue: 1.60, note: 'emosional' },
  { name: 'Kuroda', num: 99, pace: 0.90, brake: 0.97, hs: 1.00, aggr: 0.45, incons: 0.018, start: 0.5, hue: 4.80, note: 'rookie' },
];
export const DIFF = { mudah: 0.88, sedang: 0.94, sulit: 1.0 };
// v117 KEPRIBADIAN AI (hanya kesulitan sedang & sulit; mudah = perilaku lama). agresif: rem telat, menyalip rapat, bertahan keras, lebih rawan salah saat menyerang;
// defensif: jaga jarak, menutup garis, jarang salah; panik: ditekan lama / baru disalip -> sering salah; tenang: stabil, sedikit salah.
export const PERS_BY_NAME = { Brandt: 'agresif', Costa: 'agresif', Moreau: 'agresif', Ivanov: 'panik', Okafor: 'panik', Kuroda: 'panik', Tanaka: 'defensif', Haddad: 'defensif', Lindqvist: 'defensif', Alvarez: 'tenang', Novak: 'tenang' };
export const PERS_LABEL = { agresif: 'Agresif', defensif: 'Defensif', panik: 'Mudah panik', tenang: 'Tenang' };
export function personalityOf(prof) { if (!prof) return 'tenang'; if (PERS_BY_NAME[prof.name]) return PERS_BY_NAME[prof.name]; const a = prof.aggr ?? 0.5, i = prof.incons ?? 0.015; return a >= 0.7 ? 'agresif' : i >= 0.02 ? 'panik' : a <= 0.4 ? 'defensif' : 'tenang'; }
export const persOn = d => d === 'sedang' || d === 'sulit';
export function speedPlan(T, pace, brake, hs) {
  const key = (T.id || 'x') + T.N + '|' + [pace, brake, hs].map(x => x.toFixed(3)).join('|'); if (plans.has(key)) return plans.get(key);
  const N = T.N, vl = new Float64Array(N), a0 = A0 * pace * pace, c2 = C2 * hs;
  for (let i = 0; i < N; i++) { const k = Math.abs(T.k[i]); vl[i] = k > c2 + 0.0004 ? Math.min(100, Math.sqrt(a0 / (k - c2))) : 100; }
  for (let it = 0; it < 2; it++) for (let i = 2 * N - 1; i >= 0; i--) { const a = i % N, b = (i + 1) % N; vl[a] = Math.min(vl[a], Math.sqrt(vl[b] ** 2 + 2 * 28 * brake * T.ds)); }
  plans.set(key, vl); return vl;
}
const lineCache = new WeakMap();
export function racingLine(T) { if (lineCache.has(T)) return lineCache.get(T); const N = T.N, o = new Float64Array(N);
  for (let i = 0; i < N; i++) { let s = 0; for (let k = -10; k <= 10; k++) s += T.k[(i + k + N) % N]; let v = s / 21 * 450; if (T.real) { const hi = Math.max(0.3, Math.min(4, T.wallD(i, 1) - 1.4, T.aL[i] - 1.0)), lo = Math.max(0.3, Math.min(4, T.wallD(i, -1) - 1.4, T.aR[i] - 1.0)); v = clamp(v, -lo, hi); } o[i] = clamp(v, -4, 4); } lineCache.set(T, o); return o; }   // v118b: garis balap tidak melewati pembatas pada sirkuit realistis

export class Driver {
  constructor(T, car, prof, diff) { this.T = T; this.car = car; this.prof = prof; this.diff = diff; this.pace = prof.pace * diff; this.plan = speedPlan(T, this.pace, prof.brake, prof.hs); this.line = racingLine(T); this.off = 0; this.ph = Math.random() * 20; this.t = 0; this.cruise = false; this.stuck = 0; this.defT = 0; this.goT = 0; this.passSide = 0; this.passT = 0; this.wxk = 1; this.mist = 0; this.mistSide = 1; this.mistakes = false; this.mistMul = 1; this.pers = null; this.pressT = 0; this.passedT = 0; this.lastChaser = null; }
  // v28c: AI menyesuaikan kecepatan tikungan/pengereman/aero dengan atribut mobilnya (grip -> akar karena a_lateral ~ pace^2)
  setPerf(p) { const g = clamp(p.grip, 0.8, 1.15), ae = clamp(p.aero, 0.5, 1.15), cap = g * (0.55 + 0.45 * ae); // kapasitas tikungan: grip penuh + downforce (berkurang bila aero rendah)
    this.pace = this.prof.pace * this.diff * Math.sqrt(cap) * (cap < 0.99 ? 1 - 1.0 * (0.99 - cap) : 1); this.plan = speedPlan(this.T, this.pace, this.prof.brake * clamp(p.brk, 0.8, 1.1) * Math.sqrt(cap), this.prof.hs * Math.pow(ae, 1.5)); }
  drive(dt, cars, go, hasLaunched) {
    const T = this.T, c = this.car, N = T.N; this.t += dt; if (!go) { this.goT = 0; return { thr: 0, brk: 1, drs: false }; }
    this.goT += dt; const react = 0.15 + (1 - this.prof.start) * 0.5; if (this.goT < react) return { thr: 0, brk: 1, drs: false };
    const i = c.idx < 0 ? 0 : c.idx, sp = c.speed, Ld = 10 + 0.35 * sp, j = (i + Math.round(Ld / T.ds)) % N, ag = this.prof.aggr;
    let tgt = this.line[j], vcap = 1e9, ahead = false, behind = null, chaser = null; const pers = this.pers, gk = pers === 'agresif' ? 0.8 : pers === 'defensif' ? 1.25 : 1, defN = pers === 'agresif' ? 20 : 14, defOK = pers === 'agresif' || pers === 'defensif' || ag > 0.6;
    for (const o of cars) { if (o === c) continue; let da = (o.idx - i + N) % N; if (da > N / 2) da -= N; const along = da * T.ds, dl = o.d - c.d; if (pers) { if (along < 0 && along > -26 && Math.abs(dl) < 3.2 && (!chaser || along > chaser.along)) chaser = { o, along }; if (o === this.lastChaser && along > 0 && along < 12) this.passedT = 4; }
      if (along > 0 && along < 42) { if (Math.abs(dl) < 2.6) { ahead = along < 55;
          if (this.passT <= 0) { // choose side with more room / inside of the next corner; aggressive drivers commit later
            const kk = T.k[(i + Math.round(60 / T.ds)) % N], inside = kk > 0 ? 1 : -1; let side = dl > 0 ? -1 : 1; if (Math.abs(dl) < 0.8) side = inside; this.passSide = side; this.passT = 1.2; }
          tgt = clamp(o.d + this.passSide * (3.0 - 0.5 * ag - (pers === 'agresif' ? 0.7 : pers === 'defensif' ? -0.5 : 0)), -5.6, 5.6); }
        const gdes = (5 + 0.18 * sp) * gk; if (along < gdes * 1.6 && Math.abs(dl) < 2.1) vcap = Math.min(vcap, Math.max(o.speed * 0.85, o.speed + (along - gdes) * 0.9)); }
      else if (along < 0 && along > -defN && Math.abs(dl) < 2.4 && defOK && sp > 30) { behind = o; } }
    if (this.passT > 0) this.passT -= dt;
    let pr = 0, pas = 0; if (pers) { this.pressT = chaser ? Math.min(8, this.pressT + dt) : Math.max(0, this.pressT - dt * 0.7); this.lastChaser = chaser ? chaser.o : null; if (this.passedT > 0) this.passedT -= dt; pr = Math.min(1, this.pressT / 3); pas = this.passedT > 0 ? 1 : 0; }
    if (behind && !ahead) { const k = T.k[(i + Math.round(40 / T.ds)) % N]; if (Math.abs(k) < (pers === 'agresif' ? 0.004 : 0.002)) tgt = clamp(behind.d * 0.7, -4, 4); } // defend on straights: cover the line once, no weaving
    if (this.mist > 0) tgt = this.off + this.mistSide * 6;
    this.off += clamp(tgt - this.off, -2.5 * dt, 2.5 * dt);
    const px = T.x[j] + Math.cos(T.psi[j]) * this.off, pz = T.z[j] - Math.sin(T.psi[j]) * this.off;
    const e0 = Math.atan2(px - c.x, pz - c.z) - c.psi, e = Math.atan2(Math.sin(e0), Math.cos(e0)), dl2 = Math.atan(2 * P.L * Math.sin(e) / Ld);
    c.setSteer(dl2 / (0.3 / (1 + (c.u / 45) ** 2)));
    const nz = Math.sin(this.t * 0.9 + this.ph) * Math.sin(this.t * 0.23 + this.ph * 2), err = nz > 0.8 ? this.prof.incons * 3 * nz : -Math.abs(this.prof.incons * nz) * 0.6; // mostly slightly slow; rare overcommit = a real mistake
    let vt = this.plan[(i + Math.round(sp * 0.15 / T.ds)) % N] * 0.96 * (1 + err); vt = Math.min(vt, vcap); if (this.cruise) vt = Math.min(vt, 40);
    if (pers) { if (pers === 'agresif' && ahead) vt *= 1.012; else if (pers === 'defensif') vt *= 0.997; else if (pers === 'panik') vt *= 1 + 0.01 * pr * Math.sin(this.t * 7 + this.ph) + 0.018 * pas; }   // v117
    const sk = c.surf[0].kind; if (sk === 'gravel') vt = Math.min(vt, 8); else if (sk === 'grass') vt = Math.min(vt, 16); else if (Math.abs(c.d) > (T.real ? T.lim(c.idx, c.d) : Track.HW) + 1) vt = Math.min(vt, 30); // recover: slow down after running wide
    const wear = (c.wear[0] + c.wear[1] + c.wear[2] + c.wear[3]) / 4; vt *= 1 - 0.06 * wear; vt *= this.wxk; // v30: pace menurut grip ban di lintasan basah
    if (this.mistakes) { if (this.mist > 0) { this.mist -= dt; vt *= 0.62; } else if (Math.random() < this.prof.incons * 0.02 * this.mistMul * (pers ? (pers === 'agresif' ? (ahead ? 1.5 : 1.1) : pers === 'defensif' ? 0.5 : pers === 'tenang' ? 0.8 : Math.min(4.5, 1 + 2.2 * pr + 2 * pas)) : 1) * dt) { this.mist = 2.2; this.mistSide = Math.random() < 0.5 ? -1 : 1; } } // v30: kesalahan acak (melebar, kunci ban)
    if (sp < 3 && go) this.stuck += dt; else this.stuck = 0;
    return { thr: clamp((vt - c.u) * 0.5, 0, 1), brk: clamp((c.u - vt) * 0.25, 0, 1), drs: ahead, stuck: this.stuck > 6 };
  }
}

export class Race {
  constructor(T, cfg, player) {
    this.T = T; this.cfg = cfg; this.state = 'grid'; this.t = 0; this.lightT = 0; this.reds = 0; this.hold = 0.8 + Math.random() * 1.2; this.raceT = 0; this.msg = ''; this.msgT = 0;
    const F = cfg.field || null, n = F ? F.length : cfg.timeTrial ? 1 : 1 + Math.min(11, cfg.nAI), slot = F ? F.findIndex(x => x.id === 'player') : Math.min(cfg.startSlot ?? 5, n - 1), pool = cfg.aiOrder ? cfg.aiOrder.map(n => DRIVERS.find(d => d.name === n) || DRIVERS[0]) : DRIVERS.slice().sort((p, q) => q.pace - p.pace + (Math.random() - .5) * 0.04), dff = DIFF[cfg.difficulty] ?? 0.93;
    this.entries = []; let a = 0;
    for (let s = 0; s < n; s++) { const fs = F && F[s], isP = s === slot, car = isP ? player : new Car(), idx = (T.N - 2 - 2 * s + T.N) % T.N, off = (s % 2 ? -2.2 : 2.2);
      car.reset(T.x[idx] + Math.cos(T.psi[idx]) * off, T.z[idx] - Math.sin(T.psi[idx]) * off, T.psi[idx]); car.idx = idx;
      const WX = cfg.weather || null; car.env = WX ? WX.env : null; if (WX) { car.T = [WX.env.Tstart, WX.env.Tstart, WX.env.Tstart, WX.env.Tstart]; if (!isP) car.setup.compound = WX.aiTyre; } // v10: cuaca (tanpa cfg.weather fisika identik)
      const prof = isP ? null : fs ? fs.prof : pool[a++ % pool.length]; if (!isP) car.nsub = 10; { const pf = isP ? (cfg.perf || (fs && fs.perf)) : fs && fs.perf; if (pf) Object.assign(car.perf, pf); } // career: team/upgrade performance multipliers
      this.entries.push({ id: fs ? fs.id : undefined, teamId: fs ? fs.teamId : undefined, carId: fs ? fs.carId : undefined, col: fs ? fs.col : undefined, failAt: fs ? fs.failAt : null, failReason: fs ? fs.failReason : null, out: false, isPlayer: isP, name: fs ? fs.name : isP ? 'Anda' : prof.name, remote: !!(fs && fs.remote && !isP), drvId: fs ? fs.drvId : undefined, /* MP: @Zakhwaz */ prof, car, drv: isP ? null : new Driver(T, car, prof, dff * (cfg.weather ? cfg.weather.pace : 1)), cross: 0, prev: idx, lapStart: 0, best: null, last: null, finished: false, finishT: null, pen: 0, slot: s }); }
    this.player = this.entries.find(e => e.isPlayer); this.cars = this.entries.map(e => e.car); this.events = [];
    if (cfg.wxDyn && !cfg.timeTrial) { this.wx = new WeatherDyn(cfg.wxDyn === true ? {} : cfg.wxDyn); for (const e of this.entries) { e.car.env = this.wx.env; e.car.T = e.car.T.map(() => this.wx.env.Tstart); if (this.wx.wet > 0.3 && !e.isPlayer) e.car.setup.compound = bestFor(this.wx.wet); } }
    if (cfg.rules && !cfg.timeTrial) { this.rc = new RaceControl(this); const mix = ['soft', 'medium', 'medium', 'hard']; for (const e of this.entries) if (!e.isPlayer && !this.wx && !(cfg.weather && cfg.weather.wet > 0)) e.car.setup.compound = mix[(Math.random() * mix.length) | 0]; for (const e of this.entries) { if (e.drv) { e.drv.mistakes = cfg.mistakes !== false; if (cfg.personality !== false && persOn(cfg.difficulty)) e.drv.pers = personalityOf(e.prof); }  e.car.Tc = e.car.T.slice(); } } if (cfg.timeTrial) { this.state = 'racing'; }
  }
  prog(e) { return (e.cross - 1) * this.T.N + e.car.idx; }
  order() { return this.entries.slice().sort((a, b) => (a.finished !== b.finished) ? (a.finished ? -1 : 1) : (a.finished ? (a.finishT + a.pen) - (b.finishT + b.pen) : this.prog(b) - this.prog(a))); }
  rank(e) { return this.order().indexOf(e) + 1; }
  gaps(e) { const o = this.order(), k = o.indexOf(e), sp = Math.max(e.car.speed, 15), ds = this.T.ds, g = (a, b) => Math.abs(this.prog(a) - this.prog(b)) * ds / sp; return { ahead: k > 0 ? g(o[k - 1], e) : null, behind: k < o.length - 1 ? g(e, o[k + 1]) : null }; }
  step(dt, inp) {
    const T = this.T, N = T.N; this.t += dt;
    if (this.state === 'grid') { if (this.t > 1.5) { this.state = 'lights'; this.lightT = 0; } }
    else if (this.state === 'lights') { this.lightT += dt; this.reds = Math.min(5, Math.floor(this.lightT / 0.9)); if (this.reds === 5 && this.lightT > 5 * 0.9 + this.hold) { this.state = 'racing'; this.reds = 0; this.raceT = 0; this.msg = 'GO'; this.msgT = 1.5; } }
    const go = this.state === 'racing';
    if (this.wx && go) { this.wx.step(dt); for (const e of this.entries) if (e.drv) { const w = this.wx, best = w.wet > 0.82 ? 'wet' : w.wet > 0.3 ? 'inter' : 'medium', pk = w.paceK(e.car.setup.compound); e.drv.wxk = pk; e.drv.mistMul = 1 + 5 * Math.max(0, 1 - pk / Math.max(0.5, w.paceK(best))); } }
    if (!go && this.player.car.u > 2 && !this.cfg.timeTrial && !this.player.jump) { this.player.jump = true; this.player.pen += 5; this.msg = 'Start dini +5 dtk'; this.msgT = 4; }
    if (go) this.raceT += dt; if (this.msgT > 0) this.msgT -= dt;
    for (const e of this.entries) { if (e.remote) continue; /* MP: mobil pemain lain digerakkan data jaringan */ if (e.failAt != null && !e.out && !e.finished && go && this.prog(e) >= e.failAt * (this.cfg.laps || 1) * N) { e.out = true; e.outT = this.raceT; if (e.isPlayer) { this.msg = 'KERUSAKAN MESIN - balapan berakhir'; this.msgT = 4; } }
      if (e.isPlayer && e.out && !this.settling && this.state === 'racing' && this.raceT - e.outT > 3) this.state = 'finished';
      let i = e.out ? { thr: 0, brk: 0.5, drs: false, stuck: false } : e.isPlayer ? inp : e.drv.drive(dt, this.cars, go); if (this.rc) i = this.rc.shape(e, i, dt, go); if (e.isPlayer && !e.out && go) i = this.boxService(e, i, dt); if (e.finished && !e.isPlayer && e.drv) e.drv.cruise = true;
      if (!e.isPlayer && i.stuck) { const k = Math.max(0, e.car.idx), cc = e.car; cc.reset(T.x[k], T.z[k], T.psi[k]); cc.idx = k; cc.u = 8; e.drv.stuck = 0; e.recoveries = (e.recoveries || 0) + 1; }
      e.car.step(dt, e.isPlayer ? i : { thr: i.thr, brk: i.brk, drs: i.drs, up: false, down: false }, T); if (e.isPlayer && go) this.wallDamage(e); }
    // slipstream / dirty air
    for (const e of this.entries) { const c = e.car; let f = 0; for (const o of this.cars) { if (o === c) continue; let da = (o.idx - c.idx + N) % N; if (da > N / 2) da -= N; const al = da * T.ds; if (al > 3 && al < 45 && Math.abs(o.d - c.d) < 2.5) f = Math.max(f, 1 - al / 45); } c.sk = 1 - 0.22 * f; c.dk = 1 - 0.15 * f; }
    for (let a = 0; a < this.entries.length; a++) for (let b = a + 1; b < this.entries.length; b++) this.collide(this.entries[a].car, this.entries[b].car);
    if (this.rc) this.rc.step(dt, go);
    // laps
    for (const e of this.entries) { if (e.remote) continue; const i = e.car.idx;
      if (e.prev > N * .9 && i < N * .1) { e.cross++; if (e.cross > 1) { const lt = this.raceT - e.lapStart; e.last = lt; if (!e.best || lt < e.best) e.best = lt; }
        e.lapStart = this.raceT; if (!this.cfg.timeTrial && e.cross > this.cfg.laps && !e.finished && !e.out) { e.finished = true; e.finishT = this.raceT; if (e.isPlayer) this.state = 'finished'; } }
      else if (e.prev < N * .1 && i > N * .9 && e.cross > 0) { e.cross--; if (e.cross < 1) e.lapStart = this.raceT; } // mundur melewati garis start: batalkan hitungan lap
      e.prev = i; }
  }
  // ===== v31a: KERUSAKAN (tabrak mobil atau tembok) - jalan juga tanpa RaceControl. sev = kecepatan benturan (m/s). front>0: benturan depan.
  damageCar(e, sev, front, side) { if (!e || sev < 4.5) return; const c = e.car, d = c.dmg, N = ['KIRI DEPAN', 'KANAN DEPAN', 'KIRI BELAKANG', 'KANAN BELAKANG'], msgs = [], pl = e.isPlayer;
    if (front > 0) { const w = clamp((sev - 3) * 0.05, 0, 0.6); if (w > 0) { d.wing = Math.min(1, d.wing + w); msgs.push(d.wing >= 0.99 ? 'SAYAP DEPAN PATAH' : 'SAYAP DEPAN RUSAK ' + Math.round(d.wing * 100) + '%'); } }
    else { const f = clamp((sev - 3) * 0.03, 0, 0.4); if (f > 0) { d.floor = Math.min(1, d.floor + f); msgs.push('LANTAI RUSAK ' + Math.round(d.floor * 100) + '%'); } }
    if (sev > 9 && Math.random() < 0.1 + 0.025 * (sev - 9)) { const base = front > 0 ? 0 : 2, w = side ? (side > 0 ? base : base + 1) : base + (Math.random() < 0.5 ? 0 : 1);
      if (!d.leak[w] && c.punct[w] < 0.3) { if (sev > 17) { c.punct[w] = 0.7; d.leak[w] = 1; msgs.push('BAN ' + N[w] + ' PECAH'); } else { d.leak[w] = 1; msgs.push('BAN ' + N[w] + ' BOCOR'); } } }
    if (pl && msgs.length) { this.events.push({ type: 'dmg', text: msgs.join(' · '), key: 'dmg', sev }); if (d.wing > 0.3 || d.leak.some(Boolean)) this.events.push({ type: 'radio', text: d.leak.some(Boolean) ? 'Ban rusak! Pelan-pelan, menuju box pit.' : 'Sayap depan rusak. Handling berubah, pertimbangkan masuk pit.', key: 'dmgr', prio: true }); } }
  // benturan tembok: dihitung sekali per benturan (jeda 0.7 dtk); sudut curam = benturan depan
  wallDamage(e) { const c = e.car; if (!c.hit) { e.wallLatch = false; return; } if (e.wallLatch || this.raceT - (e.wallT ?? -9) < 0.7) return; e.wallLatch = true; e.wallT = this.raceT; const T = this.T, i = Math.max(0, c.idx);
    let rel = c.psi - T.psi[i]; rel = Math.atan2(Math.sin(rel), Math.cos(rel)); const front = Math.abs(Math.sin(rel)) > 0.4 && Math.abs(Math.cos(rel)) < 0.92 || Math.abs(rel) > 1.2 ? 1 : 0;
    this.damageCar(e, (c.hitV || 0) * 0.3, front, Math.sign(c.d)); }
  // ===== v31a: SERVIS PIT MANUAL. Berhenti di zona hijau -> kru (4 karakter) datang, pemain MEMILIH BAN di layar, lalu semuanya diganti:
  // ban, sayap, lantai, ban bocor, bahan bakar, ERS. Jalan di semua sirkuit dan semua mode (termasuk time trial / tanpa aturan).
  inBoxZone(c) { const T = this.T; if (!T.pitOK || c.idx < 0) return false; const i = c.idx, al = (c.x - T.x[i]) * Math.sin(T.psi[i]) + (c.z - T.z[i]) * Math.cos(T.psi[i]); let s = i * T.ds + al; if (s > T.L / 2) s -= T.L;
    const Q = T.pit, off = c.d * Q.side; return s >= Q.BOX0 - 8 && s <= Q.BOX0 + Q.BOXDX * 12 + 8 && off >= Track.HW + 1.5 && off <= 23; }
  defaultTyre(c) { if (this.wx) { const b = bestFor(this.wx.wet); if (b) return b; } const cur = c.setup.compound; return cur === 'soft' ? 'medium' : cur === 'medium' ? 'hard' : cur === 'hard' ? 'medium' : 'medium'; }
  svcDuration(c) { const wing = c.dmg.wing > 0.12 ? 1.2 : 0, floor = c.dmg.floor > 0.2 ? 0.6 : 0, fuel = Math.max(0, (c.setup.fuel || 60) - c.fuelKg) / 22; return Math.max(2.4 + wing + floor, fuel) + 0.5; }
  chooseTyre(e, comp) { const sv = e && e.svc; if (!sv || sv.st !== 'choose' || !['soft', 'medium', 'hard', 'inter', 'wet'].includes(comp)) return false; const c = e.car;
    sv.comp = comp; sv.st = 'work'; sv.t = -Math.max(0, 2.2 - sv.t); sv.dur = this.svcDuration(c); sv.prev = c.setup.compound; sv.fuel0 = c.fuelKg; sv.fuel1 = c.setup.fuel || 60; sv.ers0 = c.ers; sv.wing0 = c.dmg.wing; sv.floor0 = c.dmg.floor; sv.wear0 = c.wear.slice(); sv.punct0 = c.punct.slice(); sv.leak0 = c.dmg.leak.map(Boolean); sv.fixWing = c.dmg.wing > 0.12; return true; }
  cancelService(e) { if (e && e.svc && e.svc.st === 'choose') { e.svc = null; e.svcDone = true; this.msg = 'Servis dibatalkan'; this.msgT = 2; } }
  boxService(e, i, dt) { const c = e.car, T = this.T; if (!T.pitOK || e.pit) return i; let sv = e.svc; const inZ = this.inBoxZone(c); if (e.svcDone && (!inZ || c.speed > 4)) e.svcDone = false;
    if (!sv && inZ && !e.svcDone && !e.svcHint && this.state === 'racing') { e.svcHint = true; this.msg = 'Berhenti di kotak hijau untuk servis pit'; this.msgT = 2.5; } if (!inZ && c.speed > 4) e.svcHint = false;
    if (!sv) { if (inZ && !e.svcDone && c.speed < 1.6) { e.svcWait = (e.svcWait || 0) + dt; if (e.svcWait > 0.3) { e.svc = sv = { st: 'choose', t: 0, dur: 0, comp: null }; e.svcWait = 0; } } else e.svcWait = 0; if (!sv) return i; }
    sv.t += dt; const hold = { ...i, thr: 0, brk: 1, drs: false, up: false, down: false };
    if (sv.st === 'choose') { if (sv.t > 14) this.chooseTyre(e, this.defaultTyre(c)); return hold; }
    const p = clamp(sv.t / sv.dur, 0, 1), ez = 1 - (1 - p) * (1 - p); c.fuelKg = sv.fuel0 + (sv.fuel1 - sv.fuel0) * ez; c.ers = sv.ers0 + (P.ersMax - sv.ers0) * ez; if (sv.fixWing && p > 0.7) { c.dmg.wing = 0; c.dmg.floor = Math.min(c.dmg.floor, 0.2); }
    if (sv.t >= sv.dur) { this.fullService(e, sv.comp); e.svc = null; e.svcDone = true; this.msg = 'SERVIS SELESAI'; this.msgT = 2.5; this.events.push({ type: 'radio', text: 'Servis selesai. Ban ' + sv.comp + ' baru, bensin & ERS penuh, mobil diperbaiki. Gas!', key: 'svcdone', prio: true }); return i; }
    return hold; }
  fullService(e, comp) { const c = e.car; comp = comp || c.setup.compound; c.freshTyres(comp, 72);
    c.dmg.wing = 0; c.dmg.floor = 0; for (let k = 0; k < 4; k++) { c.dmg.leak[k] = 0; c.punct[k] = 0; c.flat[k] = 0; c.grain[k] = 0; c.flatAcc[k] = 0; }
    c.fuelKg = c.setup.fuel || 60; c.ers = P.ersMax; e.stops = (e.stops || 0) + 1; if (this.rc) { this.rc.stats.stops++; } }
  collide(A, B) {
    const dx = A.x - B.x, dz = A.z - B.z; if (dx * dx + dz * dz > 64) return;
    const pts = c => [[c.x + Math.sin(c.psi) * 1.7, c.z + Math.cos(c.psi) * 1.7, 1.7], [c.x - Math.sin(c.psi) * 1.7, c.z - Math.cos(c.psi) * 1.7, -1.7]];
    for (const pa of pts(A)) for (const pb of pts(B)) { const ex = pa[0] - pb[0], ez = pa[1] - pb[1], d = Math.hypot(ex, ez); if (d >= 2.0) continue;
      const nx = d > 1e-6 ? ex / d : 1, nz = d > 1e-6 ? ez / d : 0, ov = 2.0 - d; A.x += nx * ov / 2; A.z += nz * ov / 2; B.x -= nx * ov / 2; B.z -= nz * ov / 2;
      const va = [A.u * Math.sin(A.psi) + A.v * Math.cos(A.psi), A.u * Math.cos(A.psi) - A.v * Math.sin(A.psi)], vb = [B.u * Math.sin(B.psi) + B.v * Math.cos(B.psi), B.u * Math.cos(B.psi) - B.v * Math.sin(B.psi)];
      const vn = (va[0] - vb[0]) * nx + (va[1] - vb[1]) * nz; if (vn >= 0) continue; const j = -(1.05) * vn * P.m / 2; if (this.rc) this.rc.contact(A, B, -vn, pa[2], pb[2]); else if (this.state === 'racing') { const ea = this.entries.find(x => x.car === A), eb = this.entries.find(x => x.car === B); if ((ea && ea.isPlayer) || (eb && eb.isPlayer)) { const k = this.raceT, last = this._cd || 0; if (k - last > 0.4) { this._cd = k; this.damageCar(ea, -vn, pa[2], 0); this.damageCar(eb, -vn, pb[2], 0); } } }
      const app = (c, Jx, Jz, xc) => { const jx = Jx * Math.sin(c.psi) + Jz * Math.cos(c.psi), jy = Jx * Math.cos(c.psi) - Jz * Math.sin(c.psi); c.u += jx / P.m; c.v += jy / P.m; c.r += 0.35 * xc * jy / P.Iz; c.contacts++; };
      app(A, j * nx, j * nz, pa[2]); app(B, -j * nx, -j * nz, pb[2]); }
  }
}
