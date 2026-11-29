@echo off
rem Jalankan di folder sim\: menghapus model 5 karakter yang dihapus (Marnie, Count Dracula, Emu Otori, Sonic, Trevor Philips)
for %%k in (marnie dracula emu sonic trevor) do (
  del /q "models\driver_%%k.glb" 2>nul
  del /q "models\char\%%k.glb" 2>nul
)
echo selesai
