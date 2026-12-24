#!/usr/bin/env bash
# Lists scheduled posts and the free dates for new ones.
# Usage: schedule.sh [days ahead, default 31] [days between posts, default 3]
set -euo pipefail
shopt -s nullglob
cd "$(dirname "$0")/../../../../blog"
ahead=${1:-31}; gap=${2:-3}
today=$(date -u +%F); until=$(date -u -d "$today +$ahead days" +%F)

echo "Scheduled:"
last=$today
for f in *.md.scheduled; do
  echo "  ${f:0:10}  $(grep -m1 '^title:' "$f" | cut -d' ' -f2-)"
  [[ ${f:0:10} > $last ]] && last=${f:0:10}
done
echo "Last covered date: $last"

# dates of every post, published or scheduled: a custom post takes its day too
taken=" $(ls | grep -oE '^[0-9]{4}-[0-9]{2}-[0-9]{2}' | sort -u | tr '\n' ' ')"
echo "Free dates until $until:"
d=$(date -u -d "$last +$gap days" +%F)
while [[ ! $d > $until ]]; do
  [[ $taken == *" $d "* ]] || echo "  $d"
  d=$(date -u -d "$d +$gap days" +%F)
done
