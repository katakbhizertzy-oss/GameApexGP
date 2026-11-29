// APEX GP v33 — PUSTAKA RADIO TIM. Lebih dari 250 kalimat unik dalam ~40 kategori; dipilih acak lewat "kantong kocok" (shuffle-bag):
// satu kalimat tidak akan keluar lagi sebelum semua kalimat di kategorinya habis terpakai, jadi radio tidak terdengar berulang.
// Placeholder: {pos} posisi, {gap} selisih detik, {n} nomor lap, {time} waktu lap, {tyre} nama ban, {left} sisa lap, {name} nama lawan, {track} nama sirkuit.
// Kategori "data" (ada angka/ban dari simulasi) tetap membawa teks aslinya, hanya dibungkus pembuka/penutup acak (PRE/POST).
export const LINES = {
  // ---------- awal balapan ----------
  grid: [
    'Semua sistem hijau. Ambil napas dalam, kamu siap.', 'Ban sudah di suhu kerja. Tinggal start bagus.', 'Cek terakhir: diff, ERS, rem. Semua sesuai rencana.',
    'Ingat, tikungan pertama itu ramai. Aman dulu, serang kemudian.', 'Kondisi lintasan {track} bagus. Percaya pada mobilnya.', 'Kita punya mobil yang cukup cepat hari ini. Jangan buru-buru.',
    'Fokus ke lampu. Reaksi cepat, kopling bersih.', 'Semua tim mendukungmu dari garasi. Selamat balapan.' ],
  start: [
    'Lampu padam, ayo mulai!', 'Start bagus. Fokus di tikungan pertama.', 'Gas! Gas! Pertahankan jalur dalam.', 'Dapat start yang bersih. Jaga jarak dari mobil depan.',
    'Kita lepas dari grid. Jangan terbawa emosi di lap pertama.', 'Ban masih dingin, jangan langsung dipaksa.', 'Mulai tenang, kita punya {left} lap untuk bekerja.', 'Oke, balapan dimulai. Satu tikungan sekali.' ],
  // ---------- posisi ----------
  rankUp: [
    'Posisi {pos}. Bagus, terus dorong.', 'Naik ke posisi {pos}. Pertahankan.', 'Mantap! Sekarang posisi {pos}.', 'Bersih sekali itu. Kamu posisi {pos}.', 'P{pos}. Jangan lengah, dia akan membalas.',
    'Satu mobil terlewati. Kamu di posisi {pos}, lanjutkan.', 'Manuver bagus! Posisi {pos} sekarang.', 'Bagus, tutup pintu belakangmu. Kamu P{pos}.', 'Kerja hebat. Fokus ke mobil berikutnya.',
    'Mereka kehabisan ban, kamu mengejar. Posisi {pos}.', 'Itu yang kita mau. Posisi {pos}, jaga tempo.', 'Menyalip bersih, tidak ada kontak. P{pos}.', 'Naik lagi! Posisi {pos}. Teruskan seperti ini.', 'Luar biasa, posisi {pos}. Atur napas, jangan terburu.' ],
  rankDown: [
    'Turun ke posisi {pos}. Ambil kembali.', 'Kamu posisi {pos} sekarang. Mereka cepat di lurusan.', 'Dia lolos. Posisi {pos}. Tetap tenang, ban masih ada.', 'Kehilangan satu posisi, P{pos}. Cari celah di DRS.',
    'Tidak apa-apa, balapan masih panjang. Kamu P{pos}.', 'Dia menang di pengereman. Posisi {pos}, fokus ke lap bersih.', 'Posisi {pos}. Jangan balas dengan emosi, tunggu tikungan yang tepat.', 'Kita kalah tempo di sektor terakhir. P{pos}.',
    'Kamu P{pos}. Simpan ban untuk serangan nanti.', 'Mobil di belakang lebih cepat. Posisi {pos}, jangan melawan keras.', 'Terlewati. Sekarang P{pos}. Tetap di slipstream-nya.', 'Posisi {pos}. Kita punya strategi, tetap sabar.', 'Dia dapat DRS dan lewat. P{pos}, siapkan balasan.', 'Satu posisi hilang, P{pos}. Kerja di tikungan lambat.' ],
  // ---------- lap ----------
  lap: [
    'Lap {n}, {time}. Posisi {pos}.', 'Lap {n} selesai, {time}. Kamu P{pos}.', '{time} di lap {n}. Konsisten, posisi {pos}.', 'Waktu {time}. Posisi {pos}, tempo sudah benar.',
    'Lap {n}: {time}. Pertahankan ritme ini.', '{time}. P{pos}. Kita bisa sedikit lebih cepat di sektor dua.', 'Lap {n} bersih, {time}. Terus begitu.', 'Catatan {time}. Posisi {pos}, ban masih bagus.',
    'Lap {n}, waktu {time}. Jangan turun tempo.', 'Oke, {time}. Posisi {pos}. Fokus lap berikutnya.' ],
  lapBest: [
    'Lap {n} selesai, {time}. Lap tercepat kamu.', 'Lap terbaikmu! {time}. Mobil terasa bagus?', '{time}, itu rekor pribadi hari ini. Pertahankan.', 'Bagus sekali, {time} adalah lap tercepatmu sejauh ini.',
    'Ungu di sektor terakhir! {time}, lap tercepat kamu.', 'Ini dia tempo yang kita cari. {time}, terbaik hari ini.', 'Lap {n}: {time}. Pelan-pelan makin cepat, kerja bagus.', 'Terbaik pribadi, {time}. Teruskan.' ],
  lapBad: [
    'Lap dibatalkan, kamu keluar batas lintasan.', 'Keluar lintasan, lap ini tidak dihitung. Tetap di aspal.', 'Lap tidak valid, kamu melebar. Fokus lagi.', 'Batas lintasan! Lap ini dibatalkan, jangan ulangi.',
    'Empat roda di luar garis. Lap tidak sah.', 'Lap dibatalkan. Tarik napas, mulai lap baru yang bersih.', 'Itu terlalu lebar. Lap hangus, lanjut tenang.', 'Steward mencatat batas lintasan. Lap tidak dihitung.' ],
  lastLap: [
    'Lap terakhir. Habiskan semuanya.', 'Lap terakhir! Tidak ada yang perlu disimpan lagi.', 'Satu lap tersisa. Semua tenaga, semua ERS.', 'Last lap, last lap. Bawa mobilnya pulang.',
    'Sisa satu lap. Jangan buat kesalahan sekarang.', 'Lap penentuan. Gunakan semua yang ada.', 'Tinggal satu lap, ayo kita selesaikan dengan indah.', 'Lap terakhir, push, push, push!', 'Satu lap lagi dan semuanya selesai. Fokus.', 'Final lap. Percaya diri, mobil kuat.' ],
  // ---------- kontak / kerusakan ----------
  hit: [
    'Kamu baik-baik saja? Cek kerusakan.', 'Kontak! Laporkan kondisi mobil.', 'Kita merasakan benturan di sini. Kondisi mobil?', 'Itu keras. Cek setir dan keseimbangan.',
    'Ada kontak, tetap tenang. Mobil masih jalan?', 'Benturan terdeteksi di telemetri. Laporkan.', 'Waduh. Jaga jarak, kita periksa kerusakannya dari sini.', 'Kontak dengan mobil lain. Kita lihat dampaknya di sensor.', 'Hati-hati, jangan ulangi. Mobil masih utuh?', 'Oke, itu sentuhan. Terus maju, kami cek data.' ],
  dmg: [ 'Ada kerusakan di mobil, kami cek datanya.', 'Telemetri menunjukkan kerusakan aero. Pertimbangkan masuk pit.', 'Kami melihat penurunan downforce. Hati-hati di tikungan cepat.', 'Kerusakan terdeteksi. Kita pikirkan strategi baru.', 'Mobil terluka. Tetap tenang, kita atur ulang rencana.', 'Ada yang tidak beres di bodi. Kami pantau terus.' ],
  racinginc: [ 'Steward menilai itu insiden balapan. Tidak ada tindakan.', 'Kontaknya dinilai insiden balapan biasa. Lanjutkan.', 'Tidak ada penalti untuk kontak tadi. Fokus lagi.', 'Insiden balapan, tidak ada yang salah. Teruskan.', 'Steward sudah melihatnya, murni insiden balapan.', 'Aman, steward tidak mengambil tindakan. Gas lagi.' ],
  // ---------- ban / bensin ----------
  tyre1: [ 'Ban mulai aus. Kelola di tikungan cepat.', 'Kita lihat keausan naik. Kurangi sliding di tikungan lambat.', 'Ban sudah setengah jalan. Jaga suhu, jangan dikunci.', 'Grip mulai turun sedikit. Halus di setir.', 'Ban depan mulai bekerja keras. Lembut di pengereman.', 'Keausan di batas menengah. Sabar, jangan paksa.', 'Ban mulai terasa lelah? Kelola sampai jendela pit.', 'Data ban menunjukkan keausan bertambah. Pilih jalur yang bersih.' ],
  tyre2: [ 'Ban sangat aus. Hati-hati, grip menurun.', 'Ban sudah di ujung. Satu kesalahan saja bisa spin.', 'Keausan kritis. Pit sekarang atau terima kehilangan waktu.', 'Grip anjlok. Jangan menyerang di tikungan, fokus bertahan.', 'Ban hampir habis. Perhatikan tebing keausan.', 'Kita kehilangan tempo karena ban. Pit kalau bisa.', 'Ban sangat habis, hati-hati di rem.', 'Dia akan menyalipmu kalau ban begini. Pertimbangkan masuk pit.' ],
  fuel: [ 'Bahan bakar menipis. Hemat tenaga, ganti ke mode hemat.', 'Bensin tipis untuk sisa lap. Pindah ke mode mesin hemat.', 'Kita kekurangan bahan bakar. Angkat gas lebih awal sebelum rem.', 'Konsumsi tinggi. Mode hemat sekarang, atau kita tidak sampai finis.', 'Sisa bensin kritis. Lift and coast di lurusan.', 'Pantau bahan bakar, tinggal sedikit. Gunakan mode hemat.' ],
  // ---------- jarak lawan ----------
  behind: [ 'Mobil di belakang {gap} detik. Jaga posisi.', 'Dia {gap} detik di belakangmu. Tutup jalur dalam.', 'Ada tekanan dari belakang, {gap} detik. Jangan buat kesalahan.', 'Lawan menempel, {gap} detik. Pertahankan garis.', 'Dia semakin dekat, {gap} detik. Siapkan pertahanan.', 'Jarak {gap} detik di spion. Atur pengereman.', 'Mobil belakang bisa memakai DRS sebentar lagi, {gap} detik.', 'Perhatikan spion, dia {gap} detik di belakang.', 'Dia mengejar cepat, {gap} detik. Tutup celah.', 'Selisih tinggal {gap} detik dengan mobil di belakang. Waspada.' ],
  ahead: [ 'Dia {gap} detik di depan. Serang di DRS.', 'Mobil di depan {gap} detik. Kamu lebih cepat, kejar.', 'Jarak {gap} detik, kamu bisa mengambilnya di lurusan.', 'Targetmu {gap} detik di depan. Siapkan serangan.', 'Dia mulai melambat, {gap} detik. Dorong lebih keras.', 'Selisih {gap} detik ke depan, ban kita lebih segar.', 'Dekati dia, {gap} detik. Gunakan slipstream.', 'Mangsa di depan, {gap} detik. Atur ERS untuk serangan.', 'Kita menutup jarak, {gap} detik. Terus tekan.', '{gap} detik dari mobil di depan. Tunggu momen yang pas.' ],
  // ---------- finis ----------
  finWin: [ 'Juara satu! Luar biasa, kerja bagus semuanya!', 'Kita menang! Kemenangan sempurna, terima kasih!', 'P1! Kamu menang! Seluruh tim berteriak di garasi!', 'Juara! Itu balapan yang indah, selamat!', 'Menang! Kamu hebat, bawa mobilnya pulang pelan-pelan.', 'Satu, satu, satu! Kemenangan yang layak!', 'Kita berhasil! Juara, selamat dari seluruh tim!', 'Finis pertama! Nikmati momen ini, kamu pantas.' ],
  finPodium: [ 'Podium! Posisi {pos}, kerja luar biasa.', 'Selesai di posisi {pos}. Podium yang layak, selamat!', 'Kamu naik podium, P{pos}! Bagus sekali.', 'P{pos}, podium! Seluruh tim bangga padamu.', 'Podium di balapan ini, posisi {pos}. Mantap!', 'Kita di tiga besar, P{pos}. Terima kasih atas kerja kerasnya.', 'Posisi {pos}, podium! Kembali ke parc ferme.', 'Hebat, podium! P{pos} adalah hasil yang kuat.' ],
  fin: [ 'Selesai di posisi {pos}. Kerja bagus.', 'Bendera finis, P{pos}. Terima kasih, kita belajar banyak hari ini.', 'Kamu finis P{pos}. Poin penting untuk tim.', 'P{pos}. Bukan hasil terbaik, tapi bawa mobil kembali dengan selamat.', 'Selesai balapan, posisi {pos}. Kita evaluasi bersama nanti.', 'Posisi {pos}. Kamu sudah berjuang, istirahatlah.', 'Finis di P{pos}. Hari berikutnya kita lebih baik.', 'Balapan selesai, P{pos}. Tarik napas, kerja bagus.' ],
  // ---------- cuaca ----------
  rainStart: [ 'Hujan mulai turun di sektor tiga. Hati-hati.', 'Tetes pertama di visor. Pertimbangkan ban Inter.', 'Radar menunjukkan hujan lebat sebentar lagi.', 'Lintasan mulai basah. Kurangi kecepatan masuk tikungan.', 'Hujan datang. Jangan terlalu keras di kerb.', 'Kami melihat awan gelap mendekat. Siap-siap ganti ban.', 'Hujan di sektor satu. Garis kering makin sempit.', 'Cuaca berubah, grip mulai hilang.' ],
  rainHeavy: [ 'Lintasan sangat basah. Kita butuh ban Wet.', 'Hujan deras, aquaplaning di lurusan. Hati-hati.', 'Genangan di tikungan tiga. Hindari garis balap.', 'Pandangan buruk. Ikuti mobil di depan dengan jarak aman.', 'Kondisi ekstrem. Pelan-pelan, cukup bawa mobil pulang.', 'Visibilitas minim, jaga jarak dan setir halus.' ],
  dry: [ 'Lintasan mulai mengering. Ban slick akan lebih cepat.', 'Garis kering semakin lebar. Pertimbangkan pit untuk slick.', 'Hujan reda. Ban basah akan cepat habis di aspal kering.', 'Jalur balap sudah kering. Pit lap ini kalau mau ganti.', 'Aspal mengering cepat. Siapkan slick.', 'Matahari keluar, lintasan hampir kering.' ],
  advrain: [ 'Radar menunjukkan hujan dalam beberapa menit. Bersiap.', 'Awan hujan sekitar dua menit lagi. Pikirkan ban.', 'Hujan akan segera datang dari barat. Tetap fleksibel.', 'Perkiraan hujan dalam beberapa lap. Siapkan rencana B.', 'Peringatan cuaca: hujan akan mendekat ke sirkuit.', 'Kita lihat hujan di radar. Tinggal tunggu waktunya.' ],
  // ---------- bendera / safety car ----------
  yellow: [ 'Bendera kuning di sektor. Angkat gas.', 'Kuning! Ada mobil berhenti di depan, hati-hati.', 'Bendera kuning, dilarang menyalip. Perhatikan marshal.', 'Sektor kuning. Kurangi kecepatan, ada bahaya di lintasan.', 'Ada bendera kuning. Siap menghindar kapan saja.', 'Hati-hati, kuning ganda. Pelan-pelan lewat.' ],
  sc: [ 'Safety car! Safety car! Pit lane terbuka.', 'SC keluar. Jaga jarak dan kurangi kecepatan.', 'Safety car dikerahkan. Pertimbangkan pit murah.', 'Ada insiden. Safety car, tahan posisi.', 'Safety car di lintasan. Hemat ban dan bensin.', 'SC, SC! Tidak ada yang boleh menyalip sekarang.' ],
  scin: [ 'Safety car masuk pit lane lap ini. Bersiap restart.', 'SC akan masuk pit. Waspada restart, jangan tertinggal.', 'Safety car akan minggir. Siapkan ban dan tenaga.', 'Restart segera, jaga jarak lalu gas di lampu hijau.', 'SC masuk akhir lap ini. Saat hijau, serang!' ],
  green: [ 'Hijau! Hijau! Gas penuh.', 'Balapan kembali. Fokus dan serang.', 'Bendera hijau, semua boleh menyalip lagi.', 'Lampu hijau. Siap-siap di DRS.', 'Kembali ke tempo balapan. Jangan terlena.' ],
  red: [ 'Bendera merah. Semua mobil kembali ke pit lane.', 'Merah! Balapan dihentikan. Pelan-pelan ke pit lane.', 'Balapan dihentikan. Kita punya waktu menyiapkan ban baru.', 'Bendera merah, jaga jarak dan tetap di jalur.' ],
  redwait: [ 'Mobil berhenti. Restart standing, ban gratis, pikirkan kompon.', 'Kita menunggu di grid. Periksa ban dan diferensial.', 'Sebentar lagi restart standing. Fokus pada lampu.', 'Ban baru dipasang. Siapkan start yang bagus.' ],
  restart: [ 'Restart! Jaga posisi di tikungan pertama.', 'Lampu padam lagi. Mulai lagi dari nol.', 'Start ulang, semua orang agresif. Hati-hati.', 'Restart standing. Ban baru, ayo manfaatkan.' ],
  scspd: [ 'Kamu terlalu cepat di bawah safety car. Turunkan kecepatan.', 'Pelan di bawah SC, atau steward akan menghukum.', 'Delta terlalu rendah. Kembali ke batas kecepatan SC.', 'Kecepatanmu kelewatan untuk safety car. Kurangi.' ],
  // ---------- pit ----------
  pitcall: [ 'Box, box. Masuk pit lap ini.', 'Box box, kita ganti ban sekarang.', 'Masuk pit! Siapkan limiter pit lane.', 'Pit sekarang. Tim sudah siap menunggu.', 'Box, box, box. Garasi menunggumu.', 'Tim memanggil masuk. Ambil jalur pit dengan hati-hati.' ],
  pitdone: [ 'Ban terpasang. Batas kecepatan pit lane, lalu gas.', 'Servis selesai. Lepas limiter dan lanjutkan.', 'Kamu keluar. Jaga kecepatan di pit lane, lalu gas penuh.', 'Pit stop bagus. Hati-hati dengan mobil di lintasan.', 'Dah! Ban baru, bensin baru. Kerja bagus.' ],
  svcdone: [ 'Servis selesai. Gas!', 'Kru bekerja cepat. Ban baru, keluar sekarang!', 'Selesai! Lepas limiter, hati-hati lalu lintas.', 'Mobil dilepas, kembali ke balapan.' ],
  pitSlow: [ 'Kru kesulitan di roda belakang, kita kehilangan beberapa detik.', 'Baut macet. Pit stop lebih lama dari rencana.', 'Maaf, ada masalah dengan roda. Terus tenang.' ],
  // ---------- hukuman ----------
  pen: [ 'Steward menambahkan waktu hukuman. Kita jelaskan nanti.', 'Penalti diberikan. Fokus, kita bisa mengejarnya di lintasan.', 'Ada hukuman waktu. Jangan menambah masalah.', 'Kita ditambah waktu oleh steward. Teruskan dengan bersih.', 'Penalti. Jangan marah, bereskan di balapan.' ],
  tl: [ 'Peringatan batas lintasan. Tetap di dalam garis putih.', 'Hati-hati, batas lintasan sudah dicatat steward.', 'Itu pelanggaran batas lintasan. Kurangi pelebaran.', 'Steward mengawasi batas lintasan. Jangan melebar lagi.' ],
  // ---------- teknis ----------
  drs: [ 'DRS tersedia di lurusan berikutnya. Siapkan serangan.', 'Zona DRS terbuka. Gunakan dengan bijak.', 'Kamu bisa membuka DRS sebentar lagi. Dekati lebih rapat.', 'Perhatikan ERS sebelum zona DRS, simpan baterai.', 'DRS aktif, manfaatkan sebelum tikungan.', 'Gunakan DRS sebagai senjata. Dia tidak punya pertahanan di sana.' ],
  ers: [ 'Baterai ERS terisi baik. Gunakan untuk menyerang.', 'ERS rendah. Simpan untuk lurusan panjang.', 'Perhatikan ERS, jangan habiskan sebelum DRS.', 'Pakai mode ERS agresif hanya di lurusan.', 'Baterai hampir kosong. Ganti mode energi.', 'Atur ERS, simpan sedikit untuk lap terakhir.' ],
  engine: [ 'Mesin sehat, suhu normal.', 'Suhu air tinggi. Kurangi menempel di mobil depan.', 'Rem mulai panas. Beri waktu pendinginan di lurusan.', 'Suhu oli sedikit naik. Kami awasi.', 'Semua suhu aman. Bisa dorong lebih keras.', 'Tekanan ban seimbang, kondisi bagus.' ],
  fastestOther: [ 'Lap tercepat sudah diambil lawan. Kita masih bisa mengejarnya.', 'Seseorang mencetak lap tercepat. Bukan masalah, tetap fokus pada posisi.', 'Lap tercepat sekarang di tangan mobil lain. Jangan terpancing.', 'Mereka mengambil lap ungu. Waktu kita tidak jauh.' ],
  // ---------- motivasi (acak, sesekali) ----------
  pace: [
    'Tempo bagus, teruskan.', 'Kita di jalur yang benar. Tetap konsisten.', 'Bagus. Jangan berubah, ini kecepatan yang kita mau.', 'Kamu cepat di sektor satu. Pertahankan.', 'Tinggal sedikit lagi. Terus fokus.', 'Percaya pada mobilnya, dia akan memberi kamu hasil.',
    'Jangan kehilangan konsentrasi. Satu lap sekali.', 'Atur napas, kamu bekerja dengan baik.', 'Garis balapmu bersih. Teruskan.', 'Kita hampir di tempo ideal. Sedikit lagi.', 'Pengereman bagus di tikungan terakhir.',
    'Mobilnya terasa bagus? Lanjutkan seperti ini.', 'Bayangkan lap pole. Kamu bisa.', 'Jangan memikirkan hasil, pikirkan tikungan berikutnya.', 'Semua tim mengawasi telemetri. Kamu berbuat benar.', 'Kamu mengendalikan balapan ini. Jangan terburu-buru.' ],
  track: [
    'Di {track}, pengereman dan traksi keluar tikungan adalah kunci.', 'Perhatikan angin di lurusan {track}, kecepatan puncak bisa berubah.', 'Aspal {track} menggigit di sektor dua. Manfaatkan.',
    'Kerb di {track} bisa mengganggu keseimbangan, jangan terlalu dalam.', 'Titik pengereman di {track} bergeser kalau ban panas. Awasi.', 'Sektor terakhir {track} menentukan. Keluar tikungan dengan rapi.' ],
};
// kategori data: teks asli dari simulasi (ban, persen, detik) dipertahankan; hanya dibungkus pembuka/penutup acak
export const PRE = ['Oke, ', 'Copy, ', 'Dengar, ', 'Perhatian: ', 'Informasi: ', 'Pesan dari kami: ', 'Radio check, ', 'Dengar baik-baik: ', 'Dari pit wall: ', 'Singkat saja: ', 'Update: ', 'Heads up, '];
export const POST = [' Kami awasi dari sini.', ' Terima kasih.', ' Jaga fokus.', ' Konfirmasi kalau kamu dengar.', ' Kami percaya padamu.', ' Tetap tenang.', ' Jangan terburu-buru.', ' Ayo, kita bisa.', ' Roger?', ' Pilihan di tanganmu.'];
// kunci event simulasi -> kategori
export const KEY_CAT = { green: 'green', yellow: 'yellow', sc: 'sc', scin: 'scin', red: 'red', redwait: 'redwait', restart: 'restart', racinginc: 'racinginc', scspd: 'scspd', tl: 'tl', dmg: 'dmg', dmgr: 'dmg',
  'adv-dry': 'dry', 'adv-rain': 'advrain', 'adv-fuel': 'fuel', pitcall: 'pitcall', pitdone: 'pitdone', svcdone: 'svcdone', pen: 'pen' };
// event yang membawa data penting -> bungkus saja (jangan ganti isi): ban, persen aus, detik penalti
export const WRAP_KEYS = new Set(['tl1', 'tl2', 'adv-wear', 'adv-wx', 'adv-sc', 'adv-wing', 'adv-punct', 'pen', 'pitcall', 'pitdone']);
// kunci yang boleh diganti total walau teks asli membawa info ringan (tidak ada angka penting)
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
