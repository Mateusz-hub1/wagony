#!/bin/bash
# Regresja kolizji (stany zamknięte i otwarte) we wszystkich wagonach – headless Chrome.
# Wymaga lokalnego serwera: python3 -m http.server 8000 --bind 127.0.0.1 (w katalogu projektu).
#
#   tools/overlaps.sh                 – wszystkie wagony z data/wagons.json
#   tools/overlaps.sh habbiins faccpp – wybrane wagony
#
# Na wagon dwa uruchomienia Chrome (każde z limitem czasu, zawieszone = „timeout”):
#   ?desktop – zamknięty, wszystko otwarte, każda grupa otwierania osobno
#   ?mobile  – zamknięty, wszystko otwarte
# Stany liczy strona w jednym uruchomieniu (src/engine/debug.js, parametr states).
# Wynik: tabela wagon / profil / stan / kolizje / błędy konsoli; pełne logi w katalogu $OUT.

cd "$(dirname "$0")/.." || exit 1
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PORT="${PORT:-8000}"
LIMIT="${LIMIT:-90}"   # sekundy na jedno uruchomienie Chrome
OUT="${OUT:-${TMPDIR:-/tmp}/wagony-overlaps}"
mkdir -p "$OUT"

if ! curl -s -o /dev/null "http://localhost:$PORT/index.html"; then
  echo "Brak serwera na porcie $PORT (python3 -m http.server $PORT --bind 127.0.0.1)"; exit 1
fi

if [ $# -gt 0 ]; then WAGONS="$*"
else WAGONS=$(node -e "const w=require('./data/wagons.json').wagony;console.log(w.filter(x=>x.modul).map(x=>x.id).join(' '))"); fi

V=$(date +%s)
FAIL=0
printf '%-10s %-8s %-48s %8s %s\n' WAGON PROFIL STAN KOLIZJE 'BŁĘDY'

run() { # $1 wagon, $2 profil, $3 stany
  local w=$1 prof=$2 states=$3 log="$OUT/$1-$2.log" dir
  dir=$(mktemp -d "$OUT/profile.XXXX")
  "$CHROME" --headless=new --use-angle=swiftshader --enable-unsafe-swiftshader \
    --user-data-dir="$dir" --enable-logging=stderr --v=0 --virtual-time-budget=60000 \
    --window-size=1400,900 --screenshot="$OUT/$w-$prof.png" \
    "http://localhost:$PORT/?debug&$prof&overlaps&states=$states&v=$V#$w" >"$log" 2>&1 &
  local pid=$! t=0
  while kill -0 $pid 2>/dev/null; do
    if [ $t -ge "$LIMIT" ]; then kill -9 $pid 2>/dev/null; pkill -9 -f "$dir" 2>/dev/null; break; fi
    sleep 1; t=$((t + 1))
  done
  { wait $pid; } 2>/dev/null
  rm -rf "$dir"
  local errs
  errs=$(grep -cE '\[model\]|\[dane\]|Uncaught|TypeError|ReferenceError' "$log")
  if ! grep -q '\[debug\] koniec' "$log"; then
    printf '%-10s %-8s %-48s %8s %s\n' "$w" "$prof" '-' 'timeout' "$errs"; FAIL=1; return
  fi
  # wiersze „[debug] stan X: kolizje N”
  grep -oE '\[debug\] stan .+: kolizje [0-9]+' "$log" | while read -r line; do
    st=$(echo "$line" | sed -E 's/\[debug\] stan (.+): kolizje.*/\1/')
    n=$(echo "$line" | sed -E 's/.*kolizje ([0-9]+)/\1/')
    printf '%-10s %-8s %-48s %8s %s\n' "$w" "$prof" "$st" "$n" "$errs"
  done
  if grep -qE 'kolizje [1-9]' "$log" || [ "$errs" -gt 0 ]; then FAIL=1; fi
}

for w in $WAGONS; do
  run "$w" desktop closed,all,groups
  run "$w" mobile closed,all
done
echo "Logi i zrzuty: $OUT"
exit $FAIL
