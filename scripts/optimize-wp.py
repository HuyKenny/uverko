#!/usr/bin/env python3
"""Small, look-neutral fixes on top of the WordPress page HTML in src/data/wp (and src/data/pages).
Idempotent: run again after any new export (scripts/extract-wp.py).

  * the first picture above the first <h2> (homepage hero, category illustration, first archive card) is the
    mobile LCP element but WordPress lazy-loaded it → eager + high priority
  * uverko-conv.js (end of <body>, boots on DOMContentLoaded or readyState) → defer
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


def eager_lcp(main: str) -> str:
    """First <img> before the first <h2>, if it is a theme illustration or a post picture (not a provider logo)."""
    cut = main.find('<h2')
    head = main[:cut] if cut > 0 else main[:4000]
    m = re.search(r'<img [^>]*>', head)
    if not m or 'loading="lazy"' not in m.group(0) or '/loga/' in m.group(0):
        return main
    if not re.search(r'/wp-content/(themes/uverko-v5/img|uploads)/', m.group(0)):
        return main
    tag = m.group(0).replace('loading="lazy"', 'loading="eager" fetchpriority="high"')
    return main[:m.start()] + tag + main[m.end():]


changed = 0
for d in ('wp', 'pages'):
    for f in sorted((ROOT / 'src/data' / d).glob('*.json')):
        raw = f.read_text(encoding='utf-8')
        new = fix_links(raw)
        if d == 'wp' and not f.name.startswith('_'):
            rec = json.loads(new)
            rec['main'] = eager_lcp(rec['main'])
            rec['tail'] = rec['tail'].replace('<script id="uverko-conv-js" src=', '<script defer id="uverko-conv-js" src=')
            new = json.dumps(rec, ensure_ascii=False)
        if new != raw:
            f.write_text(new, encoding='utf-8')
            changed += 1
            print('fixed', f.relative_to(ROOT))
print(changed, 'files changed')
