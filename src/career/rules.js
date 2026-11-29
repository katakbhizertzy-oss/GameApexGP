// APEX GP career — pure rules (no DOM, no storage). Everything here is deterministic and unit-tested (tests/career-tests.mjs).
export const POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1, 0, 0];
export const GRID_SIZE = 12;
export const STATUS = { FIN: 'FIN', DNF: 'DNF', DSQ: 'DSQ', DNS: 'DNS' };

// FNV-1a 32-bit hash -> hex. Used for save checksums and result fingerprints.
export function hash(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16).padStart(8, '0'); }
export function stable(o) { if (Array.isArray(o)) return '[' + o.map(stable).join(',') + ']'; if (o && typeof o === 'object') return '{' + Object.keys(o).sort().map(k => JSON.stringify(k) + ':' + stable(o[k])).join(',') + '}'; return JSON.stringify(o); }

// Seeded PRNG (mulberry32) so every random-looking decision is reproducible from a documented seed string.
export function rng(seed) { let a = parseInt(hash(String(seed)), 16) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const pointsFor = (pos, status = STATUS.FIN) => (status === STATUS.FIN && pos >= 1 && pos <= POINTS.length) ? POINTS[pos - 1] : 0;

// Classification. entries: [{id, status:'FIN'|'DNF'|'DSQ'|'DNS', laps, time (race time incl. nothing), pen (seconds), prog (distance progress), grid}]
// Order: classified runners first (FIN, or DNF that is still "running"), sorted by laps desc then time asc / progress desc.
// DNF and DSQ are never ranked above a finisher. DSQ is last (after DNF, DNS). Ties on time fall back to grid position (stable, documented).
export function classify(entries, opts = {}) {
  const rank = e => e.status === STATUS.FIN ? 0 : e.status === STATUS.DNF ? 1 : e.status === STATUS.DNS ? 2 : 3;
  const arr = entries.map(e => ({ ...e, pen: e.pen || 0 }));
  arr.sort((a, b) => {
    const ra = rank(a), rb = rank(b); if (ra !== rb) return ra - rb;
    if (ra === 0) { if (a.laps !== b.laps) return b.laps - a.laps; const ta = a.time + a.pen, tb = b.time + b.pen; if (Math.abs(ta - tb) > 1e-9) return ta - tb; return (a.grid ?? 99) - (b.grid ?? 99); }
    if (ra === 1) { if ((a.prog || 0) !== (b.prog || 0)) return (b.prog || 0) - (a.prog || 0); return (a.grid ?? 99) - (b.grid ?? 99); }
    return (a.grid ?? 99) - (b.grid ?? 99);
  });
  const full = opts.fullPoints !== false, win = arr.find(e => e.status === STATUS.FIN);
  return arr.map((e, i) => { const pos = i + 1; return { ...e, pos, points: full ? pointsFor(pos, e.status) : 0, gap: e.status === STATUS.FIN && win ? (e.laps < win.laps ? { laps: win.laps - e.laps } : { sec: (e.time + e.pen) - (win.time + win.pen) }) : null }; });
}

// A race record is "official" only if it validates: unique drivers, positions 1..n, no negative points.
export function validateRecord(rec, driverIds) {
  if (!rec || !Array.isArray(rec.results)) return 'no results';
  const seen = new Set();
  for (const r of rec.results) { if (seen.has(r.id)) return 'duplicate driver ' + r.id; seen.add(r.id); if (driverIds && !driverIds.includes(r.id)) return 'unknown driver ' + r.id; if (!(r.points >= 0)) return 'negative points'; if (!(r.pos >= 1)) return 'bad position'; }
  if (driverIds && seen.size !== driverIds.length) return 'missing drivers';
  const pos = rec.results.map(r => r.pos).sort((a, b) => a - b); for (let i = 0; i < pos.length; i++) if (pos[i] !== i + 1) return 'positions not contiguous';
  return null;
}

// Derived standings — always computed from race records, never from UI variables.
// records: [{eventId, results:[{id, teamId, pos, points, status}]}]; roster: [{id, teamId}] (all drivers who should appear, even with 0 races).
export function driverStandings(records, roster) {
  const m = new Map(); for (const d of roster) m.set(d.id, { id: d.id, teamId: d.teamId, points: 0, finishes: Array(GRID_SIZE).fill(0), races: 0, wins: 0, podiums: 0, dnf: 0 });
  for (const rec of records) for (const r of rec.results) { let s = m.get(r.id); if (!s) { s = { id: r.id, teamId: r.teamId, points: 0, finishes: Array(GRID_SIZE).fill(0), races: 0, wins: 0, podiums: 0, dnf: 0 }; m.set(r.id, s); }
    s.races++; s.points += r.points; if (r.status === STATUS.FIN || r.status === STATUS.DNF) { if (r.status === STATUS.FIN && r.pos >= 1 && r.pos <= GRID_SIZE) { s.finishes[r.pos - 1]++; if (r.pos === 1) s.wins++; if (r.pos <= 3) s.podiums++; } } if (r.status !== STATUS.FIN) s.dnf++; s.teamId = r.teamId || s.teamId; }
  return sortStandings([...m.values()]);
}
// Countback: points, then wins, then 2nd places, 3rd, ... ; final stable tiebreak by id so order is always total & deterministic.
export function sortStandings(arr) { return arr.sort((a, b) => { if (a.points !== b.points) return b.points - a.points; for (let i = 0; i < GRID_SIZE; i++) if (a.finishes[i] !== b.finishes[i]) return b.finishes[i] - a.finishes[i]; return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; }).map((s, i) => ({ ...s, pos: i + 1 })); }
// Team points = sum of its drivers' points per race (a driver who changed team scores for the team he drove for in that race).
export function teamStandings(records, teamIds) {
  const m = new Map(); for (const t of teamIds) m.set(t, { id: t, points: 0, finishes: Array(GRID_SIZE).fill(0), races: 0, wins: 0, podiums: 0, dnf: 0 });
  for (const rec of records) { for (const r of rec.results) { const s = m.get(r.teamId); if (!s) continue; s.points += r.points; if (r.status === STATUS.FIN && r.pos >= 1 && r.pos <= GRID_SIZE) { s.finishes[r.pos - 1]++; if (r.pos === 1) s.wins++; if (r.pos <= 3) s.podiums++; } if (r.status !== STATUS.FIN) s.dnf++; } for (const s of m.values()) if (rec.results.some(r => r.teamId === s.id)) s.races++; }
  return sortStandings([...m.values()]);
}
