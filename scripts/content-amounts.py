#!/usr/bin/env python3
"""Extra sections for the /pujcka-<N>-kc/ pages, computed from each page's own verified-RPSN table
(src/data/wp/pujcka-<N>-kc.json) → src/data/content/pujcka-<N>-kc.json. Re-run after the table changes.

    python3 scripts/content-amounts.py 2026-12-10
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MODIFIED = sys.argv[1]
ANCHOR = '<div class="uverko-section"><h2 id="caste-dotazy">'


def kc(x: float) -> str:
    return f'{round(x):,}'.replace(',', ' ') + ' Kč'


def pay(p: float, rpsn: float, n: int) -> float:  # same formula as the page's "orientační splátka"
    r = rpsn / 100 / 12
    return p * r / (1 - (1 + r) ** -n)


for amount in (10000, 20000, 30000):
    name = f'pujcka-{amount}-kc.json'
    main = json.loads((ROOT / 'src/data/wp' / name).read_text())['main']
    rows = []
    for row in re.findall(r'<tr><td><a href="([^"]+)">([^<]+)</a></td><td>([\d,]+) %</td>', main):
        rows.append((row[0], row[1], float(row[2].replace(',', '.'))))
    assert len(rows) >= 5, name
    cheap, mid, dear = rows[0], rows[len(rows) // 2], rows[-1]
    A = kc(amount)
    tis = f'{amount // 1000} tisíc'
    body = []
    for href, nm, r in (cheap, mid, dear):
        cells = ''.join(f'<td>{kc(pay(amount, r, n) * n)}<br><small>navíc {kc(pay(amount, r, n) * n - amount)}</small></td>' for n in (12, 24, 36))
        body.append(f'<tr><td><a href="{href}">{nm}</a> ({str(r).replace(".", ",")} %)</td>{cells}</tr>')
    over24 = [pay(amount, r, 24) * 24 - amount for _, _, r in (cheap, dear)]
    html = f'''<div class="uverko-section uverko-copy"><h2 id="kolik-stoji-pujcka-{amount}-kc-celkem">Kolik stojí půjčka {A} celkem</h2><p>Splátka je jen polovina příběhu. Rozhoduje, kolik za celou dobu vrátíte. U {A} na dva roky je rozdíl mezi nejlevnější a nejdražší nabídkou z tabulky výše zhruba <strong>{kc(over24[1] - over24[0])}</strong>, a to jde pořád o banky a velké poskytovatele s RPSN pod 20 %.</p><div class="v4-tabulka-obal"><table><thead><tr><th>Poskytovatel (RPSN)</th><th>12 měsíců</th><th>24 měsíců</th><th>36 měsíců</th></tr></thead><tbody>{"".join(body)}</tbody></table></div><p class="uverko-sub">Celkem vrátíte = orientační splátka × počet měsíců, stejný výpočet jako v tabulce poskytovatelů. Bez poplatků za pojištění a dalších služeb, skutečnou částku ukáže smlouva.</p><h2 id="pujcka-{amount}-kc-bez-dolozeni-prijmu">Půjčka {A} bez doložení příjmů</h2><p>„Bez doložení příjmů“ neznamená, že se poskytovatel na příjem neptá. Každý věřitel musí podle zákona o spotřebitelském úvěru (257/2016 Sb.) před podpisem posoudit, jestli půjčku zvládnete splácet. Místo potvrzení od zaměstnavatele ale příjem ověří jinak: z výpisu z účtu, přes bankovní identitu nebo nahlédnutím do registrů dlužníků. Na {tis} to u většiny online poskytovatelů stačí.</p><p>Přehled poskytovatelů, kteří papírové potvrzení nechtějí, najdete v srovnání <a href="/uvery/pujcky-bez-dolozeni-prijmu/">půjčky bez doložení příjmu</a>. Pokud máte jen občanku a účet, podívejte se na <a href="/uvery/pujcky-na-op/">půjčky na OP</a>.</p><h2 id="nebankovni-pujcka-{amount}-kc">Nebankovní půjčka {A}</h2><p>Nebankovní společnosti schvalují častěji i lidem, které banka odmítne, za cenu vyššího RPSN. Než podepíšete, ověřte tři věci:</p><ul><li><strong>licenci ČNB:</strong> poskytovatel spotřebitelských úvěrů musí být v seznamu regulovaných subjektů ČNB, bez licence půjčovat nesmí,</li><li><strong>RPSN a celkovou částku k zaplacení</strong> ve formuláři se standardními informacemi o spotřebitelském úvěru, který vám musí dát před podpisem,</li><li><strong>poplatky předem:</strong> serióznímu poskytovateli nic neplatíte dřív, než dostanete peníze.</li></ul><p>Srovnání podle ověřeného RPSN je v přehledu <a href="/uvery/nebankovni-pujcky/">nebankovní půjčky</a>. Potřebujete peníze ještě dnes? <a href="/uvery/pujcky-ihned/">Půjčky ihned</a> ukazují, kdo posílá peníze okamžitou platbou.</p></div>'''
    faq = [
        {'q': f'Dostanu půjčku {A} bez doložení příjmů?',
         'a': 'Ano, většina online poskytovatelů nechce potvrzení od zaměstnavatele. Příjem si ale ověří jinak, třeba z výpisu z účtu nebo přes bankovní identitu, protože schopnost splácet posoudit musí.'},
        {'q': f'Kolik zaplatím za půjčku {A} celkem?',
         'a': f'U nejlevnější nabídky z přehledu ({cheap[1]}, RPSN {str(cheap[2]).replace(".", ",")} %) vrátíte za 24 měsíců orientačně {kc(pay(amount, cheap[2], 24) * 24)}, u {dear[1]} (RPSN {str(dear[2]).replace(".", ",")} %) {kc(pay(amount, dear[2], 24) * 24)}.'},
    ]
    out = {'modified': MODIFIED, 'insert': [{'before': ANCHOR, 'html': html}], 'faq': faq}
    (ROOT / 'src/data/content' / name).write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n')
    print(name, cheap, dear, [round(x) for x in over24])
