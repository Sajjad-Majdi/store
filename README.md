# Sajjad Store

One place for my Windows and Android apps: browse, read what each one does, download.

- https://sajjad-majdi.github.io/store/
- https://sajjad-store.ource--ode.workers.dev (second copy, also streams the big installers)

## How it works

- `data/apps.json` is the only source of names, texts, versions, sizes, hashes and links.
- `build.py` (Python, no packages) turns it and `src/` into static pages in `site/`.
- `worker/` serves the pages on Cloudflare and streams installers from their fixed release address (older small files still come from another mirror). `worker/files.json` is made from the data.

## A new version of an app

```
python update.py path/to/App-1.2.3-setup.exe --fa "..." --en "..."
git add -A && git commit -m "App 1.2.3"
bash publish.sh
```

`update.py` reads size and SHA-256 from the installer. `check.py` asks every download link with HEAD and compares name and size with the data.

## Stars

`worker/ratings.js` keeps one vote per app and device in a small D1 database (`worker/schema.sql`): `GET /ratings`, `POST /rate`. No account, no cookie, no address is stored.
