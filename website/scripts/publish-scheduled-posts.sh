#!/usr/bin/env bash
# Renames website/blog/YYYY-MM-DD-name.md.scheduled to .md when its date (UTC) is today or earlier.
# Run by .github/workflows/scheduled-blog-posts.yml. Pass a date to try it as if it was that day.
set -euo pipefail
shopt -s nullglob

cd "$(dirname "$0")/../blog"
today=${1:-$(date -u +%F)}

for file in *.md.scheduled; do
  date=${file:0:10}
  if ! [[ $date =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]]; then
    echo "::error::$file has no date at the start of its name"
    exit 1
  fi
  [[ $date > $today ]] && continue
  post=${file%.scheduled}
  if [[ -e $post ]]; then
    echo "::error::$post already exists"
    exit 1
  fi
  git mv "$file" "$post"
  echo "Published $post"
done
