// APEX GP v33 — KARIER LEBIH DALAM (poin 3): tim, sponsor, kontrak, pengembangan mobil, dan SAMBUNGAN ATRIBUT MOBIL (carspec.js) ke karier.
// Modul murni (tanpa DOM/penyimpanan): semua fungsi mengubah state karier `s` lewat s.biz (dibuat malas oleh ensureBiz, jadi save lama tetap terbuka).
// Aliran: engine.js memanggil bizRace() setelah tiap balapan resmi, bizSeasonEnd() saat musim difinalisasi, bizNewSeason() saat musim baru dimulai.
// Tidak mengimpor engine.js (hindari impor melingkar): helper peringkat tim diberikan lewat objek `h`.
import { rng } from './rules.js';
import { TEAMS, team, RATING_KEYS, RATING_CAP } from './data.js';
import { carPerf } from '../carspec.js?v=101';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const fail = error => ({ ok: false, error });
export const PLAYER = 'player';

// =============== 1. SAMBUNGAN ATRIBUT MOBIL -> RATING TIM ===============
// Kekuatan keseluruhan tim sudah ada di rating dasar (data.js), jadi yang diimpor dari atribut nyata mobil (carspec.js) hanyalah KARAKTERNYA: selisih tiap atribut
// (tenaga, aero, grip, rem, suspensi) terhadap rata-rata keenam mobil tim, diubah ke poin rating dengan kemiringan yang sama seperti perfFromRatings (perf.js), lalu
// dikurangi rata-ratanya sendiri (kekuatan total dibuang) dan diredam LINK, dibatasi ±LINK_CAP. Hasil: mobil bertenaga-besar-tapi-aero-lemah memang terasa begitu di karier
// (dan makin cocok dengan kalibrasi sirkuit di trackcal.js), tanpa membalik tatanan tim.
export const LINK = 1, LINK_CAP = 4;
const SLOPE = { eng: 0.0007, aero: 0.0011, grip: 0.00045, brk: 0.0018, susp: 1 / 30 }, PK = { eng: 'pw', aero: 'aero', grip: 'grip', brk: 'brk', susp: 'susp' }, SHAPE = ['eng', 'aero', 'grip', 'brk'];
let _link = null;
export function carLink() {
  if (_link) return _link; const perf = Object.fromEntries(TEAMS.map(t => [t.id, carPerf(t.car)])), dev = {}, out = {};
  for (const t of TEAMS) { dev[t.id] = {}; out[t.id] = { eng: 0, aero: 0, grip: 0, brk: 0, susp: 0, rel: 0 }; }
  for (const k of Object.keys(SLOPE)) { const m = TEAMS.reduce((a, t) => a + perf[t.id][PK[k]], 0) / TEAMS.length; for (const t of TEAMS) dev[t.id][k] = (perf[t.id][PK[k]] - m) / SLOPE[k]; }
  const sd = {}; for (const k of Object.keys(SLOPE)) { const v = TEAMS.map(t => dev[t.id][k]), m = v.reduce((x, y) => x + y, 0) / v.length; sd[k] = Math.sqrt(v.reduce((x, y) => x + (y - m) ** 2, 0) / v.length) || 1; } // normalisasi per atribut (spread tiap atribut di carspec berbeda-beda)
  for (const t of TEAMS) { const z = {}; for (const k of Object.keys(SLOPE)) z[k] = dev[t.id][k] / sd[k]; const mean = SHAPE.reduce((a, k) => a + z[k], 0) / SHAPE.length;
    for (const k of SHAPE) out[t.id][k] = +clamp((z[k] - mean) * LINK_CAP * 0.75, -LINK_CAP, LINK_CAP).toFixed(1); out[t.id].susp = +clamp((z.susp - mean) * LINK_CAP * 0.35, -2, 2).toFixed(1); }
  return _link = out;
}
export const linkOf = (teamId, k) => (carLink()[teamId] || {})[k] || 0;

// =============== 2. STATE ===============
export const FACILITIES = {
  tunnel: { name: 'Terowongan Angin', ic: '🌬️', desc: 'Mempercepat proyek Aero, Grip, dan Suspensi', cost: [1200, 2400, 4000], speed: [0, 0.2, 0.4, 0.6] },
  factory: { name: 'Pabrik & Manufaktur', ic: '🏭', desc: 'Mempercepat proyek Mesin, Rem, dan Keandalan', cost: [1200, 2400, 4000], speed: [0, 0.2, 0.4, 0.6] },
  sim: { name: 'Simulator & Korelasi', ic: '🖥️', desc: 'Mengurangi risiko proyek gagal korelasi', cost: [1000, 2000, 3500], risk: [0, 0.06, 0.12, 0.2] },
};
export const MAX_FAC = 3;
export function ensureBiz(s) {
  if (s.biz && s.biz.v === 1) return s.biz;
  const b = s.biz = { v: 1, fund: {}, sponsors: [], sat: {}, rnd: { bonus: {}, projects: [], done: [], slots: 2 }, fac: {}, aiGain: {}, news: [], seq: 0, income: { season: 0, total: 0 }, review: null, seek: 0, owner: null,
    attrs: { skill: 55, consistency: 55, wet: 50, mgmt: 55, defense: 50, overtaking: 50, aggression: 50, xp: 0, trained: 0 }, sponsorLog: [] };
  for (const t of TEAMS) { b.fund[t.id] = Math.round(t.budget * 10); b.rnd.bonus[t.id] = Object.fromEntries(RATING_KEYS.map(k => [k, 0])); b.fac[t.id] = { tunnel: t.dev > 70 ? 1 : 0, factory: t.budget > 85 ? 1 : 0, sim: t.dev > 75 ? 1 : 0 }; b.aiGain[t.id] = 0; }
  return b;
}
export const rndBonus = (s, teamId, k) => (s.biz && s.biz.rnd.bonus[teamId] && s.biz.rnd.bonus[teamId][k]) || 0;
const news = (s, text) => { const b = ensureBiz(s); b.news.unshift({ season: s.season ? s.season.no : 0, text }); if (b.news.length > 14) b.news.length = 14; };

// =============== 3. SPONSOR ===============
export const BRANDS = [
  { id: 'voltix', n: 'Voltix Energy', ic: '⚡', t: 'title' }, { id: 'kaiyo', n: 'Kaiyo Motors', ic: '🚗', t: 'title' }, { id: 'nusantara', n: 'Nusantara Telekom', ic: '📡', t: 'title' },
  { id: 'aurum', n: 'Aurum Bank', ic: '🏦', t: 'major' }, { id: 'helios', n: 'Helios Solar', ic: '☀️', t: 'major' }, { id: 'brevo', n: 'Brevo Coffee', ic: '☕', t: 'major' }, { id: 'tirta', n: 'Tirta Air Mineral', ic: '💧', t: 'major' }, { id: 'axiom', n: 'Axiom Cloud', ic: '☁️', t: 'major' },
  { id: 'zephyr', n: 'Zephyr Airlines', ic: '✈️', t: 'minor' }, { id: 'koda', n: 'Koda Tyres', ic: '🛞', t: 'minor' }, { id: 'lumen', n: 'Lumen Watches', ic: '⌚', t: 'minor' }, { id: 'pixel', n: 'PixelForge Games', ic: '🎮', t: 'minor' }, { id: 'rasa', n: 'Rasa Nusantara Foods', ic: '🍜', t: 'minor' }, { id: 'orbit', n: 'Orbit Mobile', ic: '📱', t: 'minor' },
];
export const brand = id => BRANDS.find(b => b.id === id);
export const TIER_NAME = { title: 'Sponsor Utama', major: 'Sponsor Besar', minor: 'Sponsor Kecil' };
export const SLOTS = { title: 1, major: 2, minor: 3 }, TIER_PAY = { title: 260, major: 150, minor: 80 }, TIER_REP = { title: 25, major: 8, minor: 0 };
// tujuan sponsor. need(tg, rounds) -> target jumlah; ok(me, rec, stats) -> kenaikan progres untuk satu balapan
export const GOALS = {
  points: { name: 'Cetak poin', text: n => `Cetak poin di ${n} balapan`, need: (tg, R) => Math.max(2, Math.round(R * (tg <= 5 ? 0.7 : tg <= 8 ? 0.5 : 0.3))), ok: me => me.points > 0 ? 1 : 0 },
  top: { name: 'Finis di depan', text: (n, k) => `Finis P${k} atau lebih baik di ${n} balapan`, need: (tg, R) => Math.max(2, Math.round(R * 0.35)), k: tg => clamp(tg - 1, 2, 9), ok: (me, rec, st, g) => me.status === 'FIN' && me.pos <= g.k ? 1 : 0 },
  podium: { name: 'Podium', text: n => `Naik podium ${n} kali`, need: (tg, R) => tg <= 4 ? Math.max(2, Math.round(R * 0.3)) : tg <= 7 ? 2 : 1, ok: me => me.status === 'FIN' && me.pos <= 3 ? 1 : 0 },
  win: { name: 'Menang', text: n => `Menangkan ${n} Grand Prix`, need: tg => tg <= 3 ? 3 : 1, ok: me => me.status === 'FIN' && me.pos === 1 ? 1 : 0 },
  clean: { name: 'Finis bersih', text: n => `Finis tanpa kontak ${n} kali`, need: (tg, R) => Math.max(2, Math.round(R * 0.5)), ok: (me, rec, st) => me.status === 'FIN' && !(st.contacts > 0) ? 1 : 0 },
  fl: { name: 'Lap tercepat', text: n => `Catat lap tercepat ${n} kali`, need: tg => tg <= 4 ? 2 : 1, ok: (me, rec) => rec.fastest && rec.fastest.id === PLAYER ? 1 : 0 },
  overtake: { name: 'Menyalip', text: n => `Lakukan ${n} overtake`, need: (tg, R) => Math.max(6, R * 2), ok: (me, rec, st) => Object.values(st.overtakes || {}).reduce((a, b) => a + b, 0) },
  finish: { name: 'Konsisten finis', text: n => `Selesaikan ${n} balapan`, need: (tg, R) => Math.max(3, Math.round(R * 0.7)), ok: me => me.status === 'FIN' ? 1 : 0 },
};
const rounds = s => s.season ? s.season.calendar.length : 17;
export const activeSponsors = s => ensureBiz(s).sponsors.filter(x => x.status === 'active');
export const offeredSponsors = s => ensureBiz(s).sponsors.filter(x => x.status === 'offered');
const satAvg = s => { const b = ensureBiz(s), a = b.sponsors.filter(x => x.status === 'active'); return a.length ? a.reduce((x, y) => x + (b.sat[y.brand] ?? 50), 0) / a.length : 50; };
// tawaran baru: tier dengan slot kosong, merek acak (deterministik per musim); h.target(tid) = posisi kejuaraan yang diharapkan tim
export function genSponsorOffers(s, h, salt = '') {
  const b = ensureBiz(s), C = s.career, tid = C.teamId, t = team(tid), tg = h.target(tid), R = rounds(s), g = rng(`${s.season.id}:spons:${salt}`);
  b.sponsors = b.sponsors.filter(x => x.status !== 'offered'); const out = [];
  for (const tier of Object.keys(SLOTS)) {
    const used = b.sponsors.filter(x => x.status === 'active' && x.tier === tier).length, free = SLOTS[tier] - used; if (free <= 0 || C.rep < TIER_REP[tier]) continue;
    const pool = BRANDS.filter(x => x.t === tier && !b.sponsors.some(y => y.brand === x.id && y.status === 'active')).sort(() => g() - 0.5);
    for (const br of pool.slice(0, Math.min(2, free + 1))) {
      const mult = clamp(0.6 + t.rep / 100 + C.rep * 0.004, 0.6, 2.2) * (0.9 + satAvg(s) / 500), goalKeys = Object.keys(GOALS), gk = goalKeys[Math.floor(g() * goalKeys.length)], G = GOALS[gk];
      const goal = { type: gk, n: G.need(tg, R) }; if (G.k) goal.k = G.k(tg); if (gk === 'win' && tier !== 'title') goal.type = 'podium', goal.n = GOALS.podium.need(tg, R), delete goal.k;
      const perRace = Math.round(TIER_PAY[tier] * mult * (0.9 + 0.2 * g()));
      out.push({ id: `sp${s.season.no}_${br.id}_${++b.seq}`, brand: br.id, tier, perRace, bonus: perRace * 4, goal, progress: 0, season: s.season.no, status: 'offered', paid: 0, renewal: false });
    } }
  b.sponsors.push(...out); return out;
}
export function acceptSponsor(s, id) {
  if (s.mode !== 'career') return fail('Sponsor hanya ada di mode Karier'); const b = ensureBiz(s), o = b.sponsors.find(x => x.id === id);
  if (!o || o.status !== 'offered') return fail('Tawaran tidak tersedia'); if (activeSponsors(s).filter(x => x.tier === o.tier).length >= SLOTS[o.tier]) return fail('Slot ' + TIER_NAME[o.tier] + ' penuh');
  o.status = 'active'; o.season = s.season.no; b.sat[o.brand] = b.sat[o.brand] ?? 50; for (const x of b.sponsors) if (x.status === 'offered' && x.brand === o.brand) x.status = 'declined'; return { ok: true };
}
export function declineSponsor(s, id) { const b = ensureBiz(s), o = b.sponsors.find(x => x.id === id); if (!o || o.status !== 'offered') return fail('Tawaran tidak tersedia'); o.status = 'declined'; return { ok: true }; }
export function dropSponsor(s, id) { const b = ensureBiz(s), o = b.sponsors.find(x => x.id === id); if (!o || o.status !== 'active') return fail('Sponsor tidak aktif'); o.status = 'terminated'; b.sat[o.brand] = Math.max(0, (b.sat[o.brand] ?? 50) - 25); s.career.rep = Math.max(0, s.career.rep - 1); return { ok: true }; }
// cari sponsor baru: sekali tiap 3 ronde
export function seekSponsors(s, h) { const b = ensureBiz(s), rd = s.season.calendar.filter(e => s.season.results[e.eventId]).length; if (b.seek && rd - b.seek < 3 && b.seekSeason === s.season.no) return fail('Tunggu ' + (3 - (rd - b.seek)) + ' ronde lagi untuk mencari sponsor baru'); b.seek = rd; b.seekSeason = s.season.no; const o = genSponsorOffers(s, h, 'seek' + rd); return o.length ? { ok: true, n: o.length } : fail('Tidak ada sponsor baru yang tertarik (slot penuh atau reputasi kurang)'); }

// =============== 4. KONTRAK (klausul tambahan) ===============
export const ROLES = { utama: { name: 'Pembalap No.1', pay: 1.15, tgt: -1, desc: 'Gaji +15%, target dinaikkan 1 posisi' }, kedua: { name: 'Pembalap No.2', pay: 0.92, tgt: 1, desc: 'Gaji −8%, target diringankan 1 posisi' } };
export function decorateContract(s, k, mate) {
  const b = ensureBiz(s), merit = s.archive.seasons.length ? 45 + s.career.rep * 0.25 : 55 + s.career.rep * 0.25, t = team(k.teamId), mSkill = mate == null ? 70 : mate;
  k.role = merit >= mSkill - 4 ? 'utama' : 'kedua'; const R = ROLES[k.role]; k.baseRace = Math.round(k.baseRace * R.pay); k.bonusObjective = Math.round(k.bonusObjective * R.pay); k.raceTarget = clamp(k.raceTarget + R.tgt, 1, 11); k.seasonTarget = clamp(k.seasonTarget + R.tgt, 1, 11);
  k.sponsorShare = +(0.25 + (k.role === 'utama' ? 0.05 : 0)).toFixed(2); k.releaseFee = Math.round(900 + t.rep * 8 + (k.years - 1) * 200); k.minPts = k.role === 'utama' ? 20 : 8; k.warn = 0; return k;
}
export const releaseFee = k => k.releaseFee ?? 1200;
// penilaian paruh musim: dipanggil setelah ronde ke-(R/2)
export function contractReview(s, h) {
  const b = ensureBiz(s), k = s.career.contract; if (!k || k.status !== 'active' || b.review === s.season.id) return null; const played = s.season.calendar.filter(e => s.season.results[e.eventId]).length; if (played < Math.ceil(rounds(s) / 2)) return null;
  b.review = s.season.id; const mine = s.log.filter(l => l.season === s.season.no), pts = mine.reduce((a, l) => a + l.points, 0), fin = mine.filter(l => l.status === 'FIN'), avg = fin.length ? fin.reduce((a, l) => a + l.pos, 0) / fin.length : 99;
  let r;
  if (avg <= k.raceTarget && pts >= k.minPts) { k.baseRace = Math.round(k.baseRace * 1.08); s.career.rep += 2; r = { kind: 'up', text: `Tim puas dengan hasil paruh musim (rata-rata P${avg.toFixed(1)}). Gaji naik 8% menjadi ${k.baseRace} kr/balapan.` }; }
  else if (avg > k.raceTarget + 3 && pts < k.minPts) { k.warn = (k.warn || 0) + 1; k.baseRace = Math.round(k.baseRace * 0.95); for (const x of activeSponsors(s)) b.sat[x.brand] = Math.max(0, (b.sat[x.brand] ?? 50) - 8); r = { kind: 'down', text: `Tim kecewa: rata-rata P${avg.toFixed(1)}, ${pts} poin (minimal ${k.minPts}). Gaji turun 5% dan sponsor mulai ragu.` }; }
  else r = { kind: 'ok', text: `Penilaian paruh musim: rata-rata P${avg.toFixed(1)}, ${pts} poin. Tim menilai cukup, tidak ada perubahan.` };
  news(s, r.text); return r;
}

// =============== 5. PENGEMBANGAN MOBIL (R&D) ===============
export const PROJECTS = [
  { id: 'eng_e', cat: 'eng', name: 'Pemetaan Mesin Baru', races: 3, cost: 700, gain: 1, risk: 0.10 }, { id: 'eng_r', cat: 'eng', name: 'Konfigurasi Mesin Radikal', races: 6, cost: 1800, gain: 3, risk: 0.30 },
  { id: 'aero_e', cat: 'aero', name: 'Paket Aero Kecil', races: 3, cost: 700, gain: 1, risk: 0.10 }, { id: 'aero_r', cat: 'aero', name: 'Lantai & Sayap Generasi Baru', races: 6, cost: 1900, gain: 3, risk: 0.35 },
  { id: 'grip_e', cat: 'grip', name: 'Kompon & Pendinginan Ban', races: 3, cost: 750, gain: 1, risk: 0.10 }, { id: 'grip_r', cat: 'grip', name: 'Geometri Suspensi Baru', races: 6, cost: 1800, gain: 3, risk: 0.30 },
  { id: 'brk_e', cat: 'brk', name: 'Saluran Pendingin Rem', races: 3, cost: 600, gain: 1, risk: 0.08 }, { id: 'brk_r', cat: 'brk', name: 'Sistem Rem Karbon-Keramik', races: 5, cost: 1500, gain: 3, risk: 0.28 },
  { id: 'susp_e', cat: 'susp', name: 'Penyetelan Damper', races: 3, cost: 650, gain: 1, risk: 0.10 }, { id: 'susp_r', cat: 'susp', name: 'Suspensi Aktif Hidrolik', races: 6, cost: 1700, gain: 3, risk: 0.32 },
  { id: 'rel_e', cat: 'rel', name: 'Audit Keandalan', races: 3, cost: 500, gain: 2, risk: 0.05 }, { id: 'rel_r', cat: 'rel', name: 'Perombakan Girboks', races: 5, cost: 1300, gain: 4, risk: 0.22 },
];
export const proj = id => PROJECTS.find(p => p.id === id);
const CATFAC = { aero: 'tunnel', grip: 'tunnel', susp: 'tunnel', eng: 'factory', brk: 'factory', rel: 'factory' };
export const facLevel = (s, tid, f) => (ensureBiz(s).fac[tid] || {})[f] || 0;
export const speedFor = (s, tid, cat) => 1 + FACILITIES[CATFAC[cat]].speed[facLevel(s, tid, CATFAC[cat])];
export const riskFor = (s, tid, p) => clamp(p.risk - FACILITIES.sim.risk[facLevel(s, tid, 'sim')], 0.02, 0.6);
export const projectSlots = (s, tid) => 2 + (facLevel(s, tid, 'factory') >= 2 ? 1 : 0);
// h.rating(tid, k) = rating tim sekarang (untuk batas regulasi)
export function startProject(s, pid, h) {
  if (s.mode !== 'career') return fail('Pengembangan hanya di mode Karier'); const b = ensureBiz(s), p = proj(pid), tid = s.career.teamId; if (!p) return fail('Proyek tidak dikenal');
  const act = b.rnd.projects.filter(x => x.team === tid); if (act.length >= projectSlots(s, tid)) return fail('Slot proyek penuh'); if (act.some(x => x.cat === p.cat)) return fail('Sudah ada proyek ' + p.cat + ' yang berjalan');
  if (h.rating(tid, p.cat) >= RATING_CAP) return fail('Batas rating regulasi tercapai'); if (b.fund[tid] < p.cost) return fail('Dana tim kurang (' + b.fund[tid] + ' / ' + p.cost + ')');
  b.fund[tid] -= p.cost; b.rnd.projects.push({ uid: `${s.season.id}_${p.id}_${++b.seq}`, pid: p.id, cat: p.cat, team: tid, progress: 0, need: p.races, started: s.season.no }); return { ok: true };
}
export function cancelProject(s, uid) { const b = ensureBiz(s), i = b.rnd.projects.findIndex(x => x.uid === uid); if (i < 0) return fail('Proyek tidak ada'); const p = proj(b.rnd.projects[i].pid); b.fund[b.rnd.projects[i].team] += Math.round(p.cost * 0.25 * (1 - b.rnd.projects[i].progress / b.rnd.projects[i].need)); b.rnd.projects.splice(i, 1); return { ok: true }; }
export function upgradeFacility(s, f) {
  if (s.mode !== 'career') return fail('Fasilitas hanya di mode Karier'); const b = ensureBiz(s), tid = s.career.teamId, F = FACILITIES[f]; if (!F) return fail('Fasilitas tidak dikenal'); const lv = facLevel(s, tid, f);
  if (lv >= MAX_FAC) return fail('Sudah level maksimum'); const cost = F.cost[lv]; if (b.fund[tid] < cost) return fail('Dana tim kurang (' + b.fund[tid] + ' / ' + cost + ')'); b.fund[tid] -= cost; b.fac[tid][f] = lv + 1; return { ok: true, level: lv + 1 };
}
function advanceRnd(s, ev, h, out) {
  const b = ensureBiz(s), g = rng(`${s.season.id}:${ev.eventId}:rnd`);
  for (const p of b.rnd.projects.slice()) {
    p.progress += speedFor(s, p.team, p.cat); if (p.progress < p.need) continue; const T = proj(p.pid), fl = g() < riskFor(s, p.team, T); let gain = fl ? Math.floor(T.gain / 2) : T.gain; if (!fl && g() < 0.12) gain++;
    const room = Math.max(0, RATING_CAP - h.rating(p.team, p.cat)); gain = Math.min(gain, room); b.rnd.bonus[p.team][p.cat] += gain; b.rnd.done.push({ season: s.season.no, round: ev.round, pid: p.pid, team: p.team, gain, ok: !fl }); if (b.rnd.done.length > 40) b.rnd.done.shift();
    b.rnd.projects.splice(b.rnd.projects.indexOf(p), 1); const txt = fl ? `${T.name}: korelasi terowongan-lintasan meleset, hanya +${gain} ${p.cat.toUpperCase()}.` : `${T.name} selesai: +${gain} ${p.cat.toUpperCase()} untuk mobilmu.`; news(s, txt); out.rnd.push({ ok: !fl, text: txt, gain });
  }
  // tim AI: paket pengembangan di tengah musim (maks +3 per musim per tim), mendekatkan ritme kenaikan dengan pemain
  for (const t of TEAMS) { if (t.id === s.career.teamId) continue; const gg = rng(`${s.season.id}:${ev.eventId}:ai:${t.id}`); if (b.aiGain[t.id] >= 3 || gg() > 0.05 + t.dev / 1500) continue;
    const k = RATING_KEYS[Math.floor(gg() * RATING_KEYS.length)]; if (h.rating(t.id, k) >= 92) continue; b.rnd.bonus[t.id][k] += 1; b.aiGain[t.id]++; const txt = `${t.name} membawa pembaruan ${k.toUpperCase()} (+1).`; news(s, txt); out.ai.push(txt); }
}

// =============== 6. ATRIBUT PEMBALAP (dikembangkan lewat karier, berdampak ke fisika) ===============
export const ATTR_LABEL = { skill: 'Skill murni', consistency: 'Konsistensi', wet: 'Skill basah', mgmt: 'Manajemen mobil', defense: 'Bertahan', overtaking: 'Menyalip', aggression: 'Agresi' };
export const ATTR_FX = { skill: 'grip mobil +/− hingga 0,75%', wet: 'grip di lintasan basah +/− hingga 2,5%', mgmt: 'peluang mesin rusak lebih kecil', consistency: 'meningkatkan nilai pasar', defense: 'meningkatkan nilai pasar', overtaking: 'meningkatkan nilai pasar', aggression: 'meningkatkan nilai pasar' };
export const attrOf = s => ensureBiz(s).attrs;
export function attrEffects(s) { const a = attrOf(s); return { grip: 1 + clamp((a.skill - 60) * 0.00025, -0.004, 0.0075), wetK: 1 + clamp((a.wet - 60) * 0.0006, -0.02, 0.025), rel: a.mgmt }; }
export const trainCost = v => Math.round(180 + Math.max(0, v - 50) * 18);
export function trainAttr(s, key) {
  if (s.mode !== 'career') return fail('Latihan hanya di mode Karier'); const a = attrOf(s); if (!(key in ATTR_LABEL)) return fail('Atribut tidak dikenal'); if (a[key] >= 90) return fail('Sudah di batas 90'); const c = trainCost(a[key]); if (s.career.credits < c) return fail('Kredit kurang (' + c + ')');
  const rk = s.season.id + ':' + Object.keys(s.season.results).length; if (a.trainKey !== rk) { a.trainKey = rk; a.trainN = 0; } if (a.trainN >= 2) return fail('Maksimal 2 sesi latihan per ronde');
  s.career.credits -= c; a[key] = Math.min(90, a[key] + 2); a.trained++; a.trainN++; return { ok: true, cost: c, value: a[key] };
}
function gainAttrs(s, me, rec, stats, wet) {
  const a = attrOf(s), up = (k, v) => { a[k] = clamp(+(a[k] + v).toFixed(2), 30, 90); }, fin = me.status === 'FIN', ov = Object.values(stats.overtakes || {}).reduce((x, y) => x + y, 0), pb = Object.values(stats.passedBy || {}).reduce((x, y) => x + y, 0);
  up('skill', fin ? 0.25 : 0.05); if (fin && !(stats.contacts > 0)) up('consistency', 0.35); if (ov) up('overtaking', Math.min(0.6, ov * 0.15)); if (stats.contacts > 0) up('aggression', 0.2); else up('aggression', -0.05); if (fin && pb <= 1) up('defense', 0.3);
  if (wet && fin) up('wet', 0.5); if (fin) up('mgmt', 0.2); a.xp += (fin ? 10 : 3) + ov * 2; return a;
}

// =============== 7. ALIRAN BALAPAN / MUSIM ===============
// dipanggil dari engine.afterRace (hanya mode Karier). h: { target(tid), rating(tid,k), rank(tid) }. Mengisi rw.credits.sponsor dan rw.biz.
export function bizRace(s, ev, me, rec, stats, rw, h, wet = false) {
  const b = ensureBiz(s), k = s.career.contract, share = k && k.sponsorShare != null ? k.sponsorShare : 0.25, tid = s.career.teamId, t = team(tid), out = { sponsor: 0, fund: 0, rnd: [], ai: [], goals: [], review: null, attrs: null };
  // sponsor
  let toPlayer = 0, toFund = Math.round(t.budget * 3); const fin = me.status === 'FIN', bad = !fin;
  for (const sp of activeSponsors(s)) { const pay = sp.perRace; toPlayer += Math.round(pay * share); toFund += pay - Math.round(pay * share); sp.paid += pay; const G = GOALS[sp.goal.type], before = sp.progress; sp.progress += G.ok(me, rec, stats, sp.goal) | 0;
    if (before < sp.goal.n && sp.progress >= sp.goal.n) { const bn = sp.bonus; toPlayer += Math.round(bn * share); toFund += bn - Math.round(bn * share); sp.paid += bn; sp.hit = true; b.sat[sp.brand] = clamp((b.sat[sp.brand] ?? 50) + 12, 0, 100); out.goals.push(`${brand(sp.brand).n}: tujuan tercapai (+${bn} kr bonus)`); news(s, `${brand(sp.brand).n} puas — tujuan "${GOALS[sp.goal.type].text(sp.goal.n, sp.goal.k)}" tercapai.`); }
    b.sat[sp.brand] = clamp((b.sat[sp.brand] ?? 50) + (bad ? -3 : me.pos <= h.target(tid) ? 2 : 0.5), 0, 100);
    if (b.sat[sp.brand] < 15 && !sp.hit) { sp.status = 'terminated'; out.goals.push(`${brand(sp.brand).n} memutus kontrak (terlalu kecewa)`); news(s, `${brand(sp.brand).n} memutus kontrak sponsor.`); } }
  if (s.mode === 'career') { rw.credits.sponsor = toPlayer; } b.fund[tid] += toFund; b.income.season += toPlayer + toFund; b.income.total += toPlayer + toFund; out.sponsor = toPlayer; out.fund = toFund;
  advanceRnd(s, ev, h, out); out.review = contractReview(s, h); out.attrs = gainAttrs(s, me, rec, stats, wet); return out;
}
// akhir musim: nilai sponsor, target pemilik tim
export function bizSeasonEnd(s, summary, h) {
  const b = ensureBiz(s), tid = s.career.teamId, out = { sponsors: [], owner: null }; if (s.mode !== 'career') return out;
  for (const sp of b.sponsors.filter(x => x.status === 'active')) { const hit = sp.progress >= sp.goal.n; if (!hit) b.sat[sp.brand] = clamp((b.sat[sp.brand] ?? 50) - 20, 0, 100); sp.status = 'done'; sp.hitFinal = hit; out.sponsors.push({ brand: sp.brand, hit, progress: sp.progress, need: sp.goal.n }); b.sponsorLog.push({ season: s.season.no, brand: sp.brand, tier: sp.tier, hit, paid: sp.paid }); }
  if (b.sponsorLog.length > 60) b.sponsorLog.splice(0, b.sponsorLog.length - 60);
  const want = b.ownerWant || h.rank(tid), pos = summary.teams.findIndex(x => x.id === tid) + 1; b.owner = { season: s.season.no, want, pos, met: pos <= want };
  if (b.owner.met) { s.career.rep += 3; b.fund[tid] += 800; news(s, `Pemilik tim puas: finis konstruktor P${pos} (target P${want}). Dana +800.`); } else { b.fund[tid] = Math.max(0, b.fund[tid] - 300); news(s, `Pemilik tim kecewa: P${pos} dari target P${want}. Dana −300.`); } out.owner = b.owner; return out;
}
export function bizNewSeason(s, h) {
  const b = ensureBiz(s); b.income.season = 0; for (const t of TEAMS) b.aiGain[t.id] = 0; b.review = null; b.seek = 0; b.ownerWant = h.rank(s.career.teamId);
  // sponsor yang puas menawarkan perpanjangan (+8%) sebelum tawaran baru
  const renew = []; for (const sp of b.sponsors.filter(x => x.status === 'done')) { if ((b.sat[sp.brand] ?? 50) >= 55 && !b.sponsors.some(y => y.brand === sp.brand && (y.status === 'offered' || y.status === 'active'))) renew.push({ ...sp, id: `sp${s.season.no}_${sp.brand}_${++b.seq}`, perRace: Math.round(sp.perRace * 1.08), bonus: Math.round(sp.bonus * 1.08), progress: 0, paid: 0, hit: false, hitFinal: false, season: s.season.no, status: 'offered', renewal: true }); }
  b.sponsors = b.sponsors.filter(x => x.status === 'active' || x.status === 'offered'); b.sponsors.push(...renew); if (s.mode === 'career') genSponsorOffers(s, h, 'new'); b.fund[s.career.teamId] += Math.round(team(s.career.teamId).budget * 6); return b;
}
// ringkasan pasar/pendapatan untuk UI
export const attrAvg = s => { const a = attrOf(s); return (a.skill + a.consistency + a.wet + a.mgmt + a.defense + a.overtaking) / 6; };
export const bizSummary = (s, h) => { const b = ensureBiz(s), tid = s.career.teamId, c = carPerf(team(tid).car); return { fund: b.fund[tid], income: b.income, sat: satAvg(s), link: carLink()[tid], car: c, fac: b.fac[tid], projects: b.rnd.projects.filter(x => x.team === tid) }; };
