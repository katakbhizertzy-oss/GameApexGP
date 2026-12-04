#!/data/data/com.termux/files/usr/bin/sh
# Unggah ISI folder models/ ke Hugging Face (dataset publik, gratis, tanpa kartu) lewat git + LFS, paling stabil di Termux.
# Buat dulu dataset kosong (Public) di huggingface.co/new-dataset, dan token "write" di huggingface.co/settings/tokens.
# Pakai:  sh upload-hf.sh USERNAME NAMA_REPO /path/ke/folder/models
set -e
U="$1"; R="${2:-apexgp-models}"; SRC="$3"
if [ -z "$U" ] || [ -z "$SRC" ]; then echo "pakai: sh upload-hf.sh USERNAME NAMA_REPO /path/models"; exit 1; fi
pkg install -y git git-lfs >/dev/null 2>&1 || true
git lfs install
[ -d "$R" ] || git clone "https://huggingface.co/datasets/$U/$R" "$R"
cd "$R"
git lfs track "*.gz" "*.glb" "*.wav" "*.mp3" "*.png" "*.jpg" "*.webp" >/dev/null
cp -r "$SRC"/. .
git add -A
git -c user.name="$U" -c user.email="$U@users.noreply.huggingface.co" commit -m "upload models"
git push
echo "Selesai. Isi assets-config.js:  window.APEX_ASSET_BASE = 'https://huggingface.co/datasets/$U/$R/resolve/main/';"
