// Tema visual per sirkuit (murni data): langit, kabut, cahaya, rumput, bukit, pohon dan papan iklan.
// "apex" = tampilan asli sirkuit pertama (nilai sama dengan versi sebelumnya).
export const THEMES = {
  apex: {
    label: 'Lembah pinus',
    sky: { zen: '#3f78c0', mid: '#8db4dc', hor: '#dfe5e6', gnd: '#5d6b4a' },
    fog: { color: 0xbfd0de, near: 300, far: 3200 },
    sun: { color: 0xfff0d8, intensity: 2.6, pos: [300, 420, 160] },
    hemi: { sky: 0xd6e6ff, ground: 0x55633f, intensity: 0.8 },
    exposure: 1.05, cloud: 0.85,
    grass: { base: '#3d6b2a', hue: [88, 118], sat: [35, 57], lit: [20, 36] },
    gravel: '#b09a78',
    hills: { h: 0.28, s: 0.35, l: 0.16, amp: 1, peaks: 0, snow: 0 },
    trees: [{ type: 'pine', w: 1 }],
    ads: [['APEX OIL', '#0b5d3b'], ['VELOCE', '#c8262a'], ['TURBINE', '#18407a'], ['NOVA TYRES', '#f2c230'], ['HELIX', '#222'], ['QUANTA', '#5a2a82'], ['ARC WATCH', '#0d7f9a'], ['SOLARIS', '#e8e8e4']],
  },
  monte: {
    label: 'Taman Lombardia',
    sky: { zen: '#2c68b8', mid: '#7fb0e2', hor: '#e3ebee', gnd: '#6d7a52' },
    fog: { color: 0xd3dde2, near: 380, far: 3900 },
    sun: { color: 0xffe9c4, intensity: 2.9, pos: [-380, 360, 260] },
    hemi: { sky: 0xdbe8ff, ground: 0x6b6a45, intensity: 0.75 },
    exposure: 1.02, cloud: 0.7,
    grass: { base: '#547f33', hue: [78, 108], sat: [32, 52], lit: [22, 40] },
    gravel: '#c4ae86',
    hills: { h: 0.58, s: 0.22, l: 0.5, amp: 1.9, peaks: 1, snow: 1 },
    trees: [{ type: 'broad', w: 0.5 }, { type: 'umbrella', w: 0.2 }, { type: 'cypress', w: 0.3 }],
    ads: [['VELOCE', '#c8262a'], ['AUREA', '#e8e8e4'], ['PIRANO', '#f2c230'], ['MOTORI', '#18407a'], ['CORSA', '#0b5d3b'], ['LUMINA', '#222'], ['BELLAVISTA', '#9c1f2e'], ['ARGENTO', '#8d949b']],
  },
  sakura: {
    label: 'Lereng sakura',
    sky: { zen: '#4a86c8', mid: '#9cc0e0', hor: '#e8ebe8', gnd: '#53704a' },
    fog: { color: 0xd8e1e3, near: 260, far: 2900 },
    sun: { color: 0xfff4e0, intensity: 2.5, pos: [260, 300, -380] },
    hemi: { sky: 0xe2eeff, ground: 0x5b7048, intensity: 0.85 },
    exposure: 1.0, cloud: 0.9,
    grass: { base: '#4f8a3a', hue: [90, 125], sat: [38, 58], lit: [24, 40] },
    gravel: '#a89c86',
    hills: { h: 0.4, s: 0.3, l: 0.2, amp: 2.4, peaks: 2, snow: 0 },
    trees: [{ type: 'blossom', w: 0.3 }, { type: 'cedar', w: 0.4 }, { type: 'broad', w: 0.3 }],
    ads: [['SAKURA OIL', '#c8262a'], ['KAZE', '#e8e8e4'], ['HANAMI', '#d95f8a'], ['TORA MOTORS', '#222'], ['MIZU', '#0d7f9a'], ['RYUU TYRES', '#18407a'], ['YAMABUKI', '#f2c230'], ['HIKARI', '#5a2a82']],
  },
};

// ---- v3: tema sirkuit baru (tema lama di atas tidak diubah) ----
THEMES.porto = {
  label: 'Pelabuhan Mediterania',
  sky: { zen: '#2f6fc2', mid: '#86b9e6', hor: '#e6eef0', gnd: '#8a8f86' },
  fog: { color: 0xd6e2e8, near: 420, far: 4200 },
  sun: { color: 0xffeccc, intensity: 3.0, pos: [-320, 400, 380] },
  hemi: { sky: 0xdbe9ff, ground: 0x8a8576, intensity: 0.85 },
  exposure: 1.03, cloud: 0.55,
  grass: { base: '#9a9588', hue: [28, 44], sat: [4, 11], lit: [40, 56] },
  gravel: '#74777c',
  hills: { h: 0.09, s: 0.16, l: 0.4, amp: 1.5, peaks: 1, snow: 0, hd: 1e9 },
  trees: [{ type: 'palm', w: 0.5 }, { type: 'cypress', w: 0.2 }, { type: 'umbrella', w: 0.3 }],
  city: { n: 170, h: [16, 52], ring: [30, 190], pal: ['#ead9b6', '#f3e8d0', '#d9b48a', '#e9c5a2', '#f5f0e4', '#cfa27a', '#e1d0a8', '#c9b79a'] },
  water: { color: '#1d7aa3', deep: '#0b4466' },
  ads: [['MARISA BANK', '#18407a'], ['AZZURRO', '#e8e8e4'], ['PORTO LUXE', '#c8262a'], ['CARAVELA', '#0d7f9a'], ['VELA MARINE', '#222'], ['DUCALE', '#f2c230'], ['SIRENA', '#5a2a82'], ['ORO', '#b8892b']],
};
THEMES.sahra = {
  label: 'Gurun senja',
  sky: { zen: '#33508c', mid: '#c78d6f', hor: '#f4c68e', gnd: '#a67c52' },
  fog: { color: 0xe3bd92, near: 450, far: 4600 },
  sun: { color: 0xffb472, intensity: 2.3, pos: [-560, 190, 320] },
  hemi: { sky: 0xffd9b4, ground: 0xb08452, intensity: 0.85 },
  exposure: 1.0, cloud: 0.45,
  grass: { base: '#c9a46a', hue: [30, 42], sat: [34, 56], lit: [50, 66] },
  gravel: '#dcbc8c',
  hills: { h: 0.075, s: 0.5, l: 0.36, amp: 1.25, peaks: 2, snow: 0, hd: 1e9 },
  trees: [{ type: 'scrub', w: 0.7 }, { type: 'acacia', w: 0.12 }, { type: 'palm', w: 0.18 }],
  ads: [['SAHRA OIL', '#c8262a'], ['DUNA', '#e8e8e4'], ['OASIS', '#0b5d3b'], ['RAMLA', '#f2c230'], ['NOOR', '#18407a'], ['FALCON', '#222'], ['SIRAJ', '#5a2a82'], ['MIRAGE', '#e87722']],
};

// ---- v4: tema dua sirkuit baru (tema lama di atas tidak diubah) ----
THEMES.wolds = {
  label: 'Lapangan terbang berawan',
  sky: { zen: '#7b8d9e', mid: '#a7b6c2', hor: '#d7dee2', gnd: '#7a8a62' },
  fog: { color: 0xc9d1d5, near: 320, far: 3300 },
  sun: { color: 0xfff3e0, intensity: 1.7, pos: [-250, 270, 310] },
  hemi: { sky: 0xdfe8f0, ground: 0x62753f, intensity: 1.05 },
  exposure: 1.04, cloud: 1.0,
  grass: { base: '#5a8a34', hue: [80, 108], sat: [38, 58], lit: [24, 42] },
  gravel: '#a3a095',
  hills: { h: 0.27, s: 0.22, l: 0.34, amp: 0.32, peaks: 0, snow: 0, hd: 1e9 },
  trees: [{ type: 'broad', w: 0.75 }, { type: 'cedar', w: 0.15 }, { type: 'cypress', w: 0.1 }],
  ads: [['WOLDS BANK', '#18407a'], ['UNION', '#c8262a'], ['HEATH ENERGY', '#0b5d3b'], ['CROWN', '#f2c230'], ['AIRFIELD', '#222'], ['ROOK TYRES', '#e8e8e4'], ['LIONHEART', '#5a2a82'], ['TEMPEST', '#0d7f9a']],
};
THEMES.neon = {
  label: 'Malam kota neon',
  night: true, stars: 1.0,
  sky: { zen: '#04061a', mid: '#1b1442', hor: '#6a2f6e', gnd: '#0a0a14' },
  fog: { color: 0x1d1536, near: 300, far: 3400 },
  sun: { color: 0xa9bcff, intensity: 1.0, pos: [-300, 420, 200] },
  hemi: { sky: 0x5460b4, ground: 0x2a2036, intensity: 1.0 },
  exposure: 1.3, cloud: 0.1,
  grass: { base: '#2f2b27', hue: [26, 36], sat: [8, 18], lit: [11, 20] },
  gravel: '#3f3b36',
  hills: { h: 0.72, s: 0.3, l: 0.07, amp: 0.9, peaks: 1, snow: 0, hd: 1e9 },
  trees: [{ type: 'palm', w: 0.5 }, { type: 'scrub', w: 0.5 }],
  city: { n: 260, h: [35, 130], ring: [40, 330], night: true, pal: ['#56688a', '#6a5388', '#3f7a8c', '#80566a', '#555b7a', '#33687f'] },
  ads: [['NEON', '#ff2d95'], ['ROYALE', '#7a2cff'], ['LUXOR', '#00b8d9'], ['JACKPOT', '#ffb300'], ['VEGA', '#e8e8e4'], ['SIN CITY', '#c8262a'], ['AURUM', '#b8892b'], ['PLAZA', '#18407a']],
};

// ---- v17: tema dua sirkuit baru (tema lama di atas tidak diubah) ----
THEMES.rimba = {
  label: 'Hutan tropis lembap',
  sky: { zen: '#2f6db4', mid: '#9cc3df', hor: '#e8f0ea', gnd: '#3f5a36' },
  fog: { color: 0xcfe0da, near: 260, far: 3000 },
  sun: { color: 0xfff0cf, intensity: 2.5, pos: [-300, 380, 240] },
  hemi: { sky: 0xd8ecff, ground: 0x3d5a2e, intensity: 0.92 },
  exposure: 1.0, cloud: 0.95,
  grass: { base: '#3f7a2a', hue: [92, 128], sat: [42, 64], lit: [20, 36] },
  gravel: '#a9835a',
  hills: { h: 0.34, s: 0.4, l: 0.2, amp: 1.5, peaks: 1, snow: 0, hd: 1e9 },
  trees: [{ type: 'palm', w: 0.5 }, { type: 'broad', w: 0.35 }, { type: 'scrub', w: 0.15 }],
  ads: [['RIMBA OIL', '#c8262a'], ['TIMAH', '#18407a'], ['SERI MOTORS', '#f2c230'], ['BUNGA RAYA', '#d95f8a'], ['LAUT BIRU', '#0d7f9a'], ['HARIMAU', '#e87722'], ['KENCANA', '#5a2a82'], ['PERMATA', '#0b5d3b']],
};
THEMES.kaspia = {
  label: 'Kota tua tepi laut',
  sky: { zen: '#2d69af', mid: '#8dbadf', hor: '#e9e6da', gnd: '#9a8f7a' },
  fog: { color: 0xdad9cf, near: 400, far: 4300 },
  sun: { color: 0xffeacb, intensity: 2.9, pos: [-420, 360, 300] },
  hemi: { sky: 0xdce9ff, ground: 0x9a8f78, intensity: 0.85 },
  exposure: 1.03, cloud: 0.5,
  grass: { base: '#a39a7e', hue: [38, 50], sat: [10, 22], lit: [42, 58] },
  gravel: '#b9ab8c',
  hills: { h: 0.09, s: 0.2, l: 0.42, amp: 1.2, peaks: 1, snow: 0, hd: 1e9 },
  trees: [{ type: 'cypress', w: 0.4 }, { type: 'palm', w: 0.3 }, { type: 'umbrella', w: 0.3 }],
  city: { n: 160, h: [14, 46], ring: [32, 200], pal: ['#e8dcc0', '#d8c7a0', '#efe5cf', '#cdbb94', '#f3ecda', '#c4ae86', '#ddd0b0', '#b9a483'] },
  water: { color: '#1d6f95', deep: '#0a3f60' },
  ads: [['KASPIA BANK', '#18407a'], ['ABSHERON', '#c8262a'], ['ODLAR', '#e87722'], ['NAFTA', '#222'], ['SHIRVAN', '#0b5d3b'], ['CASPIAN GAS', '#0d7f9a'], ['BAYRAQ', '#f2c230'], ['SAZ', '#5a2a82']],
};

// ---- v18: tema tiga sirkuit baru (tema lama di atas tidak diubah) ----
THEMES.alpen = {
  label: 'Padang rumput Alpen',
  sky: { zen: '#2b6ab6', mid: '#8fbce3', hor: '#e8eef0', gnd: '#6a7f4c' },
  fog: { color: 0xd0dde6, near: 380, far: 3800 },
  sun: { color: 0xffedcc, intensity: 2.8, pos: [-360, 380, 260] },
  hemi: { sky: 0xd9e8ff, ground: 0x5f7a40, intensity: 0.85 },
  exposure: 1.03, cloud: 0.75,
  grass: { base: '#4f8a2f', hue: [86, 118], sat: [38, 60], lit: [24, 40] },
  gravel: '#b8a888',
  hills: { h: 0.58, s: 0.24, l: 0.46, amp: 2.1, peaks: 1, snow: 1, hd: 1e9 },
  trees: [{ type: 'pine', w: 0.7 }, { type: 'cedar', w: 0.2 }, { type: 'scrub', w: 0.1 }],
  ads: [['ALPENKOGEL', '#c8262a'], ['STEIERMARK', '#0b5d3b'], ['GLETSCHER', '#18407a'], ['MURTAL', '#f2c230'], ['EDELWEISS', '#e8e8e4'], ['SENNER', '#8a5a2b'], ['ADLER', '#222'], ['KOGEL BANK', '#5a2a82']],
};
THEMES.duin = {
  label: 'Bukit pasir pantai Utara',
  sky: { zen: '#4a80bd', mid: '#a7c5dc', hor: '#e9ecea', gnd: '#b8ad86' },
  fog: { color: 0xdfe5e4, near: 320, far: 3400 },
  sun: { color: 0xfff1d6, intensity: 2.5, pos: [300, 340, -260] },
  hemi: { sky: 0xdde9f5, ground: 0xb5aa80, intensity: 0.95 },
  exposure: 1.0, cloud: 1.0,
  grass: { base: '#a89f62', hue: [46, 64], sat: [24, 42], lit: [36, 54] },
  gravel: '#d9cca2',
  hills: { h: 0.1, s: 0.18, l: 0.5, amp: 0.5, peaks: 0, snow: 0, hd: 1e9 },
  trees: [{ type: 'pine', w: 0.45 }, { type: 'scrub', w: 0.55 }],
  ads: [['DUINKUST', '#f26b1d'], ['TULPEN', '#d9308a'], ['KLOMP', '#f2c230'], ['NOORDZEE', '#18407a'], ['STROOM', '#0b5d3b'], ['VUURTOREN', '#c8262a'], ['WINDMOLEN', '#e8e8e4'], ['HAVEN', '#222']],
};
THEMES.ile = {
  label: 'Pulau taman tepi sungai',
  sky: { zen: '#2a6bbd', mid: '#8fbfe6', hor: '#e8eef1', gnd: '#5d7a4a' },
  fog: { color: 0xd4e0e8, near: 360, far: 3800 },
  sun: { color: 0xfff0d6, intensity: 2.8, pos: [-300, 400, 220] },
  hemi: { sky: 0xdcebff, ground: 0x587a3c, intensity: 0.88 },
  exposure: 1.02, cloud: 0.7,
  grass: { base: '#4a7d2e', hue: [88, 120], sat: [36, 58], lit: [22, 38] },
  gravel: '#aaa59a',
  hills: { h: 0.6, s: 0.2, l: 0.5, amp: 0.6, peaks: 0, snow: 0, hd: 1e9 },
  trees: [{ type: 'broad', w: 0.6 }, { type: 'pine', w: 0.25 }, { type: 'scrub', w: 0.15 }],
  city: { n: 90, h: [30, 120], ring: [330, 900], pal: ['#8fa1b3', '#a9b4bf', '#7c8c9c', '#b8b2a6', '#9aa7b2', '#6f8091'] },
  water: { color: '#1b6a8f', deep: '#0b3a5a' },
  ads: [['ILE VERTE', '#c8262a'], ['LAURENTIDE', '#18407a'], ['BOREAL', '#0b5d3b'], ['SIROP', '#e87722'], ['CASTOR', '#8a5a2b'], ['FLEUVE', '#0d7f9a'], ['HABITAT', '#e8e8e4'], ['MONTROYAL', '#5a2a82']],
};

// ---- v19: tema dua sirkuit baru ----
THEMES.lonestar = {
  label: 'Padang Texas terik',
  sky: { zen: '#2f72bf', mid: '#a4c6e4', hor: '#f1e6cc', gnd: '#9a8a58' },
  fog: { color: 0xe6dcc4, near: 380, far: 3900 },
  sun: { color: 0xfff0d0, intensity: 3.0, pos: [-380, 380, 240] },
  hemi: { sky: 0xe0ecff, ground: 0x9a8a58, intensity: 0.9 },
  exposure: 1.05, cloud: 0.35,
  grass: { base: '#8a9a4a', hue: [58, 82], sat: [28, 46], lit: [28, 44] },
  gravel: '#c9a77a',
  hills: { h: 0.09, s: 0.3, l: 0.42, amp: 0.5, peaks: 0, snow: 0, hd: 1e9 },
  trees: [{ type: 'scrub', w: 0.6 }, { type: 'acacia', w: 0.25 }, { type: 'broad', w: 0.15 }],
  ads: [['LONE STAR', '#c8262a'], ['MESQUITE', '#e87722'], ['BLUEBONNET', '#18407a'], ['LONGHORN', '#8a5a2b'], ['PETRO TEX', '#222'], ['RODEO', '#f2c230'], ['ARMADILLO', '#0b5d3b'], ['ALAMO', '#e8e8e4']],
};
THEMES.magyar = {
  label: 'Bukit gandum musim panas',
  sky: { zen: '#2d6fc0', mid: '#98c2e6', hor: '#f0e8d4', gnd: '#8a8a52' },
  fog: { color: 0xe2e0cc, near: 340, far: 3600 },
  sun: { color: 0xfff0cc, intensity: 3.0, pos: [320, 380, 280] },
  hemi: { sky: 0xdcebff, ground: 0x8a8a4a, intensity: 0.9 },
  exposure: 1.05, cloud: 0.45,
  grass: { base: '#7f9a3a', hue: [56, 84], sat: [36, 56], lit: [28, 44] },
  gravel: '#b99a6a',
  hills: { h: 0.14, s: 0.28, l: 0.4, amp: 0.8, peaks: 0, snow: 0, hd: 1e9 },
  trees: [{ type: 'broad', w: 0.6 }, { type: 'cypress', w: 0.15 }, { type: 'scrub', w: 0.25 }],
  ads: [['MAGYAR', '#c8262a'], ['TOKAJ', '#f2c230'], ['DUNA', '#18407a'], ['PAPRIKA', '#e8501c'], ['BALATON', '#0d7f9a'], ['HEGY BANK', '#0b5d3b'], ['PUSZTA', '#8a5a2b'], ['GULYAS', '#5a2a82']],
};

// ---------- v21: tema tiga sirkuit baru ----------
THEMES.spa = { label: 'Hutan Ardennes berkabut', sky: { zen: '#566474', mid: '#8996a3', hor: '#c4ccd2', gnd: '#46573f' }, fog: { color: 0xaeb8bf, near: 140, far: 2200 }, sun: { color: 0xdfe6ee, intensity: 1.35, pos: [-300, 320, 200] }, hemi: { sky: 0xb4c2cf, ground: 0x46583e, intensity: 1.05 }, exposure: 0.98, cloud: 1, grass: { base: '#3a6a2c', hue: [96, 126], sat: [34, 52], lit: [19, 32] }, gravel: '#9a9488', hills: { h: 0.36, s: 0.2, l: 0.28, amp: 1.7, peaks: 1, snow: 0, hd: 1000000000 }, trees: [{ type: 'pine', w: 0.5 }, { type: 'cedar', w: 0.2 }, { type: 'broad', w: 0.22 }, { type: 'scrub', w: 0.08 }], ads: [['ARDENNES', '#c8262a'], ['EAU ROUGE', '#8a1c1c'], ['WALLONIE', '#f2c230'], ['STAVELOT', '#18407a'], ['MALMEDY', '#0b5d3b'], ['POUHON', '#e8e8e4'], ['FAGNES', '#222'], ['BELGA', '#5a2a82']] };
THEMES.interlagos = { label: 'Sore tropis São Paulo', water: { color: '#2f7d86', deep: '#123f48' }, sky: { zen: '#2f78c4', mid: '#80b7e6', hor: '#f4dcb0', gnd: '#6a8a4a' }, fog: { color: 0xe8d8b8, near: 420, far: 4200 }, sun: { color: 0xffe0a8, intensity: 3, pos: [-420, 300, 260] }, hemi: { sky: 0xcfe3f5, ground: 0x6a8a4c, intensity: 0.9 }, exposure: 1.05, cloud: 0.55, grass: { base: '#4a8f2c', hue: [88, 116], sat: [42, 62], lit: [26, 42] }, gravel: '#b79a78', hills: { h: 0.31, s: 0.35, l: 0.38, amp: 1.1, peaks: 0, snow: 0, hd: 1000000000 }, trees: [{ type: 'palm', w: 0.42 }, { type: 'broad', w: 0.28 }, { type: 'acacia', w: 0.18 }, { type: 'scrub', w: 0.12 }], city: { n: 150, h: [60, 200], ring: [700, 1500], pal: ['#9aa3ab', '#c7c0b2', '#8a949c', '#b4a894', '#a1a8a0', '#7f8b96'] }, ads: [['PAULISTA', '#14864a'], ['TUCANO', '#f2c230'], ['CAFEZAL', '#8a5a2b'], ['MORUMBI', '#18407a'], ['SANTOS', '#e8e8e4'], ['ARARA', '#c8262a'], ['SELVA', '#0b5d3b'], ['BRASIL', '#14a050']] };
THEMES.marina = { label: 'Malam teluk Marina Bay', water: { color: '#123a66', deep: '#041a33' }, night: true, stars: 1, sky: { zen: '#030818', mid: '#0f1c40', hor: '#2c4272', gnd: '#05070f' }, fog: { color: 0x101c36, near: 300, far: 3600 }, sun: { color: 0x9fb8ff, intensity: 0.9, pos: [-300, 420, 200] }, hemi: { sky: 0x4a5f9a, ground: 0x1a2236, intensity: 1 }, exposure: 1.35, cloud: 0.1, grass: { base: '#2b2f2a', hue: [60, 100], sat: [8, 18], lit: [10, 19] }, gravel: '#3f3b36', hills: { h: 0.62, s: 0.3, l: 0.07, amp: 0.4, peaks: 0, snow: 0, hd: 1000000000 }, trees: [{ type: 'palm', w: 0.5 }, { type: 'broad', w: 0.3 }, { type: 'scrub', w: 0.2 }], city: { n: 240, h: [70, 240], ring: [260, 1000], night: true, pal: ['#56688a', '#6a5388', '#3f7a8c', '#80566a', '#555b7a', '#33687f'] }, ads: [['MARINA', '#00b8d9'], ['MERLION', '#e8e8e4'], ['SINGA', '#c8262a'], ['ORCHID', '#7a2cff'], ['LION CITY', '#ffb300'], ['BAYFRONT', '#18407a'], ['RAFFLES', '#b8892b'], ['LAKSA', '#ff2d95']] };
