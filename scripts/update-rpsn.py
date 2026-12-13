#!/usr/bin/env python3
"""Propagate re-verified lender data (src/data/poskytovatele.json) into the HTML snapshot (src/data/wp/*.json).

The WordPress export baked each lender's RPSN and its "ověřeno" date into ~230 pages in several shapes.
This script rewrites the structured ones and re-sorts every list that is ordered by RPSN:

  - toplist cards (uverko-tl-item): RPSN value, date, max amount; re-sorted, ranks/positions renumbered
  - provider tables (first cell = lender, second = "N %"): value, "Ověřeno" column, amount cell,
    "Orientační splátka" recomputed; re-sorted when the table was sorted before
  - "Nejnižší RPSN právě teď" side box: rebuilt from the four lowest verified RPSN
  - "Levnější alternativy" mini offers, category hero "nejnižší ověřené RPSN", the homepage guide data
  - a lender's own review page (/pujcky/<slug>/): "(ověřeno …)" date and changed value
  - lenders with "aktivni": false are removed from cards, tables, mini offers, side box and guide data

Only lenders whose "overeno" date is newer than the date printed on the page change; values that were
not re-verified stay as they are. Prose mentions are only reported (fix them by hand via src/data/content).

    python3 scripts/update-rpsn.py           # dry run, prints what would change
    python3 scripts/update-rpsn.py --write
"""
import json
import re
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WP = ROOT / 'src/data/wp'
WRITE = '--write' in sys.argv
P = {p['name']: p for p in json.loads((ROOT / 'src/data/poskytovatele.json').read_text())}
GONE = {n for n, p in P.items() if p.get('aktivni') is False}


def cz_date(iso: str) -> str:
    y, m, d = map(int, iso.split('-'))
    return f'{d}. {m}. {y}'


def parse_date(s: str):
    m = re.match(r'(\d+)\.\s*(\d+)\.\s*(\d{4})', s.replace('\xa0', ' '))
    return date(int(m[3]), int(m[2]), int(m[1])) if m else None


def num(s: str):
    s = s.replace('&nbsp;', '').replace('\xa0', '').replace(' ', '').replace('%', '').replace('<strong>', '').replace('</strong>', '')
    try:
        return float(s.replace(',', '.'))
    except ValueError:
        return None


def fmt(v: float, like: str = '') -> str:
    if re.search(r',\d\d\b', like) and not re.search(r',\d\d\d', like):
        return f'{v:.2f}'.replace('.', ',')
    s = f'{v:g}' if v != int(v) else (f'{v:.1f}' if (',' in like or not like) else f'{int(v)}')
    return s.replace('.', ',')


def fresh(name: str, printed_date):
    """Lender re-verified after the date printed on the page?"""
    p = P.get(name)
    if not p or not p.get('overeno'):
        return False
    return printed_date is None or date.fromisoformat(p['overeno']) > printed_date


def new_value(name: str, old: str):
    """New value string for a cell that printed `old` ("4,99 %", "ověřujeme" …), or None to keep."""
    p = P[name]
    if p.get('rpsn') is None:
        return None
    o = num(old)
    if o is not None and abs(o - p['rpsn']) < 1e-9:
        return None
    return fmt(p['rpsn'], old) + ' %'


def sort_key(v):
    return (v is None, v if v is not None else 0)


def blocks_balanced(s: str, start: int) -> int:
    """End index of the <div> that opens at `start`."""
    depth = 0
    for t in re.finditer(r'<div\b|</div>', s[start:]):
        depth += 1 if t.group(0) == '<div' else -1
        if depth == 0:
            return start + t.end()
    raise ValueError('unbalanced div')


AMOUNT_FIX = {}  # name -> [(old, new)] amount strings, filled from "amount_fix" in poskytovatele.json
for n, p in P.items():
    for o, nw in p.get('amount_fix', []):
        AMOUNT_FIX.setdefault(n, []).append((o, nw))


def fix_amounts(name: str, s: str) -> str:
    for o, nw in AMOUNT_FIX.get(name, []):
        s = re.sub(re.escape(o).replace(r'\ ', r'[ \xa0]'), nw, s)
    return s


log = []


# ---------- toplist cards ----------
CARD_RPSN = re.compile(r'<div><span>RPSN(?: <i title="ověřeno ([^"]+)">\([^<]*\)</i>)?</span><b>([^<]+)</b></div>')


def card_name(c: str) -> str:
    return re.search(r'<div class="uverko-tl-name"><strong>([^<]+)</strong>', c).group(1)


def do_toplists(m: str, where: str) -> str:
    at = 0
    while True:
        s = m.find('<div class="uverko-toplist">', at)
        if s < 0:
            return m
        start = s + len('<div class="uverko-toplist">')
        cards, i = [], start
        while m.startswith('<div class="uverko-tl-item', i):
            e = blocks_balanced(m, i)
            cards.append(m[i:e])
            i = e
        at = i
        if not cards:
            continue
        b = re.match(r'<button type="button" class="uverko-tl-vic" data-limit="(\d+)">Zobrazit dalších <b>\d+</b> poskytovatelů</button>', m[i:])
        limit = int(b[1]) if b else None
        before = [card_name(c) for c in cards]
        new = []
        for c in cards:
            n = card_name(c)
            if n in GONE:
                log.append(f'{where}: card removed {n}')
                continue
            if n in P:
                mm = CARD_RPSN.search(c)
                d_old = parse_date(mm[1]) if mm[1] else None
                if fresh(n, d_old):
                    val = new_value(n, mm[2]) or mm[2]
                    d = cz_date(P[n]['overeno'])
                    c = c[:mm.start()] + f'<div><span>RPSN <i title="ověřeno {d}">({d})</i></span><b>{val}</b></div>' + c[mm.end():]
                    c = re.sub(r'(<div><span>Výše půjčky</span><b>)([^<]+)(</b>)', lambda x: x[1] + fix_amounts(n, x[2]) + x[3], c)
                    if val != mm[2]:
                        log.append(f'{where}: card {n} {mm[2]} -> {val}')
                c = re.sub(r'(<div><span>Výše půjčky</span><b>)([^<]+)(</b>)', lambda x: x[1] + fix_amounts(n, x[2]) + x[3], c)
            new.append(c)
        vals = [num(CARD_RPSN.search(c)[2]) for c in new]
        new = [new[k] for k in sorted(range(len(new)), key=lambda k: sort_key(vals[k]))]
        for k, c in enumerate(new):
            c = re.sub(r'<div class="uverko-tl-rank">\d+</div>', f'<div class="uverko-tl-rank">{k + 1}</div>', c, count=1)
            c = re.sub(r'data-pozice="\d+"', f'data-pozice="{k + 1}"', c)
            hidden = limit is not None and k >= limit
            c = re.sub(r'^<div class="uverko-tl-item(?: uverko-tl-skryty)?"', '<div class="uverko-tl-item uverko-tl-skryty"' if hidden else '<div class="uverko-tl-item"', c)
            new[k] = c
        after = [card_name(c) for c in new]
        if after != [x for x in before if x not in GONE]:
            log.append(f'{where}: toplist re-sorted {before} -> {after}')
        tail = m[i:]
        if b:
            if len(new) <= limit:
                tail = tail[b.end():]
            else:
                tail = re.sub(r'Zobrazit dalších <b>\d+</b>', f'Zobrazit dalších <b>{len(new) - limit}</b>', tail, count=1)
        block = ''.join(new)
        m = m[:start] + block + tail
        at = start + len(block)


# ---------- tables ----------
ROW = re.compile(r'<tr><td>(?:<a [^>]*>)?(?:<strong>)?([^<]+?)(?:</strong>)?(?:</a>)?</td><td>((?:<strong>)?[\d\s\xa0,]+\s?%(?:</strong>)?|ověřujeme)</td>(.*?)</tr>', re.S)


def splatka_cell(cell: str, amount: int, rpsn: float) -> str:
    def rep(x):
        n = int(x[2])
        r = rpsn / 100 / 12
        p = amount * r / (1 - (1 + r) ** -n)
        return f'{round(p):,}'.replace(',', ' ') + f' Kč ({n}{x[3]}'
    return re.sub(r'([\d  ]+) Kč \((\d+)( měs\.\))', rep, cell)


def do_tables(m: str, where: str, amount) -> str:
    def table(tm):
        t = tm.group(0)
        heads = [re.sub(r'<[^>]+>', '', h) for h in re.findall(r'<th[^>]*>(.*?)</th>', t)]
        body = re.search(r'<tbody>(.*)</tbody>', t, re.S)
        if not body:
            return t
        rows = re.findall(r'<tr>.*?</tr>', body.group(1), re.S)
        parsed = [ROW.fullmatch(r) for r in rows]
        if not rows or not all(parsed) or not any(p[1].strip() in P for p in parsed):
            return t
        if not all(p[1].strip() in P for p in parsed):
            return t
        was_sorted = [num(p[2]) for p in parsed] == sorted((num(p[2]) for p in parsed), key=sort_key)
        strong_at = [p[2].startswith('<strong>') for p in parsed]
        has_date = bool(heads) and heads[-1].strip().lower().startswith('ověřeno')
        new = []
        for r, p in zip(rows, parsed):
            n = p[1].strip()
            if n in GONE:
                log.append(f'{where}: table row removed {n}')
                continue
            cells = re.findall(r'<td>(.*?)</td>', r, re.S)
            d_old = parse_date(cells[-1]) if has_date else None
            if has_date and fresh(n, d_old) or (not has_date and fresh(n, None) and new_value(n, p[2])):
                v_old = re.sub(r'</?strong>', '', p[2])
                val = new_value(n, v_old) or v_old
                if has_date:
                    cells[-1] = cz_date(P[n]['overeno'])
                cells[1] = val
                cells = [cells[0], cells[1]] + [fix_amounts(n, c) for c in cells[2:]]
                if amount and val != v_old:
                    cells = [splatka_cell(c, amount, P[n]['rpsn']) if 'měs.)' in c else c for c in cells]
                if val != v_old:
                    log.append(f'{where}: table {n} {v_old} -> {val}')
            else:
                cells[1] = re.sub(r'</?strong>', '', cells[1])
            cells = cells[:2] + [fix_amounts(n, c) for c in cells[2:]]
            new.append(cells)
        if was_sorted:
            new.sort(key=lambda c: sort_key(num(c[1])))
        for k, cells in enumerate(new):
            if k < len(strong_at) and strong_at[k] and not cells[1].startswith('<strong>'):
                cells[1] = f'<strong>{cells[1]}</strong>'
        # first cell keeps its original markup: rebuild rows from the original first cell per lender
        first = {p[1].strip(): re.match(r'<tr><td>(.*?)</td>', r, re.S).group(1) for r, p in zip(rows, parsed)}
        out = ''.join('<tr>' + f'<td>{first[re.sub(r"<[^>]+>", "", c[0]).strip()]}</td>' + ''.join(f'<td>{x}</td>' for x in c[1:]) + '</tr>' for c in new)
        return t[:body.start(1)] + out + t[body.end(1):]
    return re.sub(r'<table.*?</table>', table, m, flags=re.S)


# ---------- rows left out while a lender's RPSN was unknown ("U X, Y číslo ověřujeme …") ----------
NOTES = [
    re.compile(r'<p[^>]*>U těchto poskytovatelů RPSN právě ověřujeme, a proto je v tabulce neuvádíme: ([^<.]+)\.</p>'),
    re.compile(r' ?U ([^<.]+?) číslo právě ověřujeme — dokud ho nemáme potvrzené u zdroje, neuvádíme ho\.'),
    re.compile(r' ?U ([^<.]+?) číslo ověřujeme a raději neuvádíme staré\.'),
]
TYP = {'banka': 'banka', 'splatkova': 'splátková', 'kratkodoba': 'krátkodobá'}


def thousands(x: int) -> str:
    return f'{x:,}'.replace(',', ' ')


def do_missing(m: str, where: str) -> str:
    for k, rx in enumerate(NOTES):
        for note in list(rx.finditer(m))[::-1]:
            names = [n.strip() for n in note[1].split(',')]
            ready = [n for n in names if n in P and P[n].get('rpsn') is not None and P[n].get('overeno') and n not in GONE]
            if not ready:
                continue
            t_end = m.rfind('</table>', 0, note.start())
            t_start = m.rfind('<table', 0, t_end)
            if t_end < 0 or note.start() - t_end > 400:
                continue
            t = m[t_start:t_end + len('</table>')]
            heads = [re.sub(r'<[^>]+>', '', h).strip() for h in re.findall(r'<th[^>]*>(.*?)</th>', t)]
            first_amount = re.search(r'<tbody><tr>(?:<td>.*?</td>){2}<td>(.*?)</td>', t, re.S)
            kc_style = bool(first_amount and 'Kč –' in first_amount.group(1))
            known = {'Poskytovatel', 'Alternativa', 'RPSN', 'Částka', 'Splatnost', 'Typ', 'Ověřeno'}
            if not heads or not set(heads) <= known:
                continue
            present = {x.strip() for x in re.findall(r'<tr><td>(?:<a [^>]*>)?(?:<strong>)?([^<]+?)(?:</strong>)?(?:</a>)?</td>', t)}
            rows = ''
            for n in ready:
                if n in present:
                    continue
                q = P[n]
                amount = (f'{thousands(q["minA"])} Kč – {thousands(q["maxA"])} Kč' if kc_style
                          else f'{thousands(q["minA"])} – {thousands(q["maxA"])} Kč')
                val = {'Poskytovatel': n, 'Alternativa': n, 'RPSN': fmt(q['rpsn']) + ' %', 'Částka': amount,
                       'Splatnost': q.get('term', ''), 'Typ': TYP.get(q.get('typ'), ''), 'Ověřeno': cz_date(q['overeno'])}
                rows += '<tr>' + ''.join(f'<td>{val[h]}</td>' for h in heads) + '</tr>'
                log.append(f'{where}: table row added {n}')
            left = [n for n in names if n not in ready]
            if k == 0:
                new_note = f'<p class="wp-block-paragraph">U těchto poskytovatelů RPSN právě ověřujeme, a proto je v tabulce neuvádíme: {", ".join(left)}.</p>' if left else ''
                new_note = note.group(0).replace(note[1], ', '.join(left)) if left else ''
            else:
                new_note = note.group(0).replace(note[1], ', '.join(left)) if left else ''
            m = m[:note.start()] + new_note + m[note.end():]
            if rows:
                body = re.search(r'<tbody>(.*)</tbody>', t, re.S)
                old_rows = re.findall(r'<tr>.*?</tr>', body.group(1), re.S)
                rpsn_at = heads.index('RPSN')
                key = lambda r: sort_key(num(re.findall(r'<td>(.*?)</td>', r, re.S)[rpsn_at]))
                all_rows = old_rows + re.findall(r'<tr>.*?</tr>', rows)
                if old_rows == sorted(old_rows, key=key):
                    all_rows.sort(key=key)
                t = t[:body.start(1)] + ''.join(all_rows) + t[body.end(1):]
                m = m[:t_start] + t + m[t_end + len('</table>'):]
    return m


# ---------- table footnotes: "Ověřeno u poskytovatelů 14. 9. 2026." ----------
def do_footnotes(m: str, where: str) -> str:
    def fix(fm):
        t = fm.group(1)
        names = [n.strip() for n in re.findall(r'<tr><td>(?:<a [^>]*>)?([^<]+?)(?:</a>)?</td>', t)]
        names = [n for n in names if n in P]
        dates = [P[n].get('overeno') for n in names if P[n].get('rpsn') is not None]
        if not names or not all(dates):
            return fm.group(0)
        newest_common = min(dates)
        old = parse_date(fm.group(3))
        if old and date.fromisoformat(newest_common) > old:
            log.append(f'{where}: footnote date {fm.group(3)} -> {cz_date(newest_common)}')
            return fm.group(1) + fm.group(2) + cz_date(newest_common)
        return fm.group(0)
    return re.sub(r'(<table.*?</table>\s*(?:</div>)?\s*)(<p[^>]*>(?:Ověřeno u poskytovatelů|RPSN z reprezentativního příkladu poskytovatele, ověřeno) )(\d+\.\s\d+\.\s\d{4})', fix, m, flags=re.S)


# ---------- side box "Nejnižší RPSN právě teď" ----------
SIDE_LI = re.compile(r'<li><img src="[^"]+" alt="" width="80" height="32" loading="lazy"><span class="v4-bok-jmeno"><a href="[^"]+">([^<]+)</a><small>RPSN [^<]+</small></span><a class="uverko-btn-green " href="[^"]+" target="_blank" rel="sponsored nofollow noopener">Přejít<svg class="uv-i " aria-hidden="true" focusable="false"><use href="#uv-sipka-vpravo"></use></svg></a></li>')


def side_li(n: str) -> str:
    p = P[n]
    go = re.sub(r'^https://uverko\.cz', '', p['url'])
    r = f'{p["rpsn"]:.2f}'.replace('.', ',')
    return (f'<li><img src="/wp-content/themes/uverko-v5/loga/{p["slug"]}.webp" alt="" width="80" height="32" loading="lazy">'
            f'<span class="v4-bok-jmeno"><a href="/pujcky/{p["slug"]}/">{n}</a><small>RPSN {r} %</small></span>'
            f'<a class="uverko-btn-green " href="{go}" target="_blank" rel="sponsored nofollow noopener">Přejít<svg class="uv-i " aria-hidden="true" focusable="false"><use href="#uv-sipka-vpravo"></use></svg></a></li>')


def side_list() -> str:
    cands = [n for n, p in P.items() if p.get('rpsn') is not None and p.get('overeno') and n not in GONE]
    return ''.join(side_li(n) for n in sorted(cands, key=lambda n: P[n]['rpsn'])[:4])


def do_side(m: str, where: str) -> str:
    def fix(sm):
        old = SIDE_LI.findall(sm.group(2))
        new_html = side_list()
        if sm.group(2) != new_html:
            log.append(f'{where}: side box {old} -> {SIDE_LI.findall(new_html)}')
        return sm.group(1) + new_html + sm.group(3)
    return re.sub(r'(<h2 id="v4-bok-nadpis">Nejnižší RPSN právě teď</h2><ol>)(.*?)(</ol>)', fix, m, flags=re.S)


# ---------- mini offers "Levnější alternativy" ----------
MINI = re.compile(r'<div class="v5-mini-nabidka-jmeno">(?:<a href="[^"]+">)?([^<]+)(?:</a>)?</div><div class="v5-mini-nabidka-rpsn"><b>([^<]+)</b> RPSN(?:<small>ověřeno ([^<]+)</small>)?</div>')


def do_mini(m: str, where: str) -> str:
    def fix(x):
        n = x[1]
        if n in P and fresh(n, parse_date(x[3]) if x[3] else None) and (x[3] or new_value(n, x[2])):
            val = new_value(n, x[2]) or x[2]
            out = x.group(0).replace(f'<b>{x[2]}</b>', f'<b>{val}</b>')
            if x[3]:
                out = out.replace(f'ověřeno {x[3]}', f'ověřeno {cz_date(P[n]["overeno"])}')
            if val != x[2]:
                log.append(f'{where}: mini {n} {x[2]} -> {val}')
            return out
        return x.group(0)
    m = MINI.sub(fix, m)
    for n in GONE:
        for mm in list(re.finditer(r'<div class="v5-mini-nabidka">', m))[::-1]:
            e = blocks_balanced(m, mm.start())
            if f'>{n}</a></div>' in m[mm.start():e]:
                log.append(f'{where}: mini offer removed {n}')
                m = m[:mm.start()] + m[e:]
    return m


# ---------- category hero "nejnižší ověřené RPSN <b>…</b> <i>(ověřeno …)</i>" ----------
def do_hero(m: str, where: str) -> str:
    h = re.search(r'nejnižší ověřené RPSN <b>([^<]+)</b> <i>\(ověřeno ([^)]+)\)</i>', m)
    if not h or '<div class="uverko-toplist">' not in m:
        return m
    best = None
    for c in re.finditer(r'<div class="uverko-tl-name"><strong>([^<]+)</strong>.*?' + CARD_RPSN.pattern, m, re.S):
        v = num(c[3])
        if v is not None and (best is None or v < best[0]):
            best = (v, c[3], c[2])
    if best and (best[1] != h[1] or best[2] != h[2]):
        log.append(f'{where}: hero {h[1]} ({h[2]}) -> {best[1]} ({best[2]})')
        m = m[:h.start()] + f'nejnižší ověřené RPSN <b>{best[1]}</b> <i>(ověřeno {best[2]})</i>' + m[h.end():]
    return m


# ---------- sticky CTA "Nejnižší ověřené RPSN tady" ----------
STICKY = re.compile(r'(<span>Nejnižší ověřené RPSN tady</span><b>)([^<]+?) · ([^<]+)(</b></div>\s*<a [^>]*?href=")([^"]+)(")')
STICKY2 = re.compile(r'(lepive-cta-text"><b>)([^<]+)(</b> RPSN )([^<]+)(</div>)')


def do_sticky(m: str, where: str) -> str:
    st = STICKY.search(m)
    if st and '<div class="uverko-toplist">' in m:
        best = None
        for c in re.finditer(r'<div class="uverko-tl-item[^"]*"[^>]*>.*?<div class="uverko-tl-name"><strong>([^<]+)</strong>.*?' + CARD_RPSN.pattern + r'.*?<a class="uverko-btn-green" href="([^"]+)"', m, re.S):
            v = num(c[3])
            if v is not None and (best is None or v < best[0]):
                best = (v, c[1], c[3], c[4])
        if best:
            val = fmt(best[0], st[3]) + ' %'
            if (best[1], best[3]) != (st[2], st[5]) or num(st[3]) != best[0]:
                log.append(f'{where}: sticky {st[2]} {st[3]} -> {best[1]} {val}')
                m = m[:st.start()] + st[1] + f'{best[1]} · {val}' + st[4] + best[3] + st[6] + m[st.end():]
    elif st and st[2] in P and new_value(st[2], st[3]):
        val = new_value(st[2], st[3])
        log.append(f'{where}: sticky {st[2]} {st[3]} -> {val}')
        m = m[:st.start()] + st[1] + f'{st[2]} · {val}' + m[st.start() + len(st[1]) + len(st[2]) + 3 + len(st[3]):]
    s2 = STICKY2.search(m)
    if s2 and s2[2] in P and new_value(s2[2], s2[4]):
        val = new_value(s2[2], s2[4])
        log.append(f'{where}: sticky {s2[2]} {s2[4]} -> {val}')
        m = m[:s2.start(4)] + val + m[s2.end(4):]
    return m


# ---------- alternatives lists on review pages ----------
def do_alt_lists(m: str, where: str) -> str:
    for n in GONE:
        slug = P[n]['slug']
        new = re.sub(rf'<li><a href="/pujcky/{slug}/">[^<]*</a></li>', '', m)
        if new != m:
            log.append(f'{where}: alternative link removed {n}')
            m = new
    return m


# ---------- own review page ----------
def do_review(m: str, where: str, name: str) -> str:
    p = P[name]
    if not p.get('overeno'):
        return m
    d_new = cz_date(p['overeno'])

    def fix_date(x):
        d = parse_date(x[1])
        return x.group(0).replace(x[1], d_new) if d and date.fromisoformat(p['overeno']) > d else x.group(0)
    m2 = re.sub(r'[Oo]věřili \((\d+\.\s\d+\.\s\d{4})\)', fix_date, m)
    m2 = re.sub(r'\(ověřeno (\d+\.\s\d+\.\s\d{4})\)', fix_date, m2)
    m2 = re.sub(r'Parametry ověřeny u poskytovatele (\d+\.\s\d+\.\s\d{4})', fix_date, m2)
    if p.get('rpsn_old') is not None and p.get('rpsn') is not None:
        o, n_ = fmt(p['rpsn_old']), fmt(p['rpsn'])
        m2 = re.sub(rf'(?<![\d,]){re.escape(o)}(\s?%)', rf'{n_}\1', m2)
    if m2 != m:
        log.append(f'{where}: review page dates/values updated')
    return m2


# ---------- homepage guide data ----------
def do_guide(m: str, where: str) -> str:
    g = re.search(r'(<script type="application/json" data-pruvodce-data>)(\{.*?\})(</script>)', m, re.S)
    if not g:
        return m
    data = json.loads(g[2])
    out = []
    for x in data['p']:
        n = x['n']
        if n in GONE:
            log.append(f'{where}: guide removed {n}')
            continue
        p = P.get(n)
        if p and p.get('overeno') and fresh(n, parse_date(x.get('o') or '')):
            if p.get('rpsn') is not None and x.get('r') != p['rpsn']:
                log.append(f'{where}: guide {n} {x.get("r")} -> {p["rpsn"]}')
                x['r'] = p['rpsn']
            x['o'] = cz_date(p['overeno'])
            if p.get('amount_range'):
                x['a'] = p['amount_range']
        out.append(x)
    data['p'] = out
    return m[:g.start(2)] + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + m[g.end(2):]


changed = 0
slug2name = {p['slug']: n for n, p in P.items()}
for f in sorted(WP.glob('*.json')):
    if f.name.startswith('_'):
        continue
    rec = json.loads(f.read_text())
    m0 = m = rec.get('main', '')
    if not m:
        continue
    where = f.stem
    am = re.fullmatch(r'pujcka-(\d+)-kc', where)
    m = do_toplists(m, where)
    m = do_missing(m, where)
    m = do_tables(m, where, int(am[1]) if am else None)
    m = do_footnotes(m, where)
    m = do_side(m, where)
    m = do_mini(m, where)
    m = do_hero(m, where)
    m = do_sticky(m, where)
    m = do_alt_lists(m, where)
    m = do_guide(m, where)
    rv = re.fullmatch(r'pujcky__(.+)', where)
    if rv and rv[1] in slug2name:
        m = do_review(m, where, slug2name[rv[1]])
    if m != m0:
        changed += 1
        if WRITE:
            rec['main'] = m
            f.write_text(json.dumps(rec, ensure_ascii=False))

# ---------- provider counts ("8 poskytovatelů") follow the toplists / tables ----------
def plural(n: int) -> str:
    return 'poskytovatel' if n == 1 else ('poskytovatelé' if 2 <= n <= 4 else 'poskytovatelů')


files = {f: json.loads(f.read_text()) for f in sorted(WP.glob('*.json')) if not f.name.startswith('_')}
# A count of lenders shown next to a category ("8 poskytovatelů") drops by one for every lender removed
# from that category's toplist. The removal is recorded in poskytovatele.json ("odebrano_z").
lost = {}
for n in GONE:
    for path in P[n].get('odebrano_z', []):
        lost[path] = lost.get(path, 0) + 1
cnt_changed = 0
for f, rec in files.items():
    m0 = m = rec.get('main', '')
    if not m or not lost:
        continue
    here = '/' + f.stem.replace('__', '/') + '/'
    if here in lost:
        m = re.sub(r'<b>(\d+)</b> poskytovatel[ůéei]* v této kategorii', lambda x: f'<b>{int(x[1]) - lost[here]}</b> {plural(int(x[1]) - lost[here])} v této kategorii', m)

    def link(x):
        k = lost.get(x[2])
        if not k:
            return x.group(0)
        n = int(x[3]) - k
        return x[1] + f'{n} {plural(n)}'
    m = re.sub(r'(<a [^>]*href="(/uvery/[^"]+/)"[^>]*>(?:(?!</a>).){0,600}?)(\d+) poskytovatel[ůéei]*', link, m, flags=re.S)
    if m != m0:
        cnt_changed += 1
        log.append(f'{f.stem}: lender counts updated')
        if WRITE:
            rec['main'] = m
            f.write_text(json.dumps(rec, ensure_ascii=False))
if WRITE:
    for n in GONE:
        P[n]['odebrano_z'] = []  # applied once
    data = json.loads((ROOT / 'src/data/poskytovatele.json').read_text())
    for x in data:
        if x['name'] in GONE:
            x['odebrano_z'] = []
            x['odebrat_pocty'] = False
    (ROOT / 'src/data/poskytovatele.json').write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n')

# amount pages: "Ověřené RPSN máme u N poskytovatelů, kteří půjčují X Kč" counts every lender whose range covers X
for f, rec in files.items():
    am = re.fullmatch(r'pujcka-(\d+)-kc', f.stem)
    m0 = m = rec.get('main', '')
    if not am or not m or not any(P[n].get('odebrano_z') is not None for n in GONE):
        continue
    k = sum(1 for n in GONE if P[n].get('odebrat_pocty') and P[n]['minA'] <= int(am[1]) <= P[n]['maxA'])
    if k:
        m = re.sub(r'Ověřené RPSN máme u <strong>(\d+)</strong> poskytovatel[ůéei]*', lambda x: f'Ověřené RPSN máme u <strong>{int(x[1]) - k}</strong> {plural(int(x[1]) - k)}', m)
    if m != m0:
        log.append(f'{f.stem}: amount-page lender count -{k}')
        if WRITE:
            rec['main'] = m
            f.write_text(json.dumps(rec, ensure_ascii=False))

# prose the script does not touch
for f in sorted(WP.glob('*.json')):
    m = json.loads(f.read_text()).get('main', '')
    text = re.sub(r'<script.*?</script>', '', m, flags=re.S)
    for n in GONE:
        if n in text and not f.stem.endswith(P[n]['slug']):
            for x in re.finditer(re.escape(n), text):
                ctx = re.sub(r'<[^>]+>', '', text[max(0, x.start() - 90):x.end() + 60])
                log.append(f'PROSE {f.stem}: …{re.sub(chr(10), " ", ctx)}…')
    for n, p in P.items():
        if p.get('rpsn_old') is not None and not f.stem.startswith('pujcky__'):
            o = fmt(p['rpsn_old'])
            for x in re.finditer(rf'{re.escape(n)}[^<]{{0,40}}(?:<[^>]+>[^<]{{0,40}}){{0,3}}?(?<![\d,]){re.escape(o)}\s?%', text):
                log.append(f'PROSE {f.stem}: {re.sub(r"<[^>]+>", "", x.group(0))}')

print('\n'.join(log))
print(f'{changed} files {"written" if WRITE else "would change (dry run)"}')
