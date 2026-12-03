// APEX GP v130 — RADIO TIM MINIMALIS gaya F1: singkat, langsung ke inti, bahasa santai (bukan baku). Satu pesan = satu info penting. Tanpa basa-basi.
// Dipilih acak lewat "kantong kocok" (shuffle-bag): satu kalimat tidak keluar lagi sebelum semua kalimat di kategorinya habis.
// Placeholder (hanya 2): {pos} posisi (selalu di AWAL kalimat: "P{pos}. ..."), {gap} selisih detik (selalu di AWAL: "{gap} detik di ..."). Keduanya sengaja di awal supaya mudah disambung dari klip audio.
// Teks yang dibawa sistem (pit, penalti, ban aus) juga sudah dibuat statis di strategy.js / racectl.js, jadi seluruh isi radio bisa direkam sebagai file audio (lihat daftar-suara-radio-v2.txt).
export const LINES = {
  // ---------- balapan mulai ----------
  start: ['Lampu mati, gas!', 'Start bagus. Jaga jalur dalam.', 'Gas, gas, gas!'],
  // ---------- posisi & lap ----------
  rankUp: ['P{pos}. Mantap!', 'P{pos}. Terus push.', 'P{pos}. Dapet, jaga.'],
  rankDown: ['P{pos}. Ambil lagi.', 'P{pos}. Tenang, masih panjang.', 'P{pos}. Balas, jangan panik.'],
  lap: ['P{pos}. Lanjut.', 'P{pos}. Konsisten.', 'P{pos}. Jaga ritme.'],
  lapBest: ['Lap tercepat! Mantap.', 'Fastest lap. Terus gitu.', 'Lap tercepat. Push terus.'],
  lapBad: ['Lap dihapus. Keluar batas.', 'Track limit. Lap nggak dihitung.', 'Lap invalid. Lanjut.'],
  lastLap: ['Lap terakhir. Habisin semua!', 'Last lap. All in!', 'Satu lap lagi. Jangan salah.'],
  // ---------- insiden & mobil ----------
  hit: ['Lo oke? Cek mobil.', 'Kena! Ada damage?', 'Copy, tabrakan. Kabarin kondisi.'],
  dmg: ['Ada damage. Kita cek.', 'Mobil rusak. Pantau terus.', 'Damage masuk. Hati-hati.'],
  racinginc: ['Racing incident. Nggak ada penalti.', 'Racing incident. Lanjut.'],
  tl: ['Track limit. Tetap di garis putih.', 'Awas track limit.', 'Keluar batas. Hati-hati.'],
  tyre1: ['Ban mulai turun. Kelola.', 'Grip berkurang. Jaga ban.', 'Ban aus dikit. Halus di tikungan cepat.'],
  tyre2: ['Ban habis. Grip jelek.', 'Ban parah. Box kalau bisa.', 'Ban mati. Hati-hati.'],
  fuel: ['Bensin tipis. Mode hemat.', 'Fuel low. Lean mode, sekarang.'],
  wing: ['Sayap depan rusak. Box, box.', 'Wing patah. Box sekarang.'],
  punct: ['Ban bocor! Box, box, sekarang.', 'Puncture! Box, jangan lanjut.'],
  // ---------- lawan ----------
  behind: ['{gap} detik di belakang. Jaga.', '{gap} detik di belakang. Tutup pintu.', '{gap} detik di belakang. Awas.'],
  ahead: ['{gap} detik di depan. Kejar.', '{gap} detik di depan. DRS, serang.', '{gap} detik di depan. Push.'],
  // ---------- finish ----------
  finWin: ['P1! Juara! Mantap banget!', 'Menang! Kerja bagus semua!', 'Satu! Satu! Luar biasa!'],
  finPodium: ['P{pos}! Podium! Mantap.', 'P{pos}. Podium, kerja bagus.'],
  fin: ['P{pos}. Kerja bagus.', 'P{pos}. Selesai, cooldown lap.'],
  // ---------- cuaca ----------
  rainStart: ['Mulai hujan. Hati-hati.', 'Gerimis. Lintasan licin.', 'Hujan turun. Pikir ban Inter.'],
  rainHeavy: ['Hujan deras. Butuh Wet.', 'Lintasan banjir. Box, ganti Wet.', 'Basah banget. Wet, sekarang.'],
  dry: ['Lintasan kering. Slick lebih cepat.', 'Udah kering. Box, ganti slick.', 'Kering. Pit buat slick.'],
  advrain: ['Radar: hujan sebentar lagi.', 'Hujan dateng. Siap-siap.'],
  // ---------- bendera & safety car ----------
  yellow: ['Yellow flag. Lepas gas.', 'Kuning di depan. Hati-hati.', 'Yellow, yellow. Pelan.'],
  sc: ['Safety car, safety car!', 'SC keluar. Pit terbuka.', 'Safety car. Jaga jarak.'],
  scin: ['SC masuk pit lap ini. Siap restart.', 'SC masuk. Bersiap.'],
  advsc: ['SC. Pit murah, box kalau mau ganti ban.', 'Safety car. Window pit murah.'],
  green: ['Hijau, hijau! Gas!', 'Green flag. Push.', 'Lintasan bersih. Gas penuh.'],
  red: ['Red flag. Balik ke pit lane.', 'Bendera merah. Masuk pit.'],
  redwait: ['Mobil berhenti. Restart standing, ban bebas.', 'Tunggu. Pikir kompon ban.'],
  restart: ['Restart! Jaga posisi.', 'Restart. Tikungan satu hati-hati.'],
  scspd: ['Di bawah SC. Pelan!', 'Delta, delta. Lambatin.'],
  // ---------- pit ----------
  svcdone: ['Servis kelar. Gas!', 'Oke, lepas. Limiter dulu.', 'Kelar. Gas, gas!'],
};
// WRAP dinonaktifkan: tidak ada lagi pembuka/penutup basa-basi. Teks sistem dipakai apa adanya (sudah singkat & statis).
export const PRE = [''];
export const POST = [''];
// kunci event simulasi -> kategori (teks sistem diganti kalimat dari kategori)
export const KEY_CAT = { green: 'green', yellow: 'yellow', sc: 'sc', scin: 'scin', red: 'red', redwait: 'redwait', restart: 'restart', racinginc: 'racinginc', scspd: 'scspd', tl: 'tl', dmg: 'dmg', dmgr: 'dmg',
  'adv-dry': 'dry', 'adv-rain': 'advrain', 'adv-fuel': 'fuel', svcdone: 'svcdone', 'adv-wing': 'wing', 'adv-punct': 'punct', 'adv-sc': 'advsc', 'adv-wxi': 'rainStart', 'adv-wxw': 'rainHeavy' };
export const WRAP_KEYS = new Set();
export const total = () => Object.values(LINES).reduce((a, v) => a + v.length, 0);
export const allLines = () => Object.values(LINES).flat();
const fill = (s, v = {}) => s.replace(/\{(\w+)\}/g, (m, k) => v[k] != null ? String(v[k]) : (k === 'track' ? 'sirkuit ini' : k === 'left' ? 'beberapa' : m));
export function createBag(rnd = Math.random) {
  const bags = {};
  const next = cat => { const src = LINES[cat]; if (!src || !src.length) return null; let b = bags[cat]; if (!b || !b.length) { b = bags[cat] = src.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } if (b.length > 1 && bags['_last' + cat] === b[b.length - 1]) { const t = b[0]; b[0] = b[b.length - 1]; b[b.length - 1] = t; } } const s = b.pop(); bags['_last' + cat] = s; return s; };
  return {
    line(cat, vars) { const s = next(cat); return s == null ? null : fill(s, vars); },
    // ubah teks event simulasi jadi variasi: kategori penuh bila tersedia, bungkus bila membawa data
    vary(key, text, vars) { if (WRAP_KEYS.has(key)) { const r = rnd(); return (r < 0.55 ? PRE[Math.floor(rnd() * PRE.length)] : '') + (r < 0.55 ? text.charAt(0).toLowerCase() + text.slice(1) : text) + (rnd() < 0.5 ? POST[Math.floor(rnd() * POST.length)] : ''); }
      const cat = KEY_CAT[key]; if (cat) { const s = this.line(cat, vars); if (s) return s; } return text; },
    reset() { for (const k of Object.keys(bags)) delete bags[k]; },
  };
}
