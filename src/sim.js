// Physics + track. No rendering dependencies: runs in browser and in Node (tests/run-tests.mjs).
// SI units. World: x = right-hand axis, z = forward at psi=0, forward=(sin psi, cos psi), left=(cos psi, -sin psi).
export const G = 9.81, TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const wrap = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
import { LAYOUTS } from './tracks.js';
export { LAYOUTS };
// v30: geometri pit lane (meter dari garis start, negatif = sebelum garis). Sisi kiri lintasan (d > 0).
export const PIT = { ENTRY: -330, LIMIT: -235, BOX0: 30, BOXDX: 7.5, EXIT: 150, EXIT2: 205, FAST: 10.6, BOXD: 14.2, VLIM: 22.2, HI: 16.6, SC: 46 };

// ---------- Track (closed Catmull-Rom spline, flat; layouts live in tracks.js) ----------
export class Track {
  static HW = 7; static KERB = 8.6; static GRASS = 13; static GRAVEL = 21; static WALL = 23;
  constructor(layout = LAYOUTS.apex) {
    this.layout = layout; this.id = layout.id; if (layout.real) { this._initReal(layout.real); return; } const CP = layout.cp;
    const n = CP.length, dense = [];
    for (let i = 0; i < n; i++) {
      const p0 = CP[(i + n - 1) % n], p1 = CP[i], p2 = CP[(i + 1) % n], p3 = CP[(i + 2) % n];
      for (let k = 0; k < 200; k++) { const t = k / 200, t2 = t * t, t3 = t2 * t;
        dense.push([0, 1].map(j => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t3))); } }
    let L = 0; const cum = [0], M = dense.length;
    for (let i = 1; i <= M; i++) { const a = dense[i - 1], b = dense[i % M]; L += Math.hypot(b[0] - a[0], b[1] - a[1]); cum.push(L); }
    const N = Math.round(L / 4); this.N = N; this.L = L; this.ds = L / N;
    this.x = new Float64Array(N); this.z = new Float64Array(N); this.psi = new Float64Array(N); this.k = new Float64Array(N);
    let j = 0;
    for (let i = 0; i < N; i++) { const s = i * this.ds; while (cum[j + 1] < s) j++;
      const f = (s - cum[j]) / (cum[j + 1] - cum[j]), a = dense[j], b = dense[(j + 1) % M];
      this.x[i] = a[0] + (b[0] - a[0]) * f; this.z[i] = a[1] + (b[1] - a[1]) * f; }
    for (let i = 0; i < N; i++) { const a = (i + N - 1) % N, b = (i + 1) % N; this.psi[i] = Math.atan2(this.x[b] - this.x[a], this.z[b] - this.z[a]); }
    for (let i = 0; i < N; i++) { const a = (i + N - 1) % N, b = (i + 1) % N; this.k[i] = wrap(this.psi[b] - this.psi[a]) / (2 * this.ds); } // + = left
    this.pitOK = L > 1500; if (this.pitOK) this.planPit();
  }
  // v118 SIRKUIT REALISTIS: garis tengah, elevasi, lebar aspal & tembok diambil dari GLB asli (lihat realdata.js).
  _initReal(R) {
    const N = R.N, ds = R.ds; this.N = N; this.ds = ds; this.L = N * ds; this.real = R; this.pitOK = false; this.layout.drs = this.layout.drs || R.drs;
    this.x = Float64Array.from(R.x); this.z = Float64Array.from(R.z); this.psi = new Float64Array(N); this.k = new Float64Array(N); this.y = Float64Array.from(R.y);
    for (let i = 0; i < N; i++) { const a = (i + N - 1) % N, b = (i + 1) % N; this.psi[i] = Math.atan2(this.x[b] - this.x[a], this.z[b] - this.z[a]); }
    for (let i = 0; i < N; i++) { const a = (i + N - 1) % N, b = (i + 1) % N; this.k[i] = wrap(this.psi[b] - this.psi[a]) / (2 * ds); }
    this.aL = Float32Array.from(R.aL); this.aR = Float32Array.from(R.aR); this.wL = Float32Array.from(R.wL); this.wR = Float32Array.from(R.wR);
    this.g0L = Float32Array.from(R.g0L); this.g1L = Float32Array.from(R.g1L); this.g0R = Float32Array.from(R.g0R); this.g1R = Float32Array.from(R.g1R);
    this.hL = Int16Array.from(R.hL); this.hR = Int16Array.from(R.hR); this.NH = 21; this.limL = this.aL.map(v => Math.min(9, Math.max(5, v))); this.limR = this.aR.map(v => Math.min(9, Math.max(5, v)));
    this.kv = new Float64Array(N); const W = 3;      // kelengkungan vertikal (1/m), dihaluskan +-12 m; + = lembah (tekan), - = puncak (ringan)
    for (let i = 0; i < N; i++) { const a = this.y[(i - W + N) % N], b = this.y[i], c = this.y[(i + W) % N]; this.kv[i] = Math.max(-0.006, Math.min(0.006, (a - 2 * b + c) / ((W * ds) ** 2))); }
  }
  lim(i, d) { return this.real ? (d >= 0 ? this.limL[i] : this.limR[i]) : Track.HW; }
  wallD(i, d) { return this.real ? (d >= 0 ? this.wL[i] : this.wR[i]) : Track.WALL; }
  _hp(i, d) { const H = d >= 0 ? this.hL : this.hR, f = Math.min(19.999, Math.abs(d) / 2), k = f | 0, t = f - k, o = i * this.NH; return this.y[i] + (H[o + k] * (1 - t) + H[o + k + 1] * t) / 100; }
  ground(i, d, along) { if (!this.real) return 0; const j = along >= 0 ? (i + 1) % this.N : (i - 1 + this.N) % this.N, t = Math.min(1, Math.abs(along) / this.ds); return this._hp(i, d) * (1 - t) + this._hp(j, d) * t; }
  _realSurface(d, i) { const a = Math.abs(d), L = d >= 0, ea = L ? this.aL[i] : this.aR[i];
    if (a < ea) return { mu: 1, crr: 0, kind: 'asphalt' };
    if (a < ea + 1.3) return { mu: 0.93, crr: 0.01, kind: 'kerb' };
    const g0 = L ? this.g0L[i] : this.g0R[i], g1 = L ? this.g1L[i] : this.g1R[i];
    if (g0 > 0 && a >= g0 - 0.5 && a <= g1 + 0.5) return { mu: 0.38, crr: 0.25, kind: 'gravel' };
    return { mu: 0.55, crr: 0.05, kind: 'grass' }; }
  sSigned(i) { const s = i * this.ds; return s > this.L / 2 ? s - this.L : s; } // v30: jarak bertanda dari garis start
  // v30: pit lane per sirkuit. Sisi (kiri/kanan) dipilih dari tikungan yang paling longgar bagi sisi dalam; titik masuk digeser setelah tikungan ketat terakhir, keluar sebelum yang pertama.
  planPit() { const N = this.N, ds = this.ds, pk = (side, s0, s1) => { let mn = 1e9, sl = null, sf = null; const rin = i => { const k = this.k[i] * side; return k > 1e-5 ? 1 / k - PIT.FAST : 1e9; };
      for (let i = 0; i < N; i++) { const s = this.sSigned(i); if (s < s0 || s > s1) continue; const r = rin(i); if (r < mn) mn = r; if (r < 45) { if (s < 0) sl = s; else if (sf === null) sf = s; } } return { mn, sl, sf }; };
    const L = pk(1, -330, 205), R = pk(-1, -330, 205), side = R.mn > L.mn + 5 ? -1 : 1, q = side > 0 ? L : R;
    let ENTRY = q.sl !== null ? Math.min(-45, Math.max(-330, q.sl + 14)) : -330; const LIMIT = ENTRY + Math.min(95, Math.max(10, -ENTRY * 0.3));
    let EXIT2 = q.sf !== null ? Math.min(PIT.EXIT2, q.sf - 4) : PIT.EXIT2; const BOX0 = PIT.BOX0; EXIT2 = Math.max(EXIT2, BOX0 + 5.5 * 12 + 45);
    const BOXDX = Math.max(5.5, Math.min(PIT.BOXDX, (EXIT2 - 45 - BOX0) / 12)), EXIT = EXIT2 - 50;
    this.pit = { side, ENTRY, LIMIT, BOX0, BOXDX, EXIT, EXIT2 }; }
  inPit(i) { if (!this.pitOK) return false; const s = this.sSigned(i), p = this.pit; return s >= p.ENTRY - 30 && s <= p.EXIT2 + 30; }
  nearest(px, pz, h = -1) {
    const N = this.N; let best = 1e18, bi = 0;
    const test = i => { const dx = px - this.x[i], dz = pz - this.z[i], q = dx * dx + dz * dz; if (q < best) { best = q; bi = i; } };
    if (h < 0) for (let i = 0; i < N; i++) test(i); else for (let o = -40; o <= 40; o++) test((h + o + N) % N);
    const dx = px - this.x[bi], dz = pz - this.z[bi], s = Math.sin(this.psi[bi]), c = Math.cos(this.psi[bi]);
    return { i: bi, d: dx * c - dz * s, along: dx * s + dz * c };
  }
  static surface(d, i, T) { if (T && T.real) return T._realSurface(d, i); const a = Math.abs(d); if (T && i !== undefined && a >= Track.HW && a < PIT.HI + 0.6 && T.pitOK && d * T.pit.side > 0 && T.inPit(i)) return { mu: 1, crr: 0, kind: 'asphalt' }; // v30: pit lane beraspal
    if (a < Track.HW) return { mu: 1, crr: 0, kind: 'asphalt' };
    if (a < Track.KERB) return { mu: 0.93, crr: 0.01, kind: 'kerb' };
    if (a < Track.GRASS) return { mu: 0.55, crr: 0.05, kind: 'grass' };
    return { mu: 0.38, crr: 0.25, kind: 'gravel' }; }
  inDRS(i) { const s = i * this.ds, L = this.L; for (const [a, b] of this.layout.drs) { const A = a < 0 ? L + a : a, B = b <= 0 ? L + b : b; if (s >= A && s <= B) return true; } return false; }
}

// ---------- Vehicle ----------
export const P = {
  m: 800, Iz: 1100, Iy: 1000, Ix: 260, L: 3.6, wd: 0.455, h: 0.28, tw: 1.6, R: 0.33, Iwf: 1.2, Iwr: 3.0, rho: 1.2,
  mu0: 2.0, kapPk: 0.10, alpPk: 0.10, loadSens: 0.10, Fz0: 4000,
  idle: 4000, maxRpm: 15000, eta: 0.93, brakeMax: 16000,
  gears: [12.5, 9.4, 7.6, 6.5, 5.8, 5.3, 4.95, 4.7],
  rpmT: [4000, 6000, 8000, 10000, 11000, 12000, 13000, 14000, 15000], tqT: [380, 470, 530, 575, 595, 600, 585, 555, 520],
  revTq: 150, revMax: 9, ersMax: 4e6, ersPower: [0, 60e3, 120e3], Tamb: 30, Cth: 1.5e4,
  kF: 170e3, kR: 150e3, cBump: 4500, cReb: 7000, kBS: 1.5e6, travel: 0.07, arbTot: 120e3,
  compounds: { soft: { mu: 1.06, wear: 1.9, Topt: 88 }, medium: { mu: 1.0, wear: 1.0, Topt: 95 }, hard: { mu: 0.95, wear: 0.6, Topt: 103 }, inter: { mu: 0.90, wear: 1.3, Topt: 72, wet: 1 }, wet: { mu: 0.84, wear: 1.0, Topt: 62, wet: 2 } },
};
const EM = { lean: { pw: 0.96, harv: 1.3 }, std: { pw: 1, harv: 1 }, rich: { pw: 1.03, harv: 0.8 } }; // mode mesin: tenaga dan pemulihan ERS
const tq = rpm => { const T = P.rpmT; if (rpm <= T[0]) return P.tqT[0]; for (let i = 1; i < T.length; i++) if (rpm <= T[i]) { const f = (rpm - T[i - 1]) / (T[i] - T[i - 1]); return P.tqT[i - 1] + f * (P.tqT[i] - P.tqT[i - 1]); } return P.tqT[T.length - 1]; };
const pac = s => { const x = 1.8 * s, g = Math.sin(1.6 * Math.atan(x - 0.3 * (x - Math.atan(x)))); return s <= 1 ? g : 0.8 + 0.2 * (g - 0.6) / 0.4; }; // Magic-Formula-shaped, estimate, unvalidated
const SUB = 16;
const roadH = (kind, s) => kind === 'kerb' ? 0.010 + 0.005 * Math.sin(s * 6.98) : kind === 'grass' ? 0.006 * Math.sin(s * 1.7) + 0.009 * Math.sin(s * 3.9 + 1) : kind === 'gravel' ? 0.02 * Math.sin(s * 2.5) + 0.012 * Math.sin(s * 7.7) : 0.0008 * Math.sin(s * 2.2) + 0.0006 * Math.sin(s * 5.1);

export class Car {
  constructor() { this.setup = { bias: 0.58, wingF: 5, wingR: 5, arb: 0.55, spring: 1.0, diff: 0.5, compound: 'medium', pressF: 22, pressR: 21, camberF: -3, camberR: -1.8, toeF: 0.1, rideF: 32, rideR: 38, damp: 1, brakeP: 100, fd: 100, engine: 'std', fuel: 60, tcLvl: 4, absLvl: 4 }; this.tc = true; this.abs = true; this.manual = false; this.ersMode = 1; this.perf = { pw: 1, aero: 1, grip: 1, brk: 1, susp: 0 }; /* career: team/upgrade multipliers, all 1 = original physics */ this.reset(0, 0, 0); }
  reset(x, z, psi) {
    Object.assign(this, { x, z, psi, fuelKg: (this.setup && this.setup.fuel) || 60, u: 0, v: 0, r: 0, ax: 0, ay: 0, gear: 1, reverse: false, negW: false, revS: 0, rpm: P.idle, shiftT: 0, thrS: 0, delta: 0, idx: -1, d: 0, ers: P.ersMax * 0.6, drs: false, kerb: 0, lap: 0, hit: 0 });
    Object.assign(this, { hz: 0, hzd: 0, th: 0, thd: 0, ph: 0, phd: 0, gy: 0, tp: 0, tr: 0, gX: 0, gY: 0, ag: 0 }); this.gw = [0, 0, 0, 0];
    this.w = [0, 0, 0, 0]; this.kap = [0, 0, 0, 0]; this.alp = [0, 0, 0, 0]; this.Fz = [0, 0, 0, 0]; this.Fx = [0, 0, 0, 0]; this.Fy = [0, 0, 0, 0];
    this.rr = [0, 0, 0, 0]; this.rrd = [0, 0, 0, 0]; this.cmp = [0, 0, 0, 0]; this.ws = [0, 0, 0, 0]; this.slipPow = [0, 0, 0, 0];
    this.T = [60, 60, 60, 60]; this.wear = [0, 0, 0, 0]; this.pw = [0, 0, 0, 0]; this.wd = [0, 0, 0, 0]; this.surf = [{ kind: 'asphalt', mu: 1, crr: 0 }, { kind: 'asphalt', mu: 1, crr: 0 }, { kind: 'asphalt', mu: 1, crr: 0 }, { kind: 'asphalt', mu: 1, crr: 0 }];
    this.dk = 1; this.sk = 1; this.contacts = 0; this.down = 0; this.drag = 0; this.lockN = 0; this.spinN = 0;
    this.Tc = [60, 60, 60, 60]; this.flat = [0, 0, 0, 0]; this.grain = [0, 0, 0, 0]; this.flatAcc = [0, 0, 0, 0]; // v30: suhu inti, flat spot, graining
    this.dmg = { wing: 0, floor: 0, leak: [0, 0, 0, 0] }; this.punct = [0, 0, 0, 0]; // v30: kerusakan
  }
  freshTyres(compound, T0 = 70) { if (compound) this.setup.compound = compound; for (let i = 0; i < 4; i++) { this.wear[i] = 0; this.T[i] = T0; this.Tc[i] = T0; this.flat[i] = 0; this.grain[i] = 0; this.flatAcc[i] = 0; this.punct[i] = 0; this.dmg.leak[i] = 0; } }
  repairWing() { this.dmg.wing = 0; this.dmg.floor = Math.min(this.dmg.floor, 0.2); }
  get speed() { return Math.hypot(this.u, this.v); }
  step(dt, inp, track) {
    if (!isFinite(this.x + this.u + this.v + this.r + this.hz)) { const i = Math.max(0, this.idx); this.reset(track.x[i], track.z[i], track.psi[i]); }
    const c = Math.cos(this.psi), s = Math.sin(this.psi), a = P.L * (1 - P.wd), b = P.L * P.wd;
    const n = track.nearest(this.x, this.z, this.idx); this.idx = n.i; this.d = n.d; this.kerb = 0;
    for (let i = 0; i < 4; i++) { const xf = i < 2 ? a : -b, yl = (i % 2 ? -1 : 1) * P.tw / 2;
      const q = track.nearest(this.x + xf * s + yl * c, this.z + xf * c - yl * s, this.idx); this.wd[i] = q.d; this.surf[i] = Track.surface(q.d, q.i, track); if (track.real) this.gw[i] = track.ground(q.i, q.d, q.along); this.ws[i] = q.i * track.ds + q.along; if (this.surf[i].kind === 'kerb') this.kerb++; }
    if (track.real) {   // v118: tinggi tanah & kemiringan di bawah roda -> gravitasi lereng, bank, tekan/ringan di lembah & puncak
      const g = this.gw, yF = (g[0] + g[1]) / 2, yR = (g[2] + g[3]) / 2, yL = (g[0] + g[2]) / 2, yRt = (g[1] + g[3]) / 2;
      this.gy = (g[0] + g[1] + g[2] + g[3]) / 4; this.tp = clamp(Math.atan2(yF - yR, P.L), -0.25, 0.25); this.tr = clamp(Math.atan2(yL - yRt, P.tw), -0.12, 0.12);
      this.gX = -G * Math.sin(this.tp); this.gY = -G * Math.sin(this.tr) * 0.9; this.ag = clamp(this.u * this.u * track.kv[this.idx], -9, 14);
    }
    // drivetrain (per outer step)
    const wr = (this.w[2] + this.w[3]) / 2; const fdr = (this.setup.fd || 100) / 100; let ratio = P.gears[this.gear - 1] * fdr;
    const rpm = this.rpm = Math.max(P.idle, Math.abs(wr) * ratio * 60 / TAU);
    this.reverse = !!inp.rev; this.negW = this.reverse || this.u < -0.3;
    if (this.shiftT > 0) this.shiftT -= dt;
    if (this.reverse) { this.gear = 1; }
    else if (!this.manual) { if (this.shiftT <= 0) { if (rpm > 13400 && this.gear < 8) { this.gear++; this.shiftT = 0.06; } else if (this.gear > 1 && rpm < 6800 && rpm * P.gears[this.gear - 2] * fdr / ratio < 12600) { this.gear--; this.shiftT = 0.05; } } }
    else { if (inp.up && this.gear < 8) { this.gear++; this.shiftT = 0.06; } if (inp.down && this.gear > 1) { this.gear--; this.shiftT = 0.05; } }
    ratio = P.gears[this.gear - 1] * fdr;
    let thr = inp.thr; const kr = Math.max(this.kap[2], this.kap[3]);
    const tcT = 0.17 - 0.015 * (this.setup.tcLvl ?? 4); if (this.tc && kr > tcT && !this.reverse) thr *= clamp(1 - (kr - tcT) / 0.07, 0.1, 1);
    this.thrS += (thr - this.thrS) * Math.min(1, dt / 0.04);
    const em = EM[this.setup.engine] || EM.std; let Te = this.thrS * tq(rpm) * this.perf.pw * em.pw * (this.fuelKg > 0 ? 1 : 0.45) * (this.env ? this.env.pw : 1) - (1 - this.thrS) * (25 + 0.010 * rpm);
    this.fuelKg = Math.max(0, this.fuelKg - (0.004 + 0.045 * this.thrS * Math.min(1, rpm / 13000)) * dt); // konsumsi bahan bakar: massa berkurang, habis = tenaga turun
    const we = Math.max(rpm * TAU / 60, 400), ersP = this.ers > 0 ? P.ersPower[this.ersMode] * (this.thrS > 0.5 ? 1 : 0) : 0;
    Te += ersP / we; this.ers = clamp(this.ers - ersP * dt, 0, P.ersMax);
    if (inp.brk > 0.05 && this.u > 20) this.ers = Math.min(P.ersMax, this.ers + 120e3 * em.harv * inp.brk * dt);
    if (rpm >= P.maxRpm) Te = Math.min(Te, 0);
    let Td = this.shiftT > 0 ? 0 : Te * ratio * P.eta / 2;
    // Mundur: rem ditahan sampai mobil berhenti -> gigi R (torsi kecil, kecepatan dibatasi ~32 km/jam). Meluncur mundur tanpa gas: tanpa rem mesin.
    if (this.reverse) { this.revS += (1 - this.revS) * Math.min(1, dt / 0.15); Td = -P.revTq * this.revS * clamp(1 + this.u / P.revMax, 0, 1) * P.gears[0] * P.eta / 2; }
    else { this.revS = 0; if (this.u < -0.3 && Td < 0) Td = 0; }
    this.Td = Td;
    this.drs = !!inp.drs && track.inDRS(this.idx) && inp.thr > 0.9 && inp.brk < 0.05;
    const ns = this.nsub || SUB; for (let k = 0; k < ns; k++) this.sub(dt / ns, inp, Td, a, b);
    const WALLD = track.real ? track.wallD(this.idx, this.d) : Track.WALL; if (Math.abs(this.d) > WALLD) { const sg = Math.sign(this.d), cc = Math.cos(track.psi[this.idx]), ss = Math.sin(track.psi[this.idx]);
      const push = Math.abs(this.d) - WALLD; this.x -= sg * cc * push; this.z += sg * ss * push; this.hitV = Math.hypot(this.u, this.v); this.u *= 0.6; this.v *= 0.6; this.r *= 0.5; this.hit = 1; } else this.hit = 0;
    const sp = this.speed, cp = P.compounds[this.setup.compound] || P.compounds.medium;
    const sx0 = this.setup, dpF = (sx0.pressF ?? 22) - 22, dpR = (sx0.pressR ?? 21) - 21, ccF = Math.abs(sx0.camberF ?? -3) - 3, ccR = Math.abs(sx0.camberR ?? -1.8) - 1.8, toe = Math.abs((sx0.toeF ?? 0.1) - 0.1);
    for (let i = 0; i < 4; i++) { const fr = i < 2, dp = fr ? dpF : dpR, cc = fr ? ccF : ccR, hk = 1 + 0.06 * dp + (fr ? 0.5 * toe : 0) + 0.03 * Math.max(0, cc), wk = 1 + 0.05 * Math.abs(dp) + 0.07 * Math.max(0, cc) + (fr ? 0.6 * toe : 0);
      this.T[i] += (this.pw[i] * hk / P.Cth - (this.T[i] - P.Tamb) * (0.015 + 0.0006 * sp)) * dt; this.wear[i] = Math.min(1, this.wear[i] + this.pw[i] * dt * 4e-8 * cp.wear * wk);
      if (this.Tc) { this.Tc[i] += (this.T[i] - this.Tc[i]) * Math.min(1, dt / 25); this.flat[i] = Math.min(1, this.flat[i] + this.flatAcc[i] * 0.6); this.flatAcc[i] = 0;
        if (this.T[i] < cp.Topt - 18 && this.pw[i] > 3e4) this.grain[i] = Math.min(1, this.grain[i] + dt * 0.012); else if (this.T[i] > cp.Topt - 6) this.grain[i] = Math.max(0, this.grain[i] - dt * 0.006);
        if (this.dmg.leak[i]) { this.punct[i] = Math.min(1, this.punct[i] + dt / 15); this.wear[i] = Math.min(1, this.wear[i] + dt * 0.004); } } } // tekanan/camber/toe memengaruhi panas dan keausan ban; v30: inti, flat spot, graining, bocor
  }
  sub(h, inp, Td, a, b) {
    const { tw, R } = P, m = P.m + ((this.fuelKg ?? 60) - 60), u = this.u, v = this.v, r = this.r, st = this.setup, cp = P.compounds[st.compound] || P.compounds.medium;
    const rF = st.rideF ?? 32, rR = st.rideR ?? 38, bot = clamp((30 - (rF + rR) / 2) / 10, 0, 1), rideK = 1 + 0.004 * ((32 - rF) * 0.5 + (38 - rR) * 0.5) - 0.04 * bot * clamp((u - 60) / 40, 0, 1); // rendah = downforce naik, terlalu rendah = lantai menyentuh aspal di kecepatan tinggi
    const dpF = (st.pressF ?? 22) - 22, dpR = (st.pressR ?? 21) - 21, cF = Math.abs(st.camberF ?? -3) - 3, cR = Math.abs(st.camberR ?? -1.8) - 1.8, kF = clamp(1 - 0.006 * dpF * dpF, 0.85, 1) * clamp(1 - 0.008 * cF * cF, 0.85, 1), kR = clamp(1 - 0.006 * dpR * dpR, 0.85, 1) * clamp(1 - 0.008 * cR * cR, 0.85, 1);
    const dm = this.dmg || { wing: 0, floor: 0 }, ClA = (3.2 + 0.12 * (st.wingF + st.wingR)) * (1 - 0.30 * dm.wing - 0.18 * dm.floor) * rideK * this.perf.aero * (this.drs ? 0.75 : 1) * this.dk * clamp(1 - 1.5 * this.hz, 0.85, 1.12), CdA = (1.05 + 0.025 * (st.wingF + st.wingR)) * (this.drs ? 0.7 : 1) * this.sk;
    const fs = clamp(0.28 + 0.4 * st.wingF / (st.wingF + st.wingR) + 0.0035 * ((rR - rF) - 6) - 0.22 * dm.wing, 0.2, 0.8), q = 0.5 * P.rho * u * u;
    const down = q * ClA; this.down = down; const drag = -Math.sign(u) * q * CdA; this.drag = drag;
    // ---- suspension: heave / pitch / roll, per-wheel spring-damper + anti-roll bar + bump stop ----
    const kS = [P.kF * st.spring, P.kF * st.spring, P.kR * st.spring, P.kR * st.spring], WF = m * G * P.wd / 2, WR = m * G * (1 - P.wd) / 2, W0 = [WF, WF, WR, WR];
    const cmp = this.cmp, Fs = [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) { const xf = i < 2 ? a : -b, yl = (i % 2 ? -1 : 1) * tw / 2;
      const rt = roadH(this.surf[i].kind, this.ws[i]); this.rrd[i] = (rt - this.rr[i]) * 125; this.rr[i] += this.rrd[i] * h;
      const zb = this.hz - xf * this.th + yl * this.ph, zbd = this.hzd - xf * this.thd + yl * this.phd;
      const d0 = W0[i] / kS[i], dl = d0 - (zb - this.rr[i]), dd = -(zbd - this.rrd[i]); cmp[i] = dl - d0;
      let F = kS[i] * dl + (dd > 0 ? P.cBump : P.cReb) * (st.damp || 1) * dd; const over = dl - (d0 + P.travel); if (over > 0) F += P.kBS * over; Fs[i] = F; cmp[i] = dl - d0; this.dl_ = this.dl_ || [0, 0, 0, 0]; this.dl_[i] = dl; }
    const kaF = P.arbTot * st.arb, kaR = P.arbTot * (1 - st.arb);
    const fa = kaF * (this.dl_[0] - this.dl_[1]), fr = kaR * (this.dl_[2] - this.dl_[3]);
    Fs[0] += fa; Fs[1] -= fa; Fs[2] += fr; Fs[3] -= fr;
    for (let i = 0; i < 4; i++) this.Fz[i] = Math.max(0, Fs[i]);
    let sX = drag + this.gX * m, sY = this.gY * m, Mz = 0, sXt = 0;
    for (let i = 0; i < 4; i++) {
      const front = i < 2, left = i % 2 === 0, xf = front ? a : -b, yl = (left ? 1 : -1) * tw / 2, Fz = this.Fz[i];
      const dl = front ? this.delta * (1 + 0.25 * ((st.toeF ?? 0.1) - 0.1)) : 0, cd = Math.cos(dl), sd = Math.sin(dl);
      const vwx = u - r * yl, vwy = v + r * xf, vxw = vwx * cd + vwy * sd, vyw = -vwx * sd + vwy * cd, w = this.w[i];
      const kap = (w * R - vxw) / Math.max(Math.abs(vxw), 8), alp = Math.atan2(vyw, Math.max(Math.abs(vxw), 2));
      this.kap[i] = kap; this.alp[i] = alp;
      const sf = this.surf[i], Te = 0.65 * this.T[i] + 0.35 * (this.Tc ? this.Tc[i] : this.T[i]), tf = 0.75 + 0.25 * Math.exp(-(((Te - cp.Topt) / 55) ** 2)), wr = this.wear[i], cliff = 1 - 0.25 * clamp((wr - 0.7) / 0.3, 0, 1), dmgK = this.punct ? (1 - 0.12 * this.flat[i]) * (1 - 0.10 * this.grain[i]) * (1 - 0.55 * this.punct[i]) : 1;
      const mu = P.mu0 * (front ? 1 : 1.12) * cp.mu * this.perf.grip * (this.env ? this.env.k[cp.wet | 0] : 1) * (this.perf.wetK && this.env && this.env.k[0] < 0.99 ? this.perf.wetK : 1) * clamp(1 - P.loadSens * (1 - 0.3 * this.perf.susp) * (Fz / P.Fz0 - 1), 0.6, 1.2) * sf.mu * tf * (1 - 0.3 * this.wear[i]) * cliff * dmgK;
      const Fp = mu * (front ? kF : kR) * Fz, sx = kap / P.kapPk, sy = alp / (P.alpPk * clamp(1 - 0.035 * (front ? cF : cR), 0.85, 1.15)), sm = Math.hypot(sx, sy) + 1e-9, g = pac(sm);
      const lowV = Math.min(1, Math.hypot(vxw, vyw) / 2.5);
      let Fx = Fp * g * sx / sm, Fy = -Fp * g * sy / sm * lowV; this.Fx[i] = Fx; this.Fy[i] = Fy;
      let Tb = P.brakeMax * this.perf.brk * ((st.brakeP || 100) / 100) * inp.brk * (front ? st.bias : 1 - st.bias) / 2;
      const aT = 0.14 - 0.01 * (st.absLvl ?? 4); if (this.abs && kap < -aT) Tb *= clamp(1 - (-kap - aT) / 0.05, 0.1, 1);
      let Tdr = 0; if (!front) { const dw = this.w[2] - this.w[3], lim = st.diff * 0.5 * Math.abs(Td), bias = clamp(400 * dw, -lim, lim); Tdr = Td + (i === 2 ? -bias : bias); }
      const Iw = front ? P.Iwf : P.Iwr;
      let wn = w + (Tdr - Fx * R) * h / Iw; const bk = Tb * h / Iw;
      wn = wn > 0 ? Math.max(0, wn - bk) : Math.min(0, wn + bk); this.w[i] = this.negW ? wn : Math.max(0, wn);
      if (inp.brk > 0.3 && kap < -0.25 && vxw > 10) { this.lockN++; if (this.flatAcc) this.flatAcc[i] += h; } if (!front && kap > 0.25 && vxw > 5) this.spinN++;
      Fx -= Math.sign(vxw) * (0.012 * (1 - 0.012 * (front ? dpF : dpR)) + sf.crr) * Fz * Math.min(1, Math.abs(vxw));
      const Fxb = Fx * cd - Fy * sd, Fyb = Fx * sd + Fy * cd; sX += Fxb; sXt += Fxb; sY += Fyb; Mz += xf * Fyb - yl * Fxb;
      this.pw[i] = Math.abs(this.Fx[i] * (w * R - vxw)) + Math.abs(Fy * vyw); this.slipPow[i] = this.pw[i];
    }
    // body vertical dynamics
    let sFz = 0, mP = 0, mR = 0; for (let i = 0; i < 4; i++) { const xf = i < 2 ? a : -b, yl = (i % 2 ? -1 : 1) * tw / 2; sFz += this.Fz[i]; mP += this.Fz[i] * xf; mR += this.Fz[i] * yl; }
    const aeroP = down * fs * a - down * (1 - fs) * b;
    this.hzd += ((sFz - m * G - down) / m - this.ag) * h; this.thd += ((aeroP - mP - P.h * sX) / P.Iy) * h; this.phd += ((mR + P.h * sY) / P.Ix) * h;
    this.hz += this.hzd * h; this.th += this.thd * h; this.ph += this.phd * h;
    if (Math.abs(this.th) > 0.2 || Math.abs(this.ph) > 0.2 || Math.abs(this.hz) > 0.3) { this.th = clamp(this.th, -0.2, 0.2); this.ph = clamp(this.ph, -0.2, 0.2); this.hz = clamp(this.hz, -0.3, 0.3); }
    const k = Math.min(1, h / 0.05); this.ax += (sX / m - this.ax) * k; this.ay += (sY / m - this.ay) * k;
    this.u += (sX / m + r * v) * h; this.v += (sY / m - r * u) * h; this.r += Mz / P.Iz * h; this.psi += this.r * h;
    const sn = Math.sin(this.psi), cs = Math.cos(this.psi);
    this.x += (this.u * sn + this.v * cs) * h; this.z += (this.u * cs - this.v * sn) * h;
  }
  setSteer(s) { this.delta = clamp(s, -1, 1) * 0.30 / (1 + (this.u / 45) ** 2); }
}
