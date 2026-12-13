#!/usr/bin/env python3
"""Extra sections for the /pujcka-<N>-kc/ pages, computed from each page's own verified-RPSN table
(src/data/wp/pujcka-<N>-kc.json) → src/data/content/pujcka-<N>-kc.json. Re-run after the table changes
(scripts/update-rpsn.py).

    python3 scripts/content-amounts.py 2026-12-13
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MODIFIED = sys.argv[1]
ANCHOR = '<div class="uverko-section"><h2 id="caste-dotazy">'

# months for the "total repaid" table: short terms for small amounts, long ones for big
TERMS = {10000: (12, 24, 36), 20000: (12, 24, 36), 30000: (12, 24, 36), 50000: (24, 36, 48),
         100000: (36, 60, 84), 200000: (60, 84, 96), 300000: (60, 84, 96), 500000: (60, 84, 96),
         1000000: (60, 84, 96)}


def kc(x: float) -> str:
    return f'{round(x):,}'.replace(',', ' ') + ' Kč'


def pct(r: float) -> str:
    return f'{r:g}'.replace('.', ',') + ' %'


def pay(p: float, rpsn: float, n: int) -> float:  # same formula as the page's "orientační splátka"
    r = rpsn / 100 / 12
    return p * r / (1 - (1 + r) ** -n)


def years(n: int) -> str:
    return {12: 'rok', 24: 'dva roky', 36: 'tři roky', 48: 'čtyři roky', 60: 'pět let', 84: 'sedm let', 96: 'osm let'}[n]


def small_sections(amount: int, A: str) -> str:
    tis = f'{amount // 1000} tisíc'
    return f'''<h2 id="pujcka-{amount}-kc-bez-dolozeni-prijmu">Půjčka {A} bez doložení příjmů</h2><p>„Bez doložení příjmů“ neznamená, že se poskytovatel na příjem neptá. Každý věřitel musí podle zákona o spotřebitelském úvěru (257/2016 Sb.) před podpisem posoudit, jestli půjčku zvládnete splácet. Místo potvrzení od zaměstnavatele ale příjem ověří jinak: z výpisu z účtu, přes bankovní identitu nebo nahlédnutím do registrů dlužníků. Na {tis} to u většiny online poskytovatelů stačí.</p><p>Přehled poskytovatelů, kteří papírové potvrzení nechtějí, najdete v srovnání <a href="/uvery/pujcky-bez-dolozeni-prijmu/">půjčky bez doložení příjmu</a>. Pokud máte jen občanku a účet, podívejte se na <a href="/uvery/pujcky-na-op/">půjčky na OP</a>.</p><h2 id="nebankovni-pujcka-{amount}-kc">Nebankovní půjčka {A}</h2><p>Nebankovní společnosti schvalují častěji i lidem, které banka odmítne, za cenu vyššího RPSN. Než podepíšete, ověřte tři věci:</p><ul><li><strong>licenci ČNB:</strong> poskytovatel spotřebitelských úvěrů musí být v seznamu regulovaných subjektů ČNB, bez licence půjčovat nesmí,</li><li><strong>RPSN a celkovou částku k zaplacení</strong> ve formuláři se standardními informacemi o spotřebitelském úvěru, který vám musí dát před podpisem,</li><li><strong>poplatky předem:</strong> serióznímu poskytovateli nic neplatíte dřív, než dostanete peníze.</li></ul><p>Srovnání podle ověřeného RPSN je v přehledu <a href="/uvery/nebankovni-pujcky/">nebankovní půjčky</a>. Potřebujete peníze ještě dnes? <a href="/uvery/pujcky-ihned/">Půjčky ihned</a> ukazují, kdo posílá peníze okamžitou platbou.</p>'''


def big_sections(amount: int, A: str, rows) -> str:
    unsecured = [nm for _, nm, _, mx in rows if mx >= amount and nm != 'Acema Credit']
    names = ', '.join(unsecured[:-1]) + (' a ' + unsecured[-1] if len(unsecured) > 1 else ''.join(unsecured))
    bydleni = ('<p>Jde-li o bydlení, porovnejte i <a href="/uvery/pujcka-na-bydleni/">půjčku na bydlení</a> a <a href="/slovnik/hypotecni-uver/">hypoteční úvěr</a>. Bankovní úvěr zajištěný nemovitostí má obvykle nižší úrok a delší splatnost než neúčelová půjčka, vyřízení ale trvá déle a nemovitost jde do zástavy.</p>'
               if amount >= 300000 else '')
    return f'''<h2 id="pujcka-{amount}-kc-bez-ruceni">Půjčka {A} bez ručení</h2><p>{A} vám bez ručení nemovitostí a bez ručitele půjčí {names}: všichni mají v tabulce výše horní hranici půjčky {A} nebo víc. Banka u takové částky vždy prověří příjem a registry dlužníků a bude chtít výpis z účtu nebo potvrzení o příjmu. Nebankovní poskytovatelé bez zástavy obvykle končí kolem 250 000 Kč, vyšší částky půjčují se zástavou nemovitosti (například Acema Credit).</p>{bydleni}<h2 id="pujcka-{amount}-kc-ihned">Půjčka {A} ihned</h2><p>U bankovní půjčky na {A} dostanete předběžné schválení online během několika minut, pokud se přihlásíte bankovní identitou a banka vidí váš příjem. Peníze pak chodí na účet ještě týž den nebo následující pracovní den. Stávající klienti banky to mají nejrychlejší, protože nedokládají výpisy. U nové banky počítejte s jedním až dvěma pracovními dny.</p><p>Máte víc menších půjček? Zvažte <a href="/konsolidace-pujcek/">konsolidaci půjček</a>, jednu splátku s nižším úrokem. Celé srovnání bank je v přehledu <a href="/uvery/bankovni-pujcky/">bankovní půjčky</a>.</p>'''


for amount, terms in TERMS.items():
    name = f'pujcka-{amount}-kc.json'
    main = json.loads((ROOT / 'src/data/wp' / name).read_text())['main']
    rows = []
    for href, nm, r, rng in re.findall(r'<tr><td><a href="([^"]+)">([^<]+)</a></td><td>([\d,]+) %</td><td>([^<]+)</td>', main):
        mx = int(re.sub(r'\D', '', rng.split('–')[-1]))
        rows.append((href, nm, float(r.replace(',', '.')), mx))
    assert len(rows) >= 5, name
    cheap, mid, dear = rows[0], rows[len(rows) // 2], rows[-1]
    A = kc(amount)
    mid_n = terms[1]
    body = []
    for href, nm, r, _ in (cheap, mid, dear):
        cells = ''.join(f'<td>{kc(pay(amount, r, n) * n)}<br><small>navíc {kc(pay(amount, r, n) * n - amount)}</small></td>' for n in terms)
        body.append(f'<tr><td><a href="{href}">{nm}</a> ({pct(r)})</td>{cells}</tr>')
    over = [pay(amount, r, mid_n) * mid_n - amount for _, _, r, _ in (cheap, dear)]
    heads = ''.join(f'<th>{n} měsíců</th>' for n in terms)
    extra = small_sections(amount, A) if amount <= 50000 else big_sections(amount, A, rows)
    html = f'''<div class="uverko-section uverko-copy"><h2 id="kolik-stoji-pujcka-{amount}-kc-celkem">Kolik stojí půjčka {A} celkem</h2><p>Splátka je jen polovina příběhu. Rozhoduje, kolik za celou dobu vrátíte. U {A} na {years(mid_n)} je rozdíl mezi nejlevnější a nejdražší nabídkou z tabulky výše zhruba <strong>{kc(over[1] - over[0])}</strong>.</p><div class="v4-tabulka-obal"><table><thead><tr><th>Poskytovatel (RPSN)</th>{heads}</tr></thead><tbody>{"".join(body)}</tbody></table></div><p class="uverko-sub">Celkem vrátíte = orientační splátka × počet měsíců, stejný výpočet jako v tabulce poskytovatelů. Bez poplatků za pojištění a dalších služeb, skutečnou částku ukáže smlouva.</p>{extra}</div>'''
    faq = [
        {'q': f'Kolik zaplatím za půjčku {A} celkem?',
         'a': f'U nejlevnější nabídky z přehledu ({cheap[1]}, RPSN {pct(cheap[2])}) vrátíte za {mid_n} měsíců orientačně {kc(pay(amount, cheap[2], mid_n) * mid_n)}, u {dear[1]} (RPSN {pct(dear[2])}) {kc(pay(amount, dear[2], mid_n) * mid_n)}.'},
    ]
    if amount <= 50000:
        faq.insert(0, {'q': f'Dostanu půjčku {A} bez doložení příjmů?',
                       'a': 'Ano, většina online poskytovatelů nechce potvrzení od zaměstnavatele. Příjem si ale ověří jinak, třeba z výpisu z účtu nebo přes bankovní identitu, protože schopnost splácet posoudit musí.'})
    else:
        faq.insert(0, {'q': f'Půjčí mi banka {A} bez ručení?',
                       'a': f'Ano, pokud máte dostatečný a doložitelný příjem a čisté registry. Neúčelovou půjčku {A} bez zástavy nabízí většina velkých bank, schopnost splácet si ale vždy ověří.'})
    out = {'modified': MODIFIED, 'insert': [{'before': ANCHOR, 'html': html}], 'faq': faq}
    (ROOT / 'src/data/content' / name).write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n')
    print(name, cheap[:3], dear[:3], [round(x) for x in over])
