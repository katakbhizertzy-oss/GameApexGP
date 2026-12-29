#!/data/data/com.termux/files/usr/bin/sh
# Upload driver baru (folder drv2/) ke Hugging Face. Taruh semua ApexGP-Driver-part*.zip di folder Download.
set -e
U=Zakhwaz67; R=apexgp-models; N=5; TOTAL=162
DL="$HOME/storage/downloads"; SRC="$HOME/drvmodels"; REPO="$HOME/apexgp-models-drv"
pkg install -y git git-lfs unzip >/dev/null
i=1; while [ $i -le $N ]; do [ -f "$DL/ApexGP-Driver-part$i.zip" ] || { echo "KURANG: ApexGP-Driver-part$i.zip"; exit 1; }; i=$((i+1)); done
mkdir -p "$SRC"
i=1; while [ $i -le $N ]; do echo "ekstrak part $i"; unzip -oq "$DL/ApexGP-Driver-part$i.zip" -d "$SRC"; i=$((i+1)); done
C=$(ls "$SRC"/drv2/*.glb.gz | wc -l); echo "jumlah file: $C (harus $TOTAL)"; [ "$C" -eq $TOTAL ] || exit 1
git config --global credential.helper store
if ! grep -qs "$U:.*@huggingface.co" "$HOME/.git-credentials"; then
  printf 'Tempel token WRITE Hugging Face lalu Enter: '; read -r T
  printf 'https://%s:%s@huggingface.co\n' "$U" "$T" >> "$HOME/.git-credentials"; chmod 600 "$HOME/.git-credentials"
fi
git lfs install
[ -d "$REPO/.git" ] || GIT_LFS_SKIP_SMUDGE=1 git clone "https://$U@huggingface.co/datasets/$U/$R" "$REPO"
cd "$REPO"
git pull -q
git lfs track "*.gz" >/dev/null
mkdir -p drv2; cp "$SRC"/drv2/*.glb.gz drv2/
git add .gitattributes drv2
git diff --cached --quiet || git -c user.name="$U" -c user.email="$U@users.noreply.huggingface.co" commit -qm "driver baru"
git push
echo "SELESAI. Kalau sempat putus, jalankan lagi perintah yang sama."
