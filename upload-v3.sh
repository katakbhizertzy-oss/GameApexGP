#!/data/data/com.termux/files/usr/bin/sh
# Pakai: sh upload-v3.sh  (jalankan di folder berisi ApexGP-V3-part*.zip, mis. ~/storage/downloads)
set -e
U="${1:-Zakhwaz67}"; R="${2:-apexgp-models}"; SRC="${3:-$HOME/v3models}"
pkg install -y git git-lfs unzip >/dev/null 2>&1 || true
mkdir -p "$SRC"
for z in ApexGP-V3-part*.zip; do echo "ekstrak $z"; unzip -oq "$z" -d "$SRC"; done
echo "jumlah file: $(ls "$SRC"/*.glb.gz | wc -l)"
sh "$(dirname "$0")/upload-hf.sh" "$U" "$R" "$SRC"
