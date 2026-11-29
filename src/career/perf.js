// Ratings -> bounded physics multipliers (consumed by Car.perf in sim.js) + AI pace factor + reliability + calibrated lap-time model.
import { speedPlan } from '../ai.js';
import { rng } from './rules.js';
import { compositeAt } from '../trackcal.js'; // v33: kalibrasi atribut per sirkuit
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// Hard bounds guarantee nobody gets an "impossible" advantage, whatever the upgrades/development.
export function perfFromRatings(r) {
  return { pw: clamp(1 + (r.eng - 70) * 0.0007, 0.97, 1.03), aero: clamp(1 + (r.aero - 70) * 0.0011, 0.96, 1.05), grip: clamp(1 + (r.grip - 70) * 0.00045, 0.985, 1.02),
    brk: clamp(1 + (r.brk - 70) * 0.0018, 0.94, 1.08), susp: clamp((r.susp - 70) / 30, -1, 1) };
}
export const composite = r => 0.25 * r.eng + 0.30 * r.aero + 0.25 * r.grip + 0.10 * r.brk + 0.10 * r.susp;
// The AI planner (ai.js) is driver-pace based; team strength scales it by at most roughly +-1.5% so the physics multipliers above and the plan stay consistent.
export const paceFactor = r => clamp(1 + (composite(r) - 70) * 0.0006, 0.98, 1.02);
// v33: sama seperti paceFactor, tetapi bobot atribut disesuaikan dengan sensitivitas sirkuit (mobil bertenaga lebih cepat di sirkuit cepat, dst.)
export const paceFactorAt = (r, circuitId) => clamp(1 + (compositeAt(r, circuitId) - 70) * 0.0006, 0.98, 1.02);
// Chance (0..1) that a car suffers a terminal mechanical failure in one race. Team reliability rating x driver vehicle-management trait.
export const failChance = (rel, driverRel = 70) => clamp((0.12 - 0.001 * rel) * (1.5 - 0.01 * driverRel), 0.005, 0.15);
// Seeded failure plan: {at: fraction of race distance, reason} or null. Documented RNG seed = `${seed}`.
export function failurePlan(seed, rel, driverRel) { const g = rng(seed), p = failChance(rel, driverRel); if (g() >= p) return null; return { at: 0.2 + 0.7 * g(), reason: 'Mesin' }; }

// ---- lap-time model for AI qualifying (calibrated vs. real headless physics, see tests/career-tests.mjs "lap model") ----
export const LAP_FIT = { apex: { k0: 0.9796, k1: 0.1461 }, monte: { k0: 1.0346, k1: 0.1296 }, sakura: { k0: 0.9634, k1: 0.1206 },
  // v9: sirkuit baru, dikalibrasi dengan tools/calibrate-lapfit.mjs (fisika headless)
  porto: { k0: 1.1516, k1: 0.0610 }, sahra: { k0: 1.1431, k1: 0.0370 }, wolds: { k0: 1.1294, k1: 0.0206 }, neon: { k0: 1.1529, k1: 0.0279 },
  rimba: { k0: 1.2004, k1: 0.0046 }, kaspia: { k0: 1.1551, k1: 0.0299 },
  alpen: { k0: 1.1886, k1: 0.0081 }, duin: { k0: 1.2208, k1: -0.0287 }, ile: { k0: 1.1803, k1: 0.0151 },
  lonestar: { k0: 1.1652, k1: 0.0323 }, magyar: { k0: 1.1899, k1: 0.0037 },
  spa: { k0: 1.1623, k1: 0.0131 }, interlagos: { k0: 1.2052, k1: -0.0140 }, marina: { k0: 1.0427, k1: 0.1151 } }; // v21: dikalibrasi dengan tools/calibrate-lapfit.mjs // v19: dikalibrasi dengan tools/calibrate-lapfit.mjs (fisika headless) // v18: dikalibrasi dengan tools/calibrate-lapfit.mjs (fisika headless) // v17: dikalibrasi dengan tools/calibrate-lapfit.mjs (fisika headless)
export function estimateLap(T, prof, diff = 1) {
  const pace = prof.pace * diff, pl = speedPlan(T, pace, prof.brake, prof.hs); let s = 0; for (let i = 0; i < T.N; i++) s += T.ds / (pl[i] * 0.96);
  const f = LAP_FIT[T.id] || LAP_FIT.apex; return s * (f.k0 + f.k1 * pace);
}
// AI qualifying lap: model time + a small seeded slip scaled by the driver's inconsistency (never faster than the model).
export function qualifyLap(T, prof, diff, seed) { const g = rng(seed); return estimateLap(T, prof, diff) * (1 + prof.incons * 1.2 * g()); }
