#!/bin/bash
# Builds the site, pushes the source (main) and the finished site (gh-pages), deploys the same commit to the Worker.
set -e
cd "$(dirname "$0")"
python update.py
if [ -n "$(git status --porcelain)" ]; then echo "Commit first: git add -A && git commit"; exit 1; fi
# the site as one commit on gh-pages, without touching this working tree
export GIT_INDEX_FILE="$(git rev-parse --absolute-git-dir)/index-site"
rm -f "$GIT_INDEX_FILE"
git --work-tree=site add -A -f .
tree=$(git write-tree)
old=$(git rev-parse -q --verify refs/heads/gh-pages || true)
if [ -z "$old" ] || [ "$(git rev-parse "$old^{tree}")" != "$tree" ]; then
  git update-ref refs/heads/gh-pages "$(git commit-tree "$tree" ${old:+-p "$old"} -m "Site of $(git rev-parse --short HEAD)")"
fi
rm -f "$GIT_INDEX_FILE"; unset GIT_INDEX_FILE
git push origin main gh-pages
WRANGLER_SEND_METRICS=false wrangler deploy
python check.py
