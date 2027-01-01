#!/bin/bash
# copies the Graphite theme from its own folder into the one that is built into the panel, run it before a commit
# usage: bash openpanel/internal/web/themes/refresh.sh [folder of the theme, ~/graphite-openpanel-theme by default]
set -e
src="${1:-$HOME/graphite-openpanel-theme}"
[ -f "$src/readme.txt" ] || { echo "$src is not a theme, it has no readme.txt"; exit 1; }
rsync -a --delete --exclude .git --exclude .github --exclude README.md --exclude 'LICENSE*' "$src/" "$(dirname "$0")/graphite/"
echo "Graphite $(sed -n 's/^Version: *//p' "$src/readme.txt") copied"
