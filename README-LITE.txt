APEX GP LITE
- Semua model (mobil, sirkuit, karakter, kru, scenery) = isi SAMA PERSIS dengan versi full (diverifikasi vertex-per-vertex),
  hanya disimpan sebagai *.glb.gz (gzip) + atribut vertex yang tidak dipakai dibuang (tangent/uv cadangan yang tidak dirujuk material).
- src/glbgz.js membuka .gz di browser (DecompressionStream) -> src/main.js baris 1 meng-import-nya.
- Folder tools/ dan tests/ dibuang (hanya alat dev, tidak dipakai game).
- Deploy: upload isi folder ke GitHub, aktifkan Pages. Buka GameApexGP/sim/index.html (atau pindahkan isi sim/ ke root repo).
- Tes lokal: python3 serve.py  (atau server statis apa pun).
