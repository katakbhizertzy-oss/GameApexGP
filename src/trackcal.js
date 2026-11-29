// APEX GP v33 — KALIBRASI ATRIBUT MOBIL PER SIRKUIT. Data sensitivitas (src/trackcal-data.js) diukur dari fisika headless asli oleh tools/v33/calibrate-trackcal.mjs:
// seberapa besar tiap atribut (tenaga, aero, grip, rem) memengaruhi waktu lap di sirkuit itu, dinormalkan ke rata-rata seluruh sirkuit (=1,00).
// Efeknya: mobil bertenaga unggul di sirkuit cepat/lurus, mobil beraero kuat unggul di sirkuit teknis/tikungan cepat, dst. Atribut mobil di sirkuit rata-rata tidak berubah.
// Dipakai di balapan cepat (carPerf per mobil), karier/kejuaraan (rating tim -> perf), dan estimasi waktu lap kualifikasi AI.
import { TRACKCAL } from './trackcal-data.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const NEUTRAL = { pw: 1, aero: 1, grip: 1, brk: 1 };
export const SENS_MIN = 0.45, SENS_MAX = 1.9;
export const calFor = id => TRACKCAL[id] || NEUTRAL;
// skala simpangan atribut dari 1,00 dengan sensitivitas sirkuit (susp tidak diubah)
export function calibratePerf(perf, trackId, strength = 1) {
  const s = calFor(trackId), out = { ...perf };
  for (const k of ['pw', 'aero', 'grip', 'brk']) { const f = clamp(1 + (s[k] - 1) * strength, SENS_MIN, SENS_MAX); out[k] = 1 + (perf[k] - 1) * f; }
  return out;
}
// bobot atribut rating karier di sirkuit ini (jumlah tetap 1,0) — dipakai estimasi waktu lap AI
const BASE_W = { eng: 0.25, aero: 0.30, grip: 0.25, brk: 0.10, susp: 0.10 };
export function ratingWeights(trackId) {
  const s = calFor(trackId), m = { eng: s.pw, aero: s.aero, grip: s.grip, brk: s.brk, susp: (s.grip + s.aero) / 2 }, w = {}; let sum = 0;
  for (const k in BASE_W) { w[k] = BASE_W[k] * clamp(m[k], SENS_MIN, SENS_MAX); sum += w[k]; } for (const k in w) w[k] /= sum; return w;
}
export const compositeAt = (r, trackId) => { const w = ratingWeights(trackId); let c = 0; for (const k in w) c += w[k] * r[k]; return c; };
// ringkasan teks: atribut mana yang paling menentukan di sirkuit ini
const LAB = { pw: 'Tenaga', aero: 'Aero', grip: 'Grip', brk: 'Rem' };
export function trackNeeds(trackId) { const s = calFor(trackId); return Object.keys(LAB).map(k => ({ k, label: LAB[k], v: s[k] })).sort((a, b) => b.v - a.v); }
export function needsText(trackId) { const n = trackNeeds(trackId); return `${n[0].label} ${n[0].v.toFixed(2)}× · ${n[1].label} ${n[1].v.toFixed(2)}× · paling tidak berpengaruh: ${n[3].label} ${n[3].v.toFixed(2)}×`; }
// kecocokan sebuah set atribut dengan sirkuit: selisih persen waktu lap relatif (positif = diuntungkan) dibanding sirkuit rata-rata
export function fitScore(perf, trackId) { const s = calFor(trackId); let a = 0, b = 0; for (const k of ['pw', 'aero', 'grip', 'brk']) { a += (perf[k] - 1) * s[k]; b += (perf[k] - 1); } return +((a - b) * 100).toFixed(3); }
