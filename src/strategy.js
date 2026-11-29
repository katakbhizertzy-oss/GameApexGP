// APEX GP v30 — STRATEGI: keputusan pit AI (keausan, cuaca, safety car, kerusakan), pilihan kompon, hemat bahan bakar, dan saran radio untuk pemain.
import { bestFor, gripFor } from './wxdyn.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const WEAR_LIM = { soft: 0.50, medium: 0.68, hard: 0.80, inter: 0.78, wet: 0.82 };
export const avgWear = c => (c.wear[0] + c.wear[1] + c.wear[2] + c.wear[3]) / 4;
export const maxWear = c => Math.max(c.wear[0], c.wear[1], c.wear[2], c.wear[3]);
export const COMP_NAME = { soft: 'Soft', medium: 'Medium', hard: 'Hard', inter: 'Inter', wet: 'Wet' };
const DRY = ['soft', 'medium', 'hard'];
// laju keausan per lap (EMA) dipantau oleh RaceControl; sisa lap menentukan kompon berikutnya
export function pickDry(remaining, cur, rnd = Math.random) { if (remaining <= 2.5) return 'soft'; if (remaining <= 6) return rnd() < 0.55 ? 'soft' : 'medium'; const o = DRY.filter(x => x !== cur); return rnd() < 0.35 ? cur : o[(rnd() * o.length) | 0]; }
// Mengembalikan kompon tujuan bila AI sebaiknya pit sekarang, selain itu null.
export function aiPitCall(race, e, now) {
  const c = e.car, rc = race.rc, cfg = race.cfg, laps = cfg.laps || 1, lapsLeft = laps - e.cross + 1 - lapFrac(race, e); if (!rc || e.pit || e.finished || e.out || lapsLeft < 1.2 || e.cross < 1 || !rc.pitOpen()) return null;
  const wx = race.wx, comp = c.setup.compound, wear = maxWear(c), lim = WEAR_LIM[comp] * (e.pitBias || 1);
  // 1) kerusakan parah: sayap patah atau ban bocor -> pit segera
  if (c.dmg.wing > 0.35 || c.punct.some(p => p > 0.2) || c.dmg.leak.some(Boolean)) return wx ? (bestFor(wx.wet) || 'medium') : pickDry(lapsLeft, comp);
  // 2) cuaca: ban tidak cocok dengan tingkat basah (AI bereaksi dengan jeda berbeda; sebagian nekat bertahan)
  if (wx) { const isWetC = comp === 'inter' || comp === 'wet', w = wx.wet; let mism = null; // histeresis: tidak bolak-balik inter/wet karena selisih kecil
    if (!isWetC) { if (w > 0.30) mism = w > 0.85 ? 'wet' : 'inter'; } else if (w < 0.14) mism = pickDry(lapsLeft, comp); else if (comp === 'inter' && w > 0.93 && wx.rain > 0.4) mism = 'wet'; else if (comp === 'wet' && w < 0.40) mism = 'inter';
    if (mism) { e.mmT = (e.mmT || 0) + 0.5; if (e.mmT > (e.rx ?? 2) * (e.gamble ? 3 : 1)) return mism; } else e.mmT = 0; }
  // 3) keausan: batas tergantung kompon dan karakter pembalap; safety car = pit murah bila ban sudah setengah aus
  const cheap = rc.mode === 'sc' && wear > lim * 0.55 && lapsLeft > 2.2; if (wear > lim && lapsLeft > 1.6 || cheap) return wx && wx.wet > 0.3 ? bestFor(wx.wet) || comp : pickDry(lapsLeft, comp);
  return null; }
export function lapFrac(race, e) { const T = race.T; return e.car.idx < 0 ? 0 : e.car.idx / T.N; }
// bahan bakar: hemat bila sisa tidak cukup
export function fuelPlan(race, e) { const c = e.car, laps = race.cfg.laps || 1; if (!e.burn || e.burn <= 0) return 'std'; const left = laps - e.cross + 1 - lapFrac(race, e); return c.fuelKg < left * e.burn * 1.03 ? 'lean' : 'std'; }
// saran radio untuk pemain: { key, text, prio }
export function advise(race, e) {
  const c = e.car, rc = race.rc, laps = race.cfg.laps || 1, left = laps - e.cross + 1 - lapFrac(race, e), comp = c.setup.compound, wear = maxWear(c), out = [];
  if (!rc || e.pit || e.finished || e.out || e.cross < 1) return out;
  if (c.dmg.wing > 0.3) out.push({ key: 'adv-wing', text: 'Sayap depan rusak. Box, box, box.', prio: true });
  if (c.punct.some(p => p > 0.2) || c.dmg.leak.some(Boolean)) out.push({ key: 'adv-punct', text: 'Ban bocor! Box sekarang, jangan lanjut satu lap lagi.', prio: true });
  const wx = race.wx; if (wx) { const want = bestFor(wx.wet), cur = comp;
    if (want && want !== cur && !(want === 'inter' && cur === 'wet')) out.push({ key: 'adv-wx', text: want === 'inter' ? 'Hujan mulai turun dan lintasan basah. Pertimbangkan ban Inter.' : 'Lintasan sangat basah. Kita butuh ban Wet.', prio: true });
    else if (!want && (cur === 'inter' || cur === 'wet') && wx.wet < 0.2) out.push({ key: 'adv-dry', text: 'Lintasan mengering. Ban slick akan lebih cepat, pit lap ini.', prio: false });
    else if (!want && wx.mode === 'rain' && wx.t < wx.t0 && wx.t > wx.t0 - 40) out.push({ key: 'adv-rain', text: 'Radar menunjukkan hujan dalam beberapa menit. Bersiap.', prio: false }); }
  if (rc.mode === 'sc' && wear > 0.3 && left > 2.2 && rc.pitOpen()) out.push({ key: 'adv-sc', text: 'Safety car. Pit sekarang murah, box kalau mau ganti ban.', prio: true });
  else if (wear > WEAR_LIM[comp] * 0.85 && left > 2) out.push({ key: 'adv-wear', text: `Ban ${COMP_NAME[comp]} aus ${Math.round(wear * 100)} persen. Jendela pit terbuka, tekan PIT.`, prio: false });
  else if (wear < WEAR_LIM[comp] * 0.7 && left > 1.5 && e.burn && c.fuelKg < left * e.burn * 1.03) out.push({ key: 'adv-fuel', text: 'Bahan bakar tipis untuk sisa lap. Pakai mode mesin hemat.', prio: true });
  return out; }
