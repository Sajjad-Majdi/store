"""Asks every download link with HEAD (no file content) and compares name, size and type with the data."""
import json, pathlib, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor

apps = [a for a in json.loads((pathlib.Path(__file__).parent / 'data' / 'apps.json').read_text('utf-8'))['apps'] if not a.get('hidden')]


def one(a):
    try:
        r = urllib.request.Request(a['url'], method='HEAD', headers={'User-Agent': 'SajjadStoreCheck-bot/1'})
        with urllib.request.urlopen(r, timeout=40) as h:
            # the mirror of the small files does not tell the size on HEAD
            size, kind = h.headers['content-length'], h.headers['content-type'] or ''
            bad = [] if size in (None, '0', str(a['bytes'])) else [f'size {size}, wanted {a["bytes"]}']
            if 'html' in kind: bad.append(kind)
            if a['file'] not in (h.headers['content-disposition'] or h.url): bad.append('another name')
            return a['id'], f'{h.status} {size or "size not told"} {kind}', bad
    except Exception as e:
        return a['id'], '', [repr(e)]


with ThreadPoolExecutor(3) as pool:
    all_ok = True
    for id, note, bad in pool.map(one, apps):
        all_ok &= not bad
        print(f'{"FAILED" if bad else "ok":7}{id:20}{note}', *bad)
sys.exit(not all_ok)
