#!/data/data/com.termux/files/usr/bin/sh
# Termux: bash run.sh  -> lalu buka http://localhost:8080 di browser
pkg install -y python >/dev/null 2>&1
python serve.py 8080 || python -m http.server 8080
