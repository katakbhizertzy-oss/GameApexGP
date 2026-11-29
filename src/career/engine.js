// APEX GP career — authoritative state engine (pure JS, no DOM/storage). One state object, mutated only through the functions below.
// Championship points are ALWAYS derived from season.results (official race records) — never from UI variables.
import { classify, validateRecord, driverStandings, teamStandings, STATUS, GRID_SIZE, hash, stable, rng } from './rules.js';
import { TEAMS, team, AI_POOL, aiDriver, DEFAULT_SEATS, CIRCUITS, buildCalendar, lapsFor, UPGRADES, MAX_UPGRADE, RATING_CAP, RATING_KEYS, levelFor, FORMATS, DIFFICULTIES, RACE_LENGTHS } from './data.js';
import { perfFromRatings, paceFactor, paceFactorAt, composite, failurePlan, qualifyLap } from './perf.js';
import { calibratePerf } from '../trackcal.js'; // v33
import { evaluateAchievements } from './achievements.js';
import { DIFF } from '../ai.js';
import * as B from './biz.js'; // v33: sponsor, kontrak, R&D, atribut, sambungan atribut mobil

export const SCHEMA = 1, PLAYER = 'player';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const fail = (error) => ({ ok: false, error });

// ---------------- profile ----------------
const AI_NUMS = AI_POOL.map(d => d.num);
export function validateProfile(p) {
  const e = [], clean = {};
  const nm = (v, lab) => { const s = String(v ?? '').replace(/<[^>]*>/g, '').normalize('NFKC').replace(/[^\p{L}\p{M} '\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14); if (s.length < 2) e.push(lab + ' minimal 2 huruf'); return s; };
  clean.first = nm(p.first, 'Nama depan'); clean.last = nm(p.last, 'Nama belakang');
  clean.abbr = String(p.abbr ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3); if (clean.abbr.length !== 3) e.push('Singkatan harus 3 huruf A–Z');
  const AI_AB = AI_POOL.map(d => d.abbr); if (AI_AB.includes(clean.abbr)) e.push('Singkatan sudah dipakai pembalap lain');
  clean.number = Math.round(+p.number); if (!(clean.number >= 1 && clean.number <= 99)) e.push('Nomor harus 1–99'); else if (AI_NUMS.includes(clean.number)) e.push('Nomor ' + clean.number + ' dipakai pembalap lain');
  clean.nat = String(p.nat || 'ID').slice(0, 2).toUpperCase(); clean.avatar = String(p.avatar || '🏎️').slice(0, 4);
  clean.prefTeam = TEAMS.some(t => t.id === p.prefTeam) ? p.prefTeam : 'cadmus';
  clean.difficulty = DIFFICULTIES.includes(p.difficulty) ? p.difficulty : 'sedang';
  clean.raceLength = (RACE_LENGTHS[p.raceLength] || p.raceLength === 'custom') ? p.raceLength : 'medium'; clean.customLaps = clamp(Math.round(+p.customLaps || 3), 1, 10);
  clean.format = FORMATS[p.format] ? p.format : 'std'; clean.mechFail = p.mechFail !== false;
  return { ok: e.length === 0, errors: e, clean };
}

// ---------------- creation ----------------
export function newCareer({ mode = 'career', profile, teamId, id, now = 0 }) {
  const v = validateProfile(profile); if (!v.ok) return fail(v.errors.join('; '));
  const t = team(teamId); if (!t) return fail('Tim tidak dikenal');
  if (mode === 'career' && t.repReq > 0) return fail('Reputasi belum cukup untuk tim ini');
  const s = { schema: SCHEMA, id: id || ('c' + hash(String(now) + v.clean.abbr + Math.random())), mode, createdAt: now, updatedAt: now, rev: 0, profile: v.clean,
    world: { seats: JSON.parse(JSON.stringify(DEFAULT_SEATS)), reserve: [], dev: Object.fromEntries(TEAMS.map(x => [x.id, Object.fromEntries(RATING_KEYS.map(k => [k, 0]))])) },
    career: { rep: 0, credits: 0, teamId, contract: null, offers: [], upgrades: {}, purchases: [], teamHistory: [], rivalId: null, cosmetic: null, earnings: 0 },
    season: null, archive: { seasons: [] }, log: [], records: {}, rivals: {}, achievements: {}, notifs: [], flags: { applied: [], finalized: [], seq: 0 } };
  moveToTeam(s, teamId, true);
  s.career.teamHistory.push({ teamId, fromSeason: 1 });
  B.ensureBiz(s); s.biz.ownerWant = teamRank(s, teamId);
  if (mode === 'career') s.career.contract = makeContract(s, teamId, 1, 2);
  s.season = newSeason(s, 1, v.clean.format); s.career.rivalId = pickRival(s) || null; if (mode === 'career') B.genSponsorOffers(s, bizH(s), 'start');
  return { ok: true, state: s };
}

function newSeason(s, no, formatId) {
  const laps = lapsFor(s.profile), cal = buildCalendar(formatId, no, laps);
  return { id: 'S' + no, no, year: 2026 + no - 1, format: formatId, calendar: cal, results: {}, quali: {}, skipped: {}, pending: null, phase: 'racing', roster: roster(s).map(r => ({ id: r.id, teamId: r.teamId })), restarts: {}, final: null };
}

// ---------------- roster & seats ----------------
export function roster(s) { const out = []; for (const t of TEAMS) for (const d of s.world.seats[t.id]) out.push({ id: d, teamId: t.id, isPlayer: d === PLAYER }); return out; }
export function teamOf(s, id) { for (const t of TEAMS) if (s.world.seats[t.id].includes(id)) return t.id; return null; }
export function driverInfo(s, id) {
  if (id === PLAYER) { const p = s.profile; return { id, first: p.first, last: p.last, name: p.last, abbr: p.abbr, num: p.number, nat: p.nat, isPlayer: true, avatar: p.avatar, attrs: null, prof: null }; }
  const d = aiDriver(id); return d ? { ...d, name: d.last, isPlayer: false } : null;
}
const skillOf = id => id === PLAYER ? 70 : aiDriver(id).attrs.skill;
function weakerSeat(s, teamId) { const seats = s.world.seats[teamId]; let w = -1, ws = 1e9; seats.forEach((d, i) => { if (d === PLAYER) return; const k = skillOf(d) + (aiDriver(d).num / 1000); if (k < ws) { ws = k; w = i; } }); return w; }
export function moveToTeam(s, teamId, first = false) {
  const cur = teamOf(s, PLAYER); if (cur === teamId) return;
  const seats = s.world.seats, w = weakerSeat(s, teamId); const displaced = seats[teamId][w]; seats[teamId][w] = PLAYER;
  if (cur) { const rep = s.world.reserve.shift(); seats[cur][seats[cur].indexOf(PLAYER)] = rep; }
  s.world.reserve.push(displaced);
}
export function checkInvariants(s) {
  const r = roster(s), ids = r.map(x => x.id), res = s.world.reserve, all = [...ids, ...res];
  if (r.length !== GRID_SIZE) return 'grid size ' + r.length;
  if (new Set(all).size !== all.length) return 'duplicate driver in seats/reserve';
  if (ids.filter(x => x === PLAYER).length !== 1) return 'player seat count';
  for (const t of TEAMS) if (s.world.seats[t.id].length !== 2) return 'team seats ' + t.id;
  for (const d of all) if (d !== PLAYER && !aiDriver(d)) return 'unknown driver ' + d;
  if (res.length !== 1) return 'reserve size ' + res.length;
  if (s.season) { const evIds = s.season.calendar.map(e => e.eventId); if (new Set(evIds).size !== evIds.length) return 'dup events'; for (const k in s.season.results) if (!evIds.includes(k)) return 'orphan result ' + k; }
  if (s.career.credits < 0) return 'negative credits';
  return null;
}

// ---------------- ratings / perf ----------------
export function upgradeLevel(s, teamId, cat) { return (s.career.upgrades[teamId] || {})[cat] || 0; }
export function teamRatings(s, teamId) {
  const t = team(teamId), r = {}; for (const k of RATING_KEYS) { const u = UPGRADES.find(x => x.id === k); r[k] = Math.min(RATING_CAP, t.r[k] + B.linkOf(teamId, k) + (s.world.dev[teamId][k] || 0) + B.rndBonus(s, teamId, k) + upgradeLevel(s, teamId, k) * u.per); } return r; /* v33: + sambungan atribut mobil (carspec) + proyek R&D */
}
export const teamPerf = (s, teamId) => perfFromRatings(teamRatings(s, teamId));
export function teamRank(s, teamId) { const L = TEAMS.map(t => ({ id: t.id, c: composite(teamRatings(s, t.id)) })).sort((a, b) => b.c - a.c || (a.id < b.id ? -1 : 1)); return L.findIndex(x => x.id === teamId) + 1; }
export const targetFor = (s, teamId) => clamp(2 * teamRank(s, teamId) + (teamRank(s, teamId) === 1 ? 1 : 0), 3, 11);
export const diffFactor = s => DIFF[s.profile.difficulty] ?? 0.94;
export const bizH = s => ({ target: id => targetFor(s, id), rating: (id, k) => teamRatings(s, id)[k], rank: id => teamRank(s, id) });

// ---------------- calendar / events ----------------
export const isDone = (s, id) => !!(s.season.results[id] || s.season.skipped[id]);
export function eventStatus(s, ev) {
  const S = s.season;
  if (S.results[ev.eventId]) return { status: 'COMPLETED' }; if (S.skipped[ev.eventId]) return { status: 'COMPLETED', note: 'DILEWATI' };
  const first = S.calendar.find(e => !isDone(s, e.eventId)); if (!first) return { status: 'COMPLETED' };
  if (first.eventId === ev.eventId) return { status: S.pending && S.pending.eventId === ev.eventId ? 'IN PROGRESS' : 'AVAILABLE' };
  const rest = S.calendar.filter(e => !isDone(s, e.eventId)); return { status: rest[1] && rest[1].eventId === ev.eventId ? 'UPCOMING' : 'LOCKED' };
}
export const nextEvent = s => { const S = s.season; return S.calendar.find(e => !isDone(s, e.eventId)) || null; };
export const seasonComplete = s => s.season.calendar.every(e => isDone(s, e.eventId));
export const records = s => s.season.calendar.filter(e => s.season.results[e.eventId]).map(e => s.season.results[e.eventId]);
export const standings = (s, S = s.season) => ({ drivers: driverStandings(S.calendar.filter(e => S.results[e.eventId]).map(e => S.results[e.eventId]), S.roster), teams: teamStandings(S.calendar.filter(e => S.results[e.eventId]).map(e => S.results[e.eventId]), TEAMS.map(t => t.id)) });
export const playerStanding = s => standings(s).drivers.find(d => d.id === PLAYER);
export function skipEvent(s, eventId, reason = 'skipped') {
  const ev = nextEvent(s); if (!ev || ev.eventId !== eventId) return fail('Hanya ronde yang sedang tersedia yang bisa dilewati'); if (s.season.pending && s.season.pending.eventId === eventId && s.season.pending.phase === 'race' && s.season.pending.live) return fail('Balapan sedang berlangsung');
  s.season.skipped[eventId] = reason; s.season.pending = null; return { ok: true };
}

// ---------------- field, qualifying, grid ----------------
export function seedingOrder(s) { // fallback grid & pre-season seeding: current standings if races were run, else expected strength
  const st = standings(s).drivers, any = records(s).length > 0;
  if (any) return st.map(d => d.id);
  const val = r => { if (r.id === PLAYER) return 0.95 * paceFactor(teamRatings(s, r.teamId)); const d = aiDriver(r.id); return d.prof.pace * paceFactor(teamRatings(s, r.teamId)); };
  return roster(s).map(r => ({ id: r.id, v: val(r) })).sort((a, b) => b.v - a.v || (a.id < b.id ? -1 : 1)).map(x => x.id);
}
export function adjustedProf(s, id, circuitId) { const d = aiDriver(id), tid = teamOf(s, id), r = teamRatings(s, tid); return { ...d.prof, pace: d.prof.pace * (circuitId ? paceFactorAt(r, circuitId) : paceFactor(r)) }; }
export function aiQualifying(s, ev, T) {
  const df = diffFactor(s); return roster(s).filter(r => !r.isPlayer).map(r => ({ id: r.id, time: qualifyLap(T, adjustedProf(s, r.id, ev.circuitId), df, `${s.season.id}:${ev.eventId}:${r.id}`) }));
}
// quali: {playerTime|null}. Real qualifying only: pole credited only when ran === true.
export function submitQualifying(s, eventId, { playerTime, aiTimes }) {
  const ev = nextEvent(s); if (!ev || ev.eventId !== eventId) return fail('Bukan ronde yang aktif');
  const entries = [...aiTimes, { id: PLAYER, time: playerTime > 0 ? playerTime : null }].sort((a, b) => (a.time ?? 1e9) - (b.time ?? 1e9) || (a.id < b.id ? -1 : 1));
  const q = { ran: true, entries, order: entries.map(e => e.id), poleId: entries[0].time != null ? entries[0].id : null };
  s.season.quali[eventId] = q;
  if (playerTime > 0) bumpRecord(s, ev.circuitId, playerTime, PLAYER, 'quali');
  return { ok: true, quali: q };
}
export function skipQualifying(s, eventId) {
  const ev = nextEvent(s); if (!ev || ev.eventId !== eventId) return fail('Bukan ronde yang aktif');
  const order = seedingOrder(s); s.season.quali[eventId] = { ran: false, entries: order.map(id => ({ id, time: null })), order, poleId: null, fallback: true }; return { ok: true, quali: s.season.quali[eventId] };
}
export function buildField(s, ev, order) {
  const df = diffFactor(s), seed0 = `${s.season.id}:${ev.eventId}`;
  return order.map(id => { const tid = teamOf(s, id), t = team(tid), r = teamRatings(s, tid), perf = calibratePerf(perfFromRatings(r), ev.circuitId), info = driverInfo(s, id); if (id === PLAYER && s.mode === 'career') { const fx = B.attrEffects(s); perf.grip *= fx.grip; perf.wetK = fx.wetK; } // v33: atribut pembalap -> fisika
    const plan = s.profile.mechFail ? failurePlan(`${seed0}:fail:${id}`, r.rel, id === PLAYER ? (s.mode === 'career' ? B.attrEffects(s).rel + 15 : 70) : aiDriver(id).attrs.reliability) : null;
    const prof = id === PLAYER ? null : { ...adjustedProf(s, id, ev.circuitId), name: info.last };
    return { id, teamId: tid, name: id === PLAYER ? info.last : info.last, abbr: info.abbr, num: info.num, prof, perf, carId: t.car, col: t.c1, failAt: plan ? plan.at : null, failReason: plan ? plan.reason : null }; });
}
export function beginRace(s, eventId) {
  const ev = nextEvent(s); if (!ev || ev.eventId !== eventId) return fail('Ronde belum tersedia');
  const q = s.season.quali[eventId]; if (!q) return fail('Tentukan grid dulu (kualifikasi atau grid dari klasemen)');
  const restart = s.season.pending && s.season.pending.eventId === eventId;
  if (restart) s.season.restarts[eventId] = (s.season.restarts[eventId] || 0) + 1;
  s.season.pending = { eventId, phase: 'race', grid: q.order.slice(), live: true }; return { ok: true, field: buildField(s, ev, q.order), laps: ev.laps };
}
export function abandonPending(s) { if (s.season.pending) { s.season.pending.live = false; } } // stays "IN PROGRESS" (interrupted) but never becomes an official result

// ---------------- official race result ----------------
// raw: {eventId, entries:[{id,status,laps,time,pen,prog,best,reason}], stats:{contacts, overtakes:{id:n}, passedBy:{id:n}}}
export function submitRace(s, raw) {
  const S = s.season, ev = S.calendar.find(e => e.eventId === raw.eventId); if (!ev) return fail('Event tidak ada');
  const key = S.id + ':' + ev.eventId; if (s.flags.applied.includes(key) || S.results[ev.eventId]) return { ok: false, duplicate: true, error: 'Hasil ronde ini sudah resmi (tidak ada poin ganda)' };
  const cur = nextEvent(s); if (!cur || cur.eventId !== ev.eventId) return fail('Ronde belum terbuka');
  const pend = S.pending; if (!pend || pend.eventId !== ev.eventId) return fail('Tidak ada balapan yang tercatat sedang berjalan');
  const ids = roster(s).map(r => r.id); if (raw.entries.length !== ids.length) return fail('Jumlah pembalap tidak lengkap'); for (const e of raw.entries) if (!ids.includes(e.id)) return fail('Pembalap tak dikenal ' + e.id);
  const grid = pend.grid; const ent = raw.entries.map(e => ({ ...e, grid: grid.indexOf(e.id) + 1 }));
  const cls = classify(ent), q = S.quali[ev.eventId];
  // fastest lap: valid laps only (best must be a finite number > 20 s)
  let fl = null; for (const e of ent) if (e.best > 20 && isFinite(e.best) && (!fl || e.best < fl.time)) fl = { id: e.id, time: e.best };
  const rec = { eventId: ev.eventId, round: ev.round, circuitId: ev.circuitId, laps: ev.laps, fastest: fl, poleId: q && q.ran ? q.poleId : null, gridFallback: !!(q && q.fallback), restarts: S.restarts[ev.eventId] || 0,
    results: cls.map(c => ({ id: c.id, teamId: teamOf(s, c.id), pos: c.pos, grid: c.grid, points: c.points, status: c.status, time: c.status === 'FIN' ? c.time + c.pen : null, pen: c.pen || 0, gap: c.gap, best: c.best > 20 ? c.best : null, reason: c.reason || null })) };
  const bad = validateRecord(rec, ids); if (bad) return fail('Hasil tidak valid: ' + bad);
  S.results[ev.eventId] = rec; S.pending = null; s.flags.applied.push(key);
  const out = afterRace(s, ev, rec, raw.stats || {}); return { ok: true, record: rec, ...out };
}
function afterRace(s, ev, rec, stats) {
  const me = rec.results.find(r => r.id === PLAYER), C = s.career, rewards = { credits: {}, rep: {} }, st = standings(s), ps = st.drivers.find(d => d.id === PLAYER);
  s.log.push({ season: s.season.no, eventId: ev.eventId, round: ev.round, circuitId: ev.circuitId, teamId: me.teamId, grid: me.grid, pos: me.pos, status: me.status, points: me.points, fl: !!(rec.fastest && rec.fastest.id === PLAYER), pole: rec.poleId === PLAYER, contacts: stats.contacts | 0, overtakes: Object.values(stats.overtakes || {}).reduce((a, b) => a + b, 0), best: me.best, time: me.time });
  // head-to-head vs every AI driver
  for (const r of rec.results) { if (r.id === PLAYER) continue; const R = s.rivals[r.id] || (s.rivals[r.id] = { encounters: 0, ahead: 0, behind: 0, overtakes: 0, passedBy: 0 }); R.encounters++; if (me.pos < r.pos) R.ahead++; else R.behind++; R.overtakes += (stats.overtakes || {})[r.id] | 0; R.passedBy += (stats.passedBy || {})[r.id] | 0; }
  for (const r of rec.results) if (r.best) bumpRecord(s, ev.circuitId, r.best, r.id, 'race', ev.round);
  if (s.mode === 'career') applyRaceRewards(s, ev, me, rec, stats, rewards);
  s.career.rivalId = pickRival(s) || s.career.rivalId;
  const unlocked = evaluateAchievements(s, ev.eventId); return { rewards, unlocked, standings: st, playerStanding: ps };
}
function bumpRecord(s, circuitId, time, id, src, round) {
  if (!(time > 20) || !isFinite(time)) return; const R = s.records[circuitId] || (s.records[circuitId] = { best: null, player: null });
  const who = { time, id, src, season: s.season.no, round: round || null };
  if (!R.best || time < R.best.time) R.best = who; if (id === PLAYER && (!R.player || time < R.player.time)) R.player = who;
}
function applyRaceRewards(s, ev, me, rec, stats, rw) {
  const C = s.career, k = C.contract, fin = me.status === 'FIN';
  const base = fin ? 150 + 55 * (GRID_SIZE - me.pos + 1) : 90; rw.credits.hasil = base;
  if (k) { rw.credits.kontrak = k.baseRace; if (fin && me.pos <= k.raceTarget) { rw.credits.target = k.bonusObjective; rw.objectiveMet = true; } else rw.objectiveMet = false; if (fin && me.pos <= 3) rw.credits.podium = k.bonusPodium; if (fin && me.pos === 1) rw.credits.menang = k.bonusWin; }
  if (rec.fastest && rec.fastest.id === PLAYER) rw.credits.lapTercepat = 100; if (rec.poleId === PLAYER) rw.credits.pole = 100;
  const clean = fin && !(stats.contacts > 0); if (clean) rw.credits.bersih = 80;
  const exp = k ? k.raceTarget : targetFor(s, C.teamId);
  let rep = fin ? clamp(Math.round((exp - me.pos) * 0.8), -3, 8) : (me.reason ? 0 : -1); if (fin && me.pos === 1) rep += 2; else if (fin && me.pos <= 3) rep += 1; if (clean) rep += 1; if (rec.poleId === PLAYER) rep += 1;
  rw.rep.hasil = rep; rw.biz = B.bizRace(s, ev, me, rec, stats, rw, bizH(s), !!stats.wet); /* v33: sponsor, R&D, atribut pembalap */ const gain = Object.values(rw.credits).reduce((a, b) => a + b, 0); C.credits += gain; C.earnings += gain; C.rep = Math.max(0, C.rep + rep); rw.totalCredits = gain; rw.totalRep = rep;
}

// ---------------- rivals ----------------
export function rivalScore(s, id) {
  const st = standings(s).drivers, me = st.find(d => d.id === PLAYER), d = st.find(x => x.id === id), R = s.rivals[id] || { encounters: 0, overtakes: 0, passedBy: 0 };
  const gap = Math.abs(me.points - d.points), gapS = Math.max(0, 1 - gap / 50), pos = Math.abs(me.pos - d.pos) <= 1 ? 0.2 : 0, hist = Math.min(1, R.encounters / 10), bat = Math.min(1, (R.overtakes + R.passedBy) / 10);
  return { id, gap: d.points - me.points, intensity: Math.round(100 * (0.45 * gapS + 0.2 * hist + 0.2 * bat + pos * 0.75)), score: 0.45 * gapS + 0.2 * hist + 0.2 * bat + pos };
}
export function pickRival(s) {
  const ai = roster(s).filter(r => !r.isPlayer).map(r => rivalScore(s, r.id)); if (!ai.length) return null;
  const mate = s.world.seats[teamOf(s, PLAYER)].find(d => d !== PLAYER);
  if (records(s).length === 0 && !Object.keys(s.rivals).length) return mate; // pre-season: teammate is the natural benchmark
  ai.sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1)); const best = ai[0], cur = s.career.rivalId && ai.find(x => x.id === s.career.rivalId);
  return (!cur || best.score > cur.score * 1.25 + 0.02) ? best.id : cur.id; // hysteresis: rival stays persistent
}

// ---------------- contracts ----------------
let _cid = 0;
export function makeContract(s, teamId, startSeason, years, mult = {}) {
  const t = team(teamId), baseRace = Math.round((100 + t.rep * 2 + s.career.rep * 1.0) * (mult.pay || 1)), tg = targetFor(s, teamId);
  const k = { id: `k${startSeason}_${teamId}_${++_cid}`, teamId, startSeason, years, endSeason: startSeason + years - 1, baseRace, bonusObjective: Math.round(baseRace * 0.6 * (mult.bonus || 1)), bonusPodium: Math.round(baseRace * 0.5 * (mult.bonus || 1)), bonusWin: Math.round(baseRace * 0.8 * (mult.bonus || 1)), raceTarget: tg, seasonTarget: tg, repReq: t.repReq, status: 'active' };
  const mates = (s.world.seats[teamId] || []).filter(d => d !== PLAYER).map(skillOf); return B.decorateContract(s, k, mates.length ? Math.min(...mates) : 70); // v33: peran, bagi hasil sponsor, biaya pemutusan, syarat minimum
}
export function playerMerit(s) { const sd = s.archive.seasons[s.archive.seasons.length - 1]; const pos = sd ? sd.playerPos : 8; return Math.round(45 + s.career.rep * 0.25 + (13 - pos) * 2.2 + (B.attrAvg(s) - 55) * 0.25); }
export function startingOffers(rep = 0) { return TEAMS.map(t => ({ teamId: t.id, eligible: rep >= t.repReq, repReq: t.repReq })); }
export function generateOffers(s) {
  const C = s.career, merit = playerMerit(s), nextNo = s.season.no + 1, out = []; const cur = C.contract;
  for (const t of TEAMS) {
    const isCur = t.id === C.teamId, w = s.world.seats[t.id].filter(d => d !== PLAYER).map(skillOf), seatScore = Math.min(...(w.length ? w : [0]));
    const eligible = C.rep >= t.repReq, seat = isCur || merit >= seatScore || t.repReq === 0; if (!seat || !eligible) continue;
    const years = t.tier === 'Kuat' ? 1 : t.tier === 'Menengah' ? 2 : 3, pay = isCur ? 1.0 : 0.95 + (merit - seatScore) * 0.004;
    const k = makeContract(s, t.id, nextNo, years, { pay: clamp(pay, 0.85, 1.25) }); k.status = 'offered'; k.renewal = isCur; k.seatScore = seatScore; k.negotiated = false; out.push(k);
  }
  C.offers = out; return out;
}
export function negotiate(s, offerId, kind) {
  const o = s.career.offers.find(x => x.id === offerId); if (!o || o.status !== 'offered') return fail('Tawaran tidak tersedia'); if (o.negotiated) return fail('Sudah bernegosiasi untuk tawaran ini');
  const merit = playerMerit(s), chance = clamp(0.35 + (s.career.rep - o.repReq) * 0.01 + (merit - o.seatScore) * 0.01, 0.1, 0.85), g = rng(`${s.season.id}:neg:${o.id}:${kind}`)(); o.negotiated = true;
  if (g < chance) { if (kind === 'pay') { o.baseRace = Math.round(o.baseRace * 1.2); } else if (kind === 'bonus') { for (const b of ['bonusObjective', 'bonusPodium', 'bonusWin']) o[b] = Math.round(o[b] * 1.3); } else if (kind === 'years' && o.years < 3) { o.years++; o.endSeason++; } else if (kind === 'share') { o.sponsorShare = +Math.min(0.6, (o.sponsorShare || 0.25) + 0.1).toFixed(2); } else if (kind === 'role' && o.role === 'kedua') { o.role = 'utama'; o.raceTarget = Math.max(1, o.raceTarget - 2); o.seasonTarget = Math.max(1, o.seasonTarget - 2); o.baseRace = Math.round(o.baseRace * 1.25); } else return { ok: false, error: 'Opsi tidak valid' }; return { ok: true, success: true, chance }; }
  o.baseRace = Math.round(o.baseRace * 0.92); return { ok: true, success: false, chance };
}
export const buyout = s => { const k = s.career.contract; return k && k.endSeason >= s.season.no + 1 ? B.releaseFee(k) * (k.endSeason - s.season.no) : 0; };
export function acceptOffer(s, offerId) {
  if (s.mode !== 'career') return fail('Kontrak hanya ada di mode Karier'); if (s.season.phase !== 'final') return fail('Kontrak baru hanya di akhir musim');
  const o = s.career.offers.find(x => x.id === offerId); if (!o || o.status !== 'offered') return fail('Tawaran tidak tersedia');
  const C = s.career, running = C.contract && C.contract.endSeason >= s.season.no + 1, fee = running && o.teamId !== C.contract.teamId ? buyout(s) : 0; if (fee > C.credits) return fail('Kredit kurang untuk membayar penalti pemutusan kontrak (' + fee + ')');
  C.credits -= fee; if (C.contract) C.contract.status = o.teamId === C.contract.teamId ? 'completed' : 'terminated';
  if (o.teamId !== C.teamId) { moveToTeam(s, o.teamId); C.teamId = o.teamId; C.teamHistory.push({ teamId: o.teamId, fromSeason: s.season.no + 1 }); }
  o.status = 'active'; C.contract = o; for (const x of C.offers) if (x !== o && x.status === 'offered') x.status = 'declined'; C.offers = [o]; return { ok: true, fee };
}
export function declineOffer(s, offerId) { const o = s.career.offers.find(x => x.id === offerId); if (!o || o.status !== 'offered') return fail('Tawaran tidak tersedia'); if (s.career.offers.filter(x => x.status === 'offered').length <= 1 && !(s.career.contract && s.career.contract.endSeason >= s.season.no + 1)) return fail('Tidak boleh menolak satu-satunya tawaran tersisa'); o.status = 'declined'; return { ok: true }; }
export function continueRunning(s) { const k = s.career.contract; return !!(k && k.status === 'active' && k.endSeason >= s.season.no + 1); }

// ---------------- upgrades ----------------
export function upgradeInfo(s, cat) {
  const u = UPGRADES.find(x => x.id === cat), tid = s.career.teamId, lv = upgradeLevel(s, tid, cat), r0 = teamRatings(s, tid), p0 = perfFromRatings(r0), r1 = { ...r0, [cat]: Math.min(RATING_CAP, r0[cat] + u.per) }, p1 = perfFromRatings(r1);
  const lock = u.unlock && levelFor(s.career.rep) < u.unlock.level ? `Butuh level karier ${u.unlock.level}` : null, maxed = lv >= MAX_UPGRADE, capped = r0[cat] >= RATING_CAP;
  return { ...u, level: lv, max: MAX_UPGRADE, cost: maxed ? null : u.cost[lv], lock, maxed, capped, before: p0, after: p1, ratingBefore: r0[cat], ratingAfter: r1[cat] };
}
export function purchaseUpgrade(s, cat) {
  if (s.mode !== 'career') return fail('Pengembangan hanya di mode Karier'); const i = upgradeInfo(s, cat);
  if (i.maxed) return fail('Sudah level maksimum'); if (i.lock) return fail(i.lock); if (i.capped) return fail('Batas rating regulasi tercapai'); if (s.career.credits < i.cost) return fail('Kredit kurang');
  const tid = s.career.teamId; s.career.credits -= i.cost; (s.career.upgrades[tid] = s.career.upgrades[tid] || {})[cat] = i.level + 1; s.career.purchases.push({ season: s.season.no, teamId: tid, cat, level: i.level + 1, cost: i.cost });
  const unlocked = evaluateAchievements(s, 'upgrade'); return { ok: true, level: i.level + 1, cost: i.cost, unlocked };
}

// ---------------- season end / next season ----------------
export function finalizeSeason(s) {
  const S = s.season; if (s.flags.finalized.includes(S.id)) return { ok: true, duplicate: true, summary: S.final };
  if (!seasonComplete(s)) return fail('Musim belum selesai'); if (S.pending) return fail('Ada balapan yang belum selesai');
  const st = standings(s), played = records(s).length, skipped = Object.keys(S.skipped).length;
  const champ = played ? st.drivers[0].id : null, tchamp = played ? st.teams[0].id : null, me = st.drivers.find(d => d.id === PLAYER), myTeam = teamOf(s, PLAYER);
  const full = skipped === 0 && played >= 3, mine = s.log.filter(l => l.season === S.no);
  const awards = []; if (full && champ === PLAYER) awards.push('Juara Dunia'); else if (played && me.pos === 2) awards.push('Runner-up'); else if (played && me.pos === 3) awards.push('Peringkat 3');
  if (mine.length && mine.every(l => l.status === 'FIN' && l.points > 0) && mine.length === played) awards.push('Selalu Mencetak Poin'); if (mine.length && mine.every(l => l.status === 'FIN' && l.contacts === 0)) awards.push('Musim Bersih');
  if (tchamp === myTeam && played) awards.push('Gelar Konstruktor');
  const rw = { credits: 0, rep: 0 };
  if (s.mode === 'career' && played) { const k = s.career.contract, pos = me.pos; rw.credits = pos === 1 ? 3000 : pos === 2 ? 1800 : pos === 3 ? 1200 : 400; rw.rep = pos === 1 ? 15 : pos === 2 ? 9 : pos === 3 ? 6 : pos <= 5 ? 3 : 0;
    if (k && pos <= k.seasonTarget) { rw.credits += k.bonusObjective * 3; rw.rep += 4; rw.objective = true; } else rw.objective = false; s.career.credits += rw.credits; s.career.earnings += rw.credits; s.career.rep += rw.rep; }
  const summary = { id: S.id, seasonNo: S.no, year: S.year, format: S.format, played, skipped, full, championId: champ, teamChampionId: tchamp, playerPos: played ? me.pos : null, playerPoints: me.points, playerTeamId: myTeam, drivers: st.drivers.map(d => ({ id: d.id, teamId: d.teamId, points: d.points, wins: d.wins, podiums: d.podiums, pos: d.pos })), teams: st.teams.map(t => ({ id: t.id, points: t.points, wins: t.wins, pos: t.pos })), awards, rewards: rw,
    calendar: S.calendar.map(e => ({ eventId: e.eventId, round: e.round, circuitId: e.circuitId, name: e.name, laps: e.laps, skipped: !!S.skipped[e.eventId] })), results: S.calendar.filter(e => S.results[e.eventId]).map(e => S.results[e.eventId]), roster: S.roster };
  if (s.mode === 'career') summary.biz = B.bizSeasonEnd(s, summary, bizH(s));
  s.archive.seasons.push(summary); s.flags.finalized.push(S.id); S.final = { championId: champ, teamChampionId: tchamp, playerPos: summary.playerPos, awards, rewards: rw, full }; S.phase = 'final';
  if (s.mode === 'career') generateOffers(s);
  const unlocked = evaluateAchievements(s, 'season'); return { ok: true, summary, unlocked };
}
export function startNextSeason(s, { format } = {}) {
  const S = s.season; if (S.phase !== 'final') return fail('Musim belum difinalisasi'); if (!s.flags.finalized.includes(S.id)) return fail('Musim belum difinalisasi');
  if (s.mode === 'career' && !continueRunning(s)) return fail('Pilih kontrak untuk musim depan dulu');
  if (checkInvariants(s)) return fail('Konfigurasi grid tidak valid: ' + checkInvariants(s));
  const last = s.archive.seasons[s.archive.seasons.length - 1], rank = last.teams.map(t => t.id); // AI development: deterministic, seeded by season+team; leaders improve less, backmarkers catch up slightly
  rank.forEach((tid, i) => { const g = rng(`dev:${S.id}:${tid}`), n = i < 2 ? 1 : 2, keys = RATING_KEYS.slice().sort(() => g() - 0.5).slice(0, n); for (const k of keys) { const base = team(tid).r[k]; const cur = s.world.dev[tid][k]; const gain = i < 2 ? 1 : i < 4 ? 1 : 2; if (base + cur + gain <= 92) s.world.dev[tid][k] = cur + gain; } });
  s.career.offers = []; const f = FORMATS[format] ? format : s.profile.format; s.profile.format = f; s.season = newSeason(s, S.no + 1, f); s.career.rivalId = pickRival(s) || s.career.rivalId; B.bizNewSeason(s, bizH(s)); return { ok: true };
}
export const pushNotif = (s, type, text) => { s.notifs.push({ n: ++s.flags.seq, type, text, season: s.season ? s.season.no : 0, seen: false }); if (s.notifs.length > 60) s.notifs.splice(0, s.notifs.length - 60); };
