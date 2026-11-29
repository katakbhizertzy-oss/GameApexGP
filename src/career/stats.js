// Derived statistics: computed from official records only (state.log, state.archive, season results). No stored counters that could drift.
import { CIRCUIT_ORDER, CIRCUITS, aiDriver } from './data.js';
import { titles } from './achievements.js';
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null, pct = (n, d) => d ? 100 * n / d : 0;
export function lifetime(s) {
  const L = s.log, n = L.length, fins = L.filter(l => l.status === 'FIN'), wins = fins.filter(l => l.pos === 1).length, pod = fins.filter(l => l.pos <= 3).length;
  const best = s.archive.seasons.filter(a => a.playerPos).reduce((m, a) => Math.min(m, a.playerPos), 99);
  return { races: n, finishes: fins.length, wins, winPct: pct(wins, n), podiums: pod, podPct: pct(pod, n), poles: L.filter(l => l.pole).length, fastest: L.filter(l => l.fl).length, titles: titles(s), points: L.reduce((a, l) => a + l.points, 0) + 0, avgFinish: avg(fins.map(l => l.pos)), bestChamp: best === 99 ? null : best, dnf: L.filter(l => l.status !== 'FIN').length, seasons: s.archive.seasons.length, overtakes: L.reduce((a, l) => a + l.overtakes, 0), clean: fins.filter(l => l.contacts === 0).length };
}
export function allRecords(s) { const out = []; for (const a of s.archive.seasons) for (const r of a.results) out.push({ season: a.seasonNo, rec: r }); if (s.season) for (const e of s.season.calendar) if (s.season.results[e.eventId]) out.push({ season: s.season.no, rec: s.season.results[e.eventId] }); return out; }
export function circuitStats(s) {
  const all = allRecords(s); return CIRCUIT_ORDER.map(cid => { const L = s.log.filter(l => l.circuitId === cid), fins = L.filter(l => l.status === 'FIN'), R = s.records[cid] || {};
    const winners = all.filter(x => x.rec.circuitId === cid).map(x => ({ season: x.season, round: x.rec.round, id: x.rec.results.find(r => r.pos === 1 && r.status === 'FIN')?.id || null })).filter(w => w.id);
    return { id: cid, name: CIRCUITS[cid].name, races: L.length, wins: fins.filter(l => l.pos === 1).length, podiums: fins.filter(l => l.pos <= 3).length, avgFinish: avg(fins.map(l => l.pos)), last: L.length ? L[L.length - 1] : null, bestLap: R.player || null, record: R.best || null, winners, condition: 'kering (belum ada cuaca)' }; });
}
export function aiStats(s, id) {
  const all = allRecords(s), rows = all.map(x => x.rec.results.find(r => r.id === id)).filter(Boolean), fins = rows.filter(r => r.status === 'FIN');
  return { races: rows.length, wins: fins.filter(r => r.pos === 1).length, podiums: fins.filter(r => r.pos <= 3).length, points: rows.reduce((a, r) => a + r.points, 0), poles: all.filter(x => x.rec.poleId === id).length, fastest: all.filter(x => x.rec.fastest && x.rec.fastest.id === id).length, dnf: rows.filter(r => r.status !== 'FIN').length, titles: s.archive.seasons.filter(a => a.full && a.championId === id).length };
}
// Cumulative points per round for the current season (for the progression chart).
export function pointsProgress(s, ids) {
  const S = s.season, out = Object.fromEntries(ids.map(i => [i, []])), acc = Object.fromEntries(ids.map(i => [i, 0]));
  for (const e of S.calendar) { const r = S.results[e.eventId]; if (!r) continue; for (const i of ids) { const x = r.results.find(q => q.id === i); acc[i] += x ? x.points : 0; out[i].push(acc[i]); } }
  return out;
}
export function trophies(s) {
  const gp = s.log.filter(l => l.status === 'FIN' && l.pos <= 3).map(l => ({ kind: l.pos === 1 ? 'gold' : l.pos === 2 ? 'silver' : 'bronze', season: l.season, circuitId: l.circuitId, round: l.round, pos: l.pos }));
  const champ = s.archive.seasons.filter(a => a.full && a.championId === 'player').map(a => ({ season: a.seasonNo, year: a.year, points: a.playerPoints, teamId: a.playerTeamId }));
  const teams = s.archive.seasons.filter(a => a.played > 0 && a.teamChampionId === a.playerTeamId).map(a => ({ season: a.seasonNo, year: a.year, teamId: a.teamChampionId }));
  const awards = s.archive.seasons.flatMap(a => a.awards.map(w => ({ season: a.seasonNo, year: a.year, award: w })));
  return { gp, champ, teams, awards };
}
