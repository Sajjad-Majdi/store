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
# Once an hour wrangler loads the whole version list of itself (about 16 MB, not compressed) only to say "update available".
# Its own cache file says when it asked last: mark it as fresh.
node -e 'const fs=require("fs"),p=require("path"),d=p.join(require("os").tmpdir(),"update-check"),f=p.join(d,"wrangler-latest.json");fs.mkdirSync(d,{recursive:true});let latest="0.0.0";try{latest=JSON.parse(fs.readFileSync(f,"utf8")).latest}catch{}fs.writeFileSync(f,JSON.stringify({latest,lastUpdate:Date.now()}))'
command -v wrangler >/dev/null || wrangler() { node "$APPDATA/npm/node_modules/wrangler/bin/wrangler.js" "$@"; }
WRANGLER_SEND_METRICS=false CI=1 wrangler deploy
python check.py
