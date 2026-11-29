// APEX GP v10 — lingkungan: cuaca & waktu. Modul murni (tanpa THREE) agar bisa diuji headless.
export const TODS = { bawaan: 'Bawaan sirkuit', pagi: 'Pagi', siang: 'Siang', sore: 'Sore', malam: 'Malam' };
export const WEATHERS = { cerah: 'Cerah', panas: 'Panas terik', hujan: 'Hujan', badai: 'Hujan lebat', dinamis: 'Dinamis' };
export const TOD_LIST = ['pagi', 'siang', 'sore', 'malam'], WEATHER_LIST = ['cerah', 'panas', 'hujan', 'badai'];
// Pengali grip per jenis ban: k[0] slick (soft/medium/hard), k[1] intermediate, k[2] wet. pw = daya mesin, Tstart = suhu awal ban,
// pace = pengali kecepatan AI (AI memakai ban yang cocok), aiTyre = kompon AI, wet = tingkat basah lintasan 0..1, rain = intensitas visual 0..1.
const W = {
  cerah: { k: [1, 0.80, 0.70], pw: 1, Tstart: 60, pace: 1, aiTyre: 'medium', wet: 0, rain: 0 },
  panas: { k: [0.985, 0.78, 0.68], pw: 0.985, Tstart: 72, pace: 0.995, aiTyre: 'medium', wet: 0, rain: 0 },
  hujan: { k: [0.70, 1.0, 0.97], pw: 1, Tstart: 46, pace: 0.93, aiTyre: 'inter', wet: 0.75, rain: 0.6 },
  badai: { k: [0.50, 0.88, 1.0], pw: 0.99, Tstart: 42, pace: 0.88, aiTyre: 'wet', wet: 1, rain: 1 },
};
export const physicsFor = id => { const w = W[id] || W.cerah; return { id, env: { k: w.k.slice(), pw: w.pw, Tstart: w.Tstart }, pace: w.pace, aiTyre: w.aiTyre, wet: w.wet, rain: w.rain }; };
export const isWet = id => (W[id] || W.cerah).wet > 0;
// kompon ban otomatis untuk pemain bila cuaca basah dan ban yang dipilih slick (atau sebaliknya tidak diubah)
export const autoTyre = (id, cur) => { const w = W[id]; if (w && w.wet > 0 && !['inter', 'wet'].includes(cur)) return w.aiTyre; return cur; };
const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
// 'acak' -> pilihan deterministik dari seed (karier: eventId) atau acak murni (seed kosong)
export function resolveEnv(tod, weather, seed) { const r = k => seed == null ? Math.random() : (hash(seed + k) % 10007) / 10007;
  return { tod: tod === 'acak' ? TOD_LIST[Math.floor(r('t') * 4)] : (tod || 'bawaan'), weather: weather === 'acak' ? (r('w') < .5 ? 'cerah' : ['panas', 'hujan', 'badai'][Math.floor(r('x') * 3)]) : (weather || 'cerah') }; }
