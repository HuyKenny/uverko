#!/usr/bin/env python3
"""Navigation + footer link structure from the live WordPress snapshot → src/data/nav.json.
Internal links in menu/footer drive indexation (89 % of nav URLs indexed vs 35 % outside), keep them all."""
import html, json, re, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
t = (ROOT / 'seed/live-html/iphone-na-splatky/index.html').read_text()
t = re.sub(r'<svg.*?</svg>', '', t, flags=re.S)
txt = lambda s: re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()
rel = lambda u: u.replace('https://uverko.cz', '') or '/'

def links(s):
    out = []
    for m in re.finditer(r'<a [^>]*href="([^"]+)"[^>]*>(.*?)</a>', s, re.S):
        small = re.search(r'<small>(.*?)</small>', m.group(2), re.S)
        label = txt(re.sub(r'<small>.*?</small>', '', m.group(2), flags=re.S))
        d = {'href': rel(m.group(1)), 'label': label}
        if small: d['note'] = txt(small.group(1))
        out.append(d)
    return out

nav_html = t[t.find('<ul class="v5-nav-hlavni'):t.find('<nav class="v4-menu-telo')]
items = re.split(r'<li class="v5-nav-polozka[^"]*">', nav_html)[1:]
nav = []
for it in items:
    btn = re.search(r'<button[^>]*>(.*?)</button>', it, re.S)
    a = re.match(r'\s*<a [^>]*href="([^"]+)"[^>]*>(.*?)</a>', it, re.S)
    entry = {'label': txt(btn.group(1)) if btn else txt(a.group(2)), 'groups': [], 'foot': []}
    if a and not btn: entry['href'] = rel(a.group(1))
    body, _, foot = it.partition('v5-nav-pata')
    for g in re.split(r'<div class="v5-nav-skupina">', body)[1:]:
        title = re.search(r'<p>(.*?)</p>', g, re.S)
        entry['groups'].append({'title': txt(title.group(1)) if title else '', 'links': links(g)})
    if not entry['groups']:
        entry['groups'].append({'title': '', 'links': links(body)})
    entry['foot'] = links(foot)
    nav.append(entry)

ft = t[t.find('<footer'):t.find('</footer>')]
cols = []
for d in re.finditer(r'<details class="v5-paticka-sloupec"[^>]*>\s*<summary>(.*?)</summary>(.*?)</details>', ft, re.S):
    cols.append({'title': txt(d.group(1)), 'links': links(d.group(2))})
legal = links(ft[ft.find('v4-paticka-pravni'):])
disc = re.search(r'<div class="uverko-footer-disclaimer">(.*?)</div>\s*</div>', ft, re.S)
out = {'nav': nav, 'footer': cols, 'legal': legal, 'disclaimer_html': disc.group(1).strip() if disc else ''}
(ROOT / 'src/data/nav.json').write_text(json.dumps(out, ensure_ascii=False, indent=1))
print(len(nav), 'nav items', [n['label'] for n in nav], len(cols), 'footer cols', sum(len(c['links']) for c in cols), 'footer links', len(legal), 'legal')
