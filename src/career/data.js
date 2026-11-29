// APEX GP career — static, data-driven definitions. All names are fictional; no real logos/liveries are used.
import { DRIVERS } from '../ai.js';

export const NATIONS = [
  ['ID', 'Indonesia', '🇮🇩'], ['MY', 'Malaysia', '🇲🇾'], ['SG', 'Singapura', '🇸🇬'], ['JP', 'Jepang', '🇯🇵'], ['ES', 'Spanyol', '🇪🇸'], ['IT', 'Italia', '🇮🇹'], ['FR', 'Prancis', '🇫🇷'],
  ['GB', 'Inggris', '🇬🇧'], ['DE', 'Jerman', '🇩🇪'], ['NL', 'Belanda', '🇳🇱'], ['BR', 'Brasil', '🇧🇷'], ['AU', 'Australia', '🇦🇺'], ['US', 'Amerika Serikat', '🇺🇸'], ['SE', 'Swedia', '🇸🇪'], ['NG', 'Nigeria', '🇳🇬'],
  ['LB', 'Lebanon', '🇱🇧'], ['RU', 'Rusia', '🇷🇺'], ['PT', 'Portugal', '🇵🇹'], ['AR', 'Argentina', '🇦🇷'], ['MX', 'Meksiko', '🇲🇽'],
].map(([code, name, flag]) => ({ code, name, flag }));
export const nation = c => NATIONS.find(n => n.code === c) || NATIONS[0];
export const AVATARS = ['🏎️', '🦅', '🐺', '🦁', '⚡', '🔥', '🌟', '🎯'];

// Rating scale 0..100 (70 = grid average). Converted to bounded physics multipliers in perfFromRatings().
export const RATING_KEYS = ['eng', 'aero', 'grip', 'brk', 'susp', 'rel'];
export const RATING_LABEL = { eng: 'Mesin', aero: 'Aerodinamika', grip: 'Grip mekanis', brk: 'Pengereman', susp: 'Suspensi', rel: 'Keandalan' };
export const TEAMS = [
  { id: 'ferraro', name: 'Ferraro Racing', short: 'FER', car: 'sf26', c1: '#d6221f', c2: '#ffd400', tier: 'Kuat', rep: 88, budget: 92, dev: 78, repReq: 60, r: { eng: 86, aero: 82, grip: 80, brk: 78, susp: 78, rel: 72 }, blurb: 'Tim legendaris dengan mesin terkuat. Tuntutan juara.' },
  { id: 'redfalcon', name: 'Red Falcon Racing', short: 'RFR', car: 'rb22', c1: '#1b2a6b', c2: '#e8203a', tier: 'Kuat', rep: 84, budget: 90, dev: 82, repReq: 50, r: { eng: 80, aero: 90, grip: 84, brk: 76, susp: 80, rel: 78 }, blurb: 'Aero terbaik di grid dan mobil yang stabil.' },
  { id: 'maclaren', name: 'MacLaren Performance', short: 'MAC', car: 'mcl40', c1: '#ff8000', c2: '#17a2e6', tier: 'Kuat', rep: 78, budget: 82, dev: 74, repReq: 40, r: { eng: 78, aero: 82, grip: 82, brk: 80, susp: 76, rel: 80 }, blurb: 'Mobil seimbang dan andal, tim yang sedang naik.' },
  { id: 'aston', name: 'Aston Royale Motorsport', short: 'ARM', car: 'amr26', c1: '#0f7a64', c2: '#c9f23a', tier: 'Menengah', rep: 62, budget: 70, dev: 58, repReq: 20, r: { eng: 70, aero: 70, grip: 70, brk: 68, susp: 66, rel: 72 }, blurb: 'Tim menengah yang solid, target poin rutin.' },
  { id: 'quadrant', name: 'Quadrant Werks', short: 'QDW', car: 'r26', c1: '#9aa3ad', c2: '#c0112d', tier: 'Menengah', rep: 56, budget: 66, dev: 52, repReq: 10, r: { eng: 66, aero: 66, grip: 70, brk: 70, susp: 64, rel: 66 }, blurb: 'Pabrikan baru dengan rekayasa presisi.' },
  { id: 'cadmus', name: 'Cadmus Motorsport', short: 'CAD', car: 'mac26', c1: '#23272d', c2: '#c8ccd2', tier: 'Berkembang', rep: 40, budget: 48, dev: 36, repReq: 0, r: { eng: 56, aero: 54, grip: 58, brk: 58, susp: 54, rel: 60 }, blurb: 'Pendatang baru. Mobil lambat, tapi harapan rendah dan ruang berkembang besar.' },
];
export const team = id => TEAMS.find(t => t.id === id);

// 12 persistent AI identities (11 from the existing grid + 1 reserve). prof = the existing AI parameters used by src/ai.js (never randomised).
const EX = {
  Alvarez: ['Mateo', 'ES', 'ALV', 78, 74, 80, 88], Brandt: ['Lukas', 'DE', 'BRA', 74, 90, 55, 70], Okafor: ['Chidi', 'NG', 'OKA', 70, 72, 76, 54], Tanaka: ['Ren', 'JP', 'TAN', 88, 60, 82, 80],
  Moreau: ['Julien', 'FR', 'MOR', 72, 70, 66, 68], Lindqvist: ['Erik', 'SE', 'LIN', 80, 55, 74, 90], Costa: ['Rafael', 'BR', 'COS', 62, 86, 64, 60], Novak: ['Tomas', 'NL', 'NOV', 70, 66, 70, 72],
  Haddad: ['Karim', 'LB', 'HAD', 78, 52, 74, 76], Ivanov: ['Dmitri', 'RU', 'IVA', 58, 80, 58, 56], Kuroda: ['Hiro', 'JP', 'KUR', 64, 62, 66, 64],
};
export const AI_POOL = DRIVERS.map(d => { const [first, nat, abbr, defense, overtaking, wet, mgmt] = EX[d.name]; return { id: 'd_' + d.name.toLowerCase(), first, last: d.name, abbr, num: d.num, nat, prof: { name: d.name, pace: d.pace, brake: d.brake, hs: d.hs, aggr: d.aggr, incons: d.incons, start: d.start, hue: d.hue },
  attrs: { skill: Math.round(50 + (d.pace - 0.90) * 500), aggression: Math.round(d.aggr * 100), defense, consistency: Math.round(100 - d.incons * 2200), overtaking, wet, mgmt, reliability: Math.round(40 + mgmt * 0.5) }, note: d.note }; });
AI_POOL.push({ id: 'd_delacroix', first: 'Camille', last: 'Delacroix', abbr: 'DEL', num: 5, nat: 'FR', prof: { name: 'Delacroix', pace: 0.935, brake: 1.0, hs: 1.0, aggr: 0.5, incons: 0.014, start: 0.6, hue: 0.9 }, attrs: { skill: 67, aggression: 50, defense: 68, consistency: 69, overtaking: 66, wet: 62, mgmt: 66, reliability: 73 }, note: 'berbakat, kadang kurang pengalaman' });
export const aiDriver = id => AI_POOL.find(d => d.id === id);
// Default seating (two per team). The player always takes one seat, displacing the slower AI driver of that pair to the reserve list.
export const DEFAULT_SEATS = { ferraro: ['d_alvarez', 'd_moreau'], redfalcon: ['d_brandt', 'd_tanaka'], maclaren: ['d_okafor', 'd_lindqvist'], aston: ['d_costa', 'd_novak'], quadrant: ['d_ivanov', 'd_delacroix'], cadmus: ['d_haddad', 'd_kuroda'] };

export const CIRCUITS = {
  apex: { id: 'apex', name: 'Apex Ring', gp: 'Apex Ring Grand Prix' },
  monte: { id: 'monte', name: 'Monte Aurelio GP', gp: 'Monte Aurelio Grand Prix' },
  sakura: { id: 'sakura', name: 'Sakura Ridge Circuit', gp: 'Sakura Ridge Grand Prix' },
  porto: { id: 'porto', name: 'Porto Marisa Street Circuit', gp: 'Porto Marisa Grand Prix' },
  sahra: { id: 'sahra', name: 'Sahra Dunes International Circuit', gp: 'Sahra Dunes Grand Prix' },
  wolds: { id: 'wolds', name: 'Wolds Airfield Grand Prix', gp: 'Wolds Airfield Grand Prix' },
  neon: { id: 'neon', name: 'Neon Strip Night GP', gp: 'Neon Strip Night Grand Prix' },
  rimba: { id: 'rimba', name: 'Rimba Raya International Circuit', gp: 'Rimba Raya Grand Prix' },
  kaspia: { id: 'kaspia', name: 'Kaspia Old Town Street Circuit', gp: 'Kaspia Old Town Grand Prix' },
  alpen: { id: 'alpen', name: 'Alpenkogel Ring', gp: 'Alpenkogel Grand Prix' },
  duin: { id: 'duin', name: 'Duinkust Circuit', gp: 'Duinkust Grand Prix' },
  ile: { id: 'ile', name: 'Ile Verte Island Circuit', gp: 'Ile Verte Grand Prix' },
  lonestar: { id: 'lonestar', name: 'Lone Star Circuit', gp: 'Lone Star Grand Prix' },
  magyar: { id: 'magyar', name: 'Magyar Hegy Ring', gp: 'Magyar Hegy Grand Prix' },
  spa: { id: 'spa', name: 'Ardennes Forest Circuit', gp: 'Ardennes Grand Prix' },
  interlagos: { id: 'interlagos', name: 'Autodromo Paulista Interlagos', gp: 'Paulista Grand Prix' },
  marina: { id: 'marina', name: 'Marina Bay Street Circuit', gp: 'Marina Bay Night Grand Prix' },
};
// v9: kalender karier/championship memakai SEMUA sirkuit (v21: 17 sirkuit)
export const CIRCUIT_ORDER = ['apex', 'monte', 'sakura', 'porto', 'sahra', 'wolds', 'neon', 'rimba', 'kaspia', 'alpen', 'duin', 'ile', 'lonestar', 'magyar', 'spa', 'interlagos', 'marina'];
const NC = CIRCUIT_ORDER.length;
export const FORMATS = { std: { id: 'std', name: `Standar · ${NC} ronde (semua sirkuit)`, visits: 1 }, long: { id: 'long', name: `Panjang · ${NC * 2} ronde (tiap sirkuit 2×)`, visits: 2 }, epic: { id: 'epic', name: `Maraton · ${NC * 3} ronde (tiap sirkuit 3×)`, visits: 3 } };
export const RACE_LENGTHS = { short: { id: 'short', name: 'Pendek', laps: 2 }, medium: { id: 'medium', name: 'Sedang', laps: 3 }, long: { id: 'long', name: 'Panjang', laps: 5 } };
export const lapsFor = profile => profile.raceLength === 'custom' ? Math.max(1, Math.min(10, Math.round(+profile.customLaps || 3))) : (RACE_LENGTHS[profile.raceLength] || RACE_LENGTHS.medium).laps;
export const DIFFICULTIES = ['mudah', 'sedang', 'sulit'];

export function buildCalendar(formatId, seasonNo, laps) {
  const f = FORMATS[formatId] || FORMATS.std, out = []; let round = 1;
  for (let v = 1; v <= f.visits; v++) for (const c of CIRCUIT_ORDER) { const C = CIRCUITS[c]; out.push({ eventId: `S${seasonNo}R${round}`, round, circuitId: c, visit: v, laps, name: f.visits > 1 ? `${C.gp} · Kunjungan ${v}` : C.gp }); round++; }
  return out;
}

// ---- Upgrades (team-owned) ----
export const UPGRADES = [
  { id: 'eng', name: 'Performa Mesin', desc: 'Torsi/tenaga mesin lebih besar (maks +0,8% tenaga)', cost: [400, 700, 1100, 1600, 2300], per: 2, unlock: null },
  { id: 'aero', name: 'Efisiensi Aerodinamika', desc: 'Downforce lebih besar (maks +1,1% beban aero)', cost: [400, 700, 1100, 1600, 2300], per: 2, unlock: null },
  { id: 'brk', name: 'Performa Rem', desc: 'Torsi rem lebih besar (maks +1,8%)', cost: [300, 550, 900, 1300, 1900], per: 2, unlock: null },
  { id: 'susp', name: 'Tuning Suspensi', desc: 'Grip lebih stabil saat beban berubah', cost: [350, 600, 1000, 1450, 2100], per: 2, unlock: { level: 2 } },
  { id: 'grip', name: 'Grip Mekanis', desc: 'Grip ban/mekanis lebih besar (maks +0,5%)', cost: [450, 800, 1250, 1800, 2600], per: 2, unlock: { level: 3 } },
  { id: 'rel', name: 'Keandalan', desc: 'Peluang kerusakan mesin lebih kecil', cost: [250, 450, 750, 1100, 1600], per: 3, unlock: null },
];
export const MAX_UPGRADE = 5, RATING_CAP = 95;

// ---- Career levels (reputation-driven) ----
export const LEVELS = [0, 10, 25, 45, 70, 100, 140, 190, 250, 320]; // reputation thresholds for level 1..10
export const levelFor = rep => { let l = 1; for (let i = 0; i < LEVELS.length; i++) if (rep >= LEVELS[i]) l = i + 1; return l; };

// ---- Achievements: exact predicates are in achievements.js (id ↔ definition) ----
export const ACHIEVEMENTS = [
  { id: 'first_finish', name: 'Grand Prix Pertama', desc: 'Selesaikan balapan resmi pertama (status FIN).' },
  { id: 'first_point', name: 'Poin Pertama', desc: 'Raih poin kejuaraan pertama (finis P1–P10).' },
  { id: 'first_podium', name: 'Podium Pertama', desc: 'Finis di posisi 1–3.' },
  { id: 'first_win', name: 'Kemenangan Pertama', desc: 'Menangkan sebuah Grand Prix.' },
  { id: 'first_pole', name: 'Pole Pertama', desc: 'Raih pole position lewat kualifikasi yang benar-benar dijalankan.' },
  { id: 'first_title', name: 'Juara Dunia Pertama', desc: 'Menjadi juara klasemen pembalap pada akhir sebuah musim penuh.' },
  { id: 'hat3', name: 'Tiga Kemenangan Beruntun', desc: 'Menang di tiga balapan resmi berturut-turut.' },
  { id: 'perfect', name: 'Musim Sempurna', desc: 'Menang di semua ronde dalam musim 3 ronde (format Standar).' },
  { id: 'five_titles', name: 'Lima Gelar Dunia', desc: 'Raih 5 gelar juara dunia pembalap.' },
  { id: 'wins25', name: '25 Kemenangan GP', desc: 'Kumpulkan 25 kemenangan Grand Prix.' },
  { id: 'clean5', name: 'Pembalap Bersih', desc: 'Selesaikan 5 balapan resmi tanpa satu pun kontak/tabrakan.' },
  { id: 'fl_first', name: 'Lap Tercepat', desc: 'Catat lap tercepat valid dalam sebuah balapan resmi.' },
  { id: 'comeback', name: 'Remontada', desc: 'Naik minimal 5 posisi dari grid ke garis finis.' },
  { id: 'team_title', name: 'Gelar Konstruktor', desc: 'Timmu menjuarai klasemen tim saat kamu membalap untuknya.' },
  { id: 'fully_upgraded', name: 'Mobil Sempurna', desc: 'Naikkan satu kategori pengembangan ke level maksimum.' },
];
// Legacy cars unlocked by milestones (cosmetic model for the player's car in Career; physics stays team-based).
export const LEGACY_UNLOCKS = [
  { car: 'sf19', ach: 'first_point' }, { car: 'mcl35m', ach: 'first_podium' }, { car: 'w13', ach: 'first_win' }, { car: 'amr23', ach: 'hat3' },
  { car: 'w15', ach: 'first_title' }, { car: 'rb21', ach: 'wins25' }, { car: 'gp208', ach: 'first_finish' },
];
