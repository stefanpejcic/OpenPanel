#!/usr/bin/env bash
# Checks the blog as it will be after every scheduled post is out: images, links between posts, order of links, build.
# Usage: check.sh [--no-build]
set -euo pipefail
shopt -s nullglob
site=$(cd "$(dirname "$0")/../../../.." && pwd)
cd "$site/blog"
bad=0
slug() { grep -m1 '^slug:' "$1" | sed 's/^slug: *//; s/"//g'; }
declare -A date_of
for f in *.md *.md.scheduled; do date_of[$(slug "$f")]="${f:0:10}"; done

for f in *.md *.md.scheduled; do
  while read -r img; do
    [[ -e "$site/static$img" ]] || { echo "$f: missing image $img"; bad=1; }
  done < <(grep -oE '\]\(/img/[^)# ]+' "$f" | sed 's/^](//' || true)
  while read -r to; do
    if [[ -z ${date_of[$to]:-} ]]; then echo "$f: no post with slug $to"; bad=1
    # today's date for a published post: it may link to anything that is already out
    else
      from=${f:0:10}; [[ $f == *.md ]] && from=$(date -u +%F)
      [[ ${date_of[$to]} > $from ]] && { echo "$f: links to $to, which is out later (${date_of[$to]})"; bad=1; }
    fi
  done < <(grep -oE '\]\(/blog/[a-z0-9-]+' "$f" | sed 's#^](/blog/##' || true)
done
[[ $bad == 0 ]] && echo "Images and links between posts: OK"
[[ ${1:-} == --no-build ]] && exit $bad

# a git worktree, because Docusaurus reads the last update dates from git
tmp=$(mktemp -d "${TMPDIR:-/tmp}/blog-check.XXXXXX")
trap 'git -C "$site" worktree remove --force "$tmp/repo"; rm -rf "$tmp"' EXIT
git -C "$site" worktree add --quiet --detach "$tmp/repo"
rsync -a --delete --exclude node_modules --exclude build --exclude .docusaurus "$site/" "$tmp/repo/website/"
ln -s "$site/node_modules" "$tmp/repo/website/node_modules"
cd "$tmp/repo/website/blog"
for f in *.md.scheduled; do mv "$f" "${f%.scheduled}"; done
cd ..
npm run build > "$tmp/build.log" 2>&1 || bad=1
grep -iE 'broken|error|success' "$tmp/build.log" | head -40 || true
[[ -f build/blog/index.html ]] || bad=1
# KEEP=folder keeps the built blog pages to look at
[[ -n ${KEEP:-} && -d build/blog ]] && cp -r build/blog "$KEEP"
exit $bad
