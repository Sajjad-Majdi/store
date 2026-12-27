"""Put a new version of one app into the store.

  python update.py <installer> --fa "line|line" --en "line|line" [--id app] [--version 1.2.3] [--date 2026-12-27] [--github URL]

Reads size and SHA-256 from the installer, takes app and version from its file name, writes data/apps.json and builds the site.
--fa and --en: what is new in this version, one short sentence per part. Then `bash publish.sh`.
"""
import argparse, datetime, hashlib, json, pathlib, re, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent
DATA = ROOT / 'data' / 'apps.json'
GET = 'https://sajjad-store.ource--ode.workers.dev/get/'    # streamed by this store's own Worker from the GitHub release, with ranges
VERSION = re.compile(r'\d+(?:\.\d+)+')


def pattern(name):
    return VERSION.sub('#', name, count=1).lower()


def number(v):
    return tuple(int(x) for x in v.split('.'))


def worker_files(data):
    """The fixed lists of the Worker: files it streams, and the newest file of every app for /get/<id>."""
    out = {
        'files': {a['file']: {'from': a['github'], 'bytes': a['bytes'], 'sha256': a['sha256']} for a in data['apps'] if a['url'].startswith(GET)},
        'newest': {k: a['url'] for a in data['apps'] if not a.get('hidden') for k in (a['id'], a.get('alias')) if k},
        'names': {pattern(f): a['id'] for a in data['apps'] for f in (a['file'], *a.get('earlier', []))},   # file of any version -> app, for the download numbers
        'alias': {a['alias']: a['id'] for a in data['apps'] if a.get('alias')},
    }
    (ROOT / 'worker' / 'files.json').write_text(json.dumps(out, indent=1) + '\n', 'utf-8', newline='\n')


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('installer', type=pathlib.Path, nargs='?')
    p.add_argument('--fa'), p.add_argument('--en'), p.add_argument('--id'), p.add_argument('--version'), p.add_argument('--github')
    p.add_argument('--same', action='store_true', help='replace the file of the present version')
    p.add_argument('--date', default=datetime.date.today().isoformat(), type=lambda s: datetime.date.fromisoformat(s).isoformat())
    a = p.parse_args()
    data = json.loads(DATA.read_text('utf-8'))
    if a.installer:
        if not (a.fa and a.en):
            sys.exit('Say what is new: --fa "..." --en "..."')
        name = a.installer.name
        hit = [x for x in data['apps'] if (x['id'] == a.id if a.id else pattern(x['file']) == pattern(name))]
        if len(hit) != 1:
            sys.exit(f'No single app fits {name}. Give --id: ' + ', '.join(x['id'] for x in data['apps']))
        app, old = hit[0], hit[0]['version']
        found = VERSION.search(name)
        version = a.version or (found and found[0])
        if not version:
            sys.exit('No version in the file name. Give --version')
        if number(version) < number(old):
            sys.exit(f'{version} is older than {old} in the store')
        if version == old and hashlib.sha256(a.installer.read_bytes()).hexdigest() != app['sha256'] and not a.same:
            sys.exit(f'{version} is in the store with another file. Give the app a new version, or --same to replace it')
        blob = a.installer.read_bytes()
        if blob[:2] != (b'MZ' if name.lower().endswith('.exe') else b'PK'):
            sys.exit(f'{name} is not an installer for {app["platform"]}')
        size = len(blob)
        app.update(version=version, date=a.date, bytes=size, sha256=hashlib.sha256(blob).hexdigest(), file=name,
                   url=GET + name,
                   github=a.github or app['github'].replace(app['github'].rsplit('/', 1)[1], name).replace(old, version),
                   news={k: [s.strip() for s in v.split('|') if s.strip()] for k, v in (('fa', a.fa), ('en', a.en))})
        DATA.write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n', 'utf-8', newline='\n')
        print(f'{app["id"]}: {old} -> {version}, {size} bytes')
        print('The file must be reachable at', app['github'])
    worker_files(data)
    subprocess.run([sys.executable, str(ROOT / 'build.py')], check=True)


main()
