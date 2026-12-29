# APEX GP — +165 pembalap baru (`?v=200`)

- 162 file GLB asli (lossless .glb.gz, folder `drv2/` di dataset Hugging Face), 165 pembalap (file DJ berisi 4 tokoh).
- Dirakit di game: `src/drivers2*.js` (8 pose menu/podium, driver kokpit berlengan IK). Ada kotak cari di layar pembalap.
- Lawan AI hanya memakai model ringan (bawaan + 69 baru). Semua bisa dipilih pemain.
- Upload model: `sh upload-driver.sh` (part zip di folder Download).
- Diuji di Node dan renderer sendiri; belum di browser/HP sungguhan.

---

# APEX GP v45 — suara mesin dihaluskan + 15 bank berlabel (V10 / V8 / V6 hybrid) (`?v=101`)

Fokus update ini **hanya suara mesin** (patah-patah / "sendat-sendat"). Mobil, model, fisika tidak diubah.

**Penyebab patah-patah yang ditemukan dan diperbaiki**
1. **Bug pitch meluncur**: lane yang sedang diam (mis. lane lepas-gas saat gas penuh) tidak memperbarui pitch-nya, jadi saat aktif lagi nadanya "meluncur" dari nilai basi selama ~100 ms. Sekarang pitch dan gain semua lane selalu diperbarui.
2. **rpm dan gas mentah dipakai langsung**: derau rpm sim membuat nada bergetar; gas naik-turun membuat timbre berkedip antara dua rekaman. Sekarang rpm dihaluskan (tau 45 ms), gas dihaluskan (tau 100 ms), konstanta waktu gain/pitch lebih panjang (60/40 ms), dan peralihan di ujung layer pakai smoothstep. Lonjakan nada antar frame turun 2-3x (0,46 -> 0,16 sampai 0,56 -> 0,31 %) pada lintasan rpm/gas berderau.
3. **Denyut (beating) antar lane**: gas dan lepas-gas berasal dari rekaman berbeda dengan label nada meleset 0,1-0,3%, sehingga harmonik atas berdenyut saat keduanya aktif. Label nada tiap loop kini dihitung ulang dengan fit puncak harmonik (presisi < 0,03%), dan peralihan gas/lepas-gas dipersempit (gas 0,08-0,40) sehingga dua rekaman jarang aktif bersamaan.
4. **Loop pendek (0,55 dtk) dengan sambungan sempit**: sekarang loop 0,7-1,8 dtk dengan crossfade koheren (selaras siklus) 0,25 dtk; loop yang goyangan nadanya > 0,4% atau amplitudonya kasar (> 0,16) dibuang otomatis.
5. **Kedip limiter 22 Hz dihapus** (terdengar seperti patah-patah di rpm tertinggi); potong pengapian ganti gigi diperlembut (turun 40%, bukan 70%, pulih 60 ms); blip downshift lebih halus.
6. **Suara lawan**: pergantian mobil yang dipegang tiap suara kini lewat `reset()` (sumber lama memudar, tanpa lompatan gain/pitch), bukan snap.

**Bank baru dari rekaman berlabel lo (15 bank, total 7.8 MB dengan bank lama)**
- V10: `v10_ra` (Alonso Renault V10), `v10_a05` (Alonso 2005), `v10_a04` (Alonso 2004), `v10_msc` (Schumacher), `v10_sen` (Senna 1990).
- V8: `v8_lew` (Lewis), `v8_vet` (Vettel 2010), `v8_bar` (Barrichello 2009), `v8_ham` (Hamilton W04).
- V6 hybrid: `h6_era` (v6 era hybrid), `h6_v18` (Verstappen 2018), `h6_lan` (Lando 2025), `h6_lec` (Leclerc 2025), `h6_rus` (Russell 2025), `h6_max` (Verstappen Monza 2025).
- **Jenis mesin sama dengan bank = nada asli rekaman** (tanpa pitch-shift): tiap bank punya `fref` (nada tengah) dan `bankK` (ev*sc jenis mesinnya); `f = fref * (rpm/9900) * (ev*sc*trim mobil / bankK)`. V12/flat-12 (F412, MP4/6, 312T, BT46B) dan mobil 1970-an memakai bank V10/V8 yang di-pitch; BT52 dan Tyrrell 015 (turbo 1980-an) memakai bank hybrid yang di-pitch.
- **Pemetaan**: V10 -> bank V10 (mobil 90-an memakai rekaman yang masuk akal: FW14 dan FW19 Renault V10, MP4/6 Honda V10 Senna, F412 dan F310 Ferrari, MP4/12 dan MP4/13 rekaman Alonso 2005; sisanya acak dalam kelompok V10); V8 -> bank V8; hybrid 2014-2021 -> `h6_era`/`h6_v18`; hybrid 2022+ -> rekaman 2025. Pemilihan rekaman dalam kelompok bersifat pilihan (judul berkas tidak selalu cocok dengan mobilnya).
- Bank v43 (a..l, rekaman tanpa label) tetap ada di `sound/` sebagai **cadangan** (tidak dipakai).

**Pengujian**: `tests/v43-sound-test.mjs` (diperluas, 2.972 pemeriksaan, AudioContext tiruan): 15 bank berlabel valid, pemetaan jenis mesin, lonjakan nada antar frame < 1,2% saat sapuan rpm, derau rpm ±60 diredam (< 0,35%), gas 0->1 mendadak tidak melompat, peralihan gas/lepas-gas, downshift, limiter tidak berkedip, reset suara lawan, mute, cadangan, dan regangan pitch tiap mobil di rpm 7.000-14.000 (terburuk 1,67x). Kehalusan diukur offline dengan `tools/v45/smooth.py` (lama vs baru). Demo audio satu putaran berderau: `sound/demo/` (V10 Alonso 2005, V8 Hamilton, hybrid 2018, V10 Schumacher).

**Belum dicek (butuh telinga lo)**
- **Belum didengar dan belum dijalankan di browser/HP sungguhan**; semua ukuran memakai angka, spektrogram, dan render offline dengan logika yang sama. Kalau masih terasa patah-patah, sebutkan: mobil/bank-nya, situasinya (gas penuh, lepas gas, ganti gigi, tikungan), dan jenis patahnya (denyut cepat, loncat nada, hilang-timbul).
- Banyak bank hanya punya 1-3 layer (rekaman melompat-lompat nada sehingga jendela bersih terbatas); rpm di luar cakupan dicapai dengan regangan pitch (maks 1,67x), yang bisa terdengar sedikit "ditarik".
- `h6_era` hanya 1 layer gas dan 1 layer lepas-gas; kalau terdengar jelek, ganti poolnya di `src/carspec.js` (`POOL`).

### Progres (untuk update berikutnya)
- [x] v39: 39 mobil | [x] v40: sentuh + garasi | [x] v41: 16 mobil | [x] v42: -3, +20 mobil klasik | [x] v43-v44: suara mesin sampel + keras | [x] v45: suara dihaluskan + bank berlabel
- [ ] Dengarkan v45 di HP; laporkan bank/mobil yang masih kasar
- [ ] Logo tim baru; uji v41 + v42 di HP; isi Racing Bulls

---

# APEX GP v44 — perbaikan suara mesin: jauh lebih keras, tanpa EQ/filter, bank di-ekspor ulang (`?v=100`)

Hanya perbaikan v43 (suara kekecilan/tidak terdengar). Mobil, model, dan fisika tidak diubah.

- **Penyebab kecil**: bank v43 hanya rms 0,20 (puncak <= 0,75), dikali gain 0,55 dan bus (0,72) = sekitar -24 dBFS, ditambah low-pass yang menumpulkan nada. **Sekarang**: bank dinormalkan **puncak 0,95** (rms median 0,25), gain pemain 1,15, gain lawan 0,9, plus **limiter** (DynamicsCompressor) di mesin pemain supaya tidak pecah. Perkiraan level pemain pada gas penuh naik sekitar 6x (gain master 0,53 -> 1,10; loop 1,3x lebih keras).
- **Tanpa modifikasi nada**: dibuang semua low-pass/EQ (rpm, rem, tikungan, kamera), trim pitch acak, dan tone per mobil; high-pass 38 Hz di pembuatan bank juga dibuang. Yang tersisa: playbackRate untuk mengikuti rpm (satu-satunya cara suara mengikuti putaran), jumlah silinder/pitch per jenis mesin (V10 asli, V8 lebih rendah, V12/flat-12 lebih tinggi, hybrid/turbo + peluit), dan peredaman jarak hanya untuk mobil lawan yang jauh. Loop tetap dibuat dengan menyamakan nada (time-warp) dan sambungan crossfade; itu satu-satunya pemrosesan pada rekaman.
- **Pemetaan**: tiap mobil memakai bank menurut pabrikan (keluarga bank), tanpa variasi acak lain, jadi mobil yang sepabrikan bisa berbagi rekaman yang sama (tes tidak lagi menuntut kombinasi unik).
- **Diagnosa**: bila 4 detik di balapan bank sampel belum termuat, muncul notifikasi "Suara mesin: bank sampel gagal dimuat (folder sound/ ada?) - memakai suara cadangan". Kalau lo melihat notifikasi itu, penyebabnya folder `sound/` tidak ikut tersalin/tersaji (itu juga alasan paling mungkin kalau suara "gada").
- **Cache**: berkas suara dan modul `?v=100` agar bank lama yang pelan tidak dipakai lagi (hard refresh).
- Tes: `tests/v43-sound-test.mjs` diperbarui (1.503 pemeriksaan; mengukur gain >= 1,0, tanpa peredaman nada, limiter, dsb). Belum didengar/diuji di browser sungguhan.

---

# APEX GP v43 — suara mesin dirombak total: dari sintesis osilator jadi SAMPEL ASLI (`?v=99`)

Fokus update ini **hanya suara mesin**. Model, mobil, tim, dan fisika tidak diubah.

**Apa yang berubah**
- Mesin pemain (`src/main.js`) dan mesin lawan 3D (`src/audio3d.js`) kini memakai modul baru `src/enginesamples.js`. Suara berasal dari **12 bank sampel** (`sound/bank_a..l.wav` + `sound/banks.json`, total 3.0 MB) yang dibuat dari 10 mp3 "Vintage F1 Sounds" lo. Sintesis lama (`enginesound.js`) tetap ada hanya sebagai **cadangan** bila bank gagal dimuat, plus untuk **peluit turbo/MGU** di mesin turbo/hybrid.
- **Cara kerja**: tiap bank berisi loop bernada konstan di 5-8 titik putaran, dua jenis: "on" (di bawah gas) dan "off" (lepas gas/engine braking). Game memutar dua loop terdekat dengan `playbackRate = f/f0` lalu crossfade equal-power menurut rpm; campuran on/off mengikuti gas.
- **Pembuatan bank** (`tools/v43/`, lihat `BACA-DULU.txt`): mp3 dipecah di jeda hening, nada dasar dilacak (Viterbi), jendela bersih dipilih lalu dikonstankan nadanya dengan time-warp mengikuti f0, dipotong per siklus dan di-loop dengan crossfade. Hasil dicek: 85 loop, nada meleset maks 1,3% dari nominal, sambungan loop mulus.

**Perilaku suara (semua dikunci ke keadaan simulasi, bukan tebakan waktu)**
| Situasi | Suara |
|---|---|
| Gas | lane "on" dominan; makin dalam gas makin keras dan cerah |
| Lepas gas | lane "off" (engine braking/overrun) dominan |
| Mengerem | engine braking lebih keras, nada lebih tumpul; deteksi rem dari `inp.brk` (pemain) dan `ax` (semua mobil) |
| Tikungan | nada sedikit lebih tumpul saat gaya samping besar; gas parsial = campuran on/off |
| Rpm tinggi / full speed | lebih keras dan lebih cerah; V10/V8 NA **berkedip ~22 Hz** di limiter 15.000 rpm, hybrid/turbo halus |
| Naik gigi | gain turun ~70% selama `shiftT` sim (potong pengapian, durasi sama dengan sim) lalu pulih |
| Turun gigi | blip gas 0,14 dtk (rpm naik dari sim) |
| Kamera | kokpit lebih teredam daripada kamera luar |
| Lawan | nada ikut Doppler, makin jauh makin tumpul, hanya 4 mobil terdekat |
| Di luar balapan (jeda/hasil/replay/menu) | gain sampel dan sintesis = 0 (tidak bocor) |

**Tiap mobil beda**: `voiceSpec(id)` di `src/carspec.js` memberi tiap mobil kombinasi unik bank + trim pitch (0,95-1,05) + tone (0,88-1,12) + jumlah silinder. Mobil 121 dari 121 punya kombinasi berbeda (dicek tes). Bank dibagi per keluarga pabrikan lewat huruf terakhir kunci suara (f Ferrari, m Mercedes, r Renault, c Cosworth/pelanggan, h Honda, a Audi). Mobil non-V10 disesuaikan: V8 (nada ev=4), V12/flat-12 (ev=6, mis. 412 T1, MP4/6, 312T), V6 hybrid (ev=3 + peluit turbo), BT52 4-silinder turbo (ev=2), mobil 1972-1983 lebih rendah dan lebih gelap.

**Hasil analisis rekaman lo (penting dibaca)**
- Semua 10 file ternyata **rekaman V10** (orde ke-5 dominan di hampir semua potongan; sesuai judul album "Old V10 Engines"). Tidak ada rekaman V8, V12, flat-12, turbo 1980-an, atau hybrid.
- Jadi suara mobil non-V10 itu **perkiraan**: dari rekaman V10 yang di-pitch/di-EQ sesuai jenis mesinnya, bukan rekaman mesin sebenarnya. Kalau lo punya rekaman V8/V12/V6 hybrid asli, kirim dan bank-nya bisa diganti (`tools/v43/export.py`, daftar `PICK`).
- Judul berkas tidak menyebut pabrikan/mobil, jadi pembagian 12 bank ke pabrikan itu **pilihan gue (acak terarah)**, bukan pencocokan nyata.
- Tiap rekaman hanya mencakup sekitar +/-25% nada dasarnya (80-165 Hz), jadi rpm di luar itu (mis. 4.000-6.000 dan 14.000+) dicapai dengan menarik pitch loop (maks 0,28x-3,2x). Di rpm sangat rendah suara terdengar agak "ditarik".
- Kalibrasi: `qref` = 8,7 di `banks.json` (rpm 13.400 pada V10 sc=1,28 jatuh di nada loop tertinggi). Ubah angka ini untuk menggeser seluruh pitch.

**Pengujian**: `tests/v43-sound-test.mjs` (baru, 1.500 pemeriksaan, AudioContext tiruan tanpa browser): 12 bank termuat dan loop dalam batas berkas, nada efektif tiap frame = target, jumlah sumber suara terkendali, gas/lepas gas/rem/tikungan/kamera/rpm/ganti gigi/downshift/limiter/hybrid/mute/cadangan diukur langsung, dan 121 mobil punya suara unik. Tes lama (v33, v41, v42, model-check) tetap lulus (satu GAGAL `trees.json spa` sudah ada sebelumnya). Demo satu putaran hasil render offline dengan logika yang sama ada di `sound/demo/` (V10 bank d, V10 bank b, V8 bank g) buat didengar.

**Belum dicek (butuh telinga dan HP lo)**
- **Belum didengar dan belum dijalankan di browser/HP sungguhan.** Gue hanya bisa memeriksa angka, bentuk gelombang, dan spektrogram. Keseimbangan volume mesin vs efek lain (`base` 0,55/0,62 di `main.js`, 0,42 di `audio3d.js`), kualitas loop di telinga, dan karakter tiap bank perlu lo nilai.
- Rekaman asli berisik (angin/gema); loop sudah diratakan amplitudonya tapi sisa noise bisa terdengar di bank tertentu. Beri tahu bank/mobil mana yang jelek.
- Sampel berasal dari rekaman berhak cipta pihak lain; bila game dirilis publik, pastikan lisensinya.

### Progres (untuk update berikutnya)
- [x] v39: 39 mobil | [x] v40: sentuh + garasi | [x] v41: 16 mobil | [x] v42: -3, +20 mobil klasik | [x] v43: suara mesin dari sampel
- [ ] Dengarkan v43 di HP: volume, karakter tiap bank, noise, rpm rendah
- [ ] Rekaman V8 / V12 / V6 hybrid / turbo 1980-an asli untuk menggantikan perkiraan
- [ ] Uji v41 + v42 di HP; logo tim baru; isi Racing Bulls

---

# APEX GP v42 — hapus 3 mobil, tambah 20 mobil klasik 1972-1998 (`?v=98`)

Fokus update ini **hanya mobil**. Mobil lain tidak diubah. Total mobil sekarang **121** (104 - 3 + 20).

- **Dihapus (permintaan)**: Ferrari F2000, Ferrari SF71H, Renault R29. Yang ikut dihapus: berkas `models/f2000.glb`, `sf71h.glb`, `r29.glb`; entri di `src/cars.js`; atribut/suara di `src/carspec.js`; konfigurasi di `tools/v41/normalize_v41.py`; pemeriksaan di tes v41; baris di README v41. `tests/v42-cars-test.mjs` memastikan ketiganya benar-benar hilang. Pack lawan menyesuaikan: Season 2008-2009 = 10 mobil, Season 2015-2018 = 4 mobil.
- **20 mobil baru** dikonversi dengan `tools/v42/normalize_v42.py` (memakai jalur v41 -> v39 -> normalize45, tidak mengubahnya). Roda berputar dan berbelok, suspensi, driver, setir, Livery Studio (bisa dihias), balapan, karier, rival acak: sama dengan mobil lain.
- **Perlakuan khusus** (opsi baru di `tools/v41/normalize_v41.py`: `Tx` geser ke tengah, `smooth` haluskan normal): L72, TY72, F76, L88, MP4/6 mentah terlalu besar (diskala ke meter dulu); MP4/13 berada di x~53 (digeser ke tengah, kalau tidak semua roda dianggap "kiri"); B194 punya simpul terpisah per segitiga sehingga tidak bisa disederhanakan (24 MB, normal dihaluskan, kini 4,5 MB). TY72, L88, MP4/6, MP4/13 tanpa setir bawaan: posisi setir ditanam di `extras.steer` supaya game memasang setir McLaren dan tangan driver ikut.
- **Tim garasi baru**: Team Lotus, Tyrrell, Fittipaldi, Brabham, Benetton (ubin teks; taruh `assets/logos/<id>.png` untuk logo). Ferrari, Williams, McLaren, Jordan memakai ubin yang sudah ada.
- **Grup lawan baru**: Season 1972-1983 (10 mobil), Season 1986-1998 (10 mobil). Williams FW19 (1997, dari v41) tidak diubah sehingga tidak masuk grup 1986-1998.
- **Atribut dan suara**: era baru 1972, 1975, 1976, 1978, 1979, 1981, 1983, 1986, 1990, 1991, 1992, 1994 (nilai kasar). Tier = posisi nyata di musimnya (mis. FW14 S+, MP4/6 S, BT52 S, Lotus 72D S, Fittipaldi FD02 E). Suara: mesin NA = `v8c`, V10/V12/flat-12 = `v10f`, turbo 1980-an (BT52, Tyrrell 015) = `t6r` sebagai hampiran; **belum ada suara khas turbo 1980-an atau V12/flat-12**.
- **Cache**: modul `cars/carspec/teams/garage/main/livery-ui` kini `?v=98`; model baru `?v=98`; model lama tidak diubah (tidak diunduh ulang).
- **Tes**: `tests/v42-cars-test.mjs` (baru, 256 pemeriksaan), `tests/v41-cars-test.mjs` (disesuaikan, 230), `tests/model-check.mjs` (20 mobil baru lolos; satu GAGAL `trees.json spa` sudah ada sebelumnya), `tests/v33-test.mjs` (145). Validasi tambahan langsung ke isi GLB: tanpa NaN, indeks dalam batas, semua tekstur terbaca.

### Daftar mobil v42

| id | mobil | tahun | tim | ukuran |
|---|---|---|---|---|
| l72 | Lotus 72D | 1972 | lotus (baru) | 1.7 MB |
| ty72 | Tyrrell 002 | 1972 | tyrrell (baru) | 1.0 MB |
| fd75 | Fittipaldi FD02 | 1975 | fittipaldi (baru) | 4.4 MB |
| f76 | Ferrari 312T | 1976 | ferrari | 3.1 MB |
| bt46b | Brabham BT46B | 1978 | brabham (baru) | 4.2 MB |
| fw07 | Williams FW07 | 1979 | williams | 6.3 MB |
| l88 | Lotus 88 | 1981 | lotus | 1.8 MB |
| bt52 | Brabham BT52 | 1983 | brabham | 4.8 MB |
| mp41 | McLaren MP4/1 | 1983 | mclaren | 4.2 MB |
| fw08c | Williams FW08C | 1983 | williams | 4.4 MB |
| ty86 | Tyrrell 015 | 1986 | tyrrell | 3.1 MB |
| b190 | Benetton B190 | 1990 | benetton (baru) | 3.0 MB |
| j191 | Jordan 191 | 1991 | jordan | 4.6 MB |
| mp46 | McLaren MP4/6 | 1991 | mclaren | 1.6 MB |
| fw14 | Williams FW14 | 1992 | williams | 2.3 MB |
| b194 | Benetton B194 | 1994 | benetton | 4.5 MB |
| f412 | Ferrari 412 T1 | 1994 | ferrari | 4.2 MB |
| f310 | Ferrari F310 | 1997 | ferrari | 1.9 MB |
| mp412 | McLaren MP4/12 | 1997 | mclaren | 2.0 MB |
| mp413 | McLaren MP4/13 | 1998 | mclaren | 1.8 MB |

### Belum dicek / catatan jujur
- **Belum diuji di browser/HP sungguhan** (sama seperti v41): hanya pemeriksaan struktur + render perangkat lunak kasar (bentuk, arah depan, roda). Belum terlihat langsung: tampilan tekstur/cat, posisi kepala driver dan setir (terutama 4 mobil dengan posisi setir tanaman), performa HP.
- **Mobil klasik tampak lebih lebar** (lebar total 2,5-3,3 m vs ~2,1 m mobil modern) karena wheelbase aslinya pendek lalu dinormalkan ke 3,6 m seperti semua mobil game, ditambah ban belakang sangat lebar. Itu bentuk model, bukan galat.
- Fittipaldi FD02 dinamai sesuai berkas; tier dan tahun adalah perkiraan. Tier Haas/Williams 2026 di v41 juga perkiraan.
- Mobil 1972-1998 belum punya logo tim; tidak ada suara turbo/V12 khas.

### Progres (untuk update berikutnya)
- [x] v39: 39 mobil | [x] v40: sentuh + garasi | [x] v41: 16 mobil efektif | [x] v42: -3, +20 mobil klasik
- [ ] Uji v41 + v42 di HP: kepala driver, setir, cat, memori
- [ ] Logo tim baru (BMW Sauber, Honda, Super Aguri, Lotus, Tyrrell, Brabham, Benetton, dll.), isi Racing Bulls
- [ ] Suara mesin turbo 1980-an dan V12

---

# APEX GP v41 — 19 mobil baru (1997 / 2000 / 2008-2009 / 2015-2018 / 2026) di garasi, semuanya bisa dimainkan dan dihias (`?v=97`)

Fokus update ini **hanya penambahan mobil**. (Di v42, tiga mobil dari update ini dihapus: Ferrari F2000, Ferrari SF71H, Renault R29. Jadi v41 efektif = 16 mobil.)

- **19 mobil baru** dikonversi dari GLB mentah ke format game dengan `tools/v41/normalize_v41.py` (memakai jalur `tools/v39/normalize_v39.py`, tidak mengubahnya). Semuanya otomatis ikut: pilih di Garasi, balapan, mode karier/kru (daftar `CARS`), suara mesin, **Livery Studio (bisa dihias seperti mobil lain)**, rival acak dan filter lawan. Roda berputar dan berbelok, suspensi, driver, dan setir sama dengan mobil lain.
- **Perlakuan khusus**: MP4-23 berukuran mentah ~0,02 satuan (dikali 115,27 sebelum konversi). Sauber C34 rebah menyamping dengan ban lebar di sisi yang salah (diputar lalu diskala 2,2). C34 tidak punya setir bawaan: posisi setir ditanam di `extras.steer` supaya game memasang setir McLaren dan tangan driver ikut.
- **Tim garasi baru** (`src/teams.js`): BMW Sauber, Honda, Super Aguri (ubin teks, belum ada logo: taruh `assets/logos/<id>.png`). Tim lain (Williams, Ferrari, McLaren, Red Bull, Renault, Toro Rosso, Sauber, Haas) memakai ubin yang sudah ada.
- **Grup lawan baru** di Opsi "Mobil lawan": Season 2008-2009 (10 mobil, termasuk Force India VJM01), Season 2015-2018 (4), Season 2026 (7, termasuk 5 mobil 2026 lama).
- **Atribut dan suara** (`src/carspec.js`): era baru 1997, 2000, 2008, 2009, 2015, 2016, 2018. Tier mengikuti posisi nyata di klasemen konstruktor (2008: Ferrari, McLaren, BMW Sauber, Renault, Toro Rosso, Red Bull, Williams, Honda, Super Aguri terakhir). **Tier Haas VF-26 (C) dan Williams FW48 (D) adalah perkiraan**, bukan klasemen resmi; ubah di `carspec.js`.
- **Livery Studio**: daftar "Salin ke mobil lain" dulu dibatasi 80 mobil (mobil baru tidak akan muncul), kini 400.
- **Warna acuan** (`color` di `cars.js`) diambil dari piksel dominan tekstur model. Kalau tint cat meleset di satu mobil, ubah `color`-nya.
- **Tes**: `tests/v41-cars-test.mjs` (baru, 263 pemeriksaan: berkas, tim, atribut, suara, pack, versi cache), `tests/model-check.mjs` (19 mobil baru lolos; satu GAGAL `trees.json spa` sudah ada sejak sebelumnya), `tests/v33-test.mjs` tetap lulus.

### Daftar mobil v41

| id | mobil | tahun | tim | ukuran |
|---|---|---|---|---|
| fw19 | Williams FW19 | 1997 | williams | 1.7 MB |
| bmw08 | BMW Sauber F1.08 | 2008 | bmwsauber (baru) | 7.6 MB |
| f2008 | Ferrari F2008 | 2008 | ferrari | 6.9 MB |
| ra108 | Honda RA108 | 2008 | honda (baru) | 7.4 MB |
| mp423 | McLaren MP4-23 | 2008 | mclaren | 6.3 MB |
| rb3 | Red Bull RB3 | 2008 | redbull | 6.9 MB |
| r28 | Renault R28 | 2008 | renault | 7.3 MB |
| sa08 | Super Aguri SA08 | 2008 | superaguri (baru) | 6.6 MB |
| str3 | Toro Rosso STR3 | 2008 | tororosso | 6.7 MB |
| fw30 | Williams FW30 | 2008 | williams | 6.6 MB |
| c34 | Sauber C34 | 2015 | sauber | 2.0 MB |
| rb12 | Red Bull RB12 | 2016 | redbull | 5.4 MB |
| rb14 | Red Bull RB14 | 2018 | redbull | 7.3 MB |
| rs18 | Renault R.S.18 | 2018 | renault | 7.3 MB |
| vf26 | Haas VF-26 | 2026 | haas | 6.1 MB |
| fw48 | Williams FW48 | 2026 | williams | 6.1 MB |

### Belum dicek / catatan jujur
- **Belum diuji di game/browser sungguhan.** Semua pengujian memakai pemeriksaan struktur GLB dan render perangkat lunak kasar (bentuk, arah depan, roda utuh). Belum terlihat langsung: kepala driver di kokpit, tampilan cat/tekstur asli, setir C34, performa HP. `tests/v39-garage-test.py` (butuh Playwright + Chromium) belum dijalankan untuk v41; jalankan di perangkat lo.
- **RB3**: berkas bernama RB3 tapi mobil 2008 aslinya RB4; nama mengikuti berkas, ganti di `cars.js` bila perlu.
- FW19 (1997) tampak lebar karena model dinormalkan ke wheelbase 3,6 m.
- Mobil 1997/2000 tidak punya pack lawan sendiri (hanya di "Campuran").

### Progres (untuk update berikutnya)
- [x] v39: 39 mobil (2002/2005/2008/2019-2021/2023/2025)
- [x] v40: sentuh dan garasi digeser
- [x] v41: 19 mobil (1997/2000/2008-2009/2015-2018/2026)
- [ ] Uji v41 di HP: kepala driver, setir, cat, memori
- [ ] Logo tim baru (BMW Sauber, Honda, Super Aguri, Alfa Romeo, AlphaTauri, dll.), isi Racing Bulls

---

# APEX GP v40 — kontrol sentuh baru, garasi bisa digeser, perbaikan layar putih (`?v=96`)

- **Kontrol sentuh ditulis ulang** (`src/main.js`, blok "v40: KONTROL SENTUH BARU"): status tombol KIRI / KANAN / GAS / REM kini dihitung **langsung dari jari yang sedang menyentuh layar**, bukan dari event down/up/cancel tiap tombol. Penyebab bug lama: tombol dilepas oleh `pointercancel` / `lostpointercapture` (mis. saat layar penuh diminta lagi di tengah belokan), sehingga kiri/kanan tiba-tiba mati walau jari masih menekan. Sekarang: jari di tombol = aktif, jari lepas/pindah = mati; geser jari dari KIRI ke KANAN langsung pindah; area sentuh diperlebar 16 px agar tidak meleset; multi-jari (belok + gas + rem) independen; `touchcancel` dan pindah aplikasi membersihkan semua tombol (tidak ada yang nyangkut). Sentuhan tombol kontrol tidak lagi memicu permintaan layar penuh. Mouse/keyboard tidak berubah.
- **Garasi bisa digeser**: daftar model (chip tahun · nama, mis. McLaren yang punya belasan model) tidak bisa digeser karena `touchmove` global memblokirnya dan geseran malah memutar kamera. Sekarang daftar model, ubin tim, dan filter bisa digeser; chip model yang aktif otomatis digulirkan ke tengah.
- **Layar putih di garasi** (ikon wajah sedih = tab kehabisan memori / konteks WebGL hilang): tiap mobil yang diklik di garasi dimuat dan tidak pernah dibuang, jadi memori GPU HP habis (apalagi dengan model baru 8-9 MB). Sekarang garasi menyimpan maksimal 3 model (`trimGarage`, model yang sedang dipakai tidak pernah dibuang) dan bila konteks WebGL hilang, halaman memulihkan diri / dimuat ulang otomatis setelah 4 detik.
- **Tes baru**: `tests/v40-touch-test.py` (multi-jari via CDP: geser kiri→kanan, kanan+gas, lepas satu jari, touchcancel, tepi tombol, geser daftar model dan ubin tim). `tests/v39-garage-test.py` dan `tests/v33-test.mjs` tetap lulus.
- **Belum diuji di HP sungguhan**: tes memakai emulasi sentuhan Chromium. Cek di perangkat lo: belok panjang sambil gas, ganti-ganti banyak mobil di garasi lalu tinggalkan layar 1-2 menit.

---

# APEX GP v39 — 39 mobil baru (musim 2002 / 2005 / 2008 / 2019-2021 / 2023 / 2025) di garasi, semuanya bisa dimainkan dan dihias (`?v=95`)

Fokus update ini **hanya penambahan mobil**. Total mobil sekarang 85.

- **39 mobil baru** dikonversi dari GLB mentah ke format game (poros roda tepat di posisi fisika, 4 roda `W_FL/FR/RL/RR` yang berputar dan berbelok, node `car` berisi mata driver, tinggi, radius roda, posisi setir). Semuanya otomatis ikut: pilih di Garasi, balapan, mode karier/kru (daftar `CARS`), suara mesin, **Livery Studio (bisa dihias seperti mobil lain)**, rival acak dan filter lawan.
- **Setir**: 36 mobil memakai setir bawaan modelnya (dipisah jadi node `STEER`, ikut berputar + tangan driver mengikuti). **AT04 dan A523** punya setir bawaan berupa kotak kecil, jadi dibuang dan setir McLaren animasi milik game dipasang di posisi itu.
- **Tim garasi baru** (`src/teams.js`): Alfa Romeo, AlphaTauri, Racing Point, BAR, Jaguar, Jordan, Minardi, Toyota (ubin teks, belum ada logo: taruh `assets/logos/<id>.png` bila mau). **Alpine dan Haas kini punya model** (sebelumnya "model belum ada"). **Racing Bulls masih kosong** (mobil AlphaTauri sengaja dimasukkan ke tim AlphaTauri sendiri).
- **Grup lawan baru** di Opsi "Mobil lawan": ★ Season 2002 (10 mobil), ★ Season 2005 (10 mobil), ★ Season 2019-2021 (14 mobil).
- **Atribut dan suara** (`src/carspec.js`): era baru 2002, 2005, 2020; tier mengikuti posisi nyata mobil di klasemen konstruktor musimnya (mis. F2002 S+, W11 S+, R25 S, Minardi G, Williams FW43 G); suara V10 baru `v10f` (F2002 dan semua mobil 2002/2005).
- **Model detail berat**: F2002, A521 Detail, AMR25, AT04, A523, FI VJM01 berukuran 5-9 MB (polygon sudah dikurangi dari 90-690 ribu ke 80-220 ribu). Yang lain 2,3-5 MB. Catatan: dua berkas yang kamu kirim sama persis (`2002_mclaren_mp4-17` dan `_1`), jadi hanya dipakai satu. Dua versi Alpine A521 dua-duanya masuk (`a521` ringan, `a521d` detail).
- **Alat**: `tools/v39/normalize_v39.py` (konversi: `python3 tools/v39/normalize_v39.py <folder-glb> [id ...]`; memakai `normalize45.py` tanpa mengubahnya). `tools/decimate` dikompilasi ulang dari `decimate.c` (x86-64 Linux).
- **Tes**: `tests/model-check.mjs` (regex diperluas, semua 39 lolos struktur dan posisi poros roda), `tests/v39-garage-test.py` (baru: 39 mobil baru muncul di ubin tim yang benar dan bisa dipilih, tanpa galat JS), `tests/v33-test.mjs` dan `tests/run-tests.mjs` tetap lulus. `tests/garage-teams-test.py` (lama) sudah usang dan gagal (angka ubin/Alpine kosong berubah); gunakan tes v39.

### Daftar mobil v39

| id | mobil | tahun | tim | ukuran |
|---|---|---|---|---|
| f2002 | Ferrari F2002 | 2002 | ferrari | 5.3 MB |
| str14 | Toro Rosso STR14 | 2019 | tororosso | 2.6 MB |
| fw42 | Williams FW42 | 2019 | williams | 2.5 MB |
| c39 | Alfa Romeo C39 | 2020 | alfaromeo | 2.5 MB |
| at01 | AlphaTauri AT01 | 2020 | alphatauri | 2.4 MB |
| sf1000 | Ferrari SF1000 | 2020 | ferrari | 2.6 MB |
| vf20 | Haas VF-20 | 2020 | haas | 2.5 MB |
| mcl35 | McLaren MCL35 | 2020 | mclaren | 2.4 MB |
| w11 | Mercedes W11 | 2020 | mercedes | 2.7 MB |
| rp20 | Racing Point RP20 | 2020 | racingpoint | 2.6 MB |
| rb16 | Red Bull RB16 | 2020 | redbull | 2.4 MB |
| rs20 | Renault RS20 | 2020 | renault | 2.4 MB |
| fw43 | Williams FW43 | 2020 | williams | 2.4 MB |
| c41 | Alfa Romeo C41 | 2021 | alfaromeo | 2.6 MB |
| a521 | Alpine A521 | 2021 | alpine | 2.5 MB |
| a521d | Alpine A521 Detail | 2021 | alpine | 9.5 MB |
| at04 | AlphaTauri AT04 | 2023 | alphatauri | 8.2 MB |
| a523 | Alpine A523 | 2023 | alpine | 6.8 MB |
| amr25 | Aston Martin AMR25 | 2025 | astonmartin | 7.7 MB |
| bar02 | BAR 004 | 2002 | bar | 4.0 MB |
| jag02 | Jaguar R3 | 2002 | jaguar | 3.9 MB |
| jor02 | Jordan EJ12 | 2002 | jordan | 4.0 MB |
| mcl02 | McLaren MP4-17 | 2002 | mclaren | 4.2 MB |
| min02 | Minardi PS02 | 2002 | minardi | 4.1 MB |
| ren02 | Renault R202 | 2002 | renault | 4.3 MB |
| sau02 | Sauber C21 | 2002 | sauber | 4.3 MB |
| toy02 | Toyota TF102 | 2002 | toyota | 4.6 MB |
| wil02 | Williams FW24 | 2002 | williams | 5.4 MB |
| bar05 | BAR 007 | 2005 | bar | 4.3 MB |
| fer05 | Ferrari F2005 | 2005 | ferrari | 5.4 MB |
| jor05 | Jordan EJ15 | 2005 | jordan | 3.6 MB |
| mcl05 | McLaren MP4-20 | 2005 | mclaren | 3.8 MB |
| min05 | Minardi PS05 | 2005 | minardi | 3.0 MB |
| rb05 | Red Bull RB1 | 2005 | redbull | 3.4 MB |
| ren05 | Renault R25 | 2005 | renault | 3.8 MB |
| sau05 | Sauber C24 | 2005 | sauber | 3.3 MB |
| toy05 | Toyota TF105 | 2005 | toyota | 4.8 MB |
| wil05 | Williams FW27 | 2005 | williams | 3.6 MB |
| fi08 | Force India VJM01 | 2008 | forceindia | 6.9 MB |

### Belum dicek / catatan jujur
- Semua pengujian di atas memakai three.js palsu (stub) dan render perangkat lunak kasar, **bukan GPU/browser sungguhan**. Belum terlihat langsung di game: kepala driver di kokpit tiap mobil (posisi mata dihitung otomatis dari setir), tampilan cat/dekal asli, dan performa HP untuk model 8-9 MB. Kalau ada mobil yang kepala driver tembus bodi atau setirnya miring, laporkan idnya.
- Warna acuan (`color` di `cars.js`) dipilih dari livery nyata; Livery Studio memakainya untuk menebak area cat. Bila hasil tint meleset di satu mobil, ubah `color`-nya.
- README ini tidak punya catatan v34-v38 (Livery Studio, garasi tim); isi `CARA-PASANG-PATCH.txt` yang menyebutnya.
- Berikutnya: logo tim baru, mengisi Racing Bulls, dan penyesuaian per mobil (tinggi mata, setir) setelah dicoba di game.

---

# APEX GP v33a — perbaikan kru pit + efek pagi/siang/sore (`?v=87`)

- **Kru pit**: setelah servis, kru tidak lagi lari duluan. Mereka bersorak, menunggu sampai mobil benar-benar berangkat (kecepatan > 6 m/dtk, atau paling lama 3,5 dtk), lalu tiap petugas roda **memungut ban lama dari tanah dan membawanya pulang** ke garasi (sebelumnya ban lama tertinggal di lintasan lalu tiba-tiba hilang). Tangan memegang ban selama berlari. Kode: `pitcrew.js` (`oldCarry`).
- **Efek pagi/siang/sore** (`src/dayfx.js`, grafik **Tinggi, Ultra, Autentik**; Opsi "Efek pagi/siang/sore"): kilau matahari + lens flare (hantu sepanjang garis layar, memudar di hujan), debu cahaya melayang, kabut tipis di pagi, pendar horizon pagi/sore, awan debu dari roda yang keluar ke rumput/kerikil. Di Ultra/Autentik, pewarnaan pasca-proses ikut waktu: sore hangat dan kaya warna, pagi lembut, siang cerah.

---

# APEX GP v33 — replay, kamera siaran, suara sekitar, malam-hujan, gestur driver, karier bisnis, kalibrasi sirkuit, 300 radio (`?v=86`)

- **Replay** (`src/replay.js`): merekam 90 dtk terakhir (20 Hz) semua mobil. Buka dari menu **Jeda → ▶ Replay**, atau tombol **▶ REPLAY** di layar hasil (termasuk hasil karier). Kontrol: jeda/putar, ¼× ½× 1×, ±5 dtk, geser waktu, kamera SIARAN/IKUT/HELI/PINGGIR, keluar.
- **Kamera siaran** (`src/director.js`): kamera ke-13 di siklus tombol C/CAM (juga dipakai replay). Sutradara otomatis berganti antara pinggir lintasan (zoom mengikuti jarak), helikopter, kejar rendah, depan-menghadap-belakang, dan duel dua mobil; lower-third menampilkan posisi dan nama.
- **Suara** (`src/ambience.js`, Opsi: "Suara kerumunan, pit, dan lawan"): tribun (mengeras dekat garis start dan tiga titik lain, sorak saat menyalip dan finis, terkejut saat tabrakan), pit (pistol angin, dongkrak, bip limiter pit lane), lawan (decit ban, pindah gigi, letupan, hantaman, guntur mengikuti kilat), semuanya berpanning menurut posisi.
- **Malam-hujan** (`src/nightrain.js`, Opsi "Lampu malam-hujan lanjutan"): lampu belakang + rain light berkedip, halo, pantulan lampu di aspal basah, kolam lampu depan lawan, semprotan air dari roda belakang.
- **Gestur driver** (`src/gestures.js`, rig di `cars.js`): melambai, tinju ke lawan setelah kontak, jempol/tunjuk saat menyalip, sapu visor di hujan, ketuk helm, regang leher di grid, angkat tangan saat mobil mati.
- **Radio** (`src/radiolines.js`): 303 kalimat unik di 43 kategori, kantong acak tanpa pengulangan; pesan bernilai data (ban, persen, penalti) hanya dibungkus pembuka/penutup.
- **Kalibrasi atribut per sirkuit** (`src/trackcal.js`, data `src/trackcal-data.js`): sensitivitas tenaga/aero/grip/rem tiap sirkuit diukur di fisika headless (`node tools/v33/calibrate-trackcal.mjs`, ~2 menit). Berlaku di balapan cepat, karier, dan estimasi kualifikasi AI. Layar pilih sirkuit menampilkan atribut yang paling menentukan.
- **Karier (poin 3)** (`src/career/biz.js`, `bizui.js`, tab **💼 Bisnis**): sponsor (14 merek, 3 tingkat, tujuan, bonus, kepuasan, perpanjangan), kontrak (peran No.1/No.2, bagian sponsor, biaya pemutusan, syarat poin, penilaian paruh musim, negosiasi tambahan), pengembangan mobil (12 proyek R&D lintas balapan dengan risiko korelasi; tim AI juga berkembang di tengah musim), fasilitas (terowongan angin, pabrik, simulator), dana tim, target pemilik tim, atribut pembalap (tumbuh dan bisa dilatih; skill → grip, skill basah → grip basah, manajemen → keandalan), dan **sambungan atribut mobil**: karakter mobil (carspec) mengoreksi rating tim (maks ±4 poin, kekuatan total tim tidak berubah). Save lama tetap terbuka (biz dibuat saat dibutuhkan).
- **Tes**: `node tests/v33-test.mjs` (145 pemeriksaan), `python3 tests/v33-smoke.py` (main.js asli dengan three tiruan, perlu `tests/make-three-stub.py /tmp/stub`). Tes lama tetap lulus.
- **Belum diuji di GPU/audio asli**: visual dan suara baru hanya diuji lewat tiruan. Penyetelan: `ambience.js` (level tribun), `nightrain.js` (opasitas), `director.js` (durasi bidikan).

---

# APEX GP v32a — kru pit 100% bertulang + animasi sungguhan (`?v=85`)

- **Model tanpa tulang dibuang**: Koharu, Azusa, Koharu-B, Azusa-B (chibi, rig kaku) dan `ChibiRig` dihapus. Hanya 3 model yang bertulang (Koyuki, Erika, Otogi), jadi 7 orang kru memakai 3 model itu + **4 varian warna rambut** (`koyuki_b` biru, `koyuki_c` emas, `erika_b` ungu, `otogi_b` hijau; dibuat `tools/v32a/make_variants.py`). Roda: Koyuki, Erika, Otogi, Koyuki-B. Staf: Erika-B (papan STOP/GO), Otogi-B (pembersih visor), Koyuki-C (pemadam api). Ingin kru lebih beragam: tambah GLB bertulang "Bip001" lalu tambahkan di `CREW`/`STAFF`.
- **Animasi, bukan pose** (`src/crewanim.js`, baru): tiap orang punya `Motion` sendiri (kepribadian: napas, goyang berat badan, tengok, panjang langkah, ayun lengan, jeda reaksi, gaya sorak 4 macam).
  - Siklus lari sungguhan: kontak/tolak/ayun kaki, pinggul naik-turun, pinggul vs bahu berlawanan, lengan berlawanan, telapak rata. Fase langkah disinkronkan ke **jarak tempuh** sehingga kaki tidak meluncur. Ada percepatan, pengereman (badan condong ke belakang), belok halus.
  - Menunggu: napas + pindah berat badan + menengok. Kerja roda: jongkok, pistol bergetar, tarik roda lama sambil memutar badan, ambil roda baru dari tanah, dorong, kencangkan, angkat tangan sebagai sinyal. Sorak: tinju, V dua tangan, lambai, "yeah".
  - Staf: papan STOP merah -> GO hijau dikibarkan; visor disapu bolak-balik; pemadam siaga sambil menoleh kiri-kanan, diangkat saat selesai. Alat kini mengikuti tangan kanan.
  - Transisi antar-keadaan lewat crossfade ber-easing + pegas pada pinggul/badan (overshoot ringan).
- **Rig** (`src/crewrig.js`): telapak kaki selalu menapak rata (+ ujung kaki naik saat tolak), putar pinggul, roll kepala, dan **gerak sekunder** rambut/rok/ekor/dasi/telinga (pegas di ruang dunia). `rig.jig = 0` mematikannya bila berat di HP.
- **Tes**: `node tests/v32a-test.mjs` (tulang GLB asli lewat `tests/three-lite.mjs`: panjang tulang tetap, kaki menapak, tanpa NaN, alur servis penuh di dua sisi pit). `tests/v32-test.mjs` (chibi) dihapus; tes pit/assist v31a tetap lulus.
- **Belum diuji di browser/GPU asli**: dicek lewat render titik-titik terkulit di Node. Jika perlu disetel: kecepatan lari (`pitcrew.js` `vmax`), amplitudo (`crewanim.js` `gait`/`staff`), kekuatan rambut (`rig.jig`, kekakuan di `CrewRig` konstruktor).

# APEX GP v32 — Rio dihapus, Koharu masuk kru pit, 3 staf pit tambahan (`?v=84`)

- **Rio dihapus** (model error): `models/crew/rio.glb` dan entri `rio` di `src/pitcrew.js` hilang. Roda 2 sekarang dikerjakan **Koharu** (`models/crew/koharu.glb`, dari GLB yang diunggah). Kru roda: Koyuki (roda 0), Erika (1), Koharu (2), Otogi (3).
- **Staf pit tambahan** (`STAFF` di `src/pitcrew.js`), semuanya chibi:
  - **Azusa** — papan **STOP/GO** (lollipop) di depan mobil: merah + palang putih selama servis, berubah **hijau** dan dikibarkan saat servis selesai.
  - **Koharu-B** (rambut biru) — **pembersih visor**: berdiri di samping kokpit sisi garasi, menyapukan tongkat pembersih saat servis berjalan.
  - **Azusa-B** (rambut pirang) — **pemadam api**: berjaga di depan-samping mobil (menoleh kiri-kanan), mengangkat tabung saat servis selesai.
  - Semua berlari dari garasi, berdiri di posisi, bersorak, lalu berlari kembali. Dua staf terakhir adalah varian warna rambut dari dua GLB yang diunggah (hanya ada dua model chibi); untuk mengganti, cukup ubah `file` di `STAFF`.
- **Rig kaku** (`ChibiRig` di `src/crewrig.js`): GLB chibi tidak punya tulang, jadi seluruh badan digerakkan sebagai satu benda (goyang dan bertumpu saat lari, merunduk + gepeng saat jongkok di roda, memantul saat bersorak). Antarmukanya sama dengan `CrewRig`, jadi kru berbadan-tulang (Koyuki, Erika, Otogi) tidak berubah. Tangan chibi tidak bisa digerakkan (pose-A statis).
- **Alat** (`tools/v32`): `prep_chibi.py` (buang mesh outline/halo, normalkan skala ke tinggi 0.78 dengan kaki di y=0), `recolor_hair.py` (varian warna rambut), `render_chibi.py` (pratinjau tekstur).
- **Tes**: `node tests/v32-test.mjs` (berkas GLB, tabel kru, ChibiRig, alur servis penuh dengan three.js tiruan di dua sisi pit). Tes pit/assist v31a tetap lulus.
- **Belum diuji di browser/GPU asli**: animasi hanya diuji dengan three.js tiruan. Ukuran chibi (~1.3 m) dan jarak staf mungkin perlu disetel (`S`, `buildStaff`).

# APEX GP v30 — mode balapan sungguhan: pit, safety car, steward, cuaca dinamis, akhir pekan (`?v=80`)

Fase 1 dari perombakan besar v30 (bagian yang mengubah rasa game). Logika inti semuanya modul murni yang diuji di Node (`node tests/v30-test.mjs`, 70+ pemeriksaan) plus smoke test UI (`python3 tests/v30-ui.py`).

- **Pitstop penuh** (`src/racectl.js`, `src/sim.js`): pit lane di tiap sirkuit (sisi kiri/kanan dan titik masuk/keluar dipilih otomatis dari kelengkungan lintasan; diuji di 17 sirkuit), batas 80 km/j, autopilot jalur pit, berhenti di boks, ganti ban 2-3 dtk (kadang baut macet), sayap rusak diganti. Tombol **PIT** (atau tombol H) memilih kompon: ketukan pertama = saran, ketukan berikutnya ganti kompon, putaran penuh = batal. Mobil lain memakai antrean di pit lane. Pit lane digambar di arena (aspal, garis jalur cepat, area garasi).
- **Strategi dan radio** (`src/strategy.js`): AI memutuskan pit dari keausan (batas beda per kompon dan karakter), cuaca, kerusakan, dan safety car (pit murah); hemat bahan bakar otomatis. Radio tim memberi saran untuk pemain: jendela pit, safety car, hujan, sayap rusak, ban bocor, bahan bakar tipis. Ban memengaruhi lap time lewat fisika (tebing keausan setelah 70%).
- **Bendera dan safety car**: bendera kuning per sektor, SC (dipicu mobil mogok; pit lane terbuka, dilarang menyalip, jarak antar mobil dijaga), bendera merah (kecelakaan besar atau 4 mobil berhenti; semua berhenti, ban gratis, restart standing). Banner di HUD.
- **Steward**: batas lintasan (peringatan 1/3, 2/3, lalu +5 dtk), penyebab tabrakan (dari belakang, atau yang membelok ke lawan; +5/+10 dtk; sisi-sisi tanpa pelanggar = insiden balapan), ngebut di bawah SC. Pesan lewat radio dan toast.
- **Rival**: kompon awal berbeda, pit di lap berbeda, kesalahan acak (melebar dan memperlambat, lebih sering di ban yang salah), sebagian nekat bertahan di ban salah saat hujan.
- **Kerusakan** (`sim.js`): sayap depan patah (downforce turun, keseimbangan bergeser), lantai, ban bocor (tekanan habis dalam ~15 dtk, grip turun).
- **Ban lebih realistis**: suhu inti (menyusul suhu permukaan), flat spot dari roda terkunci, graining saat ban dingin digeser keras, tebing keausan.
- **Cuaca dinamis** (`src/wxdyn.js`): pilihan cuaca **Dinamis**: hujan datang di tengah balapan (atau mulai basah lalu mengering), lintasan basah/kering bertahap, grip tiap kompon mengikuti tingkat basah, visual hujan dan tema langit ikut berubah, AI berganti ban dengan jeda berbeda.
- **Akhir pekan** (`src/weekend.js`, menu "Akhir pekan balapan"): Latihan Bebas (memberi saran strategi dari keausan per lap), Kualifikasi Q1/Q2/Q3 (12 mobil -> 9 -> 6, waktu AI dari estimasi yang dikalibrasi ke simulasi nyata per sirkuit: `tools/calibrate-quali.mjs` -> `src/qualical.js`), lalu Balapan dengan grid sesuai hasil. Tersimpan otomatis dan bisa dilanjutkan.
- **Teknis**: kualitas grafis menyesuaikan FPS otomatis (turun bila FPS < 40, naik bila stabil; Opsi: "Kualitas grafis otomatis"), opsi "Aturan balapan" untuk mematikan semua yang di atas (perilaku v29). Ekspor/impor save karier sudah ada sejak sebelumnya (`career/store.js`).

**Belum dikerjakan di fase ini** (tetap ada di rencana v30): animasi kru pit dan model garasi 3D, replay dan kamera siaran, suara lawan/kerumunan/pit, pencahayaan malam-hujan lanjutan, animasi driver tambahan, sponsor/kontrak/pengembangan mobil di karier, kalibrasi atribut per sirkuit, time trial dengan ghost, balapan lokal berdua. Aturan baru berlaku di balapan cepat dan karier; time trial dan sesi latihan/kualifikasi tetap tanpa aturan.

---

# APEX GP v29a — layar penuh, setup lengkap saat balapan, kontrol halus (`?v=79`)

- **Layar penuh sejak awal**: layar sambutan "Ketuk untuk mulai" lalu masuk layar penuh + kunci landscape + audio terbuka (browser mewajibkan satu sentuhan). Keluar layar penuh lalu menyentuh layar = masuk lagi. Matikan di Opsi: "Layar penuh otomatis". `manifest.json` (display fullscreen) membuat game juga penuh bila dipasang ke layar utama.
- **Setup lengkap, bisa dibuka saat balapan** (tombol SET di HUD, menu Jeda, atau tombol O): tekanan ban depan/belakang, camber depan/belakang, toe, kompon, sayap, ketinggian depan/belakang, roll-bar, pegas, damper, rem depan, tekanan rem, diferensial, gearing (rasio akhir), mode mesin (hemat/standar/agresif), bahan bakar awal, mode ERS, saklar TC/ABS/gigi manual, level TC dan ABS. SEMUA terhubung ke fisika (`sim.js`): tekanan dan camber mengubah grip, panas dan keausan ban; toe mengubah respons belok; ketinggian rendah menambah downforce (terlalu rendah = lantai menyentuh aspal di kecepatan tinggi); gearing mengubah rpm/akselerasi/kecepatan puncak; bahan bakar = massa yang berkurang tiap detik (habis = tenaga turun, radio mengingatkan). Nilai default sama dengan perilaku lama.
- **Kontrol lebih halus**: pengaturan Kepekaan setir, Bantuan counter-steer, Kehalusan setir/gas/rem (di layar Setup); AI lawan lebih stabil untuk mobil yang lemah (tes headless 51 mobil x 2 sirkuit tanpa keluar lintasan).
- Tes: `node tests/v29a-test.mjs` (termasuk uji arah efek tiap parameter).

---

# APEX GP v29 — kamera kiri, radio tim, efek suara, reaksi driver (`?v=78`)

- **Kamera baru**: TV Pod Offset Kiri (cermin versi kanan), masuk urutan tombol C / CAM.
- **Pengaturan**: "Keluar lintasan membatalkan lap" (default nyala; mati = lap tetap sah), "Radio tim (F1)" Mati/Teks/Suara, "Letupan knalpot dan bunyi gigi" Mati/Nyala.
- **Suara** (`src/fxsound.js`): letupan knalpot saat mengerem dari kecepatan/rpm tinggi (lebih sering di V8, mengikuti jenis mesin), bunyi pindah gigi (upshift klik + dentuman, downshift ada blip).
- **Radio tim** (`src/radio.js`): pesan engineer saat start, naik/turun posisi, tiap lap (lap tercepat / lap dibatalkan), lap terakhir, tabrakan, ban aus, jarak lawan, finis. Mode Suara memakai speechSynthesis id-ID diapit squelch + statis radio; mode Teks hanya kotak teks.
- **Reaksi driver** (`src/awareness.js`): driver menoleh ke lawan yang baru menyalipnya (1,8 detik) dan ke mobil yang sejajar di sampingnya; badan ikut memutar sedikit.
- **Animasi lebih halus**: sudut setir kritis-teredam (setir, tangan, dan jari memakai sudut yang sama); rig lawan dekat kamera diperbarui tiap frame.
- Tes: `node tests/v29-test.mjs`.

---

# APEX GP v28c — atribut dan suara tiap mobil (`?v=77`)

- **Atribut per mobil** (`src/carspec.js`): tenaga (pw), downforce (aero), grip, rem = dasar era regulasi (V8 2010/2013, V6 hybrid 2014, 2019-2025, 2026, GP2) x faktor tim menurut hasil nyata musim itu (RB6/RB9 dominan, W05 Mercedes 2014 terbaik, Hispania/Caterham terlemah; 2026 menurut klasemen konstruktor: Mercedes > Ferrari > McLaren > Red Bull > ... > Audi > Williams > Aston Martin > Cadillac). Dipakai fisika (Car.perf) untuk pemain dan lawan di balapan cepat/time trial; karier dan kejuaraan tetap memakai sistem ratingnya sendiri.
- **AI menyesuaikan diri** (`Driver.setPerf`): kecepatan tikungan, pengereman, dan aero lawan mengikuti kemampuan mobilnya (tes headless: semua 51 mobil menyelesaikan 2 lap di 2 sirkuit tanpa keluar lintasan; urutan waktu lap sesuai era/tim).
- **Suara mesin per mobil** (`src/enginesound.js`, `SND` di carspec.js): V8 NA (4 letusan/putaran, menjerit sampai 18.000 rpm) vs V6 turbo hybrid (3 letusan + desis turbo/MGU), karakter Ferrari / Mercedes / Renault / Honda / Cosworth / Audi, GP2 lebih rendah. Dipakai mesin pemain dan suara 3D lawan.
- Kartu mobil di menu menampilkan baris statistik (Tenaga/Aero/Grip/Rem 0-100 + jenis mesin).
- Tes: `node tests/v28c-test.mjs`.

---

# APEX GP v28b — kontrol dan animasi lebih halus (`?v=76`)

- **Kontrol**: setir tombol/sentuh progresif (tahan lebih lama = makin cepat, tap singkat = koreksi kecil, kembali ke tengah cepat) + pelicin 25 ms; gas dan rem naik/turun bertahap (tidak 0/1 mendadak); bantuan counter-steer lembut saat mobil selip; filter + kurva halus untuk gyro; getar HP/gamepad di kerb dan saat tabrakan (matikan: `cfg.haptic = false`); tombol tidak nyangkut saat tab/aplikasi kehilangan fokus.
- **Animasi pembalap**: roll/pitch badan memakai spring (sedikit overshoot), tangan mengikuti setir dengan lag 25 ms, napas halus, kepala mengantisipasi tikungan dan menoleh santai saat diam di grid.
- Tes: `node tests/v28b-test.mjs`.

---

# APEX GP v28 — rombak animasi (`?v=75`)

- **Pembalap**: badan condong ke tikungan (roll) dan maju saat rem / mundur saat gas (pivot pinggul); kepala menahan G dengan spring, goyang di kerb, tersentak saat menabrak; satu tangan terangkat sebentar saat pindah gigi (bergantian kiri/kanan); saat finis kedua tangan mengepal bergantian ke atas (podium juga).
- **Jari**: cincin jari berwarna sarung tangan driver menempel di grip setir (empat jari + ibu jari) untuk semua karakter.
- **Setir**: LED RPM (hijau/merah/biru, berkedip di redline) dan lampu DRS di setir McLaren.
- **Mobil**: getar kerb dan getar idle halus. **Menu karakter**: transisi pose pakai spring + napas/goyang halus.
- **Bug**: tangan terangkat saat grid balapan kedua (mood finis tidak direset) dan lawan balapan lama ikut termuat (startRace ganda): startRace sekarang bertoken dan semua visual lawan dilacak lalu dibersihkan.
- Tidak ada animasi sayap DRS: sayap belakang menyatu di bodi mobil. Tes: `node tests/v28-test.mjs`.

---

# APEX GP v27 — setir McLaren GLB di semua mobil, Senna baru, Mario dihapus (`?v=74`)

- **Mario dihapus** (kode, menu, berkas). Sisa 28 driver.
- **Senna dibangun ulang** dari `ayrton_senna.glb` terbaru (`tools/v27`): driver kokpit dan model menu; rambut memakai alpha asli GLB (bukan tebakan luminans v26).
- **Setir McLaren** (`models/steer_mclaren.glb`, dari `mclaren_formula_1_steering_wheel.glb`, 332 rb -> ~11,7 rb segitiga hi untuk pemain, ~1,5 rb lo untuk lawan; `tools/v27/build_wheel27.py`). Dipakai semua mobil tanpa node STEER: 33 mobil pack spesial (menggantikan setir prosedural) + AMR23, MCL35M, W15 (setir menyatu di bodi dihapus lewat `tools/v27/patch_wheels27.py`, GLB asli di `tools/v27/orig`). Setir prosedural tetap jadi cadangan bila GLB gagal dimuat. Mobil dengan STEER sendiri tidak diubah.
- **Animasi tangan**: telapak ikut memutar (twist) bersama setir; IK hanya dihitung ulang bila sudut setir berubah; rig lawan diperbarui tiap 2 frame; jarak genggam mengikuti setir (0,12 m).
- Tes: `node tests/v27-test.mjs`.

## Batasan (v27)
Belum diuji di browser/HP, hanya render perangkat lunak kasar. Posisi/kemiringan setir pada tiga mobil yang dipatch diperkirakan dari geometri; periksa visual. Senna: model sumber sama dengan sebelumnya (Dave Love, CC-BY-4.0); lisensi setir CC-BY-4.0 (dhimasdc9).

---

# APEX GP v26 — 29 driver: ganti Gintoki/Kana/Sullivan dengan 12 karakter GLB baru, rambut Senna diperbaiki (`?v=73`)

- **Dihapus** (bug / terlalu besar): Gintoki, Kana Arima, James P. Sullivan (driver kokpit, model menu, `CHAR_INFO`, `DRIVER_IDS`, peta build).
- **Ditambah 12 karakter playable** (driver kokpit + model menu + 6 pose): Monkey D. Luffy, Naruto Uzumaki, Burnice White, Emu Otori, Mario, Cristiano Ronaldo, Sonic, Miles Morales, Lionel Messi, Spider-Man, Trevor Philips, Talking Tom. Total 29 driver.
- **Senna**: tekstur rambut asli (untaian abu-abu di atas hitam, JPG tanpa alpha) membuat kartu rambut tampil sebagai blok hitam; di menu juga dikalikan 0,5. `tools/v26/fix_senna_hair.py` membuat PNG RGBA (alpha dari luminans, warna cokelat tua) + material MASK di `models/char/senna.glb` dan `models/driver_senna.glb`. Badan Senna di menu masih mesh kasar (sumber `ayrton_senna.glb` tidak ada); perlu model Senna baru untuk membangun ulang.
- **Alat**: `tools/v26` (turunan v25). Model statis tanpa tulang (Naruto, Mario, Miles, Spider-Man, Trevor) diberi rig buatan oleh `autorig.py` (`frac(...)`, mesh dinormalkan ke tinggi menu). Emu (MMD) memakai indeks tulang tetap `EMU` di `chars25.py`. Skala driver kecil: Mario `s=0.95`, Tom `s=0.95`, Sonic `s=1.05, armk=1.4`.
- Tes: `node tests/v26-test.mjs` (menggantikan v25-test), tes lama disesuaikan ke `?v=73`.

## Batasan yang diketahui (v26)
Belum diuji di browser/HP (smoke test playwright butuh jaringan). Kepala Mario/Sonic/Tom besar dan bisa mendekati bodi mobil. Kemeja Trevor sedikit robek saat tangan terangkat di pose menu. Nama Emu/Burnice/Tom ditebak dari berkas. Lisensi model-model baru belum dicek.

---

# APEX GP v25 — 20 driver playable, Senna asli, perbaikan crash lawan (`?v=72`)

- **Perbaikan bug**: `Galat: e.drv.drive is not a function (ai.js:86)` di semua balapan. Penyebab: v24 menyimpan id karakter lawan di `e.drv`, menimpa controller AI. Sekarang id di `e.drvId` (`main.js`), `e.drv` tetap `new Driver(...)`. Ada tes regresi di `tests/v25-test.mjs`.
- **16 karakter baru, semuanya playable** (driver kokpit + model menu + 6 pose): Gintoki, Isagi, Itachi, Nagi, Trump, MrBeast, Jotaro, Dio, Windah, Leon, Marnie, Dracula, Mavis, Godzilla, James P. Sullivan, Kana Arima. Total 20 driver; mekanisme sama dengan v24 (IK lengan, kepala menoleh, LOD hi/lo, lawan memakai driver acak).
- **Senna menu tidak prosedural lagi**: `models/char/senna.glb` dibangun dari `ayrton_senna.glb` asli (auto-rig), bukan tabung/kotak. Driver kokpit `driver_senna.glb` tidak diubah.
- **Driver dimuat malas**: `loadDriver()` tanpa id hanya memuat cadangan (senna); driver pilihan pemain (`preferDriver`) dan driver tiap lawan dimuat sebelum balapan. Tidak lagi memuat 20 model sekaligus.
- Karakter tanpa skeleton / skeleton rusak (Senna, Arima Kana, Sullivan, Gintoki) memakai skeleton buatan (`tools/v25/autorig.py`: titik sendi dari profil siluet, bobot = jarak ke segmen tulang).

## Alat (tools/v25)
`rig25.py` (rig multi-skin, orientasi global, rig sintetis), `chars25.py` (peta tulang 20 karakter), `autorig.py`, `build_drivers25.py` (driver kokpit), `build_select25.py` (model menu + morph pose). Pakai: `CHAR_SRC=/jalur/glb python3 tools/v25/build_drivers25.py [id...]` dan `... build_select25.py [id...]` (id Senna asli = `senna_real`). Tes: `node tests/v25-test.mjs`.

## Batasan yang diketahui
Belum diuji visual di browser/HP. Lengan Sullivan tebal (bulu ikut terbobot ke lengan); kepala Marnie/Mavis besar (proporsi chibi) dan bisa menembus bodi mobil; Godzilla memakai lengan 2,2× dan kaki tanpa IK di menu; Gintoki memakai skeleton buatan karena skin bawaannya tidak cocok dengan mesh.

---

# APEX GP v24 — menu pemilihan driver, pose, 4 driver playable, lawan acak (`?v=71`)

- **Menu baru "Pilih pembalap"** (menu utama): panggung 3D, geser untuk memutar, cubit zoom, tombol ‹ › dan kartu karakter. Karakter berganti pose otomatis (6 pose: Siaga, Tangan Menyilang, Juara!, Hormat, Tunjuk ke Depan, Siap Tempur) dan tombol "Ganti pose". Pilihan disimpan di `cfg.driver`.
- **4 driver playable**: Senna (lama), Furina, Carl "CJ" Johnson, T.M. Opera O. Dipakai pemain di semua mode (balapan cepat, time trial, karier, kejuaraan, special season), pratinjau garasi, dan kokpit/kamera luar.
- **Animasi sama seperti driver sebelumnya**: tangan memutar setir lewat IK 2 tulang, kepala menoleh ke arah tikungan, getar kecil saat melaju. `cars.js`: `makeRig` membaca panjang ruas lengan per driver (`extras.L1/L2`) dan memanjangkan lengan hanya bila setir jauh.
- **Lawan**: tiap lawan memakai driver acak (`e.drv` di v24; v25: `e.drvId`) setiap balapan; podium juga acak.
- LOD driver: `extras.lod = hi|lo` (pemain/pratinjau = hi, lawan = lo).

## Berkas baru/berubah
`models/driver_{furina,cj,opera}.glb` (torso, kepala, 2 ruas lengan per sisi; badan condong ke depan), `models/char/{senna,furina,cj,opera}.glb` (badan penuh + 5 morph target pose), `src/charselect.js` (baru), `src/cars.js`, `src/main.js`, `index.html`, `src/ui.css`, `tools/v24/*` (rig.py, build_drivers.py, build_select.py, build_senna_sel.py, poses.py, cluster.py), `tests/v24-test.mjs`. Fisika, AI, sirkuit, karier tidak diubah.

## Catatan
- Pose dihitung di Python (FK + IK + skinning) lalu dimasukkan ke GLB sebagai morph target, jadi tidak ada animasi tulang di browser. Pose diperiksa lewat render perangkat lunak; **belum diuji di WebGL/HP** (tidak ada three.js/GPU di lingkungan build).
- Furina (hanya hair/hat) dan Opera di kokpit: kain/jubah yang melebar dibuang agar tidak menembus bodi. Jari tidak dianimasikan. Senna di menu memakai kaki prosedural sederhana.
- Model karakter: Furina (StarlightLambda64, Sketchfab Standard), Carl Johnson (Perikito do Passado, CC-BY-4.0), T.M. Opera O (ansaldotoys2, CC-BY-4.0). Cek lisensi Furina sebelum dirilis publik.
- Ulang build: `CHAR_SRC=/folder_glb python3 tools/v24/build_drivers.py` dan `build_select.py` (butuh `cc -O2 -o tools/decimate tools/decimate.c -lm`).

# APEX GP v23 — setir animasi pack spesial, audio kontekstual 3D, efek lensa (`?v=70`)

## 1. Animasi setir untuk semua mobil pack spesial (2014, 2013, 2010 = 33 mobil)
- Model pack ini satu mesh bodi dengan setir yang **menyatu** (tidak ada node `STEER`), jadi dulu setir tidak bisa berputar. `tools/patch_wheels.py` (dijalankan sekali) menghapus segitiga setir bawaan dari GLB dan menulis posisi setir ke extras `car.steer` (dipakai juga oleh IK tangan driver).
- `cars.js`: `wheelGeo()` membuat **setir F1 baru** (pelat karbon, dua grip karet, layar, lampu putaran mesin, tombol berwarna; satu mesh warna-vertex, dibagi semua mobil). `addSteerWheel()` memasangnya di posisi `car.steer` dan memutarnya dengan sudut yang sama seperti mesh `STEER` mobil lain (`-delta / 0.3 * 1.5` rad di sumbu `STEER_AXIS`).
- Tangan driver menggenggam setir baru dan ikut berputar (`makeRig(d, wheel, big)`): jarak genggam 0,15 m, dan lengan otomatis sedikit memanjang bila setir model tertentu jauh dari bahu (mis. Lotus/Season 2010). Terlihat di kamera kokpit (setir berputar di depan mata), T-cam, chase, depan-samping, dll.
- Mobil non-pack (SF-19, W13, AMR26, dst.) tidak berubah: setir prosedural hanya dipasang bila mobil di `SPECIAL_IDS`, tidak punya `STEER`, dan punya `car.steer`.

## 2. Audio kontekstual (3D) — `src/audio3d.js`
- `THREE.AudioListener` menempel di kamera; tiap suara mesin lawan adalah `THREE.PositionalAudio` (sumber = osilator WebAudio lewat `setNodeSource`). Lawan yang menyalip terdengar membesar dari kiri/kanan (panning HRTF), lalu memudar di belakang.
- Hanya **4 lawan terdekat** (dalam 110 m) yang diberi suara. Nada mengikuti rpm lawan, ada efek **Doppler** (naik saat mendekat, turun saat menjauh) dan lowpass yang menumpulkan suara jauh. Keluaran lewat bus `eng`, jadi slider volume mesin berlaku.
- Suara mesin pemain tetap yang lama (2D). Bila audio 3D galat, ia mati sendiri dan game lanjut.

## 3. Post-processing efek lensa — `src/lensfx.js`
- **Rintik air di lensa** saat hujan/badai: tetes membiaskan gambar (lensa air mini) dengan kilap kecil, tumbuh, merosot pelan, lalu menguap; muncul dan hilang halus mengikuti kekuatan hujan.
- **Motion blur radial** tipis (menyebar dari tengah layar) saat ngebut: mulai ±140 km/h, penuh ±300 km/h, sedikit lebih lemah di kamera kokpit.
- **Semua gfx sama**: Ultra/Autentik lewat composer penuh; Rendah/Sedang/Tinggi lewat composer minimal (`setupLens`: RenderPass + OutputPass + shader lensa yang sama, tanpa bloom) yang baru dibuat saat hujan atau ngebut; di luar itu render langsung seperti biasa. Bila composer minimal gagal dimuat, cadangannya tetes 2D `LensDrops`.
- Catatan: `ShaderPass` menyalin uniform, jadi nilai lensa ditulis lewat `lensU` (uniform milik pass). Objek `postU` lama (grading `tunePost`) sengaja tidak disentuh agar tampilan Ultra/Autentik sama seperti v22.

## Berkas yang berubah
`src/cars.js` (setir prosedural, IK per-lengan), `src/main.js` (hook audio 3D + lensa, shader dipindah ke lensfx.js), `src/audio3d.js` dan `src/lensfx.js` (baru), `models/f10_*.glb`, `f13_*.glb`, `f14_*.glb` (33 berkas: setir bawaan dihapus + `car.steer`), `tools/patch_wheels.py` (baru), `tests/v23-test.mjs` (baru), `tests/driver-test.mjs` (regex disesuaikan), `index.html` + semua `?v=69` jadi `?v=70`. Fisika, AI, sirkuit, karier, kamera, dan mobil non-pack tidak diubah.

## Pengujian
`node tests/v23-test.mjs` (33 GLB + hook kode), `driver-test`, `run-tests`, `career-tests` (277 lulus), `newcircuits-test` (250 lulus), `smoke-main.py` dengan stub three.js (tanpa galat). Penempatan dan putaran setir dicek lewat render perangkat lunak (`tools/render.py`). **Belum diuji di WebGL/perangkat nyata** (tidak ada three.js/GPU di lingkungan build): shader lensa, panning HRTF, dan tampilan tangan di setir perlu dicoba di HP. `model-check.mjs` melaporkan `trees.json spa: lebih dari 4 entri` — sudah ada sejak v22, tidak terkait.

# APEX GP v22b — 3 kamera baru gaya F1 25

Tombol **C** / CAM sekarang: Kokpit, T-cam, **TV Pod**, **TV Pod Offset**, **Sayap depan**, Chase, Depan-samping, Belakang-samping, Drone, Rendah belakang, Pinggir lintasan.
- **TV Pod** (`camMode` 9): di atas airbox, tepat di belakang helm, memandang lurus ke depan; FOV 70-78 (melebar dengan kecepatan).
- **TV Pod Offset** (`camMode` 10): posisi sama tetapi bergeser 0,62 m ke kanan dan menoleh 5 derajat ke tengah, jadi helm/halo dan sisi bodi ikut terlihat seperti siaran TV.
- **Sayap depan** (`camMode` 11): rendah (0,4 m) di ujung hidung (titik terdepan model dihitung otomatis per mobil), ban depan dan endplate terlihat; getar lebih kuat; FOV 84-90.
- Ketiganya menempel ke bodi (ikut pitch/roll) lewat fungsi `bodyCam` di `src/main.js`. Angka posisi/FOV ada di fungsi itu. Driver tetap terlihat (hanya kokpit yang menyembunyikannya).

# APEX GP v22 — semua mobil punya driver (`?v=69`)

Satu model driver (Ayrton Senna, `models/driver_senna.glb`, sumber: Dave Love / Sketchfab, CC-BY-4.0) dipasang di kokpit **semua** mobil: 13 mobil biasa, pack Season 2014/2013/2010 (33 mobil), pemain, rival, pratinjau garasi, dan podium. Semua driver sama (sesuai permintaan, percobaan pertama).

## Dua kamera baru untuk melihat driver (tombol **C** / CAM)
Urutan sekarang: Kokpit, T-cam, Chase, **Depan-samping**, **Belakang-samping**, Drone, Rendah belakang, Pinggir lintasan.
- **Depan-samping** (`camMode` 7): 4,3 m di depan dan 1,9 m di kanan mobil, tinggi 1,3 m, menghadap ke kokpit; driver, setir (tangan ikut berputar), dan hidung mobil terlihat. Gerak halus mengikuti mobil.
- **Belakang-samping** (`camMode` 8): 3,6 m di belakang, 1,5 m di kiri, tinggi 1,55 m; terlihat helm/bahu driver dari atas dan seluruh bodi.
- Hanya `src/main.js` yang berubah untuk kamera. Nilai jarak/tinggi/FOV ada di cabang `camMode === 7` dan `8` di `updateCam`.

## Cara kerja
- Model asli ber-T-pose (lengan terentang 1,9 m, badan penuh). Diproses sekali (`tools/build_driver.py`): kaki dipotong, lengan asli dipecah jadi 2 ruas rigid per sisi (bahu->siku, siku->tangan+sarung tangan), kepala dibungkus grup `headG`, UV hasil `KHR_texture_transform` di-bake, tekstur diperkecil (jas dan kepala 1024 px), rambut jadi alpha MASK (bukan BLEND). Hasil: 2,9 MB (asli 8,9 MB). Origin model = titik mata, jadi dipasang tepat di `eye` tiap mobil.
- **Mobil detail** (`makeVisual`): kepala + jas + logo + **lengan dan sarung tangan asli model** (dibesarkan 1,15x) yang digerakkan IK 2 tulang ke setir (posisi setir dari `userData.steer`, atau `eye` + 0,55 m ke depan).
  - **Animasi** (`makeRig` di `cars.js`, tiap frame lewat `v.update`): tangan berputar bersama setir (sudut sama dengan mesh STEER), siku menekuk mengikuti; kepala menoleh ke arah tikungan (halus) dengan getar kecil saat melaju.
  - Pemain/pratinjau: kepala 12 rb segitiga + rambut.
  - Rival/podium (`clone: true`): kepala 3 rb segitiga tanpa rambut dan tanpa logo bahu, supaya 10-20 rival tidak membebani GPU HP.
- **Proxy jauh** (`makeProxy`): kepala + badan prosedural satu mesh (bola helm lama dihapus).
- Geometri, material, dan tekstur dibagi ke semua mobil; tiap mobil hanya clone graf node. Driver ditempel ke grup visual, bukan ke model bersama di cache `ready`, jadi tidak dobel.
- `loadModel` menunggu driver selesai dimuat. Kalau GLB driver gagal dimuat, game tetap jalan tanpa driver (peringatan di console).
- Kamera **kokpit** menyembunyikan driver pemain (kamera ada di dalam kepala), kaca spion juga merender tanpa driver. T-cam, chase, drone, rendah-belakang, pinggir lintasan, orbit garasi, dan podium menampilkan driver.

## Batasan percobaan ini
- Driver Senna tanpa helm (kepala + rambut), jas merah sama untuk semua tim. Belum ada helm/warna jas per tim.
- Lengan rigid tanpa skin: sendi siku/bahu bisa tampak sedikit renggang di pose ekstrem; jari tidak dianimasikan.
- Belum diuji di perangkat/browser (tidak ada three.js di lingkungan build). Yang diuji: `node tests/driver-test.mjs` (struktur GLB, indeks, ukuran, hook di `cars.js`/`main.js`), `run-tests`, `career-tests`.

## Berkas yang berubah
`src/cars.js` (loadDriver, addDriver, proxyDriver, hook di loadModel/makeVisual/makeProxy), `src/main.js` (sembunyikan di kamera kokpit dan spion), `index.html` + semua `?v=68` jadi `?v=69`, `models/driver_senna.glb` (baru), `tools/build_driver.py` (baru), `tests/driver-test.mjs` (baru). Fisika, AI, sirkuit, dan karier tidak diubah.

# APEX GP v21 — tiga sirkuit F1 baru: Spa-Francorchamps, Interlagos, Marina Bay (malam) + pemilih sirkuit minimalis (`?v=68`)

Total sekarang **17 sirkuit** (kalender karier standar 17 ronde, panjang 34, maraton 51). Semua sirkuit baru playable penuh: AI, DRS, jembatan gantry, kualifikasi, karier, dan cuaca bekerja sama seperti sirkuit lain.

| Sirkuit | Arah | Panjang | Ciri khas |
|---|---|---|---|
| **Ardennes Forest Circuit** (Spa-Francorchamps, Belgia) | searah jarum jam | 6,15 km | Hairpin La Source, tikungan Eau Rouge, lurusan Kemmel ±930 m, chicane Les Combes, Pouhon, sapuan Blanchimont, bus stop. Hutan cemara berkabut, langit mendung. Bangunan: gedung pit modern dengan menara kontrol & bendera Belgia, gereja desa berspire, biara batu bermenara, rumah pertanian Ardennes beratap batu tulis. |
| **Autodromo Paulista Interlagos** (Brasil) | berlawanan arah jarum jam | 4,48 km | Senna S di ujung lurusan start, lurusan balik panjang, infield berkelok, danau di tengah lintasan (prop air tanpa dinding dermaga). Sore tropis, palem. Bangunan: menara pit dengan bendera Brasil berkibar, jembatan kabel Ponte Estaiada (tiang X), skyline São Paulo. |
| **Marina Bay Street Circuit** (Singapura, malam) | berlawanan arah jarum jam | 4,88 km | Sirkuit jalanan 20 tikungan (90°, chicane, hairpin), lurusan di tepi teluk dengan air. Malam hari. Bangunan: Marina Bay Sands (tiga menara + SkyPark berkolam), kubah Esplanade ber-duri, patung Merlion, hutan Supertree (Gardens by the Bay), Singapore Flyer (kincir raksasa), kapal pesiar di teluk, skyline berjendela menyala. |

## Perbaikan setelah uji di perangkat (v=68)
- Interlagos: menara pit membuat `Mesh` dengan `Group` sebagai geometri -> arena gagal dibuat ("Cannot convert undefined or null to object"), pohon & prop hilang. Diperbaiki; ditambah tes statis.
- Tema Interlagos & Marina Bay tidak punya `water` -> danau/teluk tidak tergambar. Diperbaiki.
- Prop yang gagal dibuat kini dilewati (console.warn) alih-alih menggagalkan seluruh arena.

## Pemilih sirkuit minimalis
- Satu pratinjau besar garis lintasan (tanpa grid/gradasi/angka), penanda start + panah arah, lalu nama, negara, panjang, jumlah tikungan, arah, dan rekor.
- Di bawahnya strip thumbnail garis kecil yang bisa digeser (17 sirkuit muat tanpa kartu besar). Sirkuit terpilih berwarna aksen.
- `drawTrackMap(cv, Tk, {mini:true,...})` di `main.js`; tampilan lama (grid + sektor + nomor tikungan) tetap dipakai kalender karier.

## Berkas yang berubah
- `src/tracks.js` (3 layout + DRS + jembatan + air + prop), `src/themes.js` (3 tema), `src/arena.js` (prop baru `pitbuilding church abbey farmhouse pittower estaiada mbs esplanade merlion supertree`; `layout.lake` = air tanpa dinding dermaga), `models/scenery/trees.json` (3 pemetaan pohon), `src/career/data.js` + `perf.js` (kalender 17 ronde, `LAP_FIT` baru dari `tools/calibrate-lapfit.mjs`), `src/main.js`, `src/ui.css`, `index.html` (pemilih sirkuit).
- Alat desain: `tools/design/spa.json` (skala 1.25), `interlagos.json` (skala 1.35), `marina_poly.json` (skala 1.12).
- Tes: `newcircuits-test.mjs` (250 pemeriksaan geometri lulus), `career-tests.mjs` (277 lulus, disesuaikan ke 17 ronde), `career-full.mjs`, `ui-test.py` (musim 17 ronde).
- Fisika, mobil, dan sirkuit lama tidak diubah.

# APEX GP v20 — dua kamera baru saat balapan (`?v=66`)

- Tombol **C** / tombol **CAM** sekarang berputar lewat 6 kamera: Kokpit, T-cam, Chase, **Drone** (baru), **Rendah belakang** (baru), Pinggir lintasan. Orbit tetap khusus menu.
- **Drone** (`camMode` 5): 26 m di atas dan 15 m di belakang mobil, memandang ke bawah, gerak halus; bagus untuk melihat posisi tikungan dan lawan di sekitar.
- **Rendah belakang** (`camMode` 6): 0,75 m di atas aspal dan 5 m di belakang, FOV lebar (78-88 derajat, melebar dengan kecepatan) untuk sensasi kecepatan.
- Hanya `src/main.js` (kamera) dan teks bantuan di `index.html` yang diubah; fisika, AI, sirkuit, dan karier sama dengan v19.

# APEX GP v19 — dua sirkuit baru: Lone Star Circuit (Texas, AS) dan Magyar Hegy Ring (Hungaria) (`?v=65`)

- **Lone Star Circuit** (id `lonestar`, terinspirasi Circuit of the Americas): 5,20 km, 15 tikungan, berlawanan arah jarum jam. Tikungan 1 lebar di ujung lurus utama, esses cepat menurun ke hairpin, lurus belakang ±0,9 km, bagian stadion dan sapuan kiri panjang kembali ke start; radius minimum 32 m. Tema \"Padang Texas terik\" (langit panas berdebu, rumput kering). Prop: menara pandang (obstower), tiga pompa minyak yang bergerak naik-turun, turbin angin. Pohon GLB: akasia, ek, tree_whnp, semak, palem.
- **Magyar Hegy Ring** (id `magyar`, terinspirasi Hungaroring): 4,52 km, ±13 tikungan, searah jarum jam. Sempit dan berliku seperti kart besar, lurus utama ±1,2 km, radius minimum 57 m. Tema \"Bukit gandum musim panas\". Prop: vila, kapel, dua lumbung. Pohon GLB: locust, ek, beech, semak.
- Kalender karier sekarang 14 ronde (Standar 14, Panjang 28, Maraton 42). `LAP_FIT` dikalibrasi (lonestar k0 1,1652 / k1 0,0323; magyar k0 1,1899 / k1 0,0037). Fisika/AI tidak diubah; tes karier disesuaikan ke 14 ronde (274 lulus; `--full` 451 lulus). Layout: `tools/design/lonestar_poly.json` (skala 0,82) dan `magyar_poly.json` (skala 1,15), pratinjau `*_preview.png`. Prop baru: `pumpjack` di `arena.js`.

# APEX GP v18 — tiga sirkuit baru: Alpenkogel Ring (Austria), Duinkust Circuit (Belanda), Ile Verte Island Circuit (Kanada) (`?v=64`)

Tiga sirkuit baru terinspirasi sirkuit F1 yang belum ada di game, di luar Spa-Francorchamps, Interlagos, dan Marina Bay.

- **Alpenkogel Ring** (id `alpen`, terinspirasi Red Bull Ring): 4,61 km, ±10 tikungan, searah jarum jam. Lap pendek dan cepat: lurus utama ±1,4 km, hairpin T1, lurus tanjakan ±0,6 km, infield teknis, radius minimum 38 m. Tema "Padang rumput Alpen" (pegunungan bersalju, langit cerah). Prop: chalet (infield) dan kapel berkubah bawang. Pohon GLB: fir_a-d, cedar, beech, maple, semak.
- **Duinkust Circuit** (id `duin`, terinspirasi Zandvoort): 4,71 km, searah jarum jam. Hairpin Tarzan di ujung lurus utama, infield berkelok, dan tikungan akhir sapuan besar (±180°) kembali ke lurusan, radius minimum 49 m. Tema "Bukit pasir pantai Utara" (rumput kering kekuningan, langit berawan terang). Prop: dua kincir angin (baling-baling berputar) dan mercusuar. Pohon GLB: fir_c/d, pinus low poly, cedar, semak (dominan semak).
- **Ile Verte Island Circuit** (id `ile`, terinspirasi Montreal): 5,00 km, searah jarum jam. Lurus utama ±1 km dengan chicane, hairpin di ujung timur, lurus belakang ±1,6 km, chicane akhir sebelum garis start, radius minimum 34 m. Kolam/air di sisi utara (dinding dermaga), siluet kota di kejauhan. Prop: biosfer (kubah geodesik tembus pandang) dan kincir ria. Pohon GLB: maple, ek, locust, fir, semak.
- Ketiganya playable dan otomatis muncul di daftar sirkuit (dari `LAYOUTS`) dan di **kalender karier**: kalender sekarang 12 ronde (Standar 12, Panjang 24, Maraton 36). Karier yang sudah tersimpan tetap memakai kalendernya sendiri. `LAP_FIT` dikalibrasi dengan `tools/calibrate-lapfit.mjs` (alpen k0 1,1886 / k1 0,0081; duin k0 1,2208 / k1 -0,0287; ile k0 1,1803 / k1 0,0151).
- Fisika dan AI tidak diubah (`run-tests` dan `reverse-test` identik dengan v17). Yang disentuh di kode karier hanya data: `CIRCUITS`, `CIRCUIT_ORDER`, `LAP_FIT`; tes karier disesuaikan dari 9 ke 12 ronde (272 lulus; `--full` 425 lulus termasuk balapan AI penuh di 12 sirkuit).
- Layout dibuat dengan `tools/design/poly.mjs` (`alpen_poly.json` skala 1,1; `duin_poly.json` skala 1,25; `ile_poly.json` skala 0,85) dan pratinjau `tools/design/*_preview.png`. Ulangi: `node tools/design/poly.mjs tools/design/alpen_poly.json /tmp/cp.json 1.1 && python3 tools/design/plot.py alpen`.
- Prop baru (windmill, lighthouse, chalet, chapel, biosphere) prosedural di `arena.js`. `tests/newcircuits-test.mjs` kini menguji 5 sirkuit baru (108 pemeriksaan lulus), `arena-smoke`/`arena-trees-test`/`model-check` memuat 12 sirkuit. Catatan: simulasi belum mendukung elevasi, jadi tanjakan/bank (Red Bull Ring, Zandvoort) hanya tercermin pada bentuk lintasan dan tema.

# APEX GP v17 — dua sirkuit baru: Rimba Raya (Malaysia) dan Kaspia Old Town (Baku) (`?v=63`)

- **Rimba Raya International Circuit** (id `rimba`, terinspirasi Sepang): 5,24 km, 15 tikungan, searah jarum jam. Dua lurusan panjang (lurus utama ±1,1 km, lurus belakang ±0,7 km), hairpin T1/T2 dan T4, infield teknis, radius minimum 31 m. Tema "Hutan tropis lembap" (langit hijau-biru, kabut hangat, kerikil laterit). Prop: menara kembar dan masjid (prosedural). Pohon GLB: palem (date, coconut, palm_a-d), jungle_tree, tree_gn, tree_whnp, maple_tree, semak.
- **Kaspia Old Town Street Circuit** (id `kaspia`, terinspirasi Baku): 5,40 km, ±21 tikungan, berlawanan arah jarum jam. Lurus utama 1,9 km menyusuri laut (air + dinding dermaga), tangga tikungan 90° di sisi timur, bagian kota tua sempit ("castle") dengan Menara Maiden, kurva lebar sebelum lurusan, radius minimum 17,6 m. Tema "Kota tua tepi laut" (gedung batu kapur, laut). Prop: Flame Towers, Menara Maiden, kincir ria, 8 yacht di laut. Pohon GLB: cypress, date/coconut palm, tree_whnp, acacia, beech, semak.
- Keduanya playable dan muncul di daftar sirkuit (otomatis dari `LAYOUTS`) dan di **kalender karier**: kalender sekarang 9 ronde (Standar 9, Panjang 18, Maraton 27). Karier/championship yang sudah tersimpan tetap memakai kalendernya sendiri. `LAP_FIT` dikalibrasi dengan `tools/calibrate-lapfit.mjs` (rimba k0 1,2004 / k1 0,0046; kaspia k0 1,1551 / k1 0,0299). Estimasi lap model: rimba ±1:47, kaspia ±1:54 (tes fisika asli: 108,8 s dan 115,2 s untuk tim teratas).
- Fisika dan AI tidak diubah (`run-tests`/`reverse-test` identik dengan v14). Yang disentuh di kode karier hanya data: `CIRCUITS`, `CIRCUIT_ORDER`, `LAP_FIT`; tes karier disesuaikan dari 7 ke 9 ronde.
- Layout dibuat dengan `tools/design/poly.mjs` (poligon [x,z,r] + fillet; berkas `rimba_poly.json` skala 0,74, `kaspia_poly.json` skala 0,9) dan `tools/design/plot.py` (pratinjau PNG). Ulangi: `node tools/design/poly.mjs tools/design/rimba_poly.json /tmp/cp.json 0.74 && python3 tools/design/plot.py rimba`.
- Prop baru (menara kembar, masjid, Flame Towers, Maiden) dibuat prosedural di `arena.js`; daftar prop per sirkuit ada di `tracks.js` (`props: [{t, x, z, r, s}]`), jadi gampang diganti GLB nanti.
- Tes baru: `node tests/newcircuits-test.mjs` (panjang, radius, jarak antar-bagian, prop di luar lintasan/air, DRS dan jembatan di lurusan). `arena-smoke`, `arena-trees-test`, `model-check` otomatis memuat 9 sirkuit.

# APEX GP v16 — nol pohon prosedural (`?v=62`)

- **Semua sirkuit memakai pohon GLB saja.** `trees.json` v16 tidak punya entri `proc`/`fallback`; `model-check` menggagalkan tes bila ada. lowpoly_a/b dihapus dan diganti low poly dari `low_poly_forest_tree_pack` (lpf_*) dan `trees_and_bush_pack_lowpoly` (tb_*).
- **Berkas gagal/hilang:** tidak diganti prosedural. Bobotnya dibagi ke model GLB lain di sirkuit yang sama (total bobot tetap). Pohon prosedural lama hanya sisa pengaman terakhir bila SEMUA GLB satu sirkuit gagal dimuat (agar sirkuit tidak kosong). Entri `proc` diabaikan kecuali `settings.allowProcedural = true` (bawaan false).
- **Tinggi per berkas:** `height` boleh angka (semua berkas satu entri) atau daftar sepanjang `file`, mis. fir_d 9 m dan fir_a 14 m.
- Penempatan, grafik (Rendah 0 / Sedang setengah / Tinggi+ penuh), bayangan, malam gelap, material aman: sama dengan v15 (bagian di bawah). Fisika/AI/karier tidak disentuh.
- Yang masih prosedural BUKAN pohon: bangunan dan prop (villa, campanile, ferris wheel, pagoda, torii, kapal pesiar, kasino, menara, mesa, hangar, turbin, barn, sphere, hotel, pyramid), jembatan, tribun. Itu butuh GLB lain.

## Pemetaan v16 (trees.json)

| Sirkuit | Model (bobot entri; varian dalam satu entri berbagi bobot) |
|---|---|
| Apex Ring | fir_a/b/c/d 0,55 (14/14/12/9 m); cedar_tree 0,20 (15); red_cedar 0,15 (15); cypress_tree 0,10 (12) |
| Monte Aurelio | cypress_tree 0,30 (12); beech_tree 0,25 (11); oak_tree + oak_hero_a/b/c 0,30 (10); tree_whnp 0,15 (11) |
| Sakura Ridge | cherry_a/b/c + sakura_lp 0,40 (8/8/8/7); cedar_tree 0,30 (15); maple_a/b/maple_tree 0,15 (9/9/8); beech_tree 0,15 (10) |
| Porto Marisa | cypress_tree 0,30 (12); date_palm, coconut_palm (10), palm_a/b/c/d (7) 0,45; acacia_tree + tree_whnp 0,15 (8/11); bush, hazelnut_bush, tb_bush_a 0,10 (1,5/2,5/1,8) |
| Sahra Dunes | acacia_tree 0,30 (8); date_palm + coconut_palm 0,20 (10); bush, tb_bush_b, tb_bush_c, hazelnut_bush 0,35 (1,5/1,8/1,4/2,5); tree_whnp 0,15 (11) |
| Wolds Airfield | oak_hero_a/b/c 0,25 (10); oak_tree 0,20 (10); locust_a/b/c + oak_pair 0,25 (12/12/12/8); tree_tall, tb_tree_a, tb_tree_b 0,30 (14/9/7) |
| Neon Strip | lpf_a/b/c/d, lpf_bg_a, tb_pine_a/b, tb_tree_a/b 0,40 (low poly); tree_gn + jungle_tree 0,20 (12/16); coconut/date/palm_a-d 0,25; bush, tb_bush_a, tb_bush_c 0,15 |

Tinggi akhir di arena = tinggi nominal x skala acak (Apex x0,8–1,9, lainnya x0,75–1,65).

## 12 GLB baru

| Berkas asli | MB | Segitiga | Jenis | Hasil prep (segitiga) | Catatan |
|---|---|---|---|---|---|
| realistic_fir_trees_pack_lods_gameready | 17,2 | 110.986 | konifer (fir), 9 pohon x 4 LOD | fir_a 2176, fir_b 2076, fir_c 2173, fir_d 1856 | dipakai LOD2 dari 4 pohon; billboard LOD3 dibuang |
| base_tree_pack_01 | 12,4 | 107.051 | ek Inggris, 5 pohon | oak_hero_a 3840, oak_hero_b 3831, oak_hero_c 3831 | 3 pohon dipakai (daun semi + panas); batang 15k disederhanakan; hasil agak jarang/ramping; > 1.500 |
| hazelnut_bush | 6,3 | 76.772 | semak | hazelnut_bush 1992 | sangat berat (daun berupa mesh); disederhanakan keras |
| maple_tree | 4,5 | 45.100 | berdaun lebar (hijau) | maple_tree 2173 | batang 37k disederhanakan |
| whnp3v2jflkw-_tree | 3,5 | 13.724 | kanopi datar (mirip akasia) | tree_whnp 2167 | pbrSpecularGlossiness wajib (dikonversi); ukuran asli 0,04 unit |
| date_palm | 7,3 | 9.941 | palem kurma | date_palm 2119 | > 1.500 |
| sakura_tree_01_low_poly | 2,3 | 7.007 | sakura | sakura_lp 2172 | > 1.500 |
| coconut_palm | 11,8 | 6.630 | palem kelapa (2 batang) | coconut_palm 2255 | > 1.500 |
| low_poly_forest_tree_pack | 10,3 | 3.747 | spruce low poly + latar | lpf_a 630, lpf_b 624, lpf_c 624, lpf_d 285, lpf_bg_a 108 | batu dibuang; lpf_d berwarna musim gugur |
| palm_trees | 1,7 | 2.857 | palem bergaya, 4 pohon | palm_a 591, palm_b 563, palm_c 563, palm_d 1140 | KHR_materials_unlit diabaikan (memakai cahaya biasa) |
| trees_and_bush_pack_lowpoly | 6,8 | 212 | pinus/pohon/semak kartu | tb_pine_a 8, tb_pine_b 16, tb_tree_a 12, tb_tree_b 12, tb_bush_a 52, tb_bush_b 18, tb_bush_c 10 | hanya 8–52 segitiga per model (kartu) |
| bush | 0,4 | 96 | semak | bush 96 | |

Pratinjau semua model: `python3 tools/preview_trees.py` (hasil `/tmp/trees_sheet.png`).

# APEX GP v15 — pohon dari model GLB sendiri (`?v=61`, dilanjutkan v16 di atas)

- **Semua sirkuit memakai pohon GLB** dari `models/scenery/`. Pemetaan sirkuit → model ada di `models/scenery/trees.json` (data, bukan kode). Fisika/AI/karier tidak disentuh (`run-tests` dan `reverse-test` identik dengan v14, career 267 lulus).
- **Alur:** `main.js` memanggil `preloadTrees()` (src/scenery.js) SEKALI sebelum `buildArena` pertama (top-level `await`, tampil "Memuat pohon…"). Semua GLB dimuat async dan di-cache; berhasil, gagal, hilang, atau timeout, build dimulai sesudahnya. Setelah itu `loadTrack` tetap sinkron (cache sudah penuh). GLB gagal → pohon prosedural lama (`fallback` di trees.json, atau daftar `trees` di `themes.js` secara proporsional). `trees.json` hilang/rusak → semua sirkuit memakai pohon prosedural v14 persis.
- **Normalisasi otomatis (runtime):** tiap GLB digabung ke ruang dunia, pivot di tengah-bawah batang (pusat bbox 4% simpul terbawah, min Y = 0), skala seragam ke tinggi 1 m; tinggi sirkuit (`height`) dikalikan per instance bersama skala acak (x0,75–1,65; Apex x0,8–1,9). Satu `THREE.InstancedMesh` per mesh GLB; semua bagian satu pohon berbagi `instanceMatrix` dan `instanceColor` yang sama (tidak ada klon objek per pohon).
- **Penempatan tidak berubah:** posisi acak (rng sirkuit yang sama), rotasi Y acak, skala acak, variasi warna (tint), jarak minimal ke lintasan, area terlarang (lintasan, air, tribun, bangunan, prop). Daun memakai `alphaTest` (bukan blending) dan `DoubleSide`; material `MeshStandardMaterial` polos (tanpa clearcoat, normal map, emissive). Malam (Neon Strip): warna material pohon dikali `nightDarken` (0,5), tidak bercahaya.
- **Grafik:** Rendah = 0 pohon, Sedang = setengah, Tinggi/Ultra/Autentik = penuh (logika `main.js` tidak diubah; semua mesh pohon ada di `arena.trees`). Bayangan pohon tetap mengikuti `out.setShadows`. Mesh pohon GLB memakai `frustumCulled = false` (hutan mengelilingi lintasan; mencegah bounding sphere basi saat jumlah diubah).
- **Anggaran segitiga (opsional):** `settings.triBudget` di trees.json (0 = mati, jumlah pohon penuh sesuai permintaan). Isi mis. `2500000` bila FPS di HP turun; jumlah pohon diskalakan agar total segitiga ≤ angka itu. `maxTrisPerTree` (12000): GLB di atas itu otomatis diabaikan (pohon prosedural) supaya berkas mentah berat tidak melumpuhkan game.

## Pemetaan sirkuit → pohon (trees.json)

| Sirkuit (id) | Model (bobot, tinggi nominal) |
|---|---|
| Apex Ring (`apex`) | cedar_tree 0,60 · 15 m; red_cedar 0,25 · 15 m; cypress_tree 0,15 · 12 m |
| Monte Aurelio (`monte`) | cypress_tree 0,30 · 12 m; beech_tree 0,30 · 11 m; oak_tree 0,25 · 10 m; prosedural `umbrella` 0,15 |
| Sakura Ridge (`sakura`) | cherry_a/b/c 0,40 · 8 m; cedar_tree 0,30 · 15 m; maple_a/b 0,15 · 9 m; beech_tree 0,15 · 10 m |
| Porto Marisa (`porto`) | cypress_tree 0,35 · 12 m; acacia_tree 0,25 · 8 m; prosedural `palm` 0,40 |
| Sahra Dunes (`sahra`) | acacia_tree 0,35 · 8 m; prosedural `scrub` 0,50; prosedural `palm` 0,15 |
| Wolds Airfield (`wolds`) | oak_tree 0,30 · 10 m; locust_a/b/c 0,25 · 12 m; oak_pair 0,25 · 8 m; tree_tall 0,20 · 14 m |
| Neon Strip (`neon`) | lowpoly_a/b 0,30 · 9 m; tree_gn 0,20 · 12 m; jungle_tree 0,20 · 16 m; prosedural `scrub` 0,30 |

Tidak ada model palem atau semak di set ini, jadi palem/scrub/umbrella prosedural lama tetap dipakai di Monte, Porto, Sahra, Neon. Tinggi akhir di arena = tinggi nominal x skala acak.

## Cara menambah / mengganti pohon

1. **GLB mentah berat?** Jalankan `python3 tools/prep_trees.py <folder_glb_mentah>` (butuh numpy, pillow, scipy, `cc`). Katalog ada di `tools/prep_trees.json` (`out`, `src`, `prims` untuk memecah paket pohon, `exclude`, `type`, `height`, `tris`). Alat ini memilih satu pohon per berkas, membuang tekstur kosong/rusak, mengubah specular-glossiness → baseColor, menyederhanakan batang (QEM + clustering), menjarangkan kartu daun (komponen acak, diperbesar ≤3x), mengecilkan tekstur (batang 256, daun 512), dan menulis `models/scenery/<out>.glb` + `_prep_report.json`. `python3 tools/preview_trees.py` membuat lembar pratinjau (`/tmp/trees_sheet.png`).
2. **Atau langsung:** taruh `.glb` di `models/scenery/` (nama hanya huruf/angka/`_`/`-`/`.`). Tanpa prep, berkas tetap dimuat dan dinormalkan, tetapi harus ≤ `maxTrisPerTree` segitiga.
3. Edit `models/scenery/trees.json`: tambah/ubah entri `{ "file": "nama.glb" (atau ["a.glb","b.glb"] = varian berbagi bobot), "weight": 0.3, "height": 12, "type": "broadleaf", "fallback": "broad" }`. Entri `{ "proc": "palm", "weight": 0.4 }` = pohon prosedural lama. Bobot dinormalkan saat runtime. 1–4 entri per sirkuit disarankan. Tambah `?v=` (naikkan versi) bila browser menyimpan cache.
4. **Syarat GLB:** glTF 2.0 biner (`.glb`) tanpa Draco/Meshopt/KTX2 dan tanpa extension wajib; Y ke atas; mesh statis (tanpa skin/animasi); tiap mesh punya `POSITION`, `NORMAL`, `TEXCOORD_0`, `indices`; tekstur baseColor PNG/JPEG (≤1024 px); daun/ranting bertekstur alfa memakai `alphaMode: MASK`. Ideal ≤ 1.500 segitiga per pohon (angka di atas itu mahal: 1.400–2.800 pohon x segitiga), dan satu pohon per berkas (paket pohon dipecah dengan `prims` di katalog prep). Normal map, ORM, emissive, clearcoat diabaikan.
5. Cek: `node tests/model-check.mjs` (struktur + peringatan > 1.500 segitiga) dan `node tests/arena-trees-test.mjs`.

## Hasil prep model (berkas asli → models/scenery/)

| Berkas asli | MB | Segitiga | Jenis | Catatan |
|---|---|---|---|---|
| acacia_tree | 7,9 | 8.123 | akasia (kanopi datar) | > 1.500 |
| beech_tree | 7,5 | 6.017 | berdaun lebar | > 1.500; tinggi asli 3,8 unit |
| cedar_tree | 5,1 | 20.695 | konifer (sedar) | > 1.500; akar menjorok 2 m di bawah Y=0 |
| cherry_blossom_trees | 18,1 | 156.838 | berbunga (sakura), paket 3 pohon | sangat berat; dipecah jadi cherry_a/b/c; cherry_b paling jarang |
| cypress_tree | 9,1 | 29.205 | kolumnar (cemara Italia) | > 1.500; 2 bagian kecil tanpa tekstur dibuang |
| jungle_tree | 13,9 | 124.671 | tropis berdaun lebar | sangat berat; tekstur `branches` kosong dibuang; daun dijarangkan 228 dari 16.079 kartu |
| locust_tree_pack | 6,1 | 18.126 | berdaun lebar, paket 3 pohon | dipecah locust_a/b/c |
| maple_trees | 21,5 | 165.167 | berdaun lebar (merah musim gugur), paket 3 pohon | sangat berat; hanya 2 dari 3 pohon dipakai (maple_a/b) |
| oak_tree | 2,5 | 7.112 | berdaun lebar (ek) | butuh KHR_materials_pbrSpecularGlossiness; ukuran asli ~43.000 unit; > 1.500 |
| oak_trees | 9,3 | 14.475 | ek kecil (sepasang) | 198 simpul; satu objek "oak_pair" |
| tree | 5,4 | 32.000 | berdaun lebar tinggi-ramping | > 1.500 |
| tree_gn | 24,1 | 22.577 | berdaun lebar dengan sulur | pbrSpecularGlossiness wajib; 16 gambar; hasil prep 1,2 MB |
| tree_low_poly_lowpoly | 0,2 | 1.629 (2 pohon x ~815) | berdaun lebar bergaya | dipecah lowpoly_a/b; BLEND dengan alfa 0,82 diubah ke MASK |
| western_red_cedar_inspired… | 11,4 | 48.034 (22.322 pohon + 5.960 daun + 19.752 jamur) | konifer (redwood/cedar) | **TEKSTUR DAUN RUSAK** (aliran PNG terpotong): ~76% bagian atas terbaca, sisanya kosong, jadi daun lebih jarang; jamur dibuang; dipakai sebagai red_cedar |

Hasil prep: 20 berkas `models/scenery/*.glb`, 0,2–1,2 MB, 813–2.517 segitiga (semua > 1.500 kecuali lowpoly_a/b) — tercantum di `node tests/model-check.mjs`.

# APEX GP v14 — pack "SEASON 2010" + Special Season 33 mobil + UI garasi dirampingkan

- **11 mobil F1 2010 baru** (semua playable, `?v=60`): Ferrari F10, Red Bull RB6, McLaren MP4-25, Williams FW32, Force India VJM03, Renault R30, Toro Rosso STR5, Sauber C29, Lotus T127, Hispania F110, Virgin VR-01. Fisika, gravitasi/suspensi, ban, roda berputar dan roda depan berbelok memakai kode yang sama dengan mobil lain (`run-tests` identik, career 267 lulus). Animasi spesial pack (kartu masuk bergantian, banner emas, nama bersinar, mobil jatuh + memantul + cincin emas + putaran kamera) berlaku juga untuk mobil 2010.
- **Special Season sekarang 33 mobil** (2010 + 2013 + 2014). Tombol menu utama "★ Special Season" membuka garasi di tab Special. Garasi punya 5 tab geser: `SEMUA` (46), `★ SPECIAL` (33), `★ 2014`, `★ 2013`, `★ 2010` (masing-masing 11). Tab 2010 hanya menampilkan 11 mobil 2010; ◀ ▶ berputar di dalam pack.
- **Balapan Cepat → Mobil lawan:** tambah chip `★ Season 2010` (Campuran, 2014, 2013, 2010, Special).
- **UI garasi dirampingkan:** tab pack memakai nama pendek, tombol Kondisi hanya menampilkan kata "Kondisi" (pilihan waktu/cuaca tetap di panel), kartu mobil dan tombol Pilih lebih kecil, banner pack dipendekkan, tombol Kembali lebih ringkas. Dicek dengan tiga ukuran layar (740x360, 640x320, 360x740): tidak ada elemen yang saling menimpa.
- **Pembuatan model:** `python3 tools/normalize2010.py <folder_glb_mentah>`. GLB 2010 sudah berorientasi depan = +Z (ban depan sempit), jadi tidak perlu diputar; roda dikelompokkan dengan jalur `comp` + opsi `pad`. Gaya material dipilih dari nama (Body = cat, Chassis, Meshpart2 = ban, Meshpart3 = pelek). 2,0–2,1 MB, ~34–39 ribu segitiga per mobil.
- **Nama/tim:** Renault R30, Sauber C29, Lotus T127 diberi warna sesuai tim 2010; warna di kartu hanya aksen, cat mobil asli dari tekstur model.
- **Batas jujur:** tidak ada setir terpisah (tanpa animasi setir, sama seperti pack 2013/2014); render hanya diuji lewat tes struktur, UI dengan three.js tiruan, dan pratinjau perangkat lunak (orientasi, posisi roda, ukuran ban benar); belum dilihat di GPU/three.js asli. Jika ada mobil tampak aneh, coba `?mat=basic`.
- Tes: `node tests/model-check.mjs` (46 model OK), `python3 tests/make-three-stub.py /tmp/stub && python3 tests/garage-packs-test.py` (diperbarui untuk 5 tab dan 2010), `ui-test` 543, `career-tests` 267, `smoke-main` tanpa galat.

# APEX GP v13 — pack "SEASON 2013" + "SPECIAL SEASON"

- **Menu utama:** tombol emas "★ Season 2014" diganti **★ Special Season** (22 mobil F1 2013 + 2014). Tombol ini membuka garasi di tab Special Season.
- **Garasi punya 4 tab pack** (geser mendatar): `SEMUA MOBIL` (35), `★ SPECIAL SEASON` (22), `★ SEASON 2014` (11), `★ SEASON 2013` (11). Menekan tab **Season 2013** hanya menampilkan 11 mobil 2013; tombol ◀ ▶ berputar di dalam pack.
- **11 mobil baru** (semua playable, `?v=59`): Mercedes F1 W04, Red Bull RB9, Ferrari F138, McLaren MP4-28, Williams FW35, Force India VJM06, Lotus E21, Toro Rosso STR8, Sauber C32, Marussia MR02, Caterham CT03. Fisika, gravitasi/suspensi, ban, roda berputar dan roda depan berbelok memakai kode yang sama dengan mobil lain (`run-tests` identik, career 267 lulus). Animasi spesial pack (kartu masuk bergantian, banner emas, nama bersinar, mobil jatuh + memantul + cincin emas + putaran kamera) berlaku juga untuk mobil 2013.
- **Balapan Cepat → Mobil lawan:** `Campuran`, `★ Season 2014`, `★ Season 2013`, `★ Special Season` (mobil pemain dikeluarkan dari pool).
- **Pembuatan model:** `python3 tools/normalize2013.py <folder_glb_mentah>`. GLB 2013 berorientasi depan = −X (ban depan sempit di −X, ban belakang lebar di +X) dan rodanya terpecah jadi banyak komponen (ban, pelat, hub), jadi skrip memutar model +90° terhadap Y dan memakai opsi baru `pad` di `normalize45.py` untuk mengelompokkan seluruh bagian roda. Hasil: 1,9–2,1 MB, ~35–38 ribu segitiga per mobil.
- **Nama mobil:** nama berkas sumber untuk tiga mobil tidak cocok dengan mobil 2013 asli (`Mercedes W09 EQ`, `McLaren MP4-27`, `Toro Rosso STR7`); di game dinamai sesuai mobil 2013 (W04, MP4-28, STR8). Ubah di `src/cars.js` bila model aslinya memang berbeda.
- **Batas jujur:** tidak ada setir terpisah (tidak ada animasi setir, sama seperti pack 2014); render hanya diuji lewat tes struktur dan UI dengan three.js tiruan, belum dilihat di GPU/three.js asli. Jika ada mobil tampak aneh, coba `?mat=basic`.
- Tes: `python3 tests/make-three-stub.py /tmp/stub && python3 tests/garage-packs-test.py` (32 pemeriksaan; menggantikan `garage14-test.py`), `node tests/model-check.mjs` (35 model OK), `ui-test` 544, `career-tests` 267.

# APEX GP v12 — rombak UI "Carbon & Signal"

- **Semua gaya pindah ke `src/ui.css`** (dulu inline di `index.html`). Bahasa desain: karbon gelap, huruf kondensed miring ala siaran F1 (Barlow Condensed, dimuat dari Google Fonts; tanpa internet otomatis jatuh ke font kondensed sistem), satu motif bentuk (sudut terpotong), merah sinyal hanya untuk aksi utama, emas khusus Season 2014.
- **Menu utama:** dua kolom (logo + FPS Boost di kiri, daftar mode di kanan), tidak perlu scroll di HP landscape.
- **Garasi:** mobil kini mendapat ~70% layar. Waktu & Cuaca dilipat ke tombol **Kondisi**; daftar mobil dan tombol Pilih jadi satu strip tipis di bawah.
- **HUD:** kotak posisi + menara waktu F1 (baris pemain diblok putih), sektor berwarna, dashboard gigi/kecepatan/RPM/ERS, tombol sentuh lebih kecil dan transparan.
- **Sirkuit, setelan, setup, pengaturan, cara main, jeda, hasil, karier:** gaya dan tata letak 2 kolom yang padat. ID/kelas yang dipakai JS tidak diubah; fisika/AI tidak disentuh.
- Tes: `ui-test` 544 lulus, `career-tests` 267 lulus.

# APEX GP — simulator balap formula (prototipe fase 2)

# APEX GP v11 — pack "SEASON 2014" (11 mobil F1 2014)

- **Garasi punya tab pack** (geser mendatar): `SEMUA MOBIL` (24) dan `★ SEASON 2014` (11). Memilih tab Season 2014 hanya menampilkan mobil 2014; tombol ◀ ▶ juga berputar di dalam pack. Menu utama punya tombol emas **★ SEASON 2014** yang langsung membuka garasi di pack itu; tombol Garasi biasa membuka pack milik mobil terpilih.
- **11 mobil baru** (semua playable, `?v=56`): Mercedes W05, Red Bull RB10, Ferrari F14 T, McLaren MP4-29, Williams FW36, Force India VJM07, Lotus E22, Toro Rosso STR9, Sauber C33, Marussia MR03, Caterham CT05. Fisika, gravitasi/suspensi, ban, putaran roda, roda depan berbelok, dan kamera kokpit memakai kode yang sama dengan mobil lain (fisika identik: `run-tests` identik, career 267 lulus).
- **Animasi spesial pack:** kartu mobil masuk bergantian dari kanan, banner emas, tombol/tab berkilau, nama mobil bersinar, dan saat mobil 2014 dipilih di garasi ia **jatuh dari atas, memantul, lalu cincin emas melebar** sambil kamera berputar sekali.
- **Balapan Cepat → Setelan Balapan → "Mobil lawan":** `Campuran` (seperti sebelumnya) atau `★ Season 2014` (semua lawan memakai mobil 2014; mobil pemain dikeluarkan dari pool).
- **Pembuatan model:** `python3 tools/normalize2014.py <folder_glb_mentah>` memakai jalur `comp` di `normalize45.py` (roda = komponen silinder terhubung, dipisah jadi `W_FL/W_FR/W_RL/W_RR`, skala wheelbase 3,6 m, depan +Z). Nama material GLB 2014 semuanya "MIRRORS.013_NN" (dulu dibaca sebagai cermin), jadi metallic/roughness dihitung dari nilai aslinya; ditambah opsi `dia` (batas diameter ban) agar Red Bull/Caterham tidak salah mendeteksi roda. 2,2–3,5 MB per mobil, 38–55 ribu segitiga.
- **Batas jujur:** model 2014 tidak punya setir terpisah (tidak ada animasi setir, sama seperti AMR23), cat tidak memakai clearcoat mode Autentik, dan render hanya diuji lewat tes struktur (`tests/model-check.mjs`, 24 model OK) dan UI dengan three.js tiruan; belum dilihat di GPU/three.js asli. Jika ada mobil tampak aneh, coba `?mat=basic` untuk diagnosa.
- Tes baru: `python3 tests/make-three-stub.py /tmp/stub && python3 tests/garage14-test.py` (18 pemeriksaan UI pack). `tests/model-check.mjs` kini mengenali field `pack`.


# APEX GP v10.1 — pilihan Waktu & Cuaca kini ada di layar Setelan Balapan, Pengaturan, dan form karier/championship (sebelumnya hanya di bawah menu utama, tersembunyi). `?v=54`; `tests/ui-test.py` disesuaikan ke 7 ronde (544 lulus).

# APEX GP v10 — cuaca & waktu, perbaikan galat "reading 'res'"

**Waktu** (Bawaan / Pagi / Siang / Sore / Malam / Acak) dan **Cuaca** (Cerah / Panas / Hujan / Badai / Acak) ada di menu utama, berlaku di SEMUA sirkuit dan mode (balapan cepat, time trial, karier, championship). Pilihan "Acak": karier deterministik per event (kualifikasi dan balapan seronde sama), balapan cepat acak tiap balapan.
- **Visual:** langit/matahari/kabut/pencahayaan per waktu (malam: bulan, bintang, lampu depan mobil; pagi/sore: cahaya hangat rendah). Panas: kabut debu hangat, cahaya lebih keras. Hujan/Badai: langit kelabu, kabut rapat, hujan 7000 garis di GPU, aspal basah (lebih gelap, licin, memantulkan langit), suara hujan, kilat saat Badai, lampu depan menyala bila gelap.
- **Fisika:** grip ban bergantung cuaca. Kompon baru **Intermediate** dan **Wet** (juga di Setup). Slick di hujan sangat licin; di jalan kering ban hujan lambat. Pemain otomatis dipasangi Inter/Wet saat hujan (hanya untuk balapan itu, setup tersimpan tidak berubah). AI memakai ban yang cocok dan melambat (hujan x0,93, badai x0,88). Panas: daya mesin -1,5%, grip -1,5%, ban mulai lebih panas. Tanpa cuaca (Cerah) fisika identik dengan sebelumnya (run-tests identik).
- Tes: `node tests/weather-test.mjs` (hujan ~4% / badai ~8% lebih lambat per lap, tanpa tabrakan tambahan untuk AI di 3 sirkuit).
- Batas jujur: sirkuit belum punya tiang lampu sendiri, jadi malam diterangi bulan + lampu depan; efek hujan belum menyertakan percikan (spray) dari ban.
- **Galat `Cannot read properties of undefined (reading 'res') @main.js?v=8`:** itu terjadi pada halaman LAMA yang masih tersimpan di browser (subtitle "3 sirkuit", `main.js?v=8`) yang membaca pengaturan grafik baru ("autentik") dari penyimpanan bersama. Perbaikan: `index.html` membuang service worker/cache lama, ada `sw.js`/`service-worker.js` pembersih, `serve.py` kini `no-store` untuk HTML/JS, dan pengaturan yang tidak dikenal otomatis kembali ke default. Jika masih muncul: tutup semua tab localhost:8080 lalu buka lagi (atau hapus data situs).
- Menu utama kini bisa di-scroll (layar landscape), baris Waktu/Cuaca/FPS Boost ada di bawah tombol. `?v=53`.

# APEX GP v9 — semua sirkuit playable di Karier & Championship

- Kalender karier/championship sekarang memakai **semua 7 sirkuit**: Apex Ring, Monte Aurelio, Sakura Ridge, Porto Marisa, Sahra Dunes, Wolds Airfield, Neon Strip. Format: Standar 7 ronde, Panjang 14 (tiap sirkuit 2x), Maraton 21 (3x). Save lama tetap memakai kalender 3 ronde miliknya; musim baru memakai 7.
- Model waktu lap AI (`LAP_FIT` di `src/career/perf.js`) dikalibrasi untuk 4 sirkuit baru dengan `node tools/calibrate-lapfit.mjs porto sahra wolds neon` (sebelumnya jatuh ke kalibrasi Apex sehingga kualifikasi AI meleset).
- Achievement "perfect" kini menuntut musim Standar penuh 7 ronde.
- Tes: `career-tests` 267 lulus; `--full` (fisika asli) 360 lulus: model lap dalam 1,5% di 7 sirkuit dan satu musim 7 balapan disimulasikan lewat engine karier. Fisika identik. `?v=52`.

# APEX GP v8 — mode FPS Boost (menu utama)

Menu utama punya pilihan **FPS Boost: Mati / Boost / Maks** (tersimpan di `cfg.boost`). Resolusi tidak pernah diturunkan.
- **Boost** (hampir tak terlihat): culling frustum untuk mobil lawan (sebelumnya semua ~270k segitiga/mobil digambar walau di belakang kamera dan ke peta bayangan), peta bayangan diperbarui tiap 2 frame, MSAA maks 4x, HUD diperbarui tiap 2 frame.
- **Maks**: semua Boost + bayangan tiap 3 frame, tanpa bloom/grading, tanpa spion, tanpa bayangan pohon, pixel ratio maks 2, HUD tiap 3 frame.
- Fisika/AI identik (run-tests identik, career 263 lulus). `?v=51`.

# APEX GP v7 — grafis "Autentik" (AAA) dan penghapusan semua limiter

- **Opsi grafis baru "Autentik (AAA)"** (Pengaturan -> Grafik): resolusi asli layar (pr sampai devicePixelRatio), MSAA sampai 8x (sesuai GPU), tekstur sirkuit 3x (aspal 1536 px), pohon 2x lebih rapat (2800), bayangan 4096 lebih lembut, kabut 1,5x lebih jauh, lampu isi pantulan tanah, clearcoat pada cat mobil (MeshPhysicalMaterial polos tanpa peta tambahan; bisa dipasang/dilepas langsung), bloom lebih kuat, dan grading sinema (kontras S-curve, saturasi, nada hangat/dingin, aberasi kromatik tepi, grain film). Shader grading sudah diuji kompilasi di WebGL2.
- **Limiter dihapus:** batas model lawan (RIV), LOD, sembunyi > 450 m, batas bayangan 90 m, auto-turun resolusi, dan unload model. Semua mobil selalu detail penuh dengan bayangan.
- Tata letak sirkuit TIDAK diubah (fisika, rekor, dan tes karier bergantung padanya); yang dirombak adalah rendernya (tekstur, pencahayaan, atmosfer, vegetasi). Aturan batas lintasan juga tidak disentuh.
- Autentik berat untuk HP: loading awal lebih lama (aspal & tekstur 3x), memori GPU besar. Jika crash/lambat, pilih Ultra. Jika bodi mobil bermasalah di Autentik, coba `?mat=basic`.
- Fisika/AI identik (run-tests identik, career 263 lulus). `?v=50`.

# APEX GP v6 — anti buram, anti layar hitam, performa

- **Penyebab makin buram:** auto-turun resolusi (`pr`) tiap FPS < 38 selama 2 dtk, tidak pernah naik lagi; tiap perubahan juga me-resize canvas -> layar hitam berkedip. Dihapus total; `setPR` tidak melakukan apa pun bila nilainya sama.
- **Siap penuh sebelum start:** `warmUp()` (loading "Menyiapkan grafik penuh…") memuat pasca-proses, mengompilasi semua shader, mengunggah semua tekstur ke GPU, dan merender awal (peta bayangan) sebelum balapan jalan.
- **Hemat GPU tanpa turun kualitas:** hanya lawan < 90 m yang menggambar bayangan; blur latar (`backdrop-filter`) panel HUD dihapus.
- Fisika/AI/sirkuit tidak berubah (run-tests identik, career 263 lulus). `?v=49`.

# APEX GP v5 — semua lawan HD sejak awal balapan

Masalah: model lawan dulu dimuat bertahap di tengah balapan dan berganti dari proxy lowpoly ke model detail (lalu dibuang lagi), sehingga kualitas turun-naik.
- Saat balapan dimulai, **semua model lawan dimuat dulu** di layar loading ("Memuat lawan i/n"), lalu setiap lawan langsung memakai model detail penuh.
- Tidak ada proxy lowpoly, tidak ada pergantian detail, dan tidak ada unload model selama balapan. Lawan hanya disembunyikan bila > 450 m dari kamera.
- Batas model BERBEDA per balapan (`RIV` di `src/main.js`): rendah 4, sedang 6, tinggi 8, ultra 11; lawan sisanya memakai ulang model yang sudah dimuat (bukan versi buram). Karier tetap memakai mobil tiap tim. Naikkan `RIV` bila HP kuat; turunkan bila memori GPU habis.
- Konsekuensi: loading awal balapan lebih lama (sampai ~10 MB per model berbeda) dan beban render lebih berat (tiap lawan ~270k segitiga). Jika FPS turun, turunkan level grafik.
- Fisika, AI, sirkuit tidak berubah (run-tests identik, career-tests 263 lulus). `?v=` naik ke 48.

# APEX GP v4.6 — 4 model diganti (rb21, rb22, mcl40, amr23)

Hanya empat slot yang diganti GLB-nya; id slot tetap, jadi save dan Garasi aman. SF-19, MAC-26, mobil lain, fisika, AI, dan sirkuit tidak disentuh (GLB lain identik byte-per-byte, `tests/run-tests.mjs` identik).

| Slot | Isi sekarang | Segitiga | Berkas | Catatan |
|---|---|---|---|---|
| `rb21` | Red Bull RB21 (2025) | 272.770 | 10,1 MB | alpha atlas decal dipulihkan (lihat bawah) |
| `rb22` | Red Bull RB22 (2026) | 275.868 | 9,4 MB | |
| `mcl40` | **McLaren MCL39 (2025)** | 278.235 | 10,5 MB | nama/tahun/desc di `cars.js` diubah; id tetap `mcl40` (dipakai tim karier "MacLaren Performance") |
| `amr23` | Aston Martin AMR23 (2023) | 292.000 | 8,5 MB | aslinya 644.736 segitiga -> didesimasi (bodi 456k -> 232k, tiap roda ~46k -> 15k) |

Semua: depan +Z, wheelbase 3,6 m, node `W_FL/W_FR/W_RL/W_RR` (extras r, w) berpusat di sumbu roda, `STEER` + `car` (eye/height/model) -> putaran roda, belok, suspensi, dan setir memakai kode yang sama dengan SF-19/MAC-26. Material PBR polos: hanya tekstur warna, tanpa ekstensi KHR/normal map/clearcoat, metallic+roughness eksplisit, BLEND hanya kaca, decal MASK, sisanya OPAQUE, tekstur <= 1024 px.
- **AMR23 tidak punya node `STEER`**: bodinya satu mesh baked, setir tidak terpisah, jadi tidak ada animasi setir (sama seperti AMR23 lama). Mata kokpit dihitung dari tinggi model.
- **File RB21 cacat**: atlas decal tanpa kanal alpha (kotak putih/hitam di sayap, sidepod, hidung) dan terbalik vertikal dibanding versi lama. Alpha dipulihkan dari atlas RB21 sebelumnya (dibalik vertikal; cocok piksel-per-piksel) -> `tools/fix/*.png`, dipakai otomatis oleh `normalize45.py`.
- Desimasi: `tools/decimate.c` (QEM; simpul seam UV/tepi dikunci agar atlas dan roda tidak retak). Build: `cc -O2 -o tools/decimate tools/decimate.c -lm`.
- `?v=` dinaikkan ke 47 di `index.html`, `src/main.js`, `src/cars.js`. Refresh keras setelah ekstrak.

Diagnosa di HP: `http://localhost:8080/?mat=basic` (tanpa cahaya), `?mat=std` (jalur lama), default (aman). Bila `?mat=basic` masih rusak -> aset yang salah; bila hanya default yang rusak -> jalur material di `src/cars.js`. Render diuji di viewer WebGL2 (SwiftShader), bukan three.js/GPU HP asli; viewer mendukung `?eye=x,y,z&tgt=x,y,z&fov=rad` untuk cek kamera kokpit.

Rebuild: `python3 tools/normalize45.py <folder_glb_mentah> rb21 rb22 mcl40 amr23` (nama berkas mentah ada di `CARS` dalam skrip).

# APEX GP v4.5 — perbaikan model mobil (transparan / "kerangka")

## Penyebab bug
GLB mentah tidak menyimpan `metallicFactor`. Standar glTF menganggap kosong = 1,0 (logam penuh), sehingga bodi/karbon/cat menjadi cermin pemantul langit — tampak transparan atau tinggal "kerangka". SF-19 juga memakai `alphaMode: BLEND` di semua material; AMR23 memakai UV set ke-2/3 yang dulu dibuang.

## Perbaikan
- `tools/normalize45.py` (baru): membuat ulang SF-19, AMR23, RB21, Cadillac MAC-26, McLaren MCL40, Red Bull RB22 dari GLB pengganti. Material bersih (tanpa ekstensi KHR), metallic/roughness eksplisit per jenis bagian, kaca = satu-satunya BLEND, decal = MASK.
- Struktur sama dengan mobil lain: `body`, `W_FL/W_FR/W_RL/W_RR`, `STEER`, `car` (eye/height), wheelbase 3,6 m. Animasi roda/belok/suspensi/setir dan fisika identik (`tests/run-tests.mjs` tidak berubah). AMR23 memang tanpa setir terpisah.
- Roda AMR23 & SF-19 dipisah via komponen terhubung / nama node. Prim bermaterial sama digabung (RB21: 130 → 25 draw call).
- `src/cars.js`: pengaman `tame()` (metalness ≤0,7 untuk bagian non-krom), `upgradeMat` tidak menimpa material MASK/transparan, URL model `?v=45` anti-cache.
- `serve.py` + `run.sh`: server tanpa cache usang. `python -m http.server 8080` tetap bisa.
- `tools/viewer.html` + `tools/shot.py`: viewer WebGL2 mini untuk cek GLB.

## Uji
model-check (13 model OK), run-tests (fisika sama), career-tests (263 lulus), smoke-main (tanpa galat). Render GLB diuji di WebGL2 SwiftShader dengan viewer sendiri, bukan three.js/GPU HP asli — jika masih ada yang janggal, kirim screenshot. Setelah ganti file, refresh keras agar cache lama hilang.

## Rebuild
`python3 tools/normalize45.py <folder_glb_mentah> [id ...]`

---

Game balap formula untuk browser HP/desktop: 13 mobil pilihan, 12 mobil di grid (1 pemain + 11 bot), menu utama, arena dengan tribun penonton, hutan, pagar dan papan iklan.
Kode game dan arena orisinal. Seluruh model mobil adalah aset milik Anda (livery/dekal pihak ketiga) — jangan didistribusikan ulang.

## Menjalankan
1. Ekstrak zip. Harus lewat server HTTP (bukan klik dua kali index.html): `sh run.sh` (Termux, port 8080) atau `python3 -m http.server 8080`, lalu buka http://localhost:8080
2. Perlu internet saat pertama membuka (Three.js dimuat dari jsDelivr).
3. Putar HP ke landscape. Ketuk layar sekali agar suara/fullscreen aktif.
Jika ada galat, kotak merah di bawah layar menampilkan pesannya — kirim pesan itu untuk diperbaiki.

## Kontrol
Sentuh: ◀ ▶ belok, GAS, REM (tahan sampai berhenti = **mundur**, gigi R; tekan GAS saat meluncur mundur = rem dulu lalu maju), ERS (mode baterai, posisi tidak berubah), CAM (kamera), II (jeda). Opsional: miringkan HP (Pengaturan, eksperimental).
Keyboard: W / S (S = rem lalu mundur), A/D, Q/E (+M manual), C kamera, G ERS, T TC, B ABS, R ulang, Esc jeda. Gamepad: stick, RT, LT.

## Pembaruan: 3 sirkuit, mundur, grafik realistis
- **3 sirkuit berbeda** (pilih lewat BALAPAN / TIME TRIAL → layar *Pilih Sirkuit* dengan gambar lintasan, sektor berwarna, nomor tikungan, panjang, rekor lap):
  - **Apex Ring** (4,37 km) — sirkuit asli, layout tidak diubah. Lembah pinus.
  - **Monte Aurelio GP** (4,74 km) — terinspirasi Monza: lurus 1 km, chicane, sapuan panjang, Lesmo, Ascari, Parabolica. Taman Lombardia: pohon rindang, cemara, pinus payung, vila terakota, menara lonceng, pegunungan berkabut.
  - **Sakura Ridge Circuit** (4,74 km) — terinspirasi Suzuka: S-curve, hairpin, kincir ria, pagoda, gerbang torii, pohon sakura dan sugi.
  Data lintasan di `src/tracks.js`, tema visual di `src/themes.js`. Sirkuit baru dicek otomatis (`tools/trackcheck.mjs`, `tools/preview.py`): radius minimum, jarak antar-bagian lintasan, tribun hanya dipasang jika ruangnya cukup.
- **Rem = mundur**: logika di `Car.step` (gigi R, torsi kecil, batas ±32 km/jam, roda berputar balik). Uji: `node tests/reverse-test.mjs`.
- **Semua 13 mobil** bisa dipilih dan dimainkan di Garasi; lawan memakai model acak dari ke-13 mobil.
- **Grafik**: langit prosedural dengan matahari + peta lingkungan untuk pantulan cat mobil (clearcoat pada Tinggi/Ultra), bayangan matahari real-time yang mengikuti mobil (Sedang 1024 / Tinggi 2048 / Ultra 4096), aspal dengan normal map dan jalur karet, rumput anti-tiling, garis start kotak-kotak dan kotak grid, jembatan iklan. **Ultra** menambah bloom + vignette dan resolusi hingga 2×. Level grafik di Pengaturan.

## Isi
- **Menu**: Balapan (lap 2–10, level, 3/7/11 lawan, posisi start), Time Trial, Garasi (pilih 1 dari 13 mobil; model 3D bisa digeser untuk diputar, ditarik naik/turun untuk sudut, dicubit untuk zoom), Setup (rem, sayap, roll-bar, pegas, diferensial, kompon ban), Pengaturan (grafik, kontrol, suara, getaran kamera, spion, FOV). Semua layar bisa di-scroll dengan sentuhan.
- **Fisika** (src/sim.js, 120 Hz × 16 sub-langkah): ban 4 roda dengan kurva Magic-Formula, lingkaran gesek gabungan, sensitivitas beban, suhu, keausan, kompon; suspensi heave/pitch/roll dengan pegas-peredam per roda, anti-roll bar, bump stop, input jalan (kerb, rumput, kerikil); aero ∝ v² dengan efek ride height, slipstream dan dirty air; 8 gigi, diferensial dengan kunci, ERS, DRS, ABS, TC.
- **Animasi ban**: putaran roda mengikuti kecepatan sudut roda fisika (terkunci saat lock-up), roda depan berbelok, travel suspensi, asap ban saat selip (kamera luar), roda kemudi berputar pada model yang punya.
- **AI** (src/ai.js): 11 pembalap dengan sifat sendiri (kecepatan, keberanian rem, komitmen tikungan cepat, agresi, konsistensi, refleks start), memakai fisika mobil yang sama; jaga jarak, menyalip lewat sisi lain, bertahan di lurusan, pulih setelah keluar jalur. Tabrakan antar mobil, lampu start, penalti start dini, klasemen, hasil balapan.
- **Arena** (src/arena.js): lintasan 4,4 km, kerb merah-putih dan apex merah-kuning, kerikil, tembok beton dengan papan iklan, pagar tangkap, tumpukan ban di tikungan, 5 tribun dengan penonton, gedung pit, gantry lampu start, hutan pinus, perbukitan, awan.
- **Mobil 2026 (baru)**: Cadillac MAC-26, Aston Martin AMR26, McLaren MCL40 (sejak v4.6 slot ini berisi model MCL39), Ferrari SF-26, Audi R26, Red Bull RB22 — semuanya bisa dimainkan dan tampil di Garasi. GLB mentah (±20 MB) dinormalkan otomatis oleh `tools/normalize.py`: 4 roda dipisah jadi node yang berputar/berbelok/naik-turun mengikuti suspensi, roda kemudi dipisah dan ikut berputar, skala disesuaikan ke wheelbase fisika 3,6 m, tekstur ≤1024 px (JPEG) sehingga tiap model ±10,5 MB.
- **Lawan acak**: tiap balapan, 11 lawan memakai model acak dari ke-13 mobil (tidak kembar selama model masih cukup). Model lawan dimuat bertahap di latar belakang saat mendekati kamera, warna model lowpoly mengikuti livery, dan model yang tak terpakai dibuang otomatis agar memori HP aman (batas tergantung level grafik).
- **Model** (models/): tujuh GLB lama sudah dinormalkan lewat skrip (arah depan terdeteksi otomatis — W13 dan GP2/08 aslinya terbalik, roda dipisah agar bisa berputar, ukuran seragam, tekstur dikecilkan ke 1024 px). Rival jauh memakai model lowpoly; rival dekat memakai model detail dari mobil yang sudah pernah Anda buka di Garasi.

## Keterbatasan (jujur)
- **Mobil 2026 belum diuji di GPU/browser asli**: hasil normalisasi divalidasi dengan render perangkat lunak (arah, roda, setir, pandangan kokpit) dan uji asap di Chromium dengan three.js tiruan, bukan three.js sungguhan (tidak ada internet saat pengerjaan). Posisi mata kokpit mungkin perlu penyesuaian sedikit (edit `eye` pada `extras` node `car`, atau ubah `+0.21` di tools/normalize.py).
- Semua mobil memakai fisika dan handling yang sama; perbedaan hanya visual (model, livery).
- Pada mobil 2026, pelek dan cakram rem berada dalam node roda yang sama dengan ban, sehingga ikut berputar dan berbelok bersamanya.
- **Belum diuji di browser/GPU**: tampilan, posisi mata kokpit tiap model, animasi roda pada model nyata, suara, dan sentuhan hanya lolos uji asap logika (three.js tiruan). Kemungkinan perlu penyesuaian kecil.
- Pada AMG W15, McLaren, Aston dan sebagian SF-19, pelek menyatu dengan bodi sehingga hanya ban yang berputar (pelek ikut jika terpisah dalam model).
- Lintasan datar untuk fisika (tanpa tanjakan) di ketiga sirkuit; perbukitan hanya pemandangan.
- **Grafik baru (bayangan, sky/peta lingkungan, bloom, clearcoat, aset sirkuit baru) belum pernah dijalankan di GPU/browser asli** — hanya diuji logika dengan three.js tiruan. Jika ada galat, kotak merah di bawah layar menampilkan pesannya; turunkan level Grafik jika berat. Efek Ultra otomatis nonaktif bila gagal dimuat. Belum ada pit stop, cuaca, kerusakan, penalti tabrakan, safety car, replay.
- Parameter fisika adalah perkiraan, belum divalidasi dengan data nyata. Tuning AI didasarkan uji tanpa tampilan.
- Bot kadang diposisikan ulang oleh "marshal" bila macet >6 detik. Rival hanya satu-dua yang detail sekaligus demi performa HP.
- Mode miring HP bersifat eksperimental (arah mungkin perlu dibalik di menu Jeda).

## Hasil uji (Node, tanpa tampilan)
Lihat tests/ — `node tests/run-tests.mjs` (fisika) dan `node tests/race-test.mjs sulit 3` (12 mobil, 3 lap), dan `node tests/model-check.mjs` (validasi struktur ke-13 GLB: node roda, extras, poros roda sesuai fisika, batas buffer, perkiraan memori tekstur).


---
# APEX GP v2.0 — Karier & Kejuaraan (tambahan)

Menu utama kini punya **KARIER PEMBALAP** dan **KEJUARAAN DUNIA**. Balapan Cepat / Time Trial / Garasi / Setup lama tetap ada dan tidak diubah perilakunya.

## Menjalankan
```
bash run.sh                      # Termux: lalu buka http://localhost:8080 di Chrome
node tests/career-tests.mjs      # tes logika cepat (aturan poin, karier, kontrak, upgrade, save) ~3 dtk
node tests/career-tests.mjs --full   # + fisika nyata: model lap, efek upgrade, 3 balapan simulasi penuh (~1 mnt)
python3 tests/ui-test.py         # UI di Chromium nyata (IndexedDB nyata, 3 ukuran layar). Butuh playwright
python3 tests/make-three-stub.py /tmp/stub && python3 tests/smoke-main.py   # main.js asli dengan three.js tiruan
```

## Arsitektur (`src/career/`)
| File | Peran |
|---|---|
| `rules.js` | Tabel poin, klasifikasi (FIN/DNF/DSQ/penalti), klasemen turunan dari catatan resmi, countback, hash/PRNG berbenih |
| `data.js` | 6 tim fiktif, 12 identitas AI, kalender, upgrade, pencapaian (semua data-driven) |
| `perf.js` | Rating tim → pengali fisika **terbatas** (`Car.perf` di `sim.js`), faktor pace AI, peluang kerusakan, model lap AI (terkalibrasi) |
| `engine.js` | **Satu state otoritatif**: musim, hasil resmi (idempoten), kontrak, upgrade, rival, finalisasi musim |
| `achievements.js`, `stats.js` | Syarat unlock persis & statistik turunan dari data resmi |
| `store.js` | Save berversi + checksum, dua salinan (utama+cadangan), IndexedDB → fallback localStorage, migrasi, ekspor/impor |
| `runner.js` | Konversi `Race` → hasil resmi, "settle" (lanjutkan simulasi sampai semua finis) |
| `ui.js`, `sfx.js` | UI Career (semua layar di `#s-c`), audio sintetis dengan bus terpisah |

Perubahan pada kode lama (minimal): `sim.js` (+`Car.perf`, semua 1 = fisika asli, hasil `run-tests` identik), `ai.js` (+`cfg.field`, kerusakan mesin), `main.js` (sesi kualifikasi/balapan karier, settle, panggung garasi/podium, bus audio), `index.html` (layar, CSS, slider volume). `tracks.js`, `cars.js`, `arena.js`, `themes.js` **tidak diubah**.

## Alur akhir pekan balap
Hub → Pratinjau → Kualifikasi (2 lap berwaktu nyata, mobil dengan performa timmu) atau *Lewati* (grid dari klasemen, **tanpa pole**) → Grid → Balapan nyata → *settle* (simulasi lanjut sampai semua finis, tanpa angka karangan) → hasil resmi divalidasi → autosave → podium (bisa dilewati) → hasil/klasemen → Hub. Balapan yang terputus/di-restart/ditutup **tidak pernah** menjadi hasil resmi.

## Format save (schema 1)
`{schema, id, mode, rev, profile, world{seats,reserve,dev}, career{rep,credits,teamId,contract,offers,upgrades,purchases,teamHistory,rivalId,cosmetic,legacy}, season{id,no,calendar,results,quali,skipped,pending,roster,phase,final}, archive{seasons[]}, log[], records, rivals, achievements, notifs, flags{applied,finalized}}`.
Disimpan sebagai `{payload(JSON), checksum(FNV-1a), ts}` pada kunci `slotN` dan `slotN.bak` (satu transaksi IndexedDB). Muat: checksum → parse → `migrate()` → `validateState()` → fallback ke cadangan. Migrasi: `MIGRATIONS[v]` meng-upgrade v→v+1 (contoh v0→v1 ada dan diuji). Skor ganda dicegah oleh `flags.applied` (`musim:event`). Poin **selalu dihitung ulang** dari `season.results`.


---
# APEX GP v3.0 — 5 sirkuit (2 baru), aset 3D baru

Menu **Pilih Sirkuit** sekarang berisi **5 sirkuit** (geser kartu ke samping; tiap kartu menampilkan gambar lintasan, sektor berwarna, nomor tikungan, panjang, rekor lap). Ketiga sirkuit lama (**Apex Ring, Monte Aurelio GP, Sakura Ridge**) **tidak diubah** — data di `tracks.js`/`themes.js` hanya ditambah di bawah, dan `tracks.js` bagian lama identik byte-per-byte. Semua 13 mobil tetap bisa dipilih dan dimainkan di semua sirkuit.

| Sirkuit | Panjang | Karakter |
|---|---|---|
| **Porto Marisa Street Circuit** (terinspirasi Monako) | 3,38 km | Sirkuit jalanan sempit: hairpin, banyak tikungan lambat, start di tepi dermaga yacht. Kota Mediterania: gedung berjendela, palem, kasino berkubah, air pelabuhan beranimasi dengan pantulan. |
| **Sahra Dunes International Circuit** (terinspirasi Sakhir, Bahrain) | 4,53 km | Rem keras di ujung lurusan panjang (3 zona DRS), hairpin, infield berkelok. Gurun senja: matahari rendah oranye, kabut hangat, batu mesa berlapis, semak/akasia/palem, menara observasi dengan lampu kedip. |

Keempat/kelima bentuk lintasan berbeda satu sama lain dan dari tiga sirkuit lama (dicek dengan `tools/trackcheck.mjs` + `tools/preview.py`: radius minimum Porto 18 m / Sahra 33 m, jarak antar-bagian lintasan ≥ 125 m, lurusan start ≥ 150 m).

## Aset 3D baru (semua prosedural di `src/arena.js`, tanpa file eksternal)
Pohon `palm`, `acacia`, `scrub`; prop `yacht` (±25 buah di dermaga, 1 mesh gabungan per kapal), `casino` (kubah, menara, portico), `obstower` (menara observasi), `mesa` (batu lapisan warna, satu mesh); **kota** (gedung berjendela, satu mesh gabungan, tema `city`); **air pelabuhan** (`layout.water` + `theme.water`, normal map gelombang yang bergerak, dinding dermaga). Efek ke tema lama: nol (semua cabang baru hanya aktif bila layout/tema memintanya).

## Menambah sirkuit sendiri
`tools/design/`: `fillet.mjs` mengubah poligon `[x, z, radius]` jadi titik kendali spline dengan radius tikungan terkontrol dan lintasan otomatis tertutup (`node tools/design/ftry.mjs porto.json out.json 1.4`). Salin hasil `cp` ke `tracks.js`, buat tema di `themes.js`, cek dengan `node tools/trackcheck.mjs` lalu `python3 tools/preview.py`.

## Catatan jujur v3
- Sirkuit & aset baru **belum pernah dijalankan di GPU/browser asli** (tidak ada three.js/GPU di lingkungan pembuatan). Yang sudah diuji: geometri lintasan, fisika + 12 mobil AI selesai balapan tanpa NaN di kedua sirkuit baru, dan `buildArena` dijalankan penuh untuk kelima tema dengan three.js tiruan (tanpa galat JS). Bila ada galat, kotak merah di bawah layar menampilkan pesannya.
- Lintasan tetap datar untuk fisika (perbukitan hanya pemandangan). Mode Karier/Kejuaraan tetap memakai 3 sirkuit asli (kalender & save tidak diubah); sirkuit baru ada di Balapan Cepat dan Time Trial.
- Jika berat di HP: turunkan **Grafik** di Pengaturan (kota & air ikut ringan karena mesh gabungan).


---
# APEX GP v4.0 — 7 sirkuit (2 baru), balapan malam

Menu **Pilih Sirkuit** kini berisi **7 sirkuit** (kartu dengan gambar lintasan). Keenam sirkuit lama **tidak diubah** (`tracks.js` bagian lama identik byte-per-byte). Semua 13 mobil bisa dimainkan di semua sirkuit.

| Sirkuit | Panjang | Karakter |
|---|---|---|
| **Wolds Airfield Grand Prix** (terinspirasi Silverstone) | 4,50 km | Searah jarum jam. Esses cepat, lurusan Hangar 700 m, hairpin infield, 3 zona DRS. Lapangan terbang berawan: hanggar, menara kontrol, kincir angin berputar, windsock, lumbung. |
| **Neon Strip Night GP** (terinspirasi Las Vegas) | 4,85 km | Balapan malam. Lurusan 1,8 km, tikungan 90°. Langit berbintang, lampu jalan + kolam cahaya, jendela gedung menyala, iklan menyala, bola LED beranimasi, hotel, piramida bersinar, kincir ria. |

## Aset 3D baru (prosedural, `src/arena.js`)
`hangar`, `windsock`, `cttower`, `turbine`, `barn`, `hotel`, `sphere`, `pyramid`; mode malam (`theme.night`): lampu jalan, kolam cahaya aditif, kota dengan jendela menyala (emissive), papan iklan menyala; bintang di shader langit (`theme.stars`, `src/main.js`). Semua cabang baru hanya aktif bila tema memintanya.

## Alat desain
`tools/design/turtle.mjs` (jalur dari belokan+panjang) + `build.mjs` (`node build.mjs wolds.json out.json 1.3`) → salin `cp` ke `tracks.js`, cek `node tools/trackcheck.mjs`. Uji arena: `python3 tests/make-three-stub.py /tmp/stub && node tests/arena-smoke.mjs`.

## Catatan jujur v4
- Belum pernah dijalankan di browser/GPU asli (uji arena memakai three.js tiruan). Tampilan malam kemungkinan perlu disetel (`THEMES.neon`: exposure, hemi, sun).
- Lintasan tetap datar untuk fisika; gravitasi/tanjakan belum ada.
- Karier tetap memakai 3 sirkuit asli. AI kadang menabrak tembok (juga terjadi di sirkuit lama).

## v31a — servis pit manual, kru pit, kerusakan, noleh belakang, assist
- **Pit**: tombol PIT dihapus. Masuk pit lane, berhenti di zona hijau depan garasi (semua sirkuit & mode) -> layar PILIH BAN (tap / tombol 1-5; otomatis memilih setelah 14 dtk). Semua diganti: ban, sayap, lantai, ban bocor, bensin, ERS.
- **Kru pit**: 4 karakter (Koyuki, Erika, Rio, Otogi — models/crew/*.glb) dianimasikan prosedural lewat tulang (src/crewrig.js, src/pitcrew.js): lari dari garasi, jongkok di tiap roda, buka-pasang roda, angkat tangan.
- **Kerusakan**: tabrakan mobil DAN tembok merusak sayap/lantai/ban (bocor atau pecah). Panel kerusakan di kanan layar + toast + radio.
- **NOLEH** (tahan; keyboard H / V): kamera penuh layar ke belakang + daftar mobil di belakang (posisi, jarak, selisih detik).
- **Assist** (Setup > Bantuan pengemudi, masing-masing on/off): Tikungan (N) = setir ikut racing line; Kecepatan (J) = gas lepas & rem otomatis sebelum tikungan.
- Tes: tests/v31a-pit-test.mjs, tests/v31a-assist-test.mjs. Tes lama driver/v23/v24 gagal sejak v30 (cache-bust v=79 & mesh driver), bukan karena v31a.


## v34 — LIVERY STUDIO (garasi → tombol “🎨 Livery Studio”)

Bengkel dekorasi mobil F1: cat, stiker, teks, foto sendiri, dan coretan bebas — semua dirancang pemain (tanpa generator acak).

- **Cat**: Cat asli / Ganti warna (sponsor tetap) / Cat penuh (kanvas kosong); lapisan akhir gloss, satin, doff, metalik, pearl, krom; cat velg bila material dikenali.
- **Stiker**: 214 elemen vektor di 7 kategori (garis & pita, bentuk, api & efek, pola, ikon, bendera, emoji). Tiap elemen: 1–3 warna, gradasi, tepi, cahaya/bayangan, ukuran, regang, putar, miring, balik, cermin kiri↔kanan, keburaman, mode campur (normal/hapus/dalam/cahaya), parameter khusus.
- **📷 Foto sendiri**: unggah gambar dari galeri HP (diperkecil otomatis ke ≤512 px, disimpan di perangkat, maks 16). Bisa digeser/diskalakan/diputar/dicermin seperti stiker, plus **Hapus latar** putih/hitam (dengan toleransi), **Satu warna (siluet)**, dan **Sudut bulat** (sampai lingkaran). Foto ikut terbawa saat ekspor/impor kode.
- **Teks & Nomor**: 8 huruf, 11 bentuk alas, teks melengkung. **Pena & Poligon**: gambar bebas di Papan 2D.
- **Papan 2D** (kiri/kanan/atas/depan/belakang, dirender dari geometri GLB asli) + pratinjau 3D langsung. Template (9), Layer, Undo/Redo, 6 slot per mobil, ekspor/impor JSON, salin ke mobil lain.

Penyimpanan: `localStorage['apex-livery34']` (livery) dan `['apex-livery34-img']` (foto). Dipakai juga saat balapan (mobil pemain). Mobil lawan tidak terpengaruh.
Cache: `main.js?v=89`, `ui.css?v=16`, `cars.js?v=87`, semua modul livery `?v=89` (impor memakai penanda versi yang sama agar tak ada modul ganda).
Tes: `npm run test:v34` (392 pemeriksaan logika + 9 smoke 3D tiruan).


## v35 — GARASI TIM (rombak total, gaya pemilih tim F1 2020)

Garasi sekarang dikelompokkan **per tim**, bukan daftar mobil datar.
- **Ubin logo tim** di bawah (seperti F1 2020): ubin terpilih membesar & berbingkai putih. Logo 11 tim grid 2026 dipotong dari gambar yang kamu kirim (`assets/logos/*.jpg`); tim klasik memakai ubin wordmark berwarna tim.
- **Nama resmi**: grid 2026 mengikuti daftar peserta FIA (mis. “Scuderia Ferrari HP”, “Oracle Red Bull Racing”, “McLaren Mastercard F1 Team”, “Audi Revolut F1 Team”, “Cadillac Formula 1 Team”). Tim klasik memakai nama era mobilnya (Lotus F1 Team, Sahara Force India F1 Team, Scuderia Toro Rosso, dst).
- **Tim tanpa model** (Alpine, Racing Bulls, Haas) tetap muncul sebagai ubin bergaris-garis bertanda “MODEL BELUM ADA”. Tiap tim punya baris **chip model** (tahun · nama) — mis. Ferrari: SF-26, SF-19, F14 T, F138, F10.
- **Latar studio berwarna tim**: gradasi dinding (Red Bull merah→biru, McLaren oranye, Ferrari merah, Mercedes teal, dst), garis cahaya “V” di belakang mobil dan jalur di lantai yang selalu menghadap kamera.
- **Kamera bebas**: 1 jari putar · 2 jari geser & cubit-zoom · tombol ✥ (mode geser 1 jari) · klik kanan/Shift untuk geser di desktop · tombol Depan/Samping/Atas/Belakang/3-4 · ＋／－ zoom.
- Filter **Semua / Grid 2026 / Klasik**; tombol ‹ › pindah tim. “★ Special Season” di menu utama membuka filter Klasik.
- **Ganti logo**: tombol “🖼 Ganti logo” memakai gambar dari galeri HP untuk tim terpilih (tersimpan di perangkat; “↺ Logo asli” untuk mengembalikan).

### Menambah mobil / logo baru
1. Taruh `models/xxx.glb`, lalu tambah satu baris di `CARS` (`src/cars.js`) dengan `team: 'alpine'` (id tim ada di `src/teams.js`). Atau isi pemetaan `CAR_TEAM` di `teams.js`. Mobil tanpa tim masuk “Lainnya”.
2. Logo: taruh `assets/logos/<id>.png` dan isi field `logo` tim itu di `teams.js`, atau pakai tombol Ganti logo di garasi.

Berkas: `src/garage.js`, `src/teams.js`, `assets/logos/`. Tes: `npm run test:v35` (171 pemeriksaan: pemetaan 46 mobil→tim, nama resmi, file logo, logika garasi dengan DOM tiruan). Tes browser `tests/garage-teams-test.py` menggantikan `garage-packs-test.py`.
Cache: `main.js?v=90`, `ui.css?v=17`, `garage.js?v=90`, `teams.js?v=90`.


## v36 — Garasi tim dibuat jauh lebih mirip F1 2020

- **Latar studio**: gelap berwarna tim (dinding gradasi gelap, lantai doff gelap tanpa pantulan langit), garis cahaya “V” ganda (tebal + tipis + bloom, memudar di ujung) di belakang mobil dan jalur lantai yang menyatu ke mobil; ikut berputar mengikuti kamera. Panel samar di dinding belakang.
- **Susunan layar** seperti pemilih tim F1 2020: label kecil “PILIH TIM” + garis merah + nama tim resmi (kiri atas); panel info model dengan garis merah di kanan; ubin tim di bawah; petunjuk tombol bergaya konsol (R PUTAR · ⊕ ZOOM · ✕ PILIH MOBIL · ○ KEMBALI).
- **Ubin bawah**: gelap berwarna tim saat tidak terpilih (logo abu redup); saat terpilih terisi warna tim + bingkai putih + glow + membesar, logo berwarna penuh (McLaren: logo hitam di oranye; Mercedes: logo putih di teal). Dasar strip bawah ikut bergradasi warna tim.
- **Logo** 11 tim grid 2026 kini PNG transparan (dari gambar yang kamu kirim; belang kuda Ferrari tetap hitam). Tim klasik memakai ubin wordmark.
- Kontrol kamera ringkas di kiri (✥ geser, ＋, －, tombol Tampak yang berganti 3/4 → Depan → Samping → Atas → Belakang). Filter Semua/Grid 2026/Klasik + ‹ › untuk pindah tim.
- Cache: `main.js?v=91`, `ui.css?v=18`, `garage.js?v=91`, `teams.js?v=91`.

- v36c: perbaikan tata letak — blok bawah garasi (ubin tim, pilihan model, filter, petunjuk tombol) kini menempel di dasar layar; pilihan model & filter berada tepat di bawah ubin tim. `ui.css?v=19`.


## v37 — 116 template livery (Livery Studio ▸ tab Template)

Koleksi buatan tangan, semuanya unik (diuji: id, nama, dan sidik jari desain tak ada yang kembar; 70+ warna dasar berbeda), memakai elemen vektor pustaka — bisa dipindah/diwarnai/dihapus setelah diterapkan.
- **Klasik 13** · **Film 17** · **Anime 15** · **Game 15** · **Alam 12** · **Budaya 9** · **Neon & Sci-fi 11** · **Modern 12** · **Unik 12** (+10 template dasar).
- Tema film/anime/game hanya *terinspirasi* lewat warna & bentuk (tanpa logo/merek asli).
- Tab Template punya **pencarian**, **filter kategori**, dan **thumbnail** siluet mobil yang digambar dengan painter yang sama dengan atlas 3D.
- Perbaikan: regang tinggi minimum diturunkan (garis sangat tipis tidak lagi menebal saat dimuat ulang).
- Cache: `main.js?v=93`, `ui.css?v=20`, semua modul livery `?v=93`, `cars.js?v=88`.


## v38 — 126 template livery gelombang kedua (total 250+ di tab Template)

Tambahan 126 desain baru di sembilan tema yang sama (Klasik 14 · Film 13 · Anime 14 · Game 14 · Alam 14 · Budaya 16 · Neon & Sci-fi 14 · Modern 14 · Unik 13), lebih kreatif:
- **Bentuk gambar-tangan** (poligon & coretan): siluet kota, gunung, mahkota/kristal, tanduk, sayap naga, katana, awan, naga satu-garis, jalur metro, EKG, dsb.
- **Pola dipotong di dalam bentuk** (mode “Dalam”), gradasi/logam, cahaya neon, dan tata letak **asimetris** kiri ≠ kanan (Api & Es, Tim Merah vs Biru, Roket).
- Tiap desain unik (nama, id, dan sidik jari desain diuji tidak kembar; 130+ warna dasar berbeda).
- Pembuat template kini mendukung spesifikasi `poly`/`ink` (`src/livery-tpl.js`), data baru di `src/livery-tpl3.js`.
- Cache: `main.js?v=94`, modul livery `?v=94`, `cars.js?v=89`.


## v47 — karakter diganti (18 baru, 5 dihapus)
- **Dihapus total** (model driver + model menu + semua referensi di kode, tes, dan tool): Marnie, Count Dracula, Emu Otori, Sonic, Trevor Philips. Berkas lama dihapus dengan `hapus-model-lama.bat` / `.sh`. Pemain yang sebelumnya memilih karakter itu otomatis kembali ke Senna.
- **Ditambah 12 (v47, tersisa)**: Agnes Tachyon, Daiwa Scarlet, Gold City, Oguri Cap, Symboli Rudolf, Tamamo Cross, Tokai Teio, Uma Musume (model tanpa nama), Mita, Arlecchino, Hu Tao, Fufu (semua playable).
- **Alat**: `tools/v47` (turunan v27), kemudian `tools/v48`. Rig Uma Musume (`uma()`) dan indeks tulang tetap `HUTAO` (rig MMD bernama rusak). Model statis tanpa tulang memakai rig buatan `autorig.py` yang diukur dari siluet depan.
- **Perbaikan alat**: (1) mesh ganda hasil ekspor game (lapis outline tanpa tekstur) kini memilih lapis bertekstur (`dedupe()`), jadi badan Daiwa/Tamamo tidak lagi abu-abu; (2) bug `armk` yang menghitung ruas lengan bawah salah.
- Lengan Hu Tao diperpanjang 1,55x (`armk`). Cache: `main.js?v=104`, `cars.js?v=104`, `charselect.js?v=104`.
- Belum diuji di browser/HP. Nama model "uma_musume.glb" tidak diketahui karakternya, diberi nama umum. Lisensi model belum dicek.

## v48 — ganti 6 karakter bermasalah, +28 karakter baru
- **Dihapus total** (DRIVER_IDS, CHAR_INFO, tes, alat): Mihono Bourbon, Mita · Ashley, Yelan, Phoebe, Phrolova, Rapi. Hapus manual berkas `models/driver_ID.glb` dan `models/char/ID.glb` untuk id `mihono`, `ashley`, `yelan`, `phoebe`, `phrolova`, `rapi`.
- **Ditambah 28, semuanya playable** (driver kokpit + model menu + 5 pose morph): Eren Titan, Hinata Hyuga, Pink Guard, Satoru Gojo, Nobara Kugisaki, Yuji Itadori, Alya Kujou, Mikasa Ackerman, Okarun, Six, Wednesday Addams, Chun-Li, Kratos, Haruhi Suzumiya, Princess Zelda, Kakashi (ANBU), Asuka Langley, Ezio Auditore, Hilda, John Cena (Soldier), Miles Morales (Marvel), Naruto (Sage Mode), Tifa Lockhart. Total **63 driver**.
- **Tidak dimasukkan** (hasil rig otomatis jelek): Federation Trooper, Iron Man Nano Tech, Edecan.
- **Perbaikan alat** (`tools/v48`): (1) model yang sisi kirinya di sumbu −X (Gojo, Hinata) dulu terbalik/membelakangi karena `rot_between` degenerate, kini yaw murni; (2) opsi `swapped()` untuk nama kiri/kanan tertukar (Hinata); (3) material bertekstur lewat `emissiveTexture` (Zelda) kini terbaca; (4) opsi `keepskin` membuang prop (busur/harpa Zelda), `drop` membuang mesh pengganggu (watermark Ezio, efek Miles), `yaw` memutar model statis; (5) pemetaan keluarga rig baru: `mx2` (Mixamo berawalan), `mmdb`, `kratos`, `haruhi`, `zelda`.
- Belum diuji di browser/HP. Okarun, Six, dan Mikasa punya geometri aksesori yang kasar. Lisensi model belum dicek.

## v49 — -5 karakter, +12 karakter baru
- **Dihapus total** (DRIVER_IDS, CHAR_INFO, tes, alat): Momo Ayase, Batman, Draco Malfoy, Shikanoko Nokoko, 2B. Hapus manual berkas `models/driver_ID.glb` dan `models/char/ID.glb` untuk id `momo`, `batman`, `malfoy`, `nokotan`, `twob`.
- **Ditambah 12, semuanya playable**: Ruby (Mecha Maiden), Anby Demara, Angela (Cyber Cherubin), Belle, Grace Howard, Hayabusa, Jin Kazama, Melissa Sparkle, Zilong, Fanny, Lancelot, Lieh. Total **70 driver**.
- **Tidak dimasukkan** (hasil jelek/tidak cocok): Angela (Sanrio, maskot Hello Kitty tanpa lengan), Layla (Miss Hikari, duri armor melayang).
- **Alat** (`tools/v49`, turunan v48): keluarga rig `biped` (3ds Max Biped), `kr2` (Belle, Jin), indeks tulang tetap `ANBY`/`GRACE` (rig MMD bernama rusak); opsi `autoprop` membuang prop (senjata/drone/maskot) per pulau mesh yang jauh dari kerangka tubuh, supaya model menu tidak mengecil; opsi `drop` membuang mesh prop pada model statis (Fanny, Lancelot).
- Belum diuji di browser/HP. Lisensi model belum dicek.

## v50 — +32 karakter baru (total 102 driver), tidak ada yang dihapus
- **Ditambah 32, semuanya playable** (driver kokpit + model menu + 5 pose): Aerith, Grimmjow, Son Goku, Saitama, Link, Makoto Niijima, Makoto Yuki, Megumin, Rei Ayanami, Demon Cyborg Genos, Ichigo, Nelliel, Zoro, Rukia, Ace, Cloud, Lumine, Himiko Toga, Nico Robin, Sanji, Deadpool, Joseph Joestar (muda dan tua), Leone Abbacchio, March 7th, Michael Jackson, Muhammad Avdol, Rangiku, Sparxie, Svetljachok, Yoruichi, Yoshikage Kira.
- **Belum dibuat** (rig tulang bernama rusak/aneh, butuh pemetaan manual): Dante (DMC3), Hatsune Miku, Sonido Kanade, Joker (Persona 5), Sora (Kingdom Hearts), Giorno Giovanna, Stelle (HSR), Teto.
- **Alat** (`tools/v50`, turunan v49): keluarga rig `caps` (Goku/Saitama/Genos), `aerith`, `grimm`, `link`; `biped` kini menerima awalan `Bip01`/`Bip001` dan `Neck0`; `autoprop` dipakai juga untuk Saitama/Genos (tangan/gada kloningan).
- Belum diuji di browser/HP. Lisensi model belum dicek.


## v3 (180 mobil baru)
- Dari GLB asli tanpa dekimasi: geometri & tekstur tetap, mesh digabung per material, roda dipecah ke node `W_FL/W_FR/W_RL/W_RR`, depan = +Z, ban menyentuh y=0, `userData`: eye, steer, height, wheelsRadius.
- Model kembar bernama `(v2)`; id berakhiran `_v3` (kembar: `_v3_v2`).
- Unggah model: `sh upload-v3.sh` di folder berisi `ApexGP-V3-part*.zip` (Termux).
