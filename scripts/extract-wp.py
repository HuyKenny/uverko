#!/usr/bin/env python3
"""Live WordPress snapshot (seed/live-html) → the page shell 1:1 for Astro.

Every page keeps exactly what WordPress rendered: the theme's head assets (stylesheet, fonts, icons,
inline styles), the <body> class, the header, <main> and the footer with its scripts. Only what cannot
work without WordPress is changed:
  * absolute https://uverko.cz/… URLs become root-relative (the same files are served at the same paths);
  * the comment form (posts to wp-comments-post.php) and the Akismet scripts are dropped — published
    comments stay;
  * JSON-LD and meta tags are left to the layout, which prints them from seed/live-meta.json.

Output: src/data/wp/header.json (one header for all pages) and src/data/wp/<page>.json.

    python3 scripts/extract-wp.py
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SNAP = ROOT / 'seed/live-html'
OUT = ROOT / 'src/data/wp'
OUT.mkdir(parents=True, exist_ok=True)


def rel(s: str) -> str:
    s = re.sub(r'(?:https?:)?//(?:www\.)?uverko\.cz(?=/|["\'\s?#)]|$)', '', s)
    s = re.sub(r'https?:\\/\\/(?:www\.)?uverko\.cz(?=\\/)', '', s)
    s = re.sub(r'(href|action)=(["\'])\2', r'\1=\2/\2', s)  # bare "https://uverko.cz" → "/"
    return s


def drop_element(s: str, start_pat: str, tag: str = 'div') -> str:
    """Remove a balanced <tag …>…</tag> element whose opening tag matches start_pat."""
    m = re.search(start_pat, s)
    if not m:
        return s
    i = m.start()
    depth = 0
    for t in re.finditer(rf'<(/?){tag}\b[^>]*>', s[i:]):
        depth += -1 if t.group(1) else 1
        if depth == 0:
            return s[:i] + s[i + t.end():]
    return s


def clean(s: str) -> str:
    s = drop_element(s, r'<div id="respond"')
    # a comments card left empty after the form went away
    s = re.sub(r'<section[^>]*id="komentare"[^>]*>\s*</section>', '', s)
    s = re.sub(r'<script[^>]*id="akismet-frontend-js"[^>]*></script>', '', s)
    s = re.sub(r'<script[^>]*src="data:text/javascript;base64,CmRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCAiYWtfanNf[^"]*"[^>]*></script>', '', s)
    s = rel(s)
    # WordPress search (/?s=) → the static Pagefind search page, same field name
    s = s.replace('<form role="search" method="get" action="/">', '<form role="search" method="get" action="/hledat/">')
    return s


def out_name(path: str) -> str:
    return (path.strip('/').replace('/', '__') or 'index') + '.json'


headers = {}
n = 0
files = [(f, '/' + str(f.parent.relative_to(SNAP)).replace('\\', '/') + '/') for f in sorted(SNAP.rglob('index.html'))]
if (ROOT / 'seed/live-404.html').exists():
    files.append((ROOT / 'seed/live-404.html', '/_404/'))
for f, path in files:
    path = '/' if path == '/./' else path
    h = f.read_text(encoding='utf-8')
    head, body = h.split('</head>', 1)
    head = head.split('<head', 1)[1].split('>', 1)[1]
    assets = re.findall(
        r'<style[^>]*>.*?</style>'
        r'|<link[^>]+rel=["\']?(?:stylesheet|icon|apple-touch-icon|preload|preconnect|dns-prefetch|shortcut icon)\b[^>]*>'
        r'|<script(?![^>]*application/ld\+json)[^>]*>.*?</script>'
        r'|<noscript>.*?</noscript>', head, flags=re.S)
    m = re.match(r'\s*<body([^>]*)>(.*)</body>', body, flags=re.S)
    if not m:
        print('no body', path, file=sys.stderr)
        continue
    attrs, inner = m.group(1), m.group(2)
    body_class = (re.search(r'class="([^"]*)"', attrs) or [None, ''])[1]
    i0 = inner.find('<main')
    i1 = inner.rfind('</main>') + len('</main>')
    header = inner[:i0]
    hc = clean(header)
    if path == '/':
        hc = hc.replace('class="v4-btn" href="#pruvodce"', 'class="v4-btn" href="/#pruvodce"')
    if path != '/_404/':
        headers.setdefault(hc, []).append(path)
    rec = {
        'path': path,
        'body_class': body_class,
        'head_assets': clean('\n'.join(assets)),
        'main': clean(inner[i0:i1]),
        'tail': clean(inner[i1:]),
    }
    (OUT / out_name(path)).write_text(json.dumps(rec, ensure_ascii=False))
    n += 1

# one header for every page; the homepage CTA points at its own anchor
variants = sorted(headers.items(), key=lambda kv: -len(kv[1]))
main_header = variants[0][0]
others = [(len(v), v[:3]) for k, v in variants[1:]]
(OUT / '_header.json').write_text(json.dumps({'html': main_header}, ensure_ascii=False))
print(f'{n} pages, header variants: {len(variants)} (unexpected: {others})')
