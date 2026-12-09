#!/usr/bin/env python3
"""Small, look-neutral fixes on top of the WordPress page HTML in src/data/wp (and src/data/pages).
Idempotent: run again after any new export (scripts/extract-wp.py).

  * homepage: the mobile hero picture is the LCP element but WordPress lazy-loaded it → eager + high priority
  * dead internal link /pojisteni/odpovednost/ (dead on WordPress too) → /pojisteni/pojisteni-odpovednosti/

    python3 scripts/optimize-wp.py
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LINKS = {'/pojisteni/odpovednost/': '/pojisteni/pojisteni-odpovednosti/'}


def fix_links(s: str) -> str:
    for a, b in LINKS.items():
        s = s.replace(f'href="{a}"', f'href="{b}"').replace(f'href=\\"{a}\\"', f'href=\\"{b}\\"')
    return s


changed = 0
for d in ('wp', 'pages'):
    for f in sorted((ROOT / 'src/data' / d).glob('*.json')):
        raw = f.read_text(encoding='utf-8')
        new = fix_links(raw)
        if d == 'wp' and f.name == 'index.json':
            rec = json.loads(new)
            rec['main'] = re.sub(
                r'(<img [^>]*hero5-400\.webp[^>]*?) loading="lazy"',
                r'\1 loading="eager" fetchpriority="high"', rec['main'], count=1)
            new = json.dumps(rec, ensure_ascii=False)
        if new != raw:
            f.write_text(new, encoding='utf-8')
            changed += 1
            print('fixed', f.relative_to(ROOT))
print(changed, 'files changed')
