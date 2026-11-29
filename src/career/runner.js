// Shared race plumbing (browser + Node tests): converts a finished Race into an official raw result, and settles the remaining runners.
import { Race, Driver, DIFF } from '../ai.js';
import { Car } from '../sim.js';
export const H = 1 / 120;
export const isSettled = (race, cap = 240) => { if (race.entries.every(e => e.finished || e.out)) return true; const f = race.entries.filter(e => e.finished).map(e => e.finishT); return f.length > 0 && race.raceT - Math.min(...f) > cap; }; // cap: remaining runners that still have not finished are classified DNF
// Continue the real simulation after the player finished/retired until every other car has finished (or retired). Never fabricates times.
export function settleSteps(race, steps) { race.settling = true; if (race.state === 'finished') race.state = 'racing'; for (let i = 0; i < steps && !isSettled(race); i++) race.step(H, { thr: 0, brk: 1, drs: false, up: false, down: false }); return isSettled(race); }
export function rawFromRace(race, eventId, playerBest, stats) {
  const laps = race.cfg.laps;
  return { eventId, stats, entries: race.entries.map(e => { const fin = e.finished && !e.out; return { id: e.id, status: fin ? 'FIN' : 'DNF', laps: fin ? laps : Math.max(0, e.cross - 1), time: fin ? e.finishT : null, pen: e.pen || 0, prog: race.prog(e), best: e.isPlayer ? playerBest : e.best, reason: e.out ? (e.failReason || 'Mesin') : fin ? null : 'Tidak selesai' }; }) };
}
// Headless full race for tests: the player's car is driven by an AI Driver "bot" with the given profile (real physics, real collisions).
export function simulateRace(T, field, laps, difficulty, botProf, maxT = 600) {
  const player = new Car(), race = new Race(T, { laps, difficulty, field }, player), bot = new Driver(T, player, botProf, DIFF[difficulty] ?? 0.94);
  let t = 0, playerBest = null; const stats = { contacts: 0, overtakes: {}, passedBy: {} };
  while (race.state !== 'finished' && t < maxT) { const go = race.state === 'racing', i = race.player.out ? { thr: 0, brk: 0.5 } : bot.drive(H, race.cars, go); if (i.stuck) { const k = Math.max(0, player.idx); player.reset(T.x[k], T.z[k], T.psi[k]); player.idx = k; player.u = 8; bot.stuck = 0; } /* marshal for the test bot, like the AI drivers get */ race.step(H, { thr: i.thr, brk: i.brk, drs: !!i.drs, up: false, down: false }); t += H; }
  while (!settleSteps(race, 600)) { /* settle */ }
  stats.contacts = player.contacts; playerBest = race.player.best;
  return { race, raw: rawFromRace(race, null, playerBest, stats) };
}
