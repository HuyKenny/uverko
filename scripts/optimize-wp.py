#!/usr/bin/env python3
"""Small, look-neutral fixes on top of the WordPress page HTML in src/data/wp (and src/data/pages).
Idempotent: run again after any new export (scripts/extract-wp.py).

  * the first picture above the first <h2> (homepage hero, category illustration, first archive card) is the
    mobile LCP element but WordPress lazy-loaded it → eager + high priority
  * uverko-conv.js (end of <body>, boots on DOMContentLoaded or readyState) → defer
  * 30 glossary/guide pages had FAQ and "Související" swapped by the WordPress template: FAQ answers were URLs
    (also in the FAQPage JSON-LD) and the related links pointed at answer text → swap them back
  * dead internal link /pojisteni/odpovednost/ (dead on WordPress too) → /pojisteni/pojisteni-odpovednosti/

    python3 scripts/optimize-wp.py
"""
import html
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


URLISH = re.compile(r'^(/|https?:|#|mailto:|tel:)')
FAQ_RE = re.compile(r'(<h2 id="caste-dotazy">Časté dotazy</h2><div class="uverko-faq">)(.*?)(</div></div>)'
                    r'(<script type="application/ld\+json">)(\{"@context": "https://schema.org", "@type": "FAQPage".*?)(</script>)', re.S)
REL_RE = re.compile(r'(<h2 id="souvisejici">Související</h2><ul>)(.*?)(</ul>)', re.S)
ITEM_RE = re.compile(r'<details class="uverko-faq-item"><summary>(.*?)</summary><p>(.*?)</p></details>', re.S)


def plain(s: str) -> str:
    return html.unescape(re.sub(r'<[^>]+>', '', s)).strip()


def fix_faq(main: str) -> str:
    f, r = FAQ_RE.search(main), REL_RE.search(main)
    if not f or not r:
        return main
    items = ITEM_RE.findall(f.group(2))
    links = [(q, a) for q, a in items if re.fullmatch(r'/[^\s<"]*', a.strip())]
    lis = re.findall(r'<li>(.*?)</li>', r.group(2), re.S)
    wrong = [m for li in lis if (m := re.fullmatch(r'<a href="([^"]*)">(.*?)</a>', li, re.S)) and not URLISH.match(m.group(1))]
    if not links and not wrong:
        return main
    qa = [(q, a) for q, a in items if (q, a) not in links] + [(m.group(2), m.group(1)) for m in wrong]
    keep = [li for li in lis if not any(li == m.group(0) for m in wrong)]
    rel = [f'<li><a href="{a.strip()}">{q}</a></li>' for q, a in links] + [f'<li>{li}</li>' for li in keep]
    faq_html = ''.join(f'<details class="uverko-faq-item"><summary>{q}</summary><p>{a}</p></details>' for q, a in qa)
    ld = json.dumps({'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [
        {'@type': 'Question', 'name': plain(q), 'acceptedAnswer': {'@type': 'Answer', 'text': plain(a)}} for q, a in qa]},
        ensure_ascii=False).replace('</', '<\\/')
    main = main[:f.start()] + f.group(1) + faq_html + f.group(3) + f.group(4) + ld + f.group(6) + main[f.end():]
    r = REL_RE.search(main)
    return main[:r.start()] + r.group(1) + ''.join(rel) + r.group(3) + main[r.end():]


def dedupe_related(main: str) -> str:
    r = REL_RE.search(main)
    if not r:
        return main
    lis = re.findall(r'<li>.*?</li>', r.group(2), re.S)
    seen, out = set(), []
    for li in lis:
        k = (re.search(r'href="([^"]*)"', li) or re.search(r'.*', li)).group(0)
        if k not in seen:
            seen.add(k)
            out.append(li)
    return main if len(out) == len(lis) else main[:r.start()] + r.group(1) + ''.join(out) + r.group(3) + main[r.end():]


changed = 0
for d in ('wp', 'pages'):
    for f in sorted((ROOT / 'src/data' / d).glob('*.json')):
        raw = f.read_text(encoding='utf-8')
        new = fix_links(raw)
        if d == 'wp' and not f.name.startswith('_'):
            rec = json.loads(new)
            rec['main'] = dedupe_related(fix_faq(eager_lcp(rec['main'])))
            rec['tail'] = rec['tail'].replace('<script id="uverko-conv-js" src=', '<script defer id="uverko-conv-js" src=')
            new = json.dumps(rec, ensure_ascii=False)
        if new != raw:
            f.write_text(new, encoding='utf-8')
            changed += 1
            print('fixed', f.relative_to(ROOT))
print(changed, 'files changed')
