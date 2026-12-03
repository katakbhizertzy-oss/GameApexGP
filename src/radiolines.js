// APEX GP v131 — RADIO TIM gaya F1, BAHASA INGGRIS, 1:1 dengan mp3 di sound/radio/ (urutan kalimat = nomor file: start[0] -> start_01.mp3, start[1] -> start_02.mp3, dst). Satu pesan = satu info penting. Tanpa basa-basi.
// Dipilih acak lewat "kantong kocok" (shuffle-bag): satu kalimat tidak keluar lagi sebelum semua kalimat di kategorinya habis.
// Placeholder: {pos} posisi (di AWAL kalimat, diputar dari klip pos_NN lalu klip kalimat), {gap} selisih detik (selalu di AWAL: "{gap} detik di ..."). Keduanya sengaja di awal supaya mudah disambung dari klip audio.
// Teks yang dibawa sistem (pit, penalti, ban aus) juga sudah dibuat statis di strategy.js / racectl.js, jadi seluruh isi radio bisa direkam sebagai file audio (lihat daftar-suara-radio-v2.txt).
export const LINES = {
  start: ['Lights out, go!', 'Good start. Hold the inside line.', 'Go, go, go!'],
  rankUp: ['P{pos}. Brilliant!', 'P{pos}. Keep pushing.', "P{pos}. That's it. Hold it."],
  rankDown: ["P{pos}. Let's get it back.", 'P{pos}. Stay calm. Plenty of time.', "P{pos}. Fight back. Don't panic."],
  lap: ['P{pos}. Keep going.', 'P{pos}. Stay consistent.', 'P{pos}. Hold the rhythm.'],
  lapBest: ['Fastest lap! Brilliant.', 'Fastest lap. Keep it up.', 'Fastest lap. Keep pushing.'],
  lapBad: ['Lap deleted. Track limits.', 'Track limits. Lap time invalidated.', 'Invalid lap. Keep going.'],
  lastLap: ['Final lap. Give it everything!', 'Last lap. All in!', "One lap to go. Don't make a mistake."],
  hit: ['Are you okay? Check the car.', "We've been hit! Any damage?", "Copy, collision. Report the car's condition."],
  dmg: ["We've got damage. We'll check it.", 'Car is damaged. Keep monitoring it.', 'Damage detected. Be careful.'],
  racinginc: ['Racing incident. No penalty.', 'Racing incident. Keep going.'],
  tl: ['Track limits. Stay within the white lines.', 'Watch the track limits.', "You've gone wide. Be careful."],
  tyre1: ['Tyres are starting to wear. Manage them.', 'Grip is dropping. Look after the tyres.', 'Slight tyre wear. Be smooth through the fast corners.'],
  tyre2: ['Tyres are gone. Grip is poor.', 'Heavy tyre wear. Box if possible.', 'Tyres are finished. Be careful.'],
  fuel: ['Low fuel. Switch to fuel saving.', 'Fuel low. Lean mode, now.'],
  wing: ['Front wing damaged. Box, box.', 'Front wing broken. Box now.'],
  punct: ['Puncture! Box, box, now.', "Puncture! Box, don't continue."],
  behind: ['{gap} seconds. Behind you. Stay sharp.', '{gap} seconds. Behind you. Defend the inside.', '{gap} seconds. Behind you. Watch out.'],
  ahead: ['{gap} seconds. Ahead. Chase them down.', '{gap} seconds. Ahead. DRS, attack.', '{gap} seconds. Ahead. Push.'],
  finWin: ['P1! Victory! Absolutely brilliant!', 'We won! Great job, everyone!', 'P1! P1! Incredible!'],
  finPodium: ['P{pos}. Podium! Brilliant.', 'P{pos}. Podium finish. Great job.'],
  fin: ['P{pos}. Good job.', "P{pos}. That's the finish. Cooldown lap."],
  rainStart: ['Rain is starting. Be careful.', 'Light drizzle. Track is slippery.', 'Rain is falling. Consider the inters.'],
  rainHeavy: ['Heavy rain. We need the wets.', 'Standing water on track. Box for wets.', 'Very wet conditions. Wets, now.'],
  dry: ['Track is dry. Slicks are faster.', 'Track is dry now. Box for slicks.', 'Dry conditions. Pit for slicks.'],
  advrain: ['Radar: rain expected shortly.', 'Rain is coming. Get ready.'],
  yellow: ['Yellow flag. Lift off.', 'Yellow flag ahead. Be careful.', 'Yellow, yellow. Slow down.'],
  sc: ['Safety car, safety car!', 'Safety car deployed. Pit lane is open.', 'Safety car. Keep your distance.'],
  scin: ['Safety car in this lap. Prepare for restart.', 'Safety car is in. Get ready.'],
  advsc: ['Safety car. Cheap pit stop. Box if you want fresh tyres.', 'Safety car. Pit window is cheap.'],
  green: ['Green, green! Go!', 'Green flag. Push.', 'Track is clear. Full throttle.'],
  red: ['Red flag. Return to the pit lane.', 'Red flag. Box, box.'],
  redwait: ['Car stopped. Standing restart, free tyre choice.', 'Hold position. Think about tyre choice.'],
  restart: ['Restart! Hold your position.', 'Restart. Watch out for Turn One.'],
  scspd: ['Under safety car. Slow down!', 'Delta, delta. Slow down.'],
  svcdone: ['Service complete. Go!', 'All clear. Release. Limiter first.', 'Done. Go, go!'],
};
// Kalimat sistem (satu klip, tanpa kantong acak): kunci -> [teks, klip]
const CN = { soft: 'Soft', medium: 'Medium', hard: 'Hard', inter: 'Intermediate', wet: 'Wet' };
export const SYS = { 'adv-wear': ['Tyre wear detected. Pit window is open.', 'adv_wear'] };
for (const c of Object.keys(CN)) { SYS['pitcall_' + c] = [`Box, box. ${CN[c]} tyres.`, 'pitcall_' + c]; SYS['pitdone_' + c] = [`${CN[c]} tyres fitted. Limiter, go!`, 'pitdone_' + c]; }
// penalti: [detik][alasan] -> [teks, klip]
export const PEN = { 5: { tracklimit: ['Five-second penalty. Repeated track limits.', 'pen_5_tracklimit'], sc: ['Five-second penalty. Speeding under the safety car.', 'pen_5_sc'], tabrakan: ['Five-second penalty. Causing a collision.', 'pen_5_tabrakan'] }, 10: { tabrakan: ['Ten-second penalty. Causing a collision.', 'pen_10_tabrakan'] } };
// kategori yang diawali klip angka: pos_NN (posisi) atau gap_D (selisih < 1 dtk)
export const NUMPRE = { rankUp: 'pos', rankDown: 'pos', lap: 'pos', finPodium: 'pos', fin: 'pos', behind: 'gap', ahead: 'gap' };
export const PRE = [''];
export const POST = [''];
export const KEY_CAT = { green: 'green', yellow: 'yellow', sc: 'sc', scin: 'scin', red: 'red', redwait: 'redwait', restart: 'restart', racinginc: 'racinginc', scspd: 'scspd', tl: 'tl', dmg: 'dmg', dmgr: 'dmg',
  'adv-dry': 'dry', 'adv-rain': 'advrain', 'adv-fuel': 'fuel', svcdone: 'svcdone', 'adv-wing': 'wing', 'adv-punct': 'punct', 'adv-sc': 'advsc', 'adv-wxi': 'rainStart', 'adv-wxw': 'rainHeavy' };
export const WRAP_KEYS = new Set();
export const total = () => Object.values(LINES).reduce((a, v) => a + v.length, 0);
export const allLines = () => Object.values(LINES).flat();
const fill = (s, v = {}) => s.replace(/\{(\w+)\}/g, (m, k) => v[k] != null ? String(v[k]) : (k === 'track' ? 'this circuit' : k === 'left' ? 'a few' : m));
const nn = i => String(i + 1).padStart(2, '0');
export function createBag(rnd = Math.random) {
  const bags = {};
  const next = cat => { const src = LINES[cat]; if (!src || !src.length) return null; let b = bags[cat]; if (!b || !b.length) { b = bags[cat] = src.map((_, i) => i); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } if (b.length > 1 && bags['_last' + cat] === b[b.length - 1]) { const t = b[0]; b[0] = b[b.length - 1]; b[b.length - 1] = t; } } const i = b.pop(); bags['_last' + cat] = i; return i; };
  // pesan = { t: teks, c: [id klip kalimat] }
  const msg = (cat, vars = {}) => { const i = next(cat); if (i == null) return null; const c = []; const pre = NUMPRE[cat];
    if (pre === 'pos') { const p = +vars.pos; if (p >= 1 && p <= 22) c.push('pos_' + String(p).padStart(2, '0')); }
    else if (pre === 'gap') { const g = Math.max(0, Math.min(9, Math.round(parseFloat(vars.gap) * 10))); if (!isNaN(g)) c.push('gap_' + g); }
    c.push(cat + '_' + nn(i)); return { t: fill(LINES[cat][i], vars), c }; };
  return {
    msg,
    line(cat, vars) { const m = msg(cat, vars); return m ? m.t : null; },
    // ubah event simulasi jadi pesan: kalimat sistem (pit/ban aus), kategori acak, atau teks apa adanya tanpa suara
    vary(key, text, vars) { const y = SYS[key]; if (y) return { t: y[0], c: [y[1]] }; const cat = KEY_CAT[key]; if (cat) { const m = msg(cat, vars); if (m) return m; } return { t: text, c: [] }; },
    pen(secs, why) { const y = PEN[secs] && PEN[secs][why]; return y ? { t: y[0], c: [y[1]] } : { t: `${secs}-second penalty.`, c: [] }; },
    reset() { for (const k of Object.keys(bags)) delete bags[k]; },
  };
}
