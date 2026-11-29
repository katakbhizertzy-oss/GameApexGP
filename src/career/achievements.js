import { CIRCUIT_ORDER } from './data.js';
// Achievements: every unlock condition is an exact predicate over recorded data (state.log / state.archive / state.career). Idempotent.
import { ACHIEVEMENTS, LEGACY_UNLOCKS, MAX_UPGRADE } from './data.js';
const fin = l => l.status === 'FIN';
const PRED = {
  first_finish: s => s.log.some(fin),
  first_point: s => s.log.some(l => l.points > 0),
  first_podium: s => s.log.some(l => fin(l) && l.pos <= 3),
  first_win: s => s.log.some(l => fin(l) && l.pos === 1),
  first_pole: s => s.log.some(l => l.pole),
  first_title: s => titles(s) >= 1,
  hat3: s => { let run = 0; for (const l of s.log) { run = fin(l) && l.pos === 1 ? run + 1 : 0; if (run >= 3) return true; } return false; },
  perfect: s => s.archive.seasons.some(a => a.format === 'std' && a.calendar.length === CIRCUIT_ORDER.length && a.skipped === 0 && a.results.length === CIRCUIT_ORDER.length && a.results.every(r => r.results.find(x => x.id === 'player').pos === 1 && r.results.find(x => x.id === 'player').status === 'FIN')),
  five_titles: s => titles(s) >= 5,
  wins25: s => s.log.filter(l => fin(l) && l.pos === 1).length >= 25,
  clean5: s => s.log.filter(l => fin(l) && l.contacts === 0).length >= 5,
  fl_first: s => s.log.some(l => l.fl),
  comeback: s => s.log.some(l => fin(l) && l.grid - l.pos >= 5),
  team_title: s => s.archive.seasons.some(a => a.played > 0 && a.teamChampionId === a.playerTeamId),
  fully_upgraded: s => Object.values(s.career.upgrades).some(u => Object.values(u).some(v => v >= MAX_UPGRADE)),
};
export const titles = s => s.archive.seasons.filter(a => a.full && a.championId === 'player').length;
export function evaluateAchievements(s, trigger) {
  const out = [];
  for (const a of ACHIEVEMENTS) { if (s.achievements[a.id]) continue; let ok = false; try { ok = !!PRED[a.id](s); } catch (e) { ok = false; }
    if (!ok) continue; s.achievements[a.id] = { season: s.season ? s.season.no : 0, at: String(trigger), n: Object.keys(s.achievements).length + 1 }; out.push(a.id);
    s.notifs.push({ n: ++s.flags.seq, type: 'ach', text: a.name, id: a.id, season: s.season ? s.season.no : 0, seen: false }); }
  if (s.mode === 'career') for (const u of LEGACY_UNLOCKS) if (s.achievements[u.ach] && !(s.career.legacy || []).includes(u.car)) (s.career.legacy = s.career.legacy || []).push(u.car);
  return out;
}
export const legacyCars = s => s.career.legacy || [];
