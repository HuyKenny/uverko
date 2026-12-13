#!/usr/bin/env python3
"""Read-only audit of <title> / meta description for indexable pages.

Uses the same sources as the build: src/data/pages/*.json + src/data/seo-overrides.json.
Flags: title > 65 chars, description < 100 or > 165 chars, description cut mid-sentence.

Usage: python3 scripts/seo-meta-audit.py [--all]
"""
import glob
import json
import re
import sys

ov = json.load(open('src/data/seo-overrides.json'))
issues = []
for f in sorted(glob.glob('src/data/pages/*.json')):
    p = json.load(open(f))
    path = p.get('path')
    o = ov.get(path, {})
    if 'noindex' in (o.get('robots') or p.get('robots') or ''):
        continue
    t = o.get('title', p.get('title') or '')
    d = o.get('description', p.get('description') or '')
    flags = []
    if len(t) > 65:
        flags.append(f'T{len(t)}')
    if len(d) < 100 or len(d) > 165:
        flags.append(f'D{len(d)}')
    if d and not re.search(r'[.!?…)]\s*$', d):
        flags.append('Dcut')
    if flags or '--all' in sys.argv:
        issues.append((path, flags, t, d))

for path, flags, t, d in issues:
    print(f"{','.join(flags) or 'ok':12} {path}\n             T: {t}\n             D: {d}")
print(f'\n{sum(1 for i in issues if i[1])} pages with issues')
