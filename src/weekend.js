// APEX GP v30 — AKHIR PEKAN BALAPAN: Latihan bebas -> Q1/Q2/Q3 -> Balapan. Modul murni.
// Waktu lap AI diperkirakan analitik dari rencana kecepatan (speedPlan) dikalibrasi terhadap lap simulasi nyata per sirkuit (src/qualical.js,
// dibuat oleh tools/calibrate-quali.mjs), jadi pemain yang menyetir sungguhan bisa dibandingkan adil dengan AI.
import { Car } from './sim.js';
import { Driver, DRIVERS, DIFF } from './ai.js';
import { CAL } from './qualical.js';
import { WEAR_LIM, COMP_NAME } from './strategy.js?v=130';
export const lapEst = d => { const T = d.T, N = T.N, v = Float64Array.from(d.plan, x => x * 0.96), acc = x => Math.min(11, 5.5e5 / (800 * Math.max(x, 10)));
  for (let it = 0; it < 2; it++) for (let i = 0; i < 2 * N; i++) { const a = i % N, b = (i + 1) % N; v[b] = Math.min(v[b], Math.sqrt(v[a] * v[a] + 2 * acc(v[a]) * T.ds)); }
  let t = 0; for (let i = 0; i < N; i++) t += T.ds / (0.5 * (v[i] + v[(i + 1) % N])); return t; };
export const aiLap = (T, prof, perf, diff = DIFF.sedang) => { const d = new Driver(T, new Car(), prof, diff); if (perf) d.setPerf(perf); return lapEst(d) * (CAL[T.id] || 1); };
// pengacak deterministik dari seed (state weekend bisa disimpan/dimuat)
const rng = seed => { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
export const SESSIONS = [
  { id: 'fp', name: 'Latihan Bebas', kind: 'practice', laps: 4 },
  { id: 'q1', name: 'Kualifikasi Q1', kind: 'quali', laps: 2 },
  { id: 'q2', name: 'Kualifikasi Q2', kind: 'quali', laps: 2 },
  { id: 'q3', name: 'Kualifikasi Q3', kind: 'quali', laps: 2 },
  { id: 'race', name: 'Balapan', kind: 'race' },
];
export class Weekend {
  constructor(trackId, T, opts = {}) { this.trackId = trackId; this.seed = opts.seed ?? ((Math.random() * 2 ** 31) | 0); this.laps = opts.laps ?? 5; this.diff = opts.difficulty ?? 'sedang'; this.step = 0; this.res = {}; this.fp = null; this.grid = null; this.playerPerf = opts.playerPerf || null;
    this.names = DRIVERS.map(d => d.name); const r = rng(this.seed); this.skill = Object.fromEntries(DRIVERS.map(d => [d.name, (r() - 0.5) * 2])); this.T = T; }
  get session() { return SESSIONS[this.step] || null; }
  get done() { return this.step >= SESSIONS.length; }
  // peserta yang berhak tampil di segmen kualifikasi tertentu
  runners(id) { if (id === 'q1' || id === 'fp') return ['Anda', ...this.names]; const prev = this.res[id === 'q2' ? 'q1' : 'q2']; if (!prev) return ['Anda', ...this.names]; return prev.adv; }
  cut(id) { const n = 1 + this.names.length, k = Math.round(n * 0.25); return id === 'q3' ? 0 : k; }
  aiTime(name, id) { const prof = DRIVERS.find(d => d.name === name), base = aiLap(this.T, prof, null, DIFF[this.diff] ?? DIFF.sedang), r = rng(this.seed + name.length * 977 + id.charCodeAt(1) * 31 + name.charCodeAt(0)),
      form = 1 + this.skill[name] * 0.0035 + (r() - 0.5) * 0.004, ev = { q1: 1.006, q2: 1.002, q3: 1 }[id] ?? 1.01; return base * form * ev; }
  // dipanggil setelah pemain selesai satu sesi. playerBest = lap valid tercepat (detik) atau null.
  finishSession(playerBest, extra = {}) { const s = this.session; if (!s || s.kind === 'race') return null;
    if (s.kind === 'practice') { this.fp = { best: playerBest, ...extra }; const rows = [...this.names.map(n => ({ name: n, time: this.aiTime(n, 'q2') * 1.012 })), { name: 'Anda', time: playerBest }].filter(x => x.time).sort((a, b) => a.time - b.time); this.res.fp = { rows }; this.step++; return this.res.fp; }
    const run = this.runners(s.id), rows = run.map(n => ({ name: n, time: n === 'Anda' ? playerBest : this.aiTime(n, s.id) })); rows.sort((a, b) => (a.time ?? 1e9) - (b.time ?? 1e9));
    const k = this.cut(s.id), adv = k ? rows.slice(0, rows.length - k).map(x => x.name) : rows.map(x => x.name); this.res[s.id] = { rows, adv, out: k ? rows.slice(rows.length - k).map(x => x.name) : [] };
    this.step++; if (s.id === 'q3' || !adv.includes('Anda') || this.session.id === 'race') this.buildGrid(); return this.res[s.id]; }
  // pemain tersingkir di Q1/Q2: sisa kualifikasi disimulasikan otomatis
  autoComplete() { while (this.session && this.session.kind === 'quali') this.finishSession(null); }
  buildGrid() { const q = [this.res.q3, this.res.q2, this.res.q1].filter(Boolean); if (this.step < 4 && this.session && this.session.kind === 'quali') this.autoCompleteQuiet(); const order = [], seen = new Set();
    for (const seg of [this.res.q3, this.res.q2, this.res.q1]) { if (!seg) continue; for (const r of seg.rows) if (!seen.has(r.name)) { seen.add(r.name); order.push(r.name); } }
    for (const n of ['Anda', ...this.names]) if (!seen.has(n)) order.push(n); this.grid = order; }
  autoCompleteQuiet() { while (this.session && this.session.kind === 'quali') { const s = this.session, run = this.runners(s.id), rows = run.map(n => ({ name: n, time: n === 'Anda' ? null : this.aiTime(n, s.id) })).sort((a, b) => (a.time ?? 1e9) - (b.time ?? 1e9)); const k = this.cut(s.id); this.res[s.id] = { rows, adv: k ? rows.slice(0, rows.length - k).map(x => x.name) : rows.map(x => x.name), out: k ? rows.slice(rows.length - k).map(x => x.name) : [] }; this.step++; } }
  // opsi untuk Race: urutan grid AI + slot pemain
  raceOpts() { if (!this.grid) this.buildGrid(); const ai = this.grid.filter(n => n !== 'Anda'), slot = this.grid.indexOf('Anda'); return { aiOrder: ai, slot, laps: this.laps, difficulty: this.diff }; }
  toJSON() { return { trackId: this.trackId, seed: this.seed, laps: this.laps, diff: this.diff, step: this.step, res: this.res, fp: this.fp, grid: this.grid }; }
  static from(o, T) { const w = new Weekend(o.trackId, T, { seed: o.seed, laps: o.laps, difficulty: o.diff }); w.step = o.step; w.res = o.res; w.fp = o.fp; w.grid = o.grid; return w; } }
// saran strategi dari data latihan: keausan per lap -> berapa lap tiap kompon bertahan dan rencana pit
export function strategyAdvice(wearPerLap, laps, comp = 'medium') { const lim = WEAR_LIM[comp] || 0.7, life = wearPerLap > 0 ? Math.floor(lim / wearPerLap) : 99;
  if (life >= laps) return { stops: 0, life, text: `Ban ${COMP_NAME[comp]} bertahan sekitar ${life} lap: cukup tanpa pit untuk ${laps} lap.` };
  const at = Math.max(2, Math.min(laps - 1, Math.round(laps * 0.5))); return { stops: 1, life, text: `Ban ${COMP_NAME[comp]} hanya ~${life} lap. Rencana 1 pit sekitar lap ${Math.min(at, life)}.` }; }
