#!/bin/sh
# Jalankan di folder sim/: menghapus model 5 karakter yang dihapus (Marnie, Count Dracula, Emu Otori, Sonic, Trevor Philips)
for k in marnie dracula emu sonic trevor; do rm -fv "models/driver_$k.glb" "models/char/$k.glb"; done
