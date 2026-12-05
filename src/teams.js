import { CLASS_TEAMS } from './classes.js?v=152';
// v35 GARASI TIM — daftar tim (nama resmi), warna gradasi latar, logo, dan pemetaan mobil -> tim.
// CARA MENAMBAH MOBIL BARU: taruh file .glb di models/, lalu tambahkan 1 baris di CARS (cars.js) dengan  team: 'alpine'  (id tim di bawah).
// Mobil tanpa field team dicari di CAR_TEAM; kalau tak ada juga, masuk tim "Lainnya". Tim tanpa mobil tetap tampil (ubin redup "model belum ada").
// CARA MENAMBAH LOGO: taruh gambar di assets/logos/<id>.png (atau .jpg lalu isi field logo), atau pakai tombol "Ganti logo" di garasi (tersimpan di perangkat).
// nama = nama resmi tim; era 'now' = grid F1 2026 (daftar peserta resmi FIA), 'classic' = musim lama, 'feeder' = kelas pendukung.
export const TEAMS = [
  { id: 'mercedes', era: 'now', name: 'Mercedes-AMG PETRONAS Formula One Team', short: 'MERCEDES', c1: '#00d2be', c2: '#10161a', logo: 'assets/logos/mercedes.png', on: '#00a79d', mf: 'white' },
  { id: 'redbull', era: 'now', name: 'Oracle Red Bull Racing', short: 'RED BULL', c1: '#e30a1c', c2: '#0b2a8f', logo: 'assets/logos/redbull.png', on: '#12308f', mf: 'none' },
  { id: 'ferrari', era: 'now', name: 'Scuderia Ferrari HP', short: 'FERRARI', c1: '#e10600', c2: '#5a0000', logo: 'assets/logos/ferrari.png', on: '#d4141c', mf: 'none' },
  { id: 'mclaren', era: 'now', name: 'McLaren Mastercard F1 Team', short: 'McLAREN', c1: '#ff8000', c2: '#3a1c00', logo: 'assets/logos/mclaren.png', on: '#ff8000', mf: 'black' },
  { id: 'astonmartin', era: 'now', name: 'Aston Martin Aramco Formula One Team', short: 'ASTON MARTIN', c1: '#00776a', c2: '#cedc00', logo: 'assets/logos/astonmartin.png', on: '#00665c', mf: 'none' },
  { id: 'alpine', era: 'now', name: 'BWT Alpine Formula One Team', short: 'ALPINE', c1: '#0a8fe0', c2: '#ff87bc', logo: 'assets/logos/alpine.png', on: '#0b87d8', mf: 'none' },
  { id: 'williams', era: 'now', name: 'Atlassian Williams F1 Team', short: 'WILLIAMS', c1: '#0a47e6', c2: '#00a0de', logo: 'assets/logos/williams.png', on: '#0c1a45', mf: 'none' },
  { id: 'racingbulls', era: 'now', name: 'Visa Cash App Racing Bulls Formula One Team', short: 'RACING BULLS', c1: '#2236d4', c2: '#e30a1c', logo: 'assets/logos/racingbulls.png', on: '#1d2fc8', mf: 'none' },
  { id: 'audi', era: 'now', name: 'Audi Revolut F1 Team', short: 'AUDI', c1: '#f0143c', c2: '#2a2d31', logo: 'assets/logos/audi.png', on: '#4a4e54', mf: 'none' },
  { id: 'haas', era: 'now', name: 'TGR Haas F1 Team', short: 'HAAS', c1: '#e6002b', c2: '#26292d', logo: 'assets/logos/haas.png', on: '#1c1e22', mf: 'none' },
  { id: 'cadillac', era: 'now', name: 'Cadillac Formula 1 Team', short: 'CADILLAC', c1: '#b9bec4', c2: '#0c0e10', logo: 'assets/logos/cadillac.png', on: '#16181b', mf: 'none' },
  // ---- musim lama (nama sesuai era mobilnya) ----
  { id: 'renault', era: 'classic', name: 'Renault F1 Team', short: 'RENAULT', c1: '#ffd800', c2: '#101010', logo: 'assets/logos/renault.png', on: '#ffcd00', mf: 'black' },
  // v39: tim musim 2019-2021 untuk mobil baru (tanpa logo: ubin teks; taruh assets/logos/<id>.png untuk menambah logo)
  { id: 'alfaromeo', era: 'classic', name: 'Alfa Romeo Racing ORLEN', short: 'ALFA ROMEO', c1: '#a50f2d', c2: '#16090c', logo: 'assets/logos/alfaromeo.png', on: '#a50f2d', mf: 'none' },
  { id: 'alphatauri', era: 'classic', name: 'Scuderia AlphaTauri', short: 'ALPHATAURI', c1: '#1e2a4a', c2: '#e8eaf0', logo: 'assets/logos/alphatauri.png', on: '#1e2a4a', mf: 'none' },
  { id: 'racingpoint', era: 'classic', name: 'BWT Racing Point F1 Team', short: 'RACING POINT', c1: '#f58cc4', c2: '#00a6b8', logo: 'assets/logos/racingpoint.png', on: '#a8327a', mf: 'none' },
  // v39b: tim era 2002-2005
  { id: 'bar', era: 'classic', name: 'Lucky Strike BAR Honda', short: 'BAR', c1: '#d9d9dd', c2: '#c8102e', logo: 'assets/logos/bar.png', on: '#c8102e', mf: 'none' },
  { id: 'jaguar', era: 'classic', name: 'Jaguar Racing', short: 'JAGUAR', c1: '#1f6b4f', c2: '#d6b25e', logo: 'assets/logos/jaguar.png', on: '#0b4a38', mf: 'none' },
  { id: 'jordan', era: 'classic', name: 'Jordan Grand Prix', short: 'JORDAN', c1: '#f2c500', c2: '#1a1a1a', logo: 'assets/logos/jordan.png', on: '#f2c500', mf: 'none' },
  { id: 'minardi', era: 'classic', name: 'Minardi F1 Team', short: 'MINARDI', c1: '#2b2b30', c2: '#f2c500', logo: 'assets/logos/minardi.png', on: '#f2c500', mf: 'none' },
  { id: 'toyota', era: 'classic', name: 'Panasonic Toyota Racing', short: 'TOYOTA', c1: '#e8e8ee', c2: '#d4202a', logo: 'assets/logos/toyota.png', on: '#2c2f36', mf: 'none' },
  { id: 'tororosso', era: 'classic', name: 'Scuderia Toro Rosso', short: 'TORO ROSSO', c1: '#1b3aa8', c2: '#c8102e', logo: 'assets/logos/tororosso.png', on: '#1b3aa8', mf: 'none' },
  { id: 'sauber', era: 'classic', name: 'Sauber F1 Team', short: 'SAUBER', c1: '#8d949c', c2: '#10161c', logo: 'assets/logos/sauber.png', on: '#962032', mf: 'none' },
  { id: 'forceindia', era: 'classic', name: 'Sahara Force India F1 Team', short: 'FORCE INDIA', c1: '#ff8a2a', c2: '#1b8a3c', logo: 'assets/logos/forceindia.png', on: '#2b2f3a', mf: 'none' },
  // v41: tim era 2008 untuk mobil baru (ubin teks; taruh assets/logos/<id>.png untuk menambah logo)
  // v42: tim era 1972-1998 untuk mobil klasik (ubin teks; taruh assets/logos/<id>.png untuk menambah logo)
  { id: 'lotus', era: 'classic', name: 'Team Lotus', short: 'TEAM LOTUS', c1: '#c9a227', c2: '#0d0d0d', logo: 'assets/logos/lotus.png', on: '#0b6b3a', mf: 'none' },
  { id: 'tyrrell', era: 'classic', name: 'Tyrrell Racing', short: 'TYRRELL', c1: '#1e4fb8', c2: '#e8eaf0', logo: 'assets/logos/tyrrell.png', on: '#1e4fb8', mf: 'none' },
  { id: 'fittipaldi', era: 'classic', name: 'Fittipaldi Automotive', short: 'FITTIPALDI', c1: '#e8e8ec', c2: '#2e8b57', logo: 'assets/logos/fittipaldi.png', on: '#2a4f9c', mf: 'none' },
  { id: 'brabham', era: 'classic', name: 'Brabham', short: 'BRABHAM', c1: '#1f4fa8', c2: '#e8e8ec', logo: 'assets/logos/brabham.png', on: '#1f3a6b', mf: 'none' },
  { id: 'benetton', era: 'classic', name: 'Benetton Formula', short: 'BENETTON', c1: '#00a651', c2: '#2a62c6', logo: 'assets/logos/benetton.png', on: '#2a2d33', mf: 'none' },
  { id: 'bmwsauber', era: 'classic', name: 'BMW Sauber F1 Team', short: 'BMW SAUBER', c1: '#1f5fd0', c2: '#e6e9ee', logo: 'assets/logos/bmwsauber.png', on: '#1f5fd0', mf: 'none' },
  { id: 'honda', era: 'classic', name: 'Honda Racing F1 Team', short: 'HONDA', c1: '#c9ccd0', c2: '#2d7a4a', logo: 'assets/logos/honda.png', on: '#2d2f33', mf: 'none' },
  { id: 'superaguri', era: 'classic', name: 'Super Aguri F1 Team', short: 'SUPER AGURI', c1: '#d9dade', c2: '#c8102e', logo: 'assets/logos/superaguri.png', on: '#d9dade', mf: 'none' },
  { id: 'lotusf1', era: 'classic', name: 'Lotus F1 Team', short: 'LOTUS F1', c1: '#d6ad2a', c2: '#0d0d0d', logo: 'assets/logos/lotusf1.png', on: '#d6ad2a', mf: 'none' },
  { id: 'lotusracing', era: 'classic', name: 'Lotus Racing', short: 'LOTUS RACING', c1: '#0b8a46', c2: '#ffd800', logo: 'assets/logos/lotusracing.png', on: '#7d9150', mf: 'none' },
  { id: 'marussia', era: 'classic', name: 'Marussia F1 Team', short: 'MARUSSIA', c1: '#c0344f', c2: '#14161a', logo: 'assets/logos/marussia.png', on: '#1c2748', mf: 'none' },
  { id: 'caterham', era: 'classic', name: 'Caterham F1 Team', short: 'CATERHAM', c1: '#0b8a46', c2: '#ffd800', logo: 'assets/logos/caterham.png', on: '#0b6b3a', mf: 'none' },
  { id: 'hrt', era: 'classic', name: 'Hispania Racing F1 Team', short: 'HRT', c1: '#b33648', c2: '#14161a', logo: 'assets/logos/hrt.png', on: '#8a2a3a', mf: 'none' },
  { id: 'virgin', era: 'classic', name: 'Virgin Racing', short: 'VIRGIN', c1: '#e0262c', c2: '#101010', logo: 'assets/logos/virgin.png', on: '#2a2d33', mf: 'none' },
  { id: 'gp2', era: 'feeder', name: 'GP2 Series', short: 'GP2', c1: '#3a7ea6', c2: '#0f1b24', logo: 'assets/logos/gp2.png', on: '#1b2f3f', mf: 'none' },
  { id: 'other', era: 'feeder', name: 'Lainnya', short: 'LAINNYA', c1: '#7d838b', c2: '#14171b' }
];
TEAMS.push(...CLASS_TEAMS); // v140: tim garasi Le Mans + DTM
export const TEAM_BY_ID = Object.fromEntries(TEAMS.map(t => [t.id, t]));
// mobil -> tim (id mobil di CARS). Tambah baris di sini ATAU isi field team di CARS.
export const CAR_TEAM = {
  f175: 'ferrari', w13: 'mercedes', w15: 'mercedes', f14_mercedes: 'mercedes', f13_mercedes: 'mercedes',
  rb21: 'redbull', rb22: 'redbull', f14_redbull: 'redbull', f13_redbull: 'redbull', f10_redbull: 'redbull',
  sf19: 'ferrari', sf26: 'ferrari', f14_ferrari: 'ferrari', f13_ferrari: 'ferrari', f10_ferrari: 'ferrari',
  mcl35m: 'mclaren', mcl40: 'mclaren', f14_mclaren: 'mclaren', f13_mclaren: 'mclaren', f10_mclaren: 'mclaren',
  amr23: 'astonmartin', amr26: 'astonmartin',
  f14_williams: 'williams', f13_williams: 'williams', f10_williams: 'williams',
  r26: 'audi', mac26: 'cadillac',
  f10_renault: 'renault', f14_tororosso: 'tororosso', f13_tororosso: 'tororosso', f10_tororosso: 'tororosso',
  f14_sauber: 'sauber', f13_sauber: 'sauber', f10_sauber: 'sauber',
  f14_forceindia: 'forceindia', f13_forceindia: 'forceindia', f10_forceindia: 'forceindia',
  f14_lotus: 'lotusf1', f13_lotus: 'lotusf1', f10_lotus: 'lotusracing',
  f14_marussia: 'marussia', f13_marussia: 'marussia', f14_caterham: 'caterham', f13_caterham: 'caterham',
  f10_hispania: 'hrt', f10_virgin: 'virgin', gp208: 'gp2'
};
export const teamOf = c => { const id = c.team || CAR_TEAM[c.id]; return TEAM_BY_ID[id] ? id : 'other'; };
// kelompokkan CARS -> { teamId: [index di CARS, urut tahun menurun] }
export function groupByTeam(cars) { const g = {}; TEAMS.forEach(t => { g[t.id] = []; }); cars.forEach((c, i) => g[teamOf(c)].push(i)); for (const k in g) g[k].sort((a, b) => cars[b].year - cars[a].year || a - b); return g; }
// warna ubin terpilih: t.on (default c1); t.mf = filter logo saat terpilih ('white' | 'black' | 'none')
export const tileOn = t => t.on || t.c1;
export const mixHex = (a, b, k) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
export const logoTextColor = hex => { const n = parseInt(String(hex).slice(1), 16) || 0, l = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)); return l > 150 ? '#0b0d10' : '#ffffff'; };
