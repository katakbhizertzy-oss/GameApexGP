#!/data/data/com.termux/files/usr/bin/sh
# Upload 235 mobil V4 ke Hugging Face. Taruh ApexGP-V4-part1..6.zip di folder Download.
set -e
U=Zakhwaz67; R=apexgp-models
DL="$HOME/storage/downloads"; SRC="$HOME/v4models"; REPO="$HOME/apexgp-models-v4"
pkg install -y git git-lfs unzip >/dev/null
for n in 1 2 3 4 5 6; do [ -f "$DL/ApexGP-V4-part$n.zip" ] || { echo "KURANG: ApexGP-V4-part$n.zip di folder Download"; exit 1; }; done
mkdir -p "$SRC"
for n in 1 2 3 4 5 6; do echo "ekstrak part $n"; unzip -oq "$DL/ApexGP-V4-part$n.zip" -d "$SRC"; done
echo "jumlah file: $(ls "$SRC"/*_v4.glb.gz | wc -l) (harus 235)"
git config --global credential.helper store
if ! grep -qs "$U:.*@huggingface.co" "$HOME/.git-credentials"; then
  printf 'Tempel token WRITE Hugging Face lalu Enter: '; read -r T
  printf 'https://%s:%s@huggingface.co\n' "$U" "$T" >> "$HOME/.git-credentials"; chmod 600 "$HOME/.git-credentials"
fi
git lfs install
[ -d "$REPO/.git" ] || GIT_LFS_SKIP_SMUDGE=1 git clone "https://$U@huggingface.co/datasets/$U/$R" "$REPO"
cd "$REPO"
git lfs track "*.gz" >/dev/null
cp "$SRC"/*_v4.glb.gz .
git add .gitattributes ./*_v4.glb.gz
git diff --cached --quiet || git -c user.name="$U" -c user.email="$U@users.noreply.huggingface.co" commit -qm "mobil V4"
git push
echo "SELESAI. Kalau sempat putus, jalankan lagi perintah yang sama."
