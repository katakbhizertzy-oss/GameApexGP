import { CLASS_ERA, CLASS_SPEC } from './classes.js?v=155';
// APEX GP v28c — ATRIBUT TIAP MOBIL (kecepatan, aero, grip, rem) berdasarkan riwayat performa nyata + karakter suara mesin tiap mobil.
// perf = dasar era x faktor tim (hasil klasemen konstruktor musim itu; 2026 = klasemen setelah GP Hungaria/Belanda). Dipakai Car.perf di sim.js (pw=tenaga, aero=downforce, grip=ban, brk=rem) dan
// Driver.setPerf (AI mengerem/menikung sesuai kemampuan mobilnya). Mode karier/kejuaraan memakai sistem ratingnya sendiri (career/perf.js) dan TIDAK diubah.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const ERA = { // dasar fisik per era regulasi (1.0 = mobil ground-effect 2022-2025 yang menjadi acuan fisika game)
  2005: { pw: 0.83, aero: 0.90, grip: 0.92, brk: 0.96, susp: 0.24, eng: 'V10 3.0 NA' },
  // v41: era baru untuk mobil 1997 / 2000 / 2008 / 2009 / 2015 / 2016 / 2018 (dasar fisik; tier mobil tetap lewat tabel S di bawah)
  // v42: era klasik 1972-1994 (V8 Cosworth NA, flat-12, turbo 1.5 L, V10/V12 3.5 L). Nilai kasar; tier tiap mobil di tabel S.
  1972: { pw: 0.66, aero: 0.60, grip: 0.82, brk: 0.84, susp: 0.06, eng: 'V8 3.0 NA' }, 1975: { pw: 0.68, aero: 0.62, grip: 0.83, brk: 0.85, susp: 0.07, eng: 'V8 3.0 NA / flat-12' },
  1976: { pw: 0.70, aero: 0.64, grip: 0.83, brk: 0.85, susp: 0.07, eng: 'flat-12 3.0 NA' }, 1978: { pw: 0.72, aero: 0.76, grip: 0.85, brk: 0.86, susp: 0.08, eng: 'V8 3.0 NA / flat-12 (ground effect)' },
  1979: { pw: 0.74, aero: 0.80, grip: 0.86, brk: 0.87, susp: 0.09, eng: 'V8 3.0 NA (ground effect)' }, 1981: { pw: 0.75, aero: 0.82, grip: 0.86, brk: 0.88, susp: 0.09, eng: 'V8 3.0 NA (ground effect)' },
  1983: { pw: 0.78, aero: 0.80, grip: 0.87, brk: 0.90, susp: 0.10, eng: 'V8 3.0 NA / 4-silinder turbo 1.5' }, 1986: { pw: 0.82, aero: 0.80, grip: 0.88, brk: 0.91, susp: 0.12, eng: 'V6 turbo 1.5' },
  1990: { pw: 0.80, aero: 0.84, grip: 0.89, brk: 0.93, susp: 0.15, eng: 'V8/V10/V12 3.5 NA' }, 1991: { pw: 0.80, aero: 0.85, grip: 0.89, brk: 0.93, susp: 0.15, eng: 'V8/V10/V12 3.5 NA' },
  1992: { pw: 0.81, aero: 0.86, grip: 0.90, brk: 0.94, susp: 0.16, eng: 'V10 3.5 NA' }, 1994: { pw: 0.80, aero: 0.86, grip: 0.90, brk: 0.94, susp: 0.16, eng: 'V10/V12 3.5 NA' },
  1997: { pw: 0.78, aero: 0.84, grip: 0.87, brk: 0.93, susp: 0.18, eng: 'V10 3.0 NA' }, 2000: { pw: 0.79, aero: 0.86, grip: 0.89, brk: 0.94, susp: 0.19, eng: 'V10 3.0 NA' },
  2008: { pw: 0.81, aero: 0.91, grip: 0.92, brk: 0.96, susp: 0.21, eng: 'V8 2.4 NA' }, 2009: { pw: 0.81, aero: 0.90, grip: 0.94, brk: 0.96, susp: 0.22, eng: 'V8 2.4 NA + KERS' },
  2015: { pw: 0.945, aero: 0.91, grip: 0.945, brk: 0.985, susp: 0.31, eng: 'V6 1.6 turbo hybrid' }, 2016: { pw: 0.96, aero: 0.92, grip: 0.95, brk: 0.99, susp: 0.33, eng: 'V6 1.6 turbo hybrid' },
  2018: { pw: 0.975, aero: 0.96, grip: 0.975, brk: 1.0, susp: 0.38, eng: 'V6 1.6 turbo hybrid' },
  2002: { pw: 0.80, aero: 0.88, grip: 0.90, brk: 0.95, susp: 0.20, eng: 'V10 3.0 NA' }, 2020: { pw: 0.985, aero: 0.97, grip: 0.985, brk: 1.0, susp: 0.42, eng: 'V6 turbo hybrid' },
  2010: { pw: 0.80, aero: 0.90, grip: 0.91, brk: 0.96, susp: 0.20, eng: 'V8 2.4 NA' }, 2013: { pw: 0.82, aero: 0.93, grip: 0.94, brk: 0.97, susp: 0.25, eng: 'V8 2.4 NA + KERS' },
  2014: { pw: 0.93, aero: 0.90, grip: 0.94, brk: 0.98, susp: 0.30, eng: 'V6 1.6 turbo hybrid' }, 2019: { pw: 0.98, aero: 0.97, grip: 0.98, brk: 1.0, susp: 0.40, eng: 'V6 turbo hybrid' },
  2021: { pw: 0.99, aero: 0.96, grip: 0.98, brk: 1.0, susp: 0.40, eng: 'V6 turbo hybrid' }, 2022: { pw: 1.0, aero: 1.0, grip: 1.0, brk: 1.0, susp: 0.45, eng: 'V6 turbo hybrid' },
  2026: { pw: 0.99, aero: 0.97, grip: 0.99, brk: 1.0, susp: 0.50, eng: 'V6 hybrid 50% listrik' }, gp2: { pw: 0.72, aero: 0.62, grip: 0.90, brk: 0.84, susp: 0.10, eng: 'V8 4.0 NA (feeder)' } };
const TIER = { 'S+': 1.045, S: 1.035, A: 1.02, 'A-': 1.012, 'B+': 1.004, B: 0.995, C: 0.98, D: 0.965, E: 0.95, F: 0.935, G: 0.92 };
// id: [era, tier, bias{pw,aero,grip}, suara]  — tier = posisi/kecepatan nyata mobil itu di musimnya
const S = {
  // 2010 (V8): Red Bull RB6 terbaik (15 pole), McLaren/Ferrari menyusul, Williams/Force India tengah, Lotus/Virgin/HRT pendatang baru lambat
  f10_redbull: [2010, 'S', { aero: 0.015, pw: -0.01 }, 'v8r'], f10_mclaren: [2010, 'A', { pw: 0.005 }, 'v8m'], f10_ferrari: [2010, 'A-', { pw: 0.01 }, 'v8f'], f10_renault: [2010, 'B', { pw: -0.005 }, 'v8r'],
  f10_williams: [2010, 'C', { pw: -0.01, aero: 0.005 }, 'v8c'], f10_forceindia: [2010, 'C', { pw: 0.005 }, 'v8m'], f10_tororosso: [2010, 'D', { aero: -0.006 }, 'v8f'], f10_sauber: [2010, 'D', { grip: 0.005 }, 'v8f'],
  f10_lotus: [2010, 'E', { pw: -0.01 }, 'v8c'], f10_virgin: [2010, 'F', { pw: -0.01 }, 'v8c'], f10_hispania: [2010, 'G', { pw: -0.015 }, 'v8c'],
  // 2013 (V8 + KERS): RB9 dominan (9 kemenangan beruntun), Mercedes cepat di kualifikasi, Lotus kuat, McLaren/Williams jatuh
  f13_redbull: [2013, 'S', { aero: 0.015, pw: -0.01 }, 'v8r'], f13_mercedes: [2013, 'A', { pw: 0.01 }, 'v8m'], f13_ferrari: [2013, 'A-', { pw: 0.01 }, 'v8f'], f13_lotus: [2013, 'B+', { pw: -0.005 }, 'v8r'],
  f13_mclaren: [2013, 'B', { pw: 0.005 }, 'v8m'], f13_forceindia: [2013, 'C', { pw: 0.005 }, 'v8m'], f13_sauber: [2013, 'C', {}, 'v8f'], f13_tororosso: [2013, 'D', {}, 'v8f'],
  f13_williams: [2013, 'D', { pw: -0.005 }, 'v8r'], f13_marussia: [2013, 'F', { pw: -0.01 }, 'v8c'], f13_caterham: [2013, 'G', { pw: -0.005 }, 'v8r'],
  // 2014 (V6 turbo hybrid): Mercedes W05 sangat dominan (16 kemenangan, power unit terbaik), Renault paling lemah
  f14_mercedes: [2014, 'S+', { pw: 0.02 }, 't6m'], f14_redbull: [2014, 'A', { pw: -0.02, aero: 0.02 }, 't6r'], f14_williams: [2014, 'A-', { pw: 0.015, aero: -0.01 }, 't6m'], f14_ferrari: [2014, 'B+', { pw: -0.015 }, 't6f'],
  f14_mclaren: [2014, 'B', { pw: 0.01, aero: 0.005 }, 't6m'], f14_forceindia: [2014, 'B', { pw: 0.012, grip: 0.004, aero: -0.004 }, 't6m'], f14_tororosso: [2014, 'D', { pw: -0.02 }, 't6r'], f14_lotus: [2014, 'E', { pw: -0.03 }, 't6r'],
  f14_marussia: [2014, 'F', { pw: -0.015, aero: 0.004 }, 't6f'], f14_sauber: [2014, 'F', { pw: -0.015, aero: -0.012, grip: -0.008 }, 't6f'], f14_caterham: [2014, 'G', { pw: -0.03 }, 't6r'],
  // musim modern
  sf19: [2019, 'A-', { pw: 0.012, aero: -0.01 }, 't6f'], mcl35m: [2021, 'B+', { pw: 0.005 }, 't6m'], f175: [2022, 'B+', { aero: -0.004 }, 't6f'], w13: [2022, 'B+', { aero: -0.008 }, 't6m'], amr23: [2022, 'B+', { aero: 0.005 }, 't6m'], w15: [2022, 'B+', {}, 't6m'],
  rb21: [2022, 'A-', { aero: 0.01 }, 't6h'], mcl40: [2022, 'S', { aero: 0.01 }, 't6m'],
  // 2026 (klasemen konstruktor): Mercedes > Ferrari > McLaren > Red Bull > ... > Audi > Williams > Aston Martin > Cadillac (0 poin)
  sf26: [2026, 'A', { pw: 0.005 }, 'e6f'], rb22: [2026, 'B+', {}, 'e6r'], r26: [2026, 'C', {}, 'e6a'], amr26: [2026, 'E', { pw: -0.01 }, 'e6h'], mac26: [2026, 'F', { pw: -0.005 }, 'e6f'],
  // v39: 19 mobil baru. Tier = posisi nyata mobil di klasemen konstruktor musimnya; suara = pemasok power unit (Ferrari t6f, Mercedes t6m, Honda t6h, Renault t6r).
  f2002: [2002, 'S+', { pw: 0.01 }, 'v10f'],
  str14: [2019, 'C', { pw: -0.005 }, 't6h'], fw42: [2019, 'G', { aero: -0.01 }, 't6m'],
  w11: [2020, 'S+', { aero: 0.01 }, 't6m'], rb16: [2020, 'A', { aero: 0.012 }, 't6h'], mcl35: [2020, 'A-', {}, 't6r'], rp20: [2020, 'A-', { aero: 0.01, pw: 0.005 }, 't6m'], rs20: [2020, 'B+', { pw: -0.005 }, 't6r'],
  sf1000: [2020, 'C', { pw: -0.02 }, 't6f'], at01: [2020, 'C', { pw: 0.002 }, 't6h'], c39: [2020, 'D', { pw: -0.015 }, 't6f'], vf20: [2020, 'E', { pw: -0.015 }, 't6f'], fw43: [2020, 'G', { aero: -0.008 }, 't6m'],
  c41: [2021, 'E', { pw: -0.01 }, 't6f'], a521: [2021, 'B', { aero: 0.004 }, 't6r'], a521d: [2021, 'B', { aero: 0.004 }, 't6r'],
  at04: [2022, 'F', { pw: 0.005 }, 't6h'], a523: [2022, 'B', {}, 't6r'], amr25: [2022, 'C', { pw: 0.004 }, 't6m'],
  // v39b: era 2002 / 2005 (V10) dan 2008 (V8). Tier = posisi nyata di klasemen konstruktor musimnya.
  wil02: [2002, 'A', { pw: 0.01 }, 'v10f'], mcl02: [2002, 'A-', {}, 'v10f'], ren02: [2002, 'B', {}, 'v10f'], sau02: [2002, 'B', {}, 'v10f'], jor02: [2002, 'C', {}, 'v10f'], bar02: [2002, 'C', {}, 'v10f'],
  toy02: [2002, 'D', { pw: -0.005 }, 'v10f'], jag02: [2002, 'D', {}, 'v10f'], min02: [2002, 'G', { pw: -0.02 }, 'v10f'],
  ren05: [2005, 'S', { aero: 0.008 }, 'v10f'], mcl05: [2005, 'A', { pw: 0.008 }, 'v10f'], toy05: [2005, 'A-', {}, 'v10f'], fer05: [2005, 'B+', { pw: 0.01 }, 'v10f'], wil05: [2005, 'B', {}, 'v10f'], bar05: [2005, 'B', {}, 'v10f'],
  rb05: [2005, 'C', {}, 'v10f'], sau05: [2005, 'C', {}, 'v10f'], jor05: [2005, 'F', { pw: -0.01 }, 'v10f'], min05: [2005, 'G', { pw: -0.02 }, 'v10f'],
  fi08: [2010, 'G', { pw: -0.01 }, 'v8f'],
  // v41: 19 mobil baru. Tier = posisi nyata di klasemen konstruktor musimnya (2008: Ferrari > McLaren > BMW Sauber > Renault > Toyota > Toro Rosso > Red Bull > Williams > Honda > Force India > Super Aguri;
  // 2026: Haas dan Williams adalah PERKIRAAN dari urutan di README v39, bukan angka klasemen resmi; ubah tier-nya di sini bila perlu). Suara = pemasok mesin.
  fw19: [1997, 'S', { pw: 0.005 }, 'v10f'],
  f2008: [2008, 'S', { pw: 0.01 }, 'v8f'], mp423: [2008, 'S', { pw: 0.005 }, 'v8m'], bmw08: [2008, 'A', {}, 'v8m'], r28: [2008, 'B+', {}, 'v8r'], str3: [2008, 'C', { pw: -0.005 }, 'v8f'],
  rb3: [2008, 'C', { aero: 0.006 }, 'v8r'], fw30: [2008, 'D', { pw: -0.008 }, 'v8c'], ra108: [2008, 'E', { pw: -0.01 }, 'v8c'], sa08: [2008, 'G', { pw: -0.015 }, 'v8c'],
  c34: [2015, 'D', { pw: -0.01 }, 't6f'], rb12: [2016, 'A', { aero: 0.012 }, 't6r'], rb14: [2018, 'A-', { aero: 0.012, pw: -0.01 }, 't6r'], rs18: [2018, 'B', { pw: -0.008 }, 't6r'],
  vf26: [2026, 'C', { pw: 0.002 }, 'e6f'], fw48: [2026, 'D', {}, 'e6r'],
  // v42: 20 mobil klasik. Tier = posisi nyata mobil di musimnya. Suara: mesin NA = v8c (Cosworth/umum), V10/V12/flat-12 = v10f, turbo = t6r (hampiran; belum ada suara turbo 1980-an sendiri).
  l72: [1972, 'S', {}, 'v8c'], l78: [1978, 'A', {}, 'v8c'], ty72: [1972, 'A', {}, 'v8c'], fd75: [1975, 'E', {}, 'v8c'], f76: [1976, 'S', { pw: 0.01 }, 'v10f'], bt46b: [1978, 'B+', {}, 'v10f'], fw07: [1979, 'A', {}, 'v8c'],
  l88: [1981, 'D', {}, 'v8c'], bt52: [1983, 'S', { pw: 0.01 }, 't6r'], mp41: [1983, 'C', {}, 'v8c'], fw08c: [1983, 'B', {}, 'v8c'], ty86: [1986, 'D', {}, 't6r'],
  b190: [1990, 'B+', {}, 'v8c'], j191: [1991, 'C', {}, 'v8c'], mp46: [1991, 'S', { pw: 0.01 }, 'v10f'], fw14: [1992, 'S+', { aero: 0.012 }, 'v10f'], b194: [1994, 'A', {}, 'v8c'],
  f412: [1994, 'B', { pw: 0.01 }, 'v10f'], f310: [1997, 'A', { pw: 0.008 }, 'v10f'], mp412: [1997, 'B+', {}, 'v10f'], mp413: [2000, 'S', {}, 'v10f'],
  gp208: ['gp2', 'B', {}, 'gp2'] };
Object.assign(ERA, CLASS_ERA); Object.assign(S, CLASS_SPEC); // v140: fisika kasar + jenis suara mesin mobil Le Mans/DTM
const dflt = id => { const y = +(/\d{4}/.exec(id) || [2022])[0]; return [ERA[y] ? y : y >= 2026 ? 2026 : 2022, 'B', {}, 't6m']; };
export function carPerf(id) { const [era, tier, b = {}] = S[id] || dflt(id), e = ERA[era], t = TIER[tier] - 1;
  return { pw: +clamp(e.pw * (1 + t * 0.9 + (b.pw || 0)), 0.6, 1.15).toFixed(4), aero: +clamp(e.aero * (1 + t + (b.aero || 0)), 0.5, 1.15).toFixed(4), grip: +clamp(e.grip * (1 + t * 0.7 + (b.grip || 0)), 0.8, 1.12).toFixed(4), brk: +clamp(e.brk * (1 + t * 0.4), 0.75, 1.1).toFixed(4), susp: clamp(e.susp + t * 2, 0, 0.8) }; }
export const carEngineKey = id => (S[id] || dflt(id))[3];
export const carEngineName = id => ERA[(S[id] || dflt(id))[0]].eng;
const pct = (v, lo, hi) => Math.round(clamp((v - lo) / (hi - lo), 0, 1) * 100);
export function statLine(id) { const p = carPerf(id); return `Tenaga ${pct(p.pw, 0.65, 1.05)} · Aero ${pct(p.aero, 0.55, 1.05)} · Grip ${pct(p.grip, 0.85, 1.03)} · Rem ${pct(p.brk, 0.8, 1.02)} · Mesin ${carEngineName(id)}`; }
// ---- karakter suara mesin. ev = letusan pembakaran per putaran (V8 = 4, V6 = 3), sc = skala rpm suara (V8 era 2010-13 menjerit sampai 18.000 rpm), saw/sqr/h2 = campuran harmonik,
// cut = skala filter (lebih terang/gelap), det = detune (kasar), tur = desis turbo/MGU-K, gain = volume relatif, rasp = dengung kasar
export const SND = {
  v8f: { ev: 4, sc: 1.20, saw: 1.0, sqr: 0.30, h2: 0.55, cut: 1.30, det: 0.000, tur: 0.00, gain: 1.00 }, v8r: { ev: 4, sc: 1.14, saw: 1.0, sqr: 0.45, h2: 0.40, cut: 1.05, det: 0.012, tur: 0.00, gain: 1.05 },
  v8m: { ev: 4, sc: 1.16, saw: 0.9, sqr: 0.38, h2: 0.50, cut: 1.15, det: 0.004, tur: 0.00, gain: 1.00 }, v8c: { ev: 4, sc: 1.08, saw: 0.9, sqr: 0.60, h2: 0.30, cut: 0.90, det: 0.008, tur: 0.00, gain: 1.00 },
  v10f: { ev: 5, sc: 1.28, saw: 1.0, sqr: 0.25, h2: 0.60, cut: 1.40, det: 0.000, tur: 0.00, gain: 1.00 }, // v39: V10 3.0 NA (Ferrari F2002), menjerit sampai ~19.000 rpm
  gp2: { ev: 4, sc: 0.85, saw: 0.8, sqr: 0.70, h2: 0.25, cut: 0.80, det: 0.010, tur: 0.00, gain: 1.05 },
  t6m: { ev: 3, sc: 1.00, saw: 0.8, sqr: 0.50, h2: 0.30, cut: 0.85, det: 0.000, tur: 0.50, gain: 0.95 }, t6f: { ev: 3, sc: 1.02, saw: 0.95, sqr: 0.40, h2: 0.38, cut: 1.00, det: 0.002, tur: 0.35, gain: 1.00 },
  t6r: { ev: 3, sc: 0.98, saw: 0.9, sqr: 0.55, h2: 0.30, cut: 0.80, det: 0.016, tur: 0.30, gain: 1.00 }, t6h: { ev: 3, sc: 1.03, saw: 0.85, sqr: 0.42, h2: 0.34, cut: 0.95, det: 0.003, tur: 0.60, gain: 1.00 },
  e6f: { ev: 3, sc: 1.00, saw: 0.9, sqr: 0.40, h2: 0.35, cut: 0.95, det: 0.002, tur: 0.55, gain: 1.00 }, e6r: { ev: 3, sc: 1.01, saw: 0.85, sqr: 0.45, h2: 0.32, cut: 0.88, det: 0.002, tur: 0.50, gain: 0.98 },
  e6a: { ev: 3, sc: 0.99, saw: 0.9, sqr: 0.50, h2: 0.28, cut: 0.82, det: 0.010, tur: 0.45, gain: 1.00 }, e6h: { ev: 3, sc: 1.04, saw: 0.8, sqr: 0.38, h2: 0.34, cut: 1.00, det: 0.003, tur: 0.65, gain: 1.00 } };
export const engineSpec = id => SND[carEngineKey(id)] || SND.t6m;

// ---- v43: suara mesin dari SAMPEL. voiceSpec(id) = spesifikasi sintesis lama (ev/sc/tur/gain) + bank sampel + pitch (trim) + warna nada (tone) khas tiap mobil.
// 12 bank berasal dari 12 rekaman V10 berbeda; judul berkas tidak menyebut pabrikan, jadi pembagian bank per pabrikan (huruf terakhir kunci suara: f Ferrari, m Mercedes, r Renault, c Cosworth/pelanggan, h Honda, a Audi) bersifat PILIHAN,
// lalu setiap mobil mendapat bank dalam keluarga itu + trim pitch (0,95-1,05) + tone (0,88-1,12) dari hash id sehingga tidak ada dua mobil yang kombinasinya sama persis. Mobil non-V10 memakai pitch/jumlah silinder yang disesuaikan (OVR).
// v45: bank sampel BERLABEL (rekaman V10 / V8 / V6 hybrid dari berkas yang lo kirim). Jenis mesin mobil (V10 / V8 / V6 hybrid) memilih keluarga bank; huruf terakhir kunci suara
// (f Ferrari, m Mercedes, r Renault/Red Bull, h Honda, c Cosworth/pelanggan, a Audi) memilih rekaman dalam keluarga itu. Judul rekaman tidak selalu cocok dengan mobilnya (mis. rekaman Alonso 2004 dipakai untuk V10 Renault), jadi ini pilihan, bukan pencocokan nyata.
// Jenis mesin sama dengan bank => nada asli rekaman (tanpa pitch-shift); jenis berbeda (V12, flat-12, turbo 1980-an, V8 1970-an) = V10/V8/V6 yang di-pitch via ev*sc*trim.
const POOL = {
  v10: { f: ['v10_msc', 'v10_ra', 'v10_a04', 'v10_a05'], r: ['v10_ra', 'v10_a04', 'v10_a05'], m: ['v10_a05', 'v10_a04'], h: ['v10_sen'], c: ['v10_sen', 'v10_msc', 'v10_ra'], a: ['v10_a04', 'v10_ra'] },
  v8: { f: ['v8_lew', 'v8_vet'], r: ['v8_vet'], m: ['v8_ham', 'v8_lew', 'v8_bar'], h: ['v8_bar'], c: ['v8_bar', 'v8_vet', 'v8_ham', 'v8_lew'], a: ['v8_vet', 'v8_bar'] },
  h6a: { f: ['h6_era', 'h6_v18'], r: ['h6_v18', 'h6_era'], m: ['h6_era'], h: ['h6_v18'], c: ['h6_era', 'h6_v18'], a: ['h6_era'] },     // hybrid 2014-2021
  h6b: { f: ['h6_lec'], r: ['h6_max'], m: ['h6_rus', 'h6_lan'], h: ['h6_max'], c: ['h6_lan', 'h6_rus', 'h6_lec', 'h6_max'], a: ['h6_lan'] },  // hybrid 2022-2026 (rekaman 2025)
};
const OVR = { l72: { trim: 0.80 }, l78: { trim: 0.80 }, ty72: { trim: 0.80 }, fd75: { trim: 0.80 }, fw07: { trim: 0.82 }, l88: { trim: 0.82 }, mp41: { trim: 0.82 }, fw08c: { trim: 0.82 },
  f76: { ev: 6, trim: 0.80, eng: 'v10' }, bt46b: { ev: 6, trim: 0.80, eng: 'v10' }, bt52: { ev: 2, trim: 1.30, tur: 0.35, eng: 'h6a' }, ty86: { ev: 3, trim: 1.02, tur: 0.30, eng: 'h6a' },
  b190: { trim: 0.97 }, j191: { trim: 0.97 }, b194: { trim: 0.95 }, f412: { ev: 6, trim: 0.95, eng: 'v10', bank: 'v10_msc' }, mp46: { ev: 6, trim: 0.95, eng: 'v10', bank: 'v10_sen' },
  fw14: { bank: 'v10_ra' }, fw19: { bank: 'v10_ra' }, f310: { bank: 'v10_msc' }, mp412: { bank: 'v10_a05' }, mp413: { bank: 'v10_a05' } };   // rekaman yang paling masuk akal untuk mobil 90-an (Renault V10, Honda V10 Senna, Ferrari V10/V12, Mercedes V10)
const hsh = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }, VC = {};
export function voiceSpec(id) {
  if (VC[id]) return VC[id]; const base = engineSpec(id), ent = S[id] || dflt(id), key = ent[3], o = OVR[id] || {}, mk = key[key.length - 1];
  const fam = o.eng || (key.startsWith('v10') ? 'v10' : (key.startsWith('v8') || key === 'gp2') ? 'v8' : (ent[0] >= 2022 ? 'h6b' : 'h6a')), pool = (POOL[fam][mk] || POOL[fam].c);
  return VC[id] = { ...base, ev: o.ev || base.ev, tur: o.tur != null ? o.tur : base.tur, bank: o.bank || pool[hsh(id) % pool.length], trim: o.trim || 1, tone: 1 };
}
