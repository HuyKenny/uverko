#!/usr/bin/env python3
"""Design directions A/B/C for Úvěrko (static mock-ups, real data). Output: navrhy/ (deployed to the
`navrhy` Pages branch, noindex). Not part of the Astro build."""
import json, shutil, html
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'navrhy'
P = json.load(open(ROOT / 'src/data/poskytovatele.json'))
BY = {p['slug']: p for p in P}

def nf(n, dec=0):
    s = f'{n:,.{dec}f}'.replace(',', ' ').replace('.', ',')
    return s
def rpsn(p):
    return 'ověřujeme' if p['rpsn'] is None else nf(p['rpsn'], 2).rstrip('0').rstrip(',') + ' %'
def kc(n): return nf(n) + ' Kč'
def datum(iso):
    if not iso: return ''
    y, m, d = map(int, iso.split('-')); return f'{d}. {m}. {y}'
def logo(p): return f'../loga/{p["slug"]}.webp'
def ranked(ps):
    return sorted(ps, key=lambda p: (p['rpsn'] is None, p['rpsn'] or 0, p['name']))

TOP = ranked([p for p in P if p['typ'] in ('banka', 'splatkova')])[:5]
NEBANK = ranked([p for p in P if p['typ'] == 'splatkova'])[:6]
Z = BY['zonky']
SIT = [
    ('Nebankovní půjčky', 25, 'wallet'), ('Bez doložení příjmu', 10, 'doc'), ('Na občanku', 8, 'id'), ('Pro dlužníky', 4, 'scale'),
    ('Bez registru', 10, 'shield'), ('Po insolvenci', 3, 'chart'), ('Ihned na účet', 10, 'bolt'), ('V exekuci', 3, 'hammer'),
]
ICONS = {
    'wallet': '<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3"/><path d="M4 7.5v10A2.5 2.5 0 0 0 6.5 20H20V8H6.5A2.5 2.5 0 0 1 4 5.5"/><circle cx="16" cy="14" r="1.2"/>',
    'doc': '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.6-1.6 1.7-2.4 3-2.4s2.4.8 3 2.4M14.5 10h3.5M14.5 13.5h3.5"/>',
    'id': '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/>',
    'scale': '<path d="M12 4v16M7 20h10M5 7h14M5 7l-2.5 6a3 3 0 0 0 5 0L5 7zM19 7l-2.5 6a3 3 0 0 0 5 0L19 7z"/>',
    'shield': '<path d="M12 3.5 5 6v5.5c0 4.3 2.9 7.6 7 9 4.1-1.4 7-4.7 7-9V6l-7-2.5z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
    'chart': '<path d="M4 20h16M7 16v-4M11 16V8M15 16v-6M19 16V5"/>',
    'bolt': '<path d="M13 3 5 13.5h6L10 21l8-10.5h-6L13 3z"/>',
    'hammer': '<path d="m14 5 5 5M12.5 6.5l5 5-2.5 2.5-5-5zM10 9 4 15a1.4 1.4 0 0 0 2 2l6-6M4 21h9"/>',
    'check': '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    'arrow': '<path d="M5 12h14M13 6l6 6-6 6"/>',
    'search': '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
    'menu': '<path d="M4 7h16M4 12h16M4 17h16"/>',
    'chev': '<path d="m7 10 5 5 5-5"/>',
    'plus': '<path d="M12 5v14M5 12h14"/>',
}
def ic(name, cls='ic'):
    return f'<svg class="{cls}" viewBox="0 0 24 24" aria-hidden="true">{ICONS[name]}</svg>'

FAQ = [
    ('Jak vybrat nejvýhodnější půjčku?', 'Porovnávejte RPSN, ne úrok. RPSN zahrnuje i poplatky a pojištění, takže ukazuje skutečnou cenu půjčky. Pak zkontrolujte celkovou částku, kterou zaplatíte, a jestli jde půjčku předčasně splatit zdarma.'),
    ('Ovlivňuje vaše pořadí provize?', 'Ne. Řadíme podle ověřeného RPSN vzestupně. Poskytovatele, u kterých RPSN zrovna ověřujeme, dáváme na konec seznamu, i když s nimi spolupracujeme.'),
    ('Musím se registrovat?', 'Ne. Srovnání i průvodce fungují bez registrace a bez osobních údajů. Žádost vyplňujete až přímo u poskytovatele, kterého si vyberete.'),
    ('Jak často data aktualizujete?', 'Sazby ověřujeme u zdroje, tedy v reprezentativním příkladu poskytovatele. U každé nabídky uvádíme datum, ke kterému platí.'),
]
NAV = ['Půjčky', 'Srovnání', 'Kalkulačky', 'Další finance']
FOOT = [
    ('Půjčky', ['Nebankovní půjčky', 'Půjčky bez registru', 'Půjčky ihned', 'Půjčka na OP', 'Všechny situace']),
    ('Srovnání a nástroje', ['Srovnání půjček', 'Konsolidace půjček', 'RPSN kalkulačka', 'Insolvenční kalkulačka', 'Recenze poskytovatelů']),
    ('Další finance', ['Hypotéky', 'Účty a karty', 'Spoření a investice', 'Pojištění', 'Dluhy a exekuce']),
    ('O Úvěrku', ['O nás', 'Jak ověřujeme sazby', 'Finanční slovník', 'Ochrana údajů', 'Zásady cookies']),
]
LEGAL = ('<strong>Úvěrko není poskytovatel úvěru.</strong> Jsme nezávislý srovnávač, který vám pomáhá vybrat a odkazuje přímo na poskytovatele. '
         'Smlouvu uzavíráte vždy s konkrétním poskytovatelem za jeho podmínek. RPSN se stanovuje individuálně. Půjčujte si zodpovědně a pouze tolik, kolik dokážete splácet.')

# ── logos (each direction its own mark) ─────────────────────────────────────────────
LOGO = {
    'a': {
        'mark': '<svg viewBox="0 0 32 32" class="mark" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#111614"/><path d="M10 14.5v4.2a6 6 0 0 0 12 0v-4.2" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/><path d="m12.6 8.6 2.4 2.4 4.6-4.6" stroke="#19b36b" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
        'word': '<span class="word">úvěrko</span>',
    },
    'b': {
        'mark': '<svg viewBox="0 0 32 32" class="mark" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#b4472c"/><text x="16" y="24.5" text-anchor="middle" font-family="Newsreader, Georgia, serif" font-weight="600" font-size="22" fill="#fbf7f0">Ú</text></svg>',
        'word': '<span class="word">Úvěrko<small>nezávislé srovnání půjček</small></span>',
    },
    'c': {
        'mark': '<svg viewBox="0 0 34 24" class="mark" aria-hidden="true"><circle cx="11" cy="12" r="10" fill="#9fe3d3"/><circle cx="23" cy="12" r="10" fill="#0e5c63"/><path d="M17 3.9a10 10 0 0 1 0 16.2 10 10 0 0 1 0-16.2z" fill="#16867f"/></svg>',
        'word': '<span class="word">úvěrko</span>',
    },
}
FAVICON = {
    'a': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#111614"/><path d="M10 14.5v4.2a6 6 0 0 0 12 0v-4.2" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/><path d="m12.6 8.6 2.4 2.4 4.6-4.6" stroke="#19b36b" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    'b': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#b4472c"/><text x="16" y="24.5" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="22" fill="#fbf7f0">Ú</text></svg>',
    'c': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 34 34"><circle cx="11" cy="17" r="10" fill="#9fe3d3"/><circle cx="23" cy="17" r="10" fill="#0e5c63"/><path d="M17 8.9a10 10 0 0 1 0 16.2 10 10 0 0 1 0-16.2z" fill="#16867f"/></svg>',
}
FONTS = {
    'a': 'family=Schibsted+Grotesk:wght@500;600;700;800&family=Public+Sans:wght@400;500;600',
    'b': 'family=Newsreader:opsz,wght@6..72,500;6..72,600&family=Source+Sans+3:wght@400;500;600;700',
    'c': 'family=Figtree:wght@400;500;600;700;800',
}
NAME = {'a': 'A · Přehled', 'b': 'B · Poradce', 'c': 'C · Kalkulačka'}

def head(d, title):
    return f'''<!DOCTYPE html><html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title} · návrh {NAME[d]}</title><meta name="robots" content="noindex,nofollow">
<link rel="icon" href="favicon.svg" type="image/svg+xml"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?{FONTS[d]}&display=swap" rel="stylesheet"><link rel="stylesheet" href="style.css"></head><body class="d-{d}">
<div class="proto">Návrh {NAME[d]} · <a href="index.html">Homepage</a> · <a href="kategorie.html">Kategorie</a> · <a href="recenze.html">Recenze</a> · <a href="../">všechny návrhy</a></div>'''

def header(d):
    nav = ''.join(f'<a href="kategorie.html">{n}{ic("chev", "ic ic-s")}</a>' for n in NAV)
    return f'''<header class="hd"><div class="wrap hd-in"><a class="logo" href="index.html">{LOGO[d]["mark"]}{LOGO[d]["word"]}</a>
<nav class="nav">{nav}</nav><div class="hd-act"><button class="icon-btn" aria-label="Hledat">{ic("search")}</button>
<a class="btn btn-sm" href="index.html#pruvodce">Najít půjčku</a><button class="icon-btn menu" aria-label="Menu">{ic("menu")}</button></div></div></header>'''

def footer(d):
    cols = ''.join(f'<div><h4>{t}</h4><ul>' + ''.join(f'<li><a href="kategorie.html">{l}</a></li>' for l in ls) + '</ul></div>' for t, ls in FOOT)
    return f'''<footer class="ft"><div class="wrap"><div class="ft-top"><a class="logo" href="index.html">{LOGO[d]["mark"]}{LOGO[d]["word"]}</a>
<p class="ft-claim">Srovnáváme půjčky podle skutečné ceny. Bez registrace, bez provizí v pořadí.</p></div>
<div class="ft-cols">{cols}</div><div class="ft-legal"><p>{LEGAL}</p><p>© 2026 Úvěrko.cz · <a href="#">Nastavení cookies</a></p></div></div></footer>'''

def pruvodce():
    chips = [('Do 20 tisíc', 'wallet'), ('20–100 tisíc', 'wallet'), ('100–500 tisíc', 'chart'), ('Přes 500 tisíc', 'chart')]
    c = ''.join(f'<label class="chip"><input type="radio" name="kolik"{" checked" if i == 1 else ""}><span>{t}</span></label>' for i, (t, _) in enumerate(chips))
    return f'''<div class="finder" id="pruvodce"><div class="finder-top"><span class="step">Krok 1 ze 3</span><span class="dots"><i class="on"></i><i></i><i></i></span></div>
<p class="finder-q">Kolik potřebujete?</p><div class="chips">{c}</div>
<div class="finder-nav"><button class="btn">Pokračovat {ic("arrow", "ic ic-s")}</button></div>
<p class="finder-note">Bez registrace a bez osobních údajů. Řadíme podle ověřeného RPSN, ne podle provize.</p></div>'''

def row(p, i, d):
    star = f'<span class="rating">★ {nf(p["rating"], 1)}</span>'
    first = ' row--first' if i == 0 else ''
    flag = '<span class="flag">Nejnižší ověřená sazba</span>' if i == 0 else ''
    return f'''<article class="row{first}">{flag}<span class="rank">{i + 1}</span>
<div class="row-brand"><img src="{logo(p)}" alt="{html.escape(p["name"])}" width="112" height="44"><div><h3>{html.escape(p["name"])}</h3><p class="meta">{"Banka" if p["typ"] == "banka" else "Nebankovní"} · {html.escape(p["tag"])} · {star}</p></div></div>
<dl class="row-nums"><div class="main"><dt>RPSN</dt><dd>{rpsn(p)}</dd></div><div><dt>Až</dt><dd>{kc(p["maxA"])}</dd></div><div><dt>Splatnost</dt><dd>{html.escape(p["term"])}</dd></div></dl>
<div class="row-cta"><a class="btn" href="#">Přejít na web</a><a class="link" href="recenze.html">Recenze</a><small>ověřeno {datum(p.get("overeno"))}</small></div></article>'''

def situace():
    return ''.join(f'<a class="sit" href="kategorie.html">{ic(icn, "ic ic-l")}<b>{t}</b><small>{n} poskytovatelů</small></a>' for t, n, icn in SIT)

def faq():
    return ''.join(f'<details class="qa"{" open" if i == 0 else ""}><summary>{q}{ic("plus", "ic qa-ic")}</summary><p>{a}</p></details>' for i, (q, a) in enumerate(FAQ))

def steps():
    s = [('Vyberete situaci', 'Tři otázky: kolik, na jak dlouho a co řešíte. Zabere to půl minuty.'),
         ('Porovnáte skutečnou cenu', 'Nabídky seřadíme podle ověřeného RPSN. U každé vidíte, ke kterému datu platí.'),
         ('Požádáte přímo u poskytovatele', 'Žádost vyplníte na jeho webu. My nic nesjednáváme a nic neúčtujeme.')]
    return ''.join(f'<li><span class="num">{i + 1}</span><h3>{t}</h3><p>{x}</p></li>' for i, (t, x) in enumerate(s))

def trust():
    v = sum(1 for p in P if p['rpsn'] is not None and p.get('overeno'))
    return [('29', 'poskytovatelů na jednom místě'), (str(v), 'má RPSN ověřené u zdroje'), ('0 Kč', 'za srovnání i průvodce')]

# ── page bodies (shared content, direction-specific composition) ─────────────────────
def home(d):
    rows = ''.join(row(p, i, d) for i, p in enumerate(TOP))
    tr = ''.join(f'<div><b>{a}</b><span>{b}</span></div>' for a, b in trust())
    h1 = 'Srovnání půjček, které najde tu <em>pravou</em>'
    perex = 'Tři otázky a hned uvidíte nabídky seřazené podle ověřeného RPSN. Bez registrace.'
    if d == 'a':
        hero = f'''<section class="hero"><div class="wrap hero-grid"><div><h1>{h1}</h1><p class="lead">{perex}</p>
<ul class="ticks"><li>{ic("check")}29 poskytovatelů, banky i nebankovní</li><li>{ic("check")}RPSN ověřené u zdroje, s datem</li><li>{ic("check")}Pořadí neovlivňuje provize</li></ul></div>{pruvodce()}</div></section>'''
    elif d == 'b':
        hero = f'''<section class="hero"><div class="wrap"><p class="byline">Nezávislé srovnání · sazby ověřené 18. 10. 2026</p><h1>{h1}</h1><p class="lead">{perex}</p></div>
<div class="wrap hero-tool">{pruvodce()}<aside class="hero-note"><h2>Proč nám věřit</h2><p>Každou sazbu přebíráme z reprezentativního příkladu poskytovatele a uvádíme, ke kterému dni platí. Co ověřené nemáme, číslem nepíšeme.</p><a class="link" href="#">Jak ověřujeme sazby {ic("arrow", "ic ic-s")}</a></aside></div></section>'''
    else:
        hero = f'''<section class="hero"><div class="wrap hero-grid"><div><h1>{h1}</h1><p class="lead">{perex}</p>
<div class="hero-trust">{tr}</div></div>
<div class="calc" id="pruvodce"><label class="calc-l">Kolik si chcete půjčit<output id="ca">150 000 Kč</output></label><input type="range" min="5000" max="1000000" step="5000" value="150000" id="cr">
<div class="scale"><span>5 000 Kč</span><span>1 000 000 Kč</span></div>
<label class="calc-l">Na jak dlouho<output id="ta">5 let</output></label><input type="range" min="1" max="10" value="5" id="tr">
<div class="scale"><span>1 rok</span><span>10 let</span></div>
<div class="calc-out"><div><span>Odpovídá</span><b id="cn">—</b></div><div><span>Nejnižší ověřené RPSN</span><b id="cb">—</b></div></div>
<button class="btn btn-block">Ukázat nabídky {ic("arrow", "ic ic-s")}</button><p class="finder-note">Bez registrace. Řadíme podle RPSN, ne podle provize.</p></div></div></section>'''
    body = f'''{hero}
<section class="sec"><div class="wrap"><div class="sec-head"><h2>Co zrovna řešíte?</h2><p>Každá situace má vlastní srovnání: jen poskytovatelé, kteří na ni opravdu půjčují.</p></div>
<div class="sits">{situace()}</div></div></section>
<section class="sec sec--tint"><div class="wrap"><div class="sec-head sec-head--row"><div><h2>Srovnání půjček 2026</h2><p>Seřazeno podle ověřeného RPSN. Pořadí neovlivňuje provize.</p></div><a class="link" href="kategorie.html">Všech 29 poskytovatelů {ic("arrow", "ic ic-s")}</a></div>
<div class="tabs"><button class="on">Na splátky</button><button>Banky</button><button>Nebankovní</button><button>Před výplatou</button></div>
<div class="rows">{rows}</div><p class="rep">Reprezentativní příklad: Při výši půjčky 100 000 Kč a době splatnosti 96 měsíců s úrokovou sazbou 4,87 % p.a. činí měsíční splátka 1 259,81 Kč, RPSN 4,99 % a celková splatná částka 120 941,98 Kč (MONETA Money Bank, ověřeno 18. 10. 2026).</p></div></section>
<section class="sec"><div class="wrap"><div class="sec-head"><h2>Jak to funguje</h2></div><ol class="steps">{steps()}</ol>
{"" if d == "c" else f'<div class="trust">{tr}</div>'}</div></section>
<section class="sec sec--tint"><div class="wrap faq-grid"><div class="sec-head"><h2>Časté dotazy</h2><p>Nenašli jste odpověď? Projděte <a href="#">finanční slovník</a>.</p></div><div class="qas">{faq()}</div></div></section>'''
    return body

def kategorie(d):
    rows = ''.join(row(p, i, d) for i, p in enumerate(NEBANK))
    chips = ''.join(f'<a class="pill{" on" if i == 0 else ""}" href="#">{t}</a>' for i, t in enumerate(['Nebankovní', 'Online', 'Bez registru', 'Ihned', 'Pro dlužníky', 'V exekuci', 'Na OP']))
    return f'''<section class="page-head"><div class="wrap"><p class="crumb"><a href="index.html">Úvěrko</a> / <a href="#">Půjčky podle situace</a></p><h1>Nebankovní půjčky</h1>
<p class="lead">Půjčky od společností, které nejsou banka. Schvalují rychleji a často bez potvrzení o příjmu, ale bývají dražší. Proto řadíme podle ověřeného RPSN.</p>
<ul class="facts"><li><b>22</b> poskytovatelů</li><li>nejnižší ověřené RPSN <b>7,25 %</b></li><li>ověřeno <b>28. 9. 2026</b></li></ul>
<div class="pills">{chips}</div></div></section>
<section class="sec sec--tight"><div class="wrap"><div class="tabs"><button class="on">Na splátky</button><button>Před výplatou</button><button>Vše</button></div><div class="rows">{rows}</div>
<button class="more">Zobrazit dalších 16 poskytovatelů</button></div></section>
<section class="sec"><div class="wrap prose-wrap"><article class="prose"><h2>Kdy dává nebankovní půjčka smysl</h2><p>Nebankovní poskytovatel se hodí, když banka žádost zamítla nebo potřebujete peníze rychle a v menší částce. Počítejte ale s vyšší cenou: rozdíl v RPSN mezi nejlevnější a nejdražší nabídkou v tomto srovnání je víc než desetinásobný.</p>
<h2>Na co si dát pozor</h2><ul><li>Porovnávejte RPSN a celkovou splatnou částku, ne měsíční splátku.</li><li>Ověřte, že má poskytovatel licenci ČNB.</li><li>Nepodepisujte smlouvu, ve které je rozhodčí doložka nebo zajištění nemovitostí u malé půjčky.</li></ul></article>
<aside class="side-box"><h3>Nevíte, kterou vybrat?</h3><p>Odpovězte na tři otázky a průvodce ukáže jen nabídky, které vám dávají smysl.</p><a class="btn btn-block" href="index.html#pruvodce">Spustit průvodce</a></aside></div></section>'''

def recenze(d):
    p = Z
    return f'''<section class="page-head"><div class="wrap"><p class="crumb"><a href="index.html">Úvěrko</a> / <a href="#">Recenze poskytovatelů</a></p></div>
<div class="wrap review-grid"><div><h1>Zonky půjčka</h1><p class="lead">Zonky je největší česká P2P platforma, kde si půjčujete od lidí, ne od banky. Půjčí 5 000 Kč až 2 000 000 Kč se splatností 12 až 120 měsíců.</p>
<ul class="facts"><li>Recenze aktualizována <b>9. 11. 2026</b></li><li>Hodnocení <b>4,7 / 5</b></li></ul></div>
<aside class="verdict"><div class="verdict-top"><img src="{logo(p)}" alt="Zonky" width="120" height="48"><span class="score"><b>4,7</b>/ 5</span></div>
<dl class="vnums"><div class="main"><dt>RPSN</dt><dd>{rpsn(p)}</dd></div><div><dt>Částka</dt><dd>až 2 mil. Kč</dd></div><div><dt>Splatnost</dt><dd>12–120 měs.</dd></div></dl>
<p class="vsrc">Parametry ověřeny u poskytovatele {datum(p["overeno"])}.</p><a class="btn btn-block" href="#">Přejít na Zonky {ic("arrow", "ic ic-s")}</a><p class="vnote">Nezávazně, žádost vyplníte na webu poskytovatele.</p></aside></div></section>
<section class="sec sec--tight"><div class="wrap prose-wrap"><article class="prose">
<div class="pros"><div><h3>Výhody</h3><ul><li>Nízké RPSN pro bonitní žadatele</li><li>Předčasné splacení bez sankcí</li><li>Vyřízení plně online</li></ul></div><div><h3>Nevýhody</h3><ul><li>Sazba záleží na vašem hodnocení</li><li>Se slabší historií dostanete vyšší RPSN nebo zamítnutí</li></ul></div></div>
<h2>Aktuální parametry půjčky Zonky</h2><ul><li>Výše půjčky: 5 000 Kč až 2 000 000 Kč</li><li>Doba splatnosti: 12 až 120 měsíců</li><li>Úrok od 3,75 % p.a. (ověřeno u Zonky 22. 9. 2026)</li><li>Předčasné splacení bez sankcí</li></ul>
<h2>Jak Zonky funguje</h2><p>Zonky propojuje žadatele s investory přes online platformu pod dohledem ČNB. Platforma posoudí vaši bonitu, přidělí hodnocení a podle něj stanoví sazbu. Půjčku pak financují jednotliví investoři. Více o principu v průvodci <a href="#">P2P půjčky</a>.</p>
<h2>Jak o půjčku požádat</h2><p>Žádost vyplníte online, příjem doložíte přes bankovní identitu a Zonky vám ukáže nabídku se sazbou. Po přijetí a podpisu putují peníze na účet, zpravidla rychle.</p></article>
<aside class="side-box"><h3>Podobné nabídky</h3><ul class="mini">''' + ''.join(f'<li><img src="{logo(q)}" alt="" width="64" height="26"><span>{q["name"]}</span><b>{rpsn(q)}</b></li>' for q in NEBANK[1:4]) + '''</ul><a class="link" href="kategorie.html">Celé srovnání</a></aside></div></section>'''

CALC_JS = '''<script>(function(){var P=%s;var cr=document.getElementById('cr'),tr=document.getElementById('tr');if(!cr)return;
function f(n){return n.toLocaleString('cs-CZ')+' Kč'}function u(){var a=+cr.value,t=+tr.value*12;document.getElementById('ca').textContent=f(a);document.getElementById('ta').textContent=tr.value+(tr.value==1?' rok':tr.value<5?' roky':' let');
var m=P.filter(function(p){return p[0]<=a&&a<=p[1]&&p[2]<=t&&t<=p[3]});document.getElementById('cn').textContent=m.length+' poskytovatelů';
var r=m.map(function(p){return p[4]}).filter(function(x){return x!==null});document.getElementById('cb').textContent=r.length?Math.min.apply(0,r).toLocaleString('cs-CZ')+' %%':'—';}
cr.oninput=tr.oninput=u;u();})();</script>''' % json.dumps([[p['minA'], p['maxA'], p['minT'], p['maxT'], p['rpsn']] for p in P])

def page(d, title, body):
    js = CALC_JS if d == 'c' else ''
    return head(d, title) + header(d) + '<main>' + body + '</main>' + footer(d) + js + '</body></html>'

def build():
    if OUT.exists(): shutil.rmtree(OUT)
    (OUT / 'loga').mkdir(parents=True)
    for p in P:
        src = ROOT / 'public/img/loga' / f'{p["slug"]}.webp'
        if src.exists(): shutil.copy(src, OUT / 'loga' / src.name)
    for d in 'abc':
        o = OUT / d; o.mkdir()
        (o / 'style.css').write_text((ROOT / 'scripts/navrhy/common.css').read_text() + (ROOT / f'scripts/navrhy/{d}.css').read_text())
        (o / 'favicon.svg').write_text(FAVICON[d])
        (o / 'index.html').write_text(page(d, 'Srovnání půjček', home(d)))
        (o / 'kategorie.html').write_text(page(d, 'Nebankovní půjčky', kategorie(d)))
        (o / 'recenze.html').write_text(page(d, 'Zonky půjčka', recenze(d)))
    cards = ''.join(f'<a href="{d}/"><b>{NAME[d]}</b></a>' for d in 'abc')
    (OUT / 'index.html').write_text(f'<!DOCTYPE html><html lang="cs"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Úvěrko · 3 návrhy</title><style>body{{font:18px system-ui;margin:10vh auto;max-width:560px;padding:0 20px}}a{{display:block;padding:18px 20px;margin:10px 0;border:1px solid #ddd;border-radius:10px;color:#111;text-decoration:none}}a:hover{{border-color:#111}}</style><h1>Úvěrko: 3 návrhy designu</h1>{cards}</html>')
    (OUT / '_headers').write_text('/*\n  X-Robots-Tag: noindex, nofollow\n')
    print('ok', OUT)

if __name__ == '__main__':
    build()
