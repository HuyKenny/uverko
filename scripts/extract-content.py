#!/usr/bin/env python3
"""Live WordPress snapshot → src/data/pages/*.json (one file per URL) for the Astro templates.

The content of every page is taken from what WordPress actually rendered (seed/live-html), so text,
headings, internal links, FAQ, tables and calculators stay word for word. The page head (title,
description, robots, canonical, JSON-LD) comes from seed/live-meta.json — what Google knows.
The old theme chrome (header, footer, hero band, sticky CTA, comment form, theme cut-outs) is
dropped here; the new design renders its own.

    python3 scripts/extract-content.py
"""
import base64
import html as H
import json
import re
import sys
from pathlib import Path

from bs4 import BeautifulSoup, Comment

ROOT = Path(__file__).resolve().parent.parent
SEED = ROOT / 'seed'
OUT = ROOT / 'src/data/pages'
OUT.mkdir(parents=True, exist_ok=True)
SITE = 'https://uverko.cz'

meta = json.load(open(SEED / 'live-meta.json'))
sitemaps = json.load(open(SEED / 'legacy/sitemaps.json'))
kind_of = {}
for sm, urls in sitemaps.items():
    k = sm.replace('-sitemap.xml', '')
    for u in urls:
        kind_of[u] = k

rest = {}
for n in ['posts', 'pages', 'casino', 'game', 'bonus']:
    for p in json.load(open(SEED / f'wp/{n}.json')):
        if p['status'] == 'publish':
            rest[p['link'].replace(SITE, '')] = (n, p)
terms = {}
for t in ['categories', 'casino-category', 'game-category', 'bonus-category']:
    for p in json.load(open(SEED / f'wp/terms-{t}.json')):
        terms[p['link'].replace(SITE, '')] = (t, p)
media = json.load(open(SEED / 'wp/media.json'))

THEME = re.compile(r'https://uverko\.cz/wp-content/themes/uverko-v5/(loga|img|assets/ikony)/')


def rel_url(u):
    if not u:
        return u
    u = u.replace('https://uverko.cz/wp-content/themes/uverko-v5/loga/', '/img/loga/')
    u = u.replace('https://uverko.cz/wp-content/themes/uverko-v5/img/', '/img/v5/')
    u = re.sub(r'^https?://(www\.)?uverko\.cz(?=/|$)', '', u)
    return u or '/'


def clean_fragment(node):
    """Normalise a soup fragment: relative internal URLs, data: scripts decoded, comments dropped."""
    for c in node.find_all(string=lambda s: isinstance(s, Comment)):
        c.extract()
    for tag in node.find_all(True):
        for attr in ('href', 'src', 'action', 'poster', 'data-src'):
            if tag.has_attr(attr):
                tag[attr] = rel_url(tag[attr])
        for attr in ('srcset', 'data-srcset'):
            if tag.has_attr(attr):
                tag[attr] = ', '.join(rel_url(x.strip().split(' ')[0]) + (' ' + x.strip().split(' ', 1)[1] if ' ' in x.strip() else '')
                                      for x in tag[attr].split(','))
        if tag.name == 'script' and tag.get('src', '').startswith('data:text/javascript;base64,'):
            code = base64.b64decode(tag['src'].split(',', 1)[1]).decode('utf-8', 'replace')
            del tag['src']
            if tag.has_attr('defer'):
                del tag['defer']
                code = f"document.addEventListener('DOMContentLoaded',function(){{{code}\n}});"
            tag.string = code
    return node


def inner(node):
    return ''.join(str(c) for c in node.contents).strip() if node else ''


def text(node):
    return re.sub(r'\s+', ' ', node.get_text(' ', strip=True)).strip() if node else ''


def extract(path):
    f = SEED / 'live-html' / path.strip('/') / 'index.html' if path.strip('/') else SEED / 'live-html/index.html'
    if not f.exists():
        return None
    raw = f.read_text()
    # <main> parsed on its own: a few posts carry unclosed tags (kurzy.cz widget embeds) that
    # would otherwise make the parser swallow the footer into the content.
    head = BeautifulSoup(raw[:raw.find('</head>') + 7], 'lxml').find('head')
    ms, me = raw.find('<main'), raw.rfind('</main>')
    main = BeautifulSoup(raw[ms:me + 7], 'lxml').find('main')
    m = meta.get(path, {})
    d = {
        'path': path,
        'kind': kind_of.get(path, 'extra'),
        'title': m.get('title', ''),
        'description': m.get('desc', ''),
        'robots': m.get('robots', ''),
        'canonical': rel_url(m.get('canonical', '')),
        'og_image': m.get('og_image', ''),
        'og_type': m.get('og_type', ''),
        'ld': m.get('ld', []),
    }
    for prop in ('article:published_time', 'article:modified_time', 'og:updated_time'):
        t = head.find('meta', attrs={'property': prop}) if head else None
        if t:
            d[prop.split(':')[-1]] = t.get('content')
    # og:* / article:* / twitter:* exactly as Rank Math printed them (re-emitted verbatim)
    d['social'] = []
    for t in (head.find_all('meta') if head else []):
        k = t.get('property') or t.get('name') or ''
        if re.match(r'^(og|article|twitter):', k):
            d['social'].append(['property' if t.get('property') else 'name', k, t.get('content', '')])
    # Head scripts/links that pages rely on (external calculator widgets live in <main>, nothing here).

    # local scripts WordPress enqueued for this page (calculators, iframe sizing)
    d['scripts'] = []
    if 'autoptimize_single_e04e44ddcef9e258bf463224b9202a65' in raw: d['scripts'].append('kalkulacky.js')
    if 'uverko-customizace/uverko-kalkulacka.js' in raw: d['scripts'].append('uverko-kalkulacka.js')
    if 'id="uverko-iframe-fix"' in raw: d['scripts'].append('iframe-fix.js')

    # ── hero band (v5-pas / v4-hero) ──
    pas = main.find('section', class_='v5-pas') or main.find('section', class_='v4-hero')
    hero = {}
    if pas:
        for x in pas.find_all('script', attrs={'data-pruvodce-data': True}):
            x.string = x.string.replace('https://uverko.cz/wp-content/themes/uverko-v5/loga/', '/img/loga/').replace('https://uverko.cz/', '/')
        for x in pas.select('.v4-hero-duvera'):
            x.extract()
        clean_fragment(pas)
        nad = pas.find(class_='v4-nadtitulek')
        if nad:
            hero['kicker'] = text(nad)
            if nad.name == 'a':
                hero['kicker_href'] = nad.get('href')
        h1 = pas.find('h1')
        hero['h1_html'] = inner(h1)
        hero['h1'] = text(h1)
        per = pas.find(class_='v5-pas-perex') or pas.find(class_='v4-hero-perex')
        hero['perex_html'] = inner(per) if per and per.name == 'div' else (str(per) if per else '')
        fakta = pas.find(class_='v5-pas-fakta')
        hero['facts'] = [text(x) for x in fakta.find_all(recursive=False)] if fakta else []
        meta_cl = pas.find(class_='v4-meta-clanku')
        if meta_cl:
            hero['meta_html'] = inner(meta_cl)
        # anything else in the text column (answer box on archives, chips, body points, CTA)
        txt = pas.find(class_='v5-pas-text') or pas.find(class_='v4-hero-text') or pas
        extra = []
        for ch in txt.find_all(recursive=False):
            cls = ' '.join(ch.get('class', []))
            if ch.name == 'h1' or any(c in cls for c in ('v5-pas-mini', 'v4-nadtitulek', 'v5-pas-perex', 'v5-pas-fakta', 'v4-meta-clanku', 'v4-hero-mini', 'v4-hero-perex')):
                continue
            extra.append(str(ch))
        hero['extra_html'] = '\n'.join(extra)
        # siblings of the text column inside the grid (e.g. meta on articles sits outside v5-pas-text)
        grid = pas.find(class_='v5-pas-mrizka')
        if grid:
            for ch in grid.find_all(recursive=False):
                cls = ' '.join(ch.get('class', []))
                if 'v4-meta-clanku' in cls and 'meta_html' not in hero:
                    hero['meta_html'] = inner(ch)
        hero['variant'] = ' '.join(c for c in pas.get('class', []) if c.startswith('v5-pas--'))
        pas.extract()
    d['hero'] = hero

    # ── drop theme chrome inside <main> ──
    for sel in ['.v4-lepive-cta', '.comment-respond', '#respond', '.v4-hero-postava', '.v5-pas-foto', '.v5-lepiva']:
        for x in main.select(sel):
            x.extract()
    for sec in main.select('section.v4-karta'):
        if sec.find('form', class_='comment-form') or sec.find(class_='comment-respond'):
            sec.extract()
    # existing approved comments (keep as content if any)
    d['has_comments'] = bool(main.select('.comment-list li'))

    # featured image (articles)
    fig = main.find(class_='v5-clanek-obr')
    if fig:
        img = fig.find('img')
        if img:
            clean_fragment(fig)
            d['featured'] = {k: img.get(k) for k in ('src', 'srcset', 'width', 'height', 'alt') if img.get(k) is not None}
        fig.extract()

    # sidebar (internal links: keep as data)
    bok = main.find('aside', class_='v4-bok')
    if bok:
        clean_fragment(bok)
        d['sidebar_html'] = str(bok)
        par = bok.parent
        bok.extract()
        if par and par.name == 'div' and not par.get_text(strip=True):
            par.extract()

    # review verdict card (rebuilt from provider data in the template; keep as fallback)
    ver = main.find('aside', class_='v4-recenze-bok')
    if ver:
        clean_fragment(ver)
        d['verdict_html'] = inner(ver)
        ver.extract()

    for x in main.select('.uverko-disclosure, .uverko-overeno'):
        if x.has_attr('style'): del x['style']
        for y in x.find_all(style=True): del y['style']
    # JSON-LD printed inside the content is re-emitted in <head> from live-meta.json (all blocks) → drop here
    for x in main.find_all('script', attrs={'type': 'application/ld+json'}):
        x.extract()
    for x in main.find_all('script', attrs={'data-pruvodce-data': True}):
        x.string = x.string.replace('https://uverko.cz/wp-content/themes/uverko-v5/loga/', '/img/loga/').replace('https://uverko.cz/', '/')
    clean_fragment(main)
    # unwrap the theme's layout wrappers so the template controls width: keep inner order
    body = inner(main)
    body = re.sub(r'\s+</', '</', body)
    d['body_html'] = body

    # REST data for dates / ids
    if path in rest:
        n, p = rest[path]
        d['wp'] = {'type': n, 'id': p['id'], 'slug': p['slug'], 'date': p['date'], 'modified': p['modified'],
                   'parent': p.get('parent'), 'template': p.get('template'), 'title': p['title'],
                   'categories': p.get('categories'), 'casino_category': p.get('casino-category'),
                   'excerpt': re.sub(r'<[^>]+>', '', p.get('excerpt') or '').strip()}
        fm = p.get('featured_media')
        if fm and str(fm) in media:
            d['wp']['featured_media'] = media[str(fm)]
    elif path in terms:
        n, p = terms[path]
        d['wp'] = {'type': n, 'id': p['id'], 'slug': p['slug'], 'name': p['name'], 'count': p['count'], 'parent': p.get('parent')}
    return d


def fname(path):
    s = path.strip('/').replace('/', '__') or 'index'
    return s + '.json'


def main():
    n = 0
    index = []
    for path, m in meta.items():
        if m.get('status') != 200:
            continue
        d = extract(path)
        if not d:
            print('missing html', path, file=sys.stderr)
            continue
        (OUT / fname(path)).write_text(json.dumps(d, ensure_ascii=False))
        index.append({'path': path, 'file': fname(path), 'kind': d['kind'], 'title': d['title'],
                      'h1': d['hero'].get('h1', ''), 'robots': d['robots'],
                      'modified': d.get('modified_time') or (d.get('wp') or {}).get('modified'),
                      'date': d.get('published_time') or (d.get('wp') or {}).get('date')})
        n += 1
    (ROOT / 'src/data/index.json').write_text(json.dumps(index, ensure_ascii=False, indent=0))
    print('pages', n)


if __name__ == '__main__':
    main()
