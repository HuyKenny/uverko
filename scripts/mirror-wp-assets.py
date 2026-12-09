#!/usr/bin/env python3
"""Mirror every theme/plugin/cache/upload file the 1:1 pages reference into public/ — same paths as on
WordPress, so the page HTML needs no rewriting. Also follows url(...) inside mirrored CSS.
Fetches from the WEDOS origin directly (Bot Fight Mode on the zone), skips files already present.

    python3 scripts/mirror-wp-assets.py
"""
import glob
import os
import re
import subprocess
import time
from urllib.parse import unquote

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ORIGIN = '89.221.213.39'
PAT = re.compile(r'(/wp-(?:content|includes)/[^"\'\s\\)?,#*<>]+\.[a-zA-Z0-9]{2,5})')

todo = set()
for f in glob.glob(f'{ROOT}/src/data/wp/*.json'):
    todo.update(PAT.findall(open(f, encoding='utf-8').read().replace('\\/', '/')))


def fetch(u: str) -> bool:
    dest = ROOT + '/public' + unquote(u)
    if os.path.exists(dest) and os.path.getsize(dest) > 0:
        return True
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    r = subprocess.run(['curl', '-s', '-o', dest, '-w', '%{http_code}', '--max-time', '60',
                        '--resolve', f'uverko.cz:443:{ORIGIN}', 'https://uverko.cz' + u],
                       capture_output=True, text=True)
    time.sleep(0.1)
    if r.stdout.strip() == '200':
        return True
    if os.path.exists(dest):
        os.remove(dest)
    print('MISS', r.stdout.strip(), u, flush=True)
    return False


done, miss = set(), 0
while todo:
    u = todo.pop()
    if u in done:
        continue
    done.add(u)
    if not fetch(u):
        miss += 1
        continue
    if u.endswith('.css'):
        p = ROOT + '/public' + unquote(u)
        css = open(p, encoding='utf-8', errors='replace').read()
        css2 = re.sub(r'(?:https?:)?//(?:www\.)?uverko\.cz/', '/', css)
        if css2 != css:
            open(p, 'w', encoding='utf-8').write(css2)
            css = css2
        base = u.rsplit('/', 1)[0]
        for ref in re.findall(r'url\(\s*["\']?([^"\')]+)', css):
            if ref.startswith('data:') or ref.startswith('#'):
                continue
            ref = re.sub(r'^(?:https?:)?//(?:www\.)?uverko\.cz', '', ref).split('?')[0].split('#')[0]
            if ref.startswith('http'):
                continue
            if not ref.startswith('/'):
                parts = (base + '/' + ref).split('/')
                out = []
                for p in parts:
                    if p == '..':
                        out.pop()
                    elif p != '.':
                        out.append(p)
                ref = '/'.join(out)
            if ref not in done:
                todo.add(ref)
print(f'{len(done)} files, {miss} missing')
