/* Úvěrko — kalkulačky dávek, daní a srážek pro roky 2026 a 2027 (vlastní, bez externích widgetů).
   Parametry ověřeny 13. 12. 2026, nezabavitelná částka, stravné a podpora doplněny 1. 1. 2027 (NV 595/2006 Sb. ve znění platném od 2027, sdělení MPSV 284/2026 Sb., vyhláška 301/2026 Sb.): ČSSZ „Přehled nejdůležitějších údajů … v roce 2027“ (9. 12. 2026),
   Finanční správa (paušální daň 2027, 3. 12. 2026), vláda (minimální mzda 2027), ČSÚ (průměrná mzda
   1.–3. čtvrtletí 2026), zákony 586/1992, 589/1992, 155/1995, 117/1995, 435/2004, 110/2006 Sb. a NV 595/2006 Sb. */
(function () {
	'use strict';
	var P = {
		2026: {
			prumer: 48967, minMzda: 22400, hranice: [1633, 2449, 4897], zakl: 4900,
			sleva: 2570, student: 0, inv12: 210, inv3: 420, ztpp: 1345, deti: [1267, 1860, 2320],
			nzBase: 16590, nzKoef: 0.85, nzHor: 1.9, nzNote: ''
		},
		2027: {
			prumer: 51663, minMzda: 24900, hranice: [1723, 2584, 5167], zakl: 5170,
			sleva: 2570, student: 335, inv12: 210, inv3: 420, ztpp: 1345, deti: [1267, 1860, 2320],
			// 90 % / 2× ze součtu (NV 595/2006 Sb. od 1. 1. 2027): životní minimum 5 500 + normativní nájemné 8 620 (průměr 77 okresů, sdělení MPSV 284/2026 Sb.) + energetický paušál 2 300
			nzBase: 16420, nzKoef: 0.9, nzHor: 2, nzNote: ''
		}
	};
	// 2027 only
	var DUCH = { zakl: 5170, h1: 22732, h2: 206652, k1: 0.98, k2: 0.26, sazba: 0.0149, valorizace: 1.002, zakl2026: 4900 };
	var PODPORA_MAX = 40307; // 0,8 × 50 383 Kč = 40 306,4 → nahoru (průměrná mzda 1.–3. čtvrtletí 2026, ČSÚ); platí od 1. 1. 2027, novela snižující strop na 60 % zatím není v účinnosti
	var PAUSAL = { 1: [9661, 100, 6073, 3488], 2: [16745, 4963, 8191, 3591], 3: [27139, 9320, 12527, 5292] };
	var EETOFF = 1400;
	var ZM = { prvni: 5000, dalsi: 3750, d15: 3490, d6: 3050, d0: 2480 };

	function $(id) { return document.getElementById(id); }
	function num(id) {
		var e = $(id);
		if (!e) return NaN;
		var v = (e.value || '').replace(/[\s ]/g, '').replace(',', '.').replace(/[^0-9.]/g, '');
		return v === '' ? NaN : parseFloat(v);
	}
	function val(id) { var e = $(id); return e ? e.value : ''; }
	function rok(pre) { var r = val(pre + '-rok'); return P[r] ? +r : 2027; }
	function kc(x) { return Math.round(x).toLocaleString('cs-CZ') + ' Kč'; }
	function up(x) { return Math.ceil(x - 1e-9); }
	function show(pre, main, grid, hlas, ok) {
		var o = $(pre + '-out');
		o.hidden = false;
		$(pre + '-err').textContent = '';
		// theme CSS has word-break:break-all on the big value, so a trailing word would split mid-word on phones
		var lab = o.querySelector('.hyk-label');
		if (lab) {
			if (lab.getAttribute('data-l') === null) lab.setAttribute('data-l', lab.textContent);
			var per = / měsíčně$/.test(main);
			lab.textContent = lab.getAttribute('data-l') + (per ? ' měsíčně' : '');
			if (per) main = main.slice(0, -8);
		}
		$(pre + '-val').textContent = main;
		var g = $(pre + '-grid'), h = $(pre + '-hlas');
		g.textContent = '';
		(grid || []).forEach(function (it) {
			var d = document.createElement('div'), s = document.createElement('span'), b = document.createElement('b');
			s.textContent = it[0]; b.textContent = it[1];
			d.appendChild(s); d.appendChild(b); g.appendChild(d);
		});
		h.textContent = hlas || '';
		h.className = hlas ? 'hyk-hlas ' + (ok === false ? 'hyk-hlas-ne' : 'hyk-hlas-ok') : 'hyk-hlas';
	}
	function fail(pre, msg) {
		var o = $(pre + '-out');
		o.hidden = false;
		$(pre + '-val').textContent = '';
		$(pre + '-grid').textContent = '';
		var h = $(pre + '-hlas'); h.textContent = ''; h.className = 'hyk-hlas';
		$(pre + '-err').textContent = msg;
	}
	// denní vyměřovací základ z průměrné hrubé měsíční mzdy a jeho redukce (k1 = 0,9 nemocenská, 1 PPM a otcovská)
	function dvz(hruba) { return up(hruba * 12 / 365); }
	function redukce(d, h, k1) {
		var r = Math.min(d, h[0]) * k1;
		if (d > h[0]) r += (Math.min(d, h[1]) - h[0]) * 0.6;
		if (d > h[1]) r += (Math.min(d, h[2]) - h[1]) * 0.3;
		return up(r);
	}

	var C = {};

	// ── nemocenská ──
	C.k7n = function (pre) {
		var y = rok(pre), p = P[y], hruba = num(pre + '-hruba'), dny = num(pre + '-dny');
		if (!(hruba > 0)) return fail(pre, 'Zadejte průměrnou hrubou měsíční mzdu.');
		if (!(dny > 0)) dny = 30;
		dny = Math.min(Math.round(dny), 380);
		var d = dvz(hruba), r = redukce(d, p.hranice, 0.9);
		var s1 = up(r * 0.6), s2 = up(r * 0.66), s3 = up(r * 0.72), sum = 0;
		for (var i = 15; i <= dny; i++) sum += i <= 30 ? s1 : i <= 60 ? s2 : s3;
		var grid = [['Denně 15.–30. den', kc(s1)], ['Denně 31.–60. den', kc(s2)], ['Denně od 61. dne', kc(s3)], ['Redukovaný denní základ', kc(r)]];
		if (dny <= 14) return show(pre, '0 Kč', grid, 'Při neschopnosti do 14 dnů nemocenská nenáleží — zaměstnanci platí náhradu mzdy zaměstnavatel (60 % redukovaného průměrného výdělku za pracovní dny).', false);
		show(pre, kc(sum), grid, 'Nemocenská za ' + (dny - 14) + ' dní (od 15. do ' + dny + '. dne) podle hranic pro rok ' + y + '. Prvních 14 dní platí zaměstnanci náhradu mzdy zaměstnavatel.');
	};

	// ── peněžitá pomoc v mateřství ──
	C.k7m = function (pre) {
		var y = rok(pre), p = P[y], hruba = num(pre + '-hruba'), vic = val(pre + '-deti') === '2';
		if (!(hruba > 0)) return fail(pre, 'Zadejte průměrnou hrubou měsíční mzdu.');
		var r = redukce(dvz(hruba), p.hranice, 1), den = up(r * 0.7), dni = vic ? 259 : 196;
		var max = up(redukce(p.hranice[2], p.hranice, 1) * 0.7);
		show(pre, kc(den * 30) + ' za 30 dní', [
			['Denní dávka', kc(den)], ['Za ' + (vic ? '37' : '28') + ' týdnů', kc(den * dni)],
			['Redukovaný denní základ', kc(r)], ['Strop dávky ' + y, kc(max) + ' denně']
		], 'Mateřská je 70 % redukovaného denního vyměřovacího základu. Na strop ' + kc(max) + ' denně dosáhnete s průměrnou hrubou mzdou zhruba nad ' + kc(p.hranice[2] * 365 / 12) + ' měsíčně.');
	};

	// ── otcovská ──
	C.k7o = function (pre) {
		var y = rok(pre), p = P[y], hruba = num(pre + '-hruba');
		if (!(hruba > 0)) return fail(pre, 'Zadejte průměrnou hrubou měsíční mzdu.');
		var r = redukce(dvz(hruba), p.hranice, 1), den = up(r * 0.7);
		var max = up(redukce(p.hranice[2], p.hranice, 1) * 0.7);
		show(pre, kc(den * 14), [['Denní dávka', kc(den)], ['Počet dní', '14'], ['Redukovaný denní základ', kc(r)], ['Strop za 14 dní', kc(max * 14)]],
			'Otcovská je 70 % redukovaného denního vyměřovacího základu za 14 kalendářních dní, hranice pro rok ' + y + '.');
	};

	// ── rodičovský příspěvek ──
	C.k7r = function (pre) {
		var y = rok(pre), p = P[y], hruba = num(pre + '-hruba'), vic = val(pre + '-deti') === '2', chci = num(pre + '-chci');
		var celkem = vic ? 700000 : 350000, zaklad = vic ? 30000 : 15000, max = zaklad;
		if (hruba > 0) {
			var r = redukce(dvz(hruba), p.hranice, 1), lim = Math.floor(0.7 * 30 * r);
			if (lim > max) max = lim;
		}
		var m = chci > 0 ? Math.min(chci, max) : max, mes = Math.ceil(celkem / m);
		var grid = [['Nejvyšší měsíční částka', kc(max)], ['Celkem k čerpání', kc(celkem)], ['Zvolená částka', kc(m)], ['Vyčerpáte za', mes + ' měs.']];
		if (mes > 36) return show(pre, kc(m) + ' měsíčně', grid, 'Příspěvek náleží nejdéle do 3 let věku dítěte. Při této částce celých ' + kc(celkem) + ' nevyčerpáte — zvolte vyšší měsíční částku.', false);
		var t = hruba > 0 ? 'Strop je 70 % třicetinásobku vašeho redukovaného denního vyměřovacího základu (hranice ' + y + '), nejméně ' + kc(zaklad) + '.' : 'Bez denního vyměřovacího základu můžete volit nejvýš ' + kc(zaklad) + ' měsíčně.';
		if (vic) t += ' U vícerčat si přesný strop ověřte na úřadu práce.';
		if (chci > max) t = 'Zvolená částka je nad vaším stropem, počítáme se stropem ' + kc(max) + '. ' + t;
		show(pre, kc(m) + ' měsíčně', grid, t);
	};

	// ── podpora v nezaměstnanosti 2027 ──
	C.k7p = function (pre) {
		var cisty = num(pre + '-cisty'), vek = num(pre + '-vek'), rekv = val(pre + '-rekv') === '1';
		if (!(cisty > 0)) return fail(pre, 'Zadejte průměrný čistý měsíční výdělek.');
		if (!(vek > 0)) return fail(pre, 'Zadejte svůj věk.');
		var mesicu = vek < 52 ? 5 : vek < 57 ? 8 : 11, prvni = vek < 52 ? 2 : 3;
		var fazy = rekv ? [[mesicu, 0.8]] : [[prvni, 0.8], [prvni, 0.5], [mesicu - 2 * prvni, 0.4]];
		var sum = 0, grid = [], od = 1, strop = false;
		fazy.forEach(function (f) {
			if (f[0] <= 0) return;
			var c = Math.round(cisty * f[1]);
			if (c > PODPORA_MAX) { c = PODPORA_MAX; strop = true; }
			sum += c * f[0];
			grid.push([(f[0] === 1 ? od + '. měsíc' : od + '.–' + (od + f[0] - 1) + '. měsíc') + ' (' + Math.round(f[1] * 100) + ' %)', kc(c)]);
			od += f[0];
		});
		grid.push(['Podpůrčí doba', mesicu + ' měsíců']);
		show(pre, kc(sum) + ' celkem', grid, (strop ? 'Část výpočtu narazila na strop zhruba ' + kc(PODPORA_MAX) + ' měsíčně. ' : '') +
			'Strop pro rok 2027 je 0,8násobek průměrné mzdy za 1.–3. čtvrtletí 2026; přesnou částku vyhlásí MPSV.');
	};

	// ── porodné ──
	C.k7b = function (pre) {
		var por = val(pre + '-poradi'), dosp = num(pre + '-dosp'), d0 = num(pre + '-d0') || 0, d6 = num(pre + '-d6') || 0, d15 = num(pre + '-d15') || 0, prijem = num(pre + '-prijem');
		if (!(prijem >= 0)) return fail(pre, 'Zadejte čistý měsíční příjem domácnosti (průměr za předchozí čtvrtletí).');
		if (!(dosp >= 1)) dosp = 1;
		var zm = ZM.prvni + (dosp - 1) * ZM.dalsi + (d0 + 1) * ZM.d0 + d6 * ZM.d6 + d15 * ZM.d15, limit = zm * 2.7;
		var castka = por === '1' ? 13000 : por === '2' ? 10000 : 0;
		var grid = [['Životní minimum rodiny', kc(zm)], ['Hranice příjmu (2,7×)', kc(limit)], ['Váš příjem', kc(prijem)]];
		if (!castka) return show(pre, '0 Kč', grid, 'Porodné náleží jen na první a druhé živě narozené dítě.', false);
		if (prijem > limit) return show(pre, '0 Kč', grid, 'Příjem domácnosti je nad hranicí ' + kc(limit) + ', na porodné nárok nevzniká.', false);
		show(pre, kc(castka), grid, 'Příjem je pod hranicí, nárok na porodné ' + kc(castka) + ' by vám vznikl. Novorozence kalkulačka do životního minima započítává sama.');
	};

	// ── invalidní důchod (přiznání v roce 2027) ──
	C.k7i = function (pre) {
		var ovz = num(pre + '-ovz'), let_ = num(pre + '-roky'), st = +val(pre + '-stupen') || 3;
		if (!(ovz > 0)) return fail(pre, 'Zadejte průměrný hrubý měsíční výdělek.');
		if (!(let_ > 0)) return fail(pre, 'Zadejte dobu pojištění včetně dopočtené doby.');
		var vz = up(Math.min(ovz, DUCH.h1) * DUCH.k1 + Math.max(0, Math.min(ovz, DUCH.h2) - DUCH.h1) * DUCH.k2);
		var podil = st === 1 ? 1 / 3 : st === 2 ? 0.5 : 1;
		var proc = up(Math.floor(let_) * DUCH.sazba * vz * podil), minp = up(DUCH.zakl * podil), dorovnano = proc < minp;
		if (dorovnano) proc = minp;
		show(pre, kc(DUCH.zakl + proc) + ' měsíčně', [
			['Základní výměra', kc(DUCH.zakl)], ['Procentní výměra', kc(proc)], ['Výpočtový základ', kc(vz)], ['Minimum pro ' + st + '. stupeň', kc(DUCH.zakl + minp)]
		], (dorovnano ? 'Vypočtená procentní výměra je pod minimem, ČSSZ ji dorovná na ' + kc(minp) + '. ' : '') +
			'Za každý rok pojištění ' + (st === 3 ? '1,49 %' : st === 2 ? '0,745 %' : 'zhruba 0,497 %') + ' výpočtového základu (přiznání v roce 2027). Výsledek je orientační — ČSSZ počítá s přepočtenými výdělky za každý rok.');
	};

	// ── vdovský důchod ──
	C.k7v = function (pre) {
		var zem = num(pre + '-zem'), z26 = val(pre + '-rok') === '2026', vlastni = num(pre + '-vlastni');
		if (!(zem > 0)) return fail(pre, 'Zadejte výši důchodu zemřelého.');
		function proc27(total) { return z26 ? up(Math.max(0, total - DUCH.zakl2026) * DUCH.valorizace) : Math.max(0, total - DUCH.zakl); }
		var pz = proc27(zem), pvd = Math.max(up(pz * 0.5), 2585), vd = DUCH.zakl + pvd;
		var grid = [['Základní výměra 2027', kc(DUCH.zakl)], ['Procentní výměra (50 %, nejméně 2 585 Kč)', kc(pvd)], ['Vdovský důchod sám', kc(vd)]];
		if (vlastni > 0) {
			var pv = proc27(vlastni), own = DUCH.zakl + pv, vyplata, t;
			if (own >= vd) { vyplata = own + up(pz * 0.5 * 0.5); t = 'Vyšší je váš vlastní důchod — ten dostanete celý a k němu polovinu procentní výměry vdovského.'; }
			else { vyplata = vd + up(pv * 0.5); t = 'Vyšší je vdovský důchod — ten dostanete celý a k němu polovinu procentní výměry vlastního důchodu.'; }
			grid.push(['Váš důchod v roce 2027', kc(own)]);
			return show(pre, kc(vyplata) + ' měsíčně', grid, t + ' Platí po dobu nároku na vdovský důchod.');
		}
		show(pre, kc(vd) + ' měsíčně', grid, 'Vdovský důchod náleží rok od úmrtí manžela; déle jen při splnění zákonných podmínek (péče o dítě, invalidita 3. stupně, věk).' + (z26 ? ' Částku z roku 2026 jsme přepočítali o lednovou valorizaci 2027.' : ''));
	};

	// ── paušální daň 2027 ──
	C.k7d = function (pre) {
		var prijem = num(pre + '-prijem'), pv = +val(pre + '-pausal') || 60, eet = val(pre + '-eet') === '1';
		if (!(prijem > 0)) return fail(pre, 'Zadejte roční příjmy z podnikání.');
		if (prijem > 2000000) return show(pre, 'Paušální režim nelze', [], 'Paušální daň je jen pro příjmy do 2 000 000 Kč za rok.', false);
		var pasmo = (prijem <= 1000000 || (prijem <= 1500000 && pv >= 60) || pv === 80) ? 1 : (prijem <= 1500000 || pv >= 60) ? 2 : 3;
		var row = PAUSAL[pasmo], mes = row[0], eetOk = eet && pasmo === 1 && prijem <= 1000000;
		if (eetOk) mes += EETOFF;
		var cap = { 80: 1600000, 60: 1200000, 40: 800000, 30: 600000 }[pv];
		var zisk = prijem - Math.min(prijem * pv / 100, cap);
		var dan = Math.max(0, zisk * 0.15 - 30840), soc = 0.292 * Math.max(zisk * 0.55, 18083 * 12), zdr = 0.135 * Math.max(zisk * 0.5, P[2027].prumer / 2 * 12);
		var bezny = dan + soc + zdr, rocne = mes * 12;
		var t = rocne <= bezny ? 'Paušální režim vychází o ' + kc(bezny - rocne) + ' ročně levněji než běžný režim s ' + pv + ' % výdaji.' : 'Běžný režim s ' + pv + ' % výdaji vychází o ' + kc(rocne - bezny) + ' ročně levněji — paušál se vám vyplatí hlavně kvůli menší administrativě.';
		if (eet && !eetOk) t += ' EET OFF jde jen v 1. pásmu a s příjmy do 1 000 000 Kč.';
		show(pre, kc(mes) + ' měsíčně', [
			['Pásmo', pasmo + '. pásmo'], ['Z toho daň', kc(row[1] + (eetOk ? EETOFF : 0))], ['Sociální pojištění', kc(row[2])], ['Zdravotní pojištění', kc(row[3])],
			['Ročně v paušálu', kc(rocne)], ['Běžný režim (odhad)', kc(bezny)]
		], t, rocne <= bezny);
	};

	// ── čistá mzda ──
	C.k7c = function (pre) {
		var y = rok(pre), p = P[y], hruba = num(pre + '-hruba'), deti = num(pre + '-deti');
		var student = val(pre + '-student') === '1', inv = val(pre + '-inv'), ztpp = val(pre + '-ztpp') === '1';
		if (!(hruba > 0)) return fail(pre, 'Zadejte hrubou měsíční mzdu.');
		if (!(deti >= 0)) deti = 0;
		deti = Math.min(Math.floor(deti), 10);
		var strop = 3 * p.prumer, sp = up(hruba * 0.071), zp = up(hruba * 0.045), zaklad = up(hruba / 100) * 100;
		var dan = up(zaklad <= strop ? zaklad * 0.15 : strop * 0.15 + (zaklad - strop) * 0.23);
		var slevy = p.sleva + (student ? p.student : 0) + (inv === '3' ? p.inv3 : inv === '1' ? p.inv12 : 0) + (ztpp ? p.ztpp : 0);
		var po = Math.max(0, dan - slevy), zv = 0, bonus = 0;
		for (var i = 0; i < deti; i++) zv += p.deti[Math.min(i, 2)];
		var narokBonus = hruba >= p.minMzda / 2;
		if (zv > po) { bonus = narokBonus ? zv - po : 0; po = 0; } else po -= zv;
		var cista = hruba - sp - zp - po + bonus;
		var t = 'Z hrubé mzdy vám zůstane ' + (cista / hruba * 100).toFixed(1).replace('.', ',') + ' % (sazby ' + y + ').';
		if (bonus > 0) t += ' Daň vychází na nulu a dostanete daňový bonus ' + kc(bonus) + '.';
		if (zv > 0 && !narokBonus) t += ' Na daňový bonus je potřeba příjem aspoň poloviny minimální mzdy (' + kc(p.minMzda / 2) + ').';
		if (zaklad > strop) t += ' Část základu nad ' + kc(strop) + ' se daní 23 %.';
		if (student && !p.student) t += ' Sleva na studenta v roce 2026 neplatí, vrací se od 1. 1. 2027.';
		show(pre, kc(cista), [['Sociální pojištění', kc(sp)], ['Zdravotní pojištění', kc(zp)], ['Záloha na daň', kc(po)], ['Slevy a zvýhodnění', kc(slevy + zv)], ['Odvody a daň celkem', kc(sp + zp + po)]], t);
	};

	// ── nezabavitelná částka a insolvence ──
	function srazka(p, net, dep, tretin) {
		var nc = up(p.nzBase * p.nzKoef + dep * p.nzBase * p.nzKoef / 4), hr = up(p.nzBase * p.nzHor), s = 0;
		if (net > nc) {
			var above = net > hr ? net - hr : 0, band = Math.max(0, Math.min(net, hr) - nc);
			s = above + (Math.floor(band / 3) * 3 / 3) * tretin;
		}
		return { nc: nc, hr: hr, s: s };
	}
	C.k7z = function (pre) {
		var y = rok(pre), p = P[y], net = num(pre + '-net'), dep = num(pre + '-dep'), tr = +val(pre + '-typ') || 1;
		if (!(net > 0)) return fail(pre, 'Zadejte čistou měsíční mzdu.');
		if (!(dep >= 0)) dep = 0;
		var r = srazka(p, net, Math.floor(dep), tr);
		show(pre, kc(net - r.s) + ' / měsíc', [['Nezabavitelná částka', kc(r.nc)], ['Sráží se', kc(r.s)], ['Nad touto částkou se sráží vše', kc(r.hr)]],
			(net > r.hr ? 'Příjem nad ' + kc(r.hr) + ' se sráží celý. ' : '') + (p.nzNote || 'Hodnoty platné pro rok ' + y + '.'));
	};
	C.k7s = function (pre) {
		var y = rok(pre), p = P[y], net = num(pre + '-net'), dep = num(pre + '-dep');
		if (!(net > 0)) return fail(pre, 'Zadejte čistou měsíční mzdu.');
		if (!(dep >= 0)) dep = 0;
		var r = srazka(p, net, Math.floor(dep), 2), spr = 1089, ver = Math.max(0, r.s - spr);
		if (r.s < 2 * spr) return show(pre, kc(r.s) + ' / měsíc', [['Nezabavitelná částka', kc(r.nc)], ['Potřebné minimum', kc(2 * spr)]],
			'Zabavitelná částka je nízká. Pro oddlužení splátkovým kalendářem je obvykle potřeba měsíčně alespoň ' + kc(2 * spr) + ' (odměna správce a stejně tolik věřitelům). Poraďte se v bezplatné dluhové poradně.', false);
		show(pre, kc(r.s) + ' / měsíc', [['Odměna správce', kc(spr)], ['Věřitelům měsíčně', kc(ver)], ['Věřitelům za 5 let', kc(ver * 60)], ['Nezabavitelná částka', kc(r.nc)]],
			p.nzNote || 'Hodnoty platné pro rok ' + y + '.');
	};

	// ══ nové kalkulačky (13. 12. 2026) ══
	function kc2(x) { return x.toLocaleString('cs-CZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' Kč'; }
	function pct(x) { return String(Math.round(x * 1000) / 1000).replace('.', ',') + ' %'; }

	// ── DPH ── § 47 zákona 235/2004 Sb.: 21 % a 12 % (beze změny i v roce 2027)
	C.k7h = function (pre) {
		var c = num(pre + '-castka'), smer = val(pre + '-smer'), s = +val(pre + '-sazba') || 21;
		if (!(c > 0)) return fail(pre, 'Zadejte částku.');
		var bez, dph, s_;
		if (smer === 's') { s_ = c; dph = Math.round(c * s / (100 + s) * 100) / 100; bez = Math.round((c - dph) * 100) / 100; }
		else { bez = c; dph = Math.round(c * s / 100 * 100) / 100; s_ = Math.round((c + dph) * 100) / 100; }
		show(pre, smer === 's' ? kc2(bez) + ' bez DPH' : kc2(s_) + ' s DPH', [['Cena bez DPH', kc2(bez)], ['DPH ' + s + ' %', kc2(dph)], ['Cena s DPH', kc2(s_)]],
			smer === 's' ? 'Daň z ceny s DPH = cena × ' + s + ' / ' + (100 + s) + ' (od roku 2019 se už nepoužívá zaokrouhlený koeficient).' : 'DPH = cena bez daně × ' + s + ' %.');
	};

	// ── starobní důchod ── § 15, § 33, § 34, § 34a zákona 155/1995 Sb.
	var STAR = {
		2026: { zakl: 4900, h1: 21546, h2: 195868, k1: 0.99, sazba: 0.01495 },
		2027: { zakl: 5170, h1: 22732, h2: 206652, k1: 0.98, sazba: 0.0149 }
	};
	C.k7u = function (pre) {
		var y = val(pre + '-rok') === '2026' ? 2026 : 2027, d = STAR[y];
		var ovz = num(pre + '-ovz'), roky = num(pre + '-roky'), deti = num(pre + '-deti');
		if (!(ovz > 0)) return fail(pre, 'Zadejte průměrný hrubý měsíční příjem.');
		if (!(roky > 0)) return fail(pre, 'Zadejte počet let pojištění.');
		if (!(deti >= 0)) deti = 0;
		roky = Math.floor(roky); deti = Math.min(Math.floor(deti), 10);
		var vz = up(Math.min(ovz, d.h1) * d.k1 + Math.max(0, Math.min(ovz, d.h2) - d.h1) * 0.26);
		var proc = up(roky * d.sazba * vz), vych = deti * 500, pv = proc + vych, dorovnano = pv < d.zakl;
		if (dorovnano) pv = d.zakl;
		var t = (dorovnano ? 'Procentní výměra je pod zákonným minimem, dorovná se na ' + kc(d.zakl) + '. ' : '') +
			'Za každý celý rok pojištění ' + pct(d.sazba * 100) + ' výpočtového základu (přiznání v roce ' + y + ').';
		if (roky < 35) t += ' Pozor: na řádný starobní důchod je obvykle potřeba 35 let pojištění včetně náhradních dob.';
		show(pre, kc(d.zakl + pv) + ' měsíčně', [['Základní výměra', kc(d.zakl)], ['Procentní výměra', kc(dorovnano ? d.zakl - vych : proc)], ['Výchovné', kc(vych)], ['Výpočtový základ', kc(vz)]], t + ' Výsledek je orientační — ČSSZ přepočítává výdělky každého roku koeficientem nárůstu mezd.');
	};

	// ── ošetřovné ── § 21 odst. 1 písm. a), § 40, § 41, § 41a zákona 187/2006 Sb.
	C.k7e = function (pre) {
		var y = rok(pre), p = P[y], hruba = num(pre + '-hruba'), dny = num(pre + '-dny'), typ = val(pre + '-typ');
		if (!(hruba > 0)) return fail(pre, 'Zadejte průměrnou hrubou měsíční mzdu.');
		var max = typ === 'd' ? 90 : typ === 's' ? 16 : 9;
		if (!(dny > 0)) dny = max;
		dny = Math.min(Math.round(dny), max);
		var d = dvz(hruba), r = redukce(d, p.hranice, 0.9), den = up(r * 0.6);
		show(pre, kc(den * dny), [['Za den', kc(den)], ['Počet dní', String(dny)], ['Redukovaný denní základ', kc(r)], ['Nejvýš dní', String(max)]],
			(typ === 'd' ? 'Dlouhodobé ošetřovné: 60 % redukovaného základu nejdéle 90 dní. ' : 'Ošetřovné se platí od prvního dne, 60 % redukovaného základu. ') +
			'Redukční hranice ' + y + ': ' + p.hranice.map(function (h) { return h.toLocaleString('cs-CZ'); }).join(' / ') + ' Kč.');
	};

	// ── odstupné ── § 67 zákoníku práce
	C.k7t = function (pre) {
		var v = num(pre + '-vydelek'), delka = +val(pre + '-delka') || 3, duvod = val(pre + '-duvod'), navic = num(pre + '-navic');
		if (!(v > 0)) return fail(pre, 'Zadejte průměrný měsíční výdělek.');
		if (!(navic > 0)) navic = 0;
		var nas = duvod === 'e' ? 12 : duvod === 'konto' ? delka + 3 : delka;
		nas += navic;
		var hrube = Math.round(v * nas), strop = 3 * P[2027].prumer, zaklad = up(hrube / 100) * 100;
		var dan = up(zaklad <= strop ? zaklad * 0.15 : strop * 0.15 + (zaklad - strop) * 0.23);
		show(pre, kc(hrube), [['Násobek výdělku', nas + '×'], ['Záloha na daň', kc(dan)], ['Na účet přibližně', kc(hrube - dan)], ['Sociální a zdravotní', '0 Kč']],
			'Odstupné nepodléhá sociálnímu ani zdravotnímu pojištění, daní se jako mzda. Odhad počítá s 15% zálohou a s tím, že slevu na poplatníka už máte uplatněnou ze mzdy. Zákon určuje minimum — zaměstnavatel může dát víc.');
	};

	// ── dovolená ── § 212, § 213, § 216 odst. 5, § 223 zákoníku práce
	C.k7l = function (pre) {
		var tyden = num(pre + '-tyden'), vym = +val(pre + '-vymera') || 4, tydny = num(pre + '-tydny'), neoml = num(pre + '-neoml');
		if (!(tyden > 0)) tyden = 40;
		if (!(tydny >= 0)) return fail(pre, 'Zadejte počet odpracovaných týdnů.');
		if (!(neoml > 0)) neoml = 0;
		tydny = Math.min(Math.floor(tydny), 52);
		if (tydny < 4) return show(pre, '0 hodin', [], 'Na poměrnou část dovolené je potřeba odpracovat u zaměstnavatele v daném roce aspoň 4 týdny.', false);
		var plna = tyden * vym, h = tydny >= 52 ? plna : up(plna * tydny / 52), t = '';
		if (neoml > 0) {
			var po = Math.max(0, h - Math.ceil(neoml));
			if (tydny >= 52) po = Math.max(po, tyden * 2);
			t = 'Za neomluvenou absenci zaměstnavatel může krátit dovolenou o zameškané hodiny' + (tydny >= 52 ? ', ale nejméně 2 týdny vám musí zůstat. ' : '. ');
			h = po;
		}
		var den = tyden / 5;
		show(pre, h + ' hodin', [['To je pracovních dní', (Math.round(h / den * 10) / 10).toLocaleString('cs-CZ')], ['Plný nárok za rok', plna + ' h'], ['Odpracováno týdnů', tydny + ' z 52']],
			t + 'Dovolená se počítá v hodinách a zaokrouhluje na celé hodiny nahoru. Dny přepočítáváme při rozvržení do 5 dní v týdnu.');
	};

	// ── zákonný úrok z prodlení ── NV 351/2013 Sb.: repo sazba ČNB k 1. dni pololetí, v němž prodlení vzniklo, + 8 p. b.
	var REPO = { '2020-1': 2, '2020-2': 0.25, '2021-1': 0.25, '2021-2': 0.5, '2022-1': 3.75, '2022-2': 7, '2023-1': 7, '2023-2': 7, '2024-1': 6.75,
		'2024-2': 4.75, '2025-1': 4, '2025-2': 3.5, '2026-1': 3.5, '2026-2': 3.75, '2027-1': 4 };
	function datum(id) { var v = val(id), m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v); return m ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3])) : null; }
	C.k7q = function (pre) {
		var j = num(pre + '-jistina'), spl = datum(pre + '-splatnost'), zapl = datum(pre + '-zaplaceno');
		if (!(j > 0)) return fail(pre, 'Zadejte dlužnou částku.');
		if (!spl || !zapl) return fail(pre, 'Zadejte datum splatnosti i datum zaplacení.');
		var dny = Math.round((zapl - spl) / 864e5);
		if (dny <= 0) return fail(pre, 'Datum zaplacení musí být po dni splatnosti.');
		var prvni = new Date(spl.getTime() + 864e5), key = prvni.getUTCFullYear() + '-' + (prvni.getUTCMonth() < 6 ? 1 : 2);
		if (!(key in REPO)) return fail(pre, 'Kalkulačka zná sazby od 1. 1. 2020 do 30. 6. 2027.');
		var sazba = REPO[key] + 8, urok = j * sazba / 100 * dny / 365;
		var t = 'Sazba ' + pct(sazba) + ' ročně = repo sazba ČNB ' + pct(REPO[key]) + ' k prvnímu dni pololetí, ve kterém prodlení začalo, + 8 procentních bodů. Platí po celou dobu prodlení.';
		if (key === '2027-1') t += ' Sazba pro 1. pololetí 2027 vychází z repo sazby platné od 6. 11. 2026; kdyby ji ČNB do konce roku změnila, upravíme ji.';
		show(pre, kc2(Math.round(urok * 100) / 100), [['Roční sazba', pct(sazba)], ['Dní prodlení', String(dny)], ['Za den', kc2(Math.round(j * sazba / 36500 * 100) / 100)], ['Dluh s úrokem', kc2(Math.round((j + urok) * 100) / 100)]], t);
	};

	// ── výživné ── Doporučující tabulka Ministerstva spravedlnosti (2022, manuál rev. 2025)
	var VYZ = { 1: [14, 12, 10, 8], 2: [16, 14, 12, 10], 3: [18, 16, 14, 12], 4: [20, 18, 16, 14] }, KONTROLA = [0, 66, 55, 50];
	C.k7y = function (pre) {
		var net = num(pre + '-net'), dny = num(pre + '-dny'), et = [];
		for (var i = 1; i <= 4; i++) { var e = +val(pre + '-d' + i); if (e) et.push(e); }
		if (!(net > 0)) return fail(pre, 'Zadejte průměrný čistý měsíční příjem povinného rodiče.');
		if (!et.length) return fail(pre, 'Vyberte věk aspoň jednoho dítěte.');
		if (!(dny > 0)) dny = 0;
		var n = et.length, pece = 1 - Math.min(dny, 30.4) / 30.4;
		var castky = et.map(function (e) { return net * VYZ[e][n - 1] / 100 * pece; }), sum = castky.reduce(function (a, b) { return a + b; }, 0);
		var pevna = net - srazka(P[2027], net, 0, 2).s, kontrolni = n === 1 ? pevna : Math.max(pevna, net * KONTROLA[n - 1] / 100), maxV = Math.max(0, net - kontrolni);
		var kor = sum > maxV, t = '';
		if (kor) { castky = castky.map(function (c) { return c / sum * maxV; }); t = 'Výživné jsme snížili tak, aby vám zůstala kontrolní částka ' + kc(kontrolni) + '. '; }
		var grid = castky.map(function (c, k) { return ['Dítě ' + (k + 1) + ' (' + VYZ[et[k]][n - 1] + ' %)', kc(Math.round(c))]; });
		grid.push(['Rodiči zůstane', kc(net - castky.reduce(function (a, b) { return a + b; }, 0))]);
		show(pre, kc(Math.round(castky.reduce(function (a, b) { return a + b; }, 0))) + ' měsíčně', grid,
			t + 'Orientační výpočet podle doporučující tabulky Ministerstva spravedlnosti. Výši výživného určí dohoda rodičů, nebo soud podle všech okolností.');
	};

	// ── životní minimum ── zákon 110/2006 Sb. ve znění od 1. 10. 2026
	C.k7g = function (pre) {
		var dosp = num(pre + '-dosp'), d0 = num(pre + '-d0'), d6 = num(pre + '-d6'), d15 = num(pre + '-d15');
		dosp = dosp > 0 ? Math.floor(dosp) : 0; d0 = d0 > 0 ? Math.floor(d0) : 0; d6 = d6 > 0 ? Math.floor(d6) : 0; d15 = d15 > 0 ? Math.floor(d15) : 0;
		if (!dosp && !(d0 + d6 + d15)) return fail(pre, 'Zadejte, kdo v domácnosti žije.');
		var deti = d0 * ZM.d0 + d6 * ZM.d6 + d15 * ZM.d15, sam = dosp === 1 && !(d0 + d6 + d15);
		var dospeli = sam ? 5500 : dosp ? ZM.prvni + (dosp - 1) * ZM.dalsi : 0, zm = dospeli + deti;
		show(pre, kc(zm) + ' měsíčně', [['Dospělí', kc(dospeli)], ['Děti', kc(deti)], ['Existenční minimum dospělého', kc(3130)]],
			sam ? 'Jednotlivec, který žije sám, má vyšší částku (5 500 Kč) než první dospělý ve vícečlenné domácnosti (5 000 Kč).' : 'Životní minimum domácnosti je součet částek všech společně posuzovaných osob.');
	};

	// ══ kolo 2 (13. 12. 2026): důchodový věk, procenta, sirotčí, valorizace, předčasný ══
	// příloha č. 1 zákona 155/1995 Sb. (ročníky 1936–1973): měsíce věku pro [muž, žena 0, 1, 2, 3–4, 5+ dětí]
	var VEK = [[722,684,672,660,648,636],[724,684,672,660,648,636],[726,684,672,660,648,636],[728,688,672,660,648,636],[730,692,676,660,648,636],[732,696,680,664,648,636],[734,700,684,668,652,636],[736,704,688,672,656,640],[738,708,692,676,660,644],[740,712,696,680,664,648],[742,716,700,684,668,652],[744,720,704,688,672,656],[746,724,708,692,676,660],[748,728,712,696,680,664],[750,732,716,700,684,668],[752,736,720,704,688,672],[754,740,724,708,692,676],[756,744,728,712,696,680],[758,748,732,716,700,684],[760,752,736,720,704,688],[762,758,740,724,708,692],[764,764,746,728,712,696],[766,766,752,734,716,700],[768,768,758,740,722,704],[770,770,764,746,728,710],[772,772,770,752,734,716],[774,774,774,758,740,722],[776,776,776,764,746,728],[778,778,778,770,752,734],[780,780,780,776,758,740],[781,781,781,781,764,746],[782,782,782,782,770,752],[783,783,783,783,776,758],[784,784,784,784,782,764],[785,785,785,785,785,770],[786,786,786,786,786,776],[787,787,787,787,787,782],[788,788,788,788,788,788]];
	function vekMesice(rok, zena, deti) {
		if (rok >= 1989) return 804;
		if (rok >= 1974) return 788 + (rok - 1973);
		if (rok < 1936) return null;
		var col = !zena ? 0 : deti >= 5 ? 5 : deti >= 3 ? 4 : deti + 1;
		return VEK[rok - 1936][col];
	}
	// § 32 odst. 2: den, který se číslem shoduje se dnem narození, jinak poslední den měsíce
	function plusMesice(d, m) {
		var y = d.getUTCFullYear(), mo = d.getUTCMonth() + m, day = d.getUTCDate();
		var ty = y + Math.floor(mo / 12), tm = ((mo % 12) + 12) % 12, last = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
		return new Date(Date.UTC(ty, tm, Math.min(day, last)));
	}
	function dfmt(d) { return d.getUTCDate() + '. ' + (d.getUTCMonth() + 1) + '. ' + d.getUTCFullYear(); }
	function rm(m) { var r = Math.floor(m / 12), k = m % 12; return r + ' let' + (k ? ' a ' + k + ' ' + (k === 1 ? 'měsíc' : k < 5 ? 'měsíce' : 'měsíců') : ''); }
	C.k7a = function (pre) {
		var nar = datum(pre + '-narozeni'), zena = val(pre + '-pohlavi') === 'z', deti = num(pre + '-deti');
		if (!nar) return fail(pre, 'Zadejte datum narození.');
		if (!(deti >= 0)) deti = 0;
		var m = vekMesice(nar.getUTCFullYear(), zena, Math.floor(deti));
		if (m === null) return fail(pre, 'Kalkulačka počítá pro ročníky od 1936.');
		var d = plusMesice(nar, m), pred = plusMesice(nar, m - 36);
		var t = (zena && nar.getUTCFullYear() < 1973 ? 'U žen narozených do roku 1972 snižuje důchodový věk počet vychovaných dětí. ' : '') +
			'Předčasně můžete odejít nejdříve 3 roky před důchodovým věkem, pokud máte aspoň 40 let pojištění — důchod se ale trvale krátí.';
		show(pre, dfmt(d), [['Důchodový věk', rm(m)], ['Nejdříve předčasně', dfmt(pred)]], t);
	};

	// ── procenta ──
	C.k7x = function (pre) {
		var a = num(pre + '-a'), b = num(pre + '-b'), typ = val(pre + '-typ'), r, popis;
		if (isNaN(a) || isNaN(b)) return fail(pre, 'Vyplňte obě čísla.');
		function f(x) { return (Math.round(x * 100) / 100).toLocaleString('cs-CZ'); }
		if (typ === 'zcisla') { r = a / 100 * b; popis = f(a) + ' % z ' + f(b) + ' je ' + f(r) + '.'; }
		else if (typ === 'kolik') { if (!b) return fail(pre, 'Druhé číslo nesmí být nula.'); r = a / b * 100; popis = f(a) + ' je ' + f(r) + ' % z ' + f(b) + '.'; return show(pre, f(r) + ' %', [], popis); }
		else if (typ === 'zmena') { if (!a) return fail(pre, 'Původní hodnota nesmí být nula.'); r = (b - a) / a * 100; popis = 'Z ' + f(a) + ' na ' + f(b) + ' je to ' + (r >= 0 ? 'nárůst' : 'pokles') + ' o ' + f(Math.abs(r)) + ' %.'; return show(pre, (r >= 0 ? '+' : '−') + f(Math.abs(r)) + ' %', [['Rozdíl', f(b - a)]], popis); }
		else if (typ === 'plus') { r = b * (1 + a / 100); popis = f(b) + ' zvýšeno o ' + f(a) + ' % je ' + f(r) + '.'; }
		else { r = b * (1 - a / 100); popis = f(b) + ' snížené o ' + f(a) + ' % (sleva) je ' + f(r) + ', ušetříte ' + f(b - r) + '.'; }
		show(pre, f(r), [], popis);
	};

	// ── sirotčí důchod ── § 53 zákona 155/1995 Sb., NV 177/2026 Sb.
	C.k7w = function (pre) {
		var zem = num(pre + '-zem'), z26 = val(pre + '-rok') === '2026';
		if (!(zem > 0)) return fail(pre, 'Zadejte výši důchodu zemřelého rodiče.');
		var pz = z26 ? up(Math.max(0, zem - DUCH.zakl2026) * DUCH.valorizace) : Math.max(0, zem - DUCH.zakl), ps = Math.max(up(pz * 0.4), 2068);
		show(pre, kc(DUCH.zakl + ps) + ' měsíčně', [['Základní výměra 2027', kc(DUCH.zakl)], ['Procentní výměra (40 %, nejméně 2 068 Kč)', kc(ps)], ['Procentní výměra zemřelého', kc(pz)]],
			'Sirotčí důchod náleží po každém zemřelém rodiči zvlášť, dokud je dítě nezaopatřené (nejdéle do 26 let).' + (z26 ? ' Částku z roku 2026 jsme přepočítali o lednovou valorizaci 2027.' : ''));
	};

	// ── valorizace důchodů 2027 ── NV 177/2026 Sb. § 5
	C.k7j = function (pre) {
		var d = num(pre + '-duchod'), pv = num(pre + '-proc'), pred = val(pre + '-pred') === '1';
		if (!(d > 0)) return fail(pre, 'Zadejte výši důchodu v prosinci 2026.');
		var zakl = 4900, proc = pv > 0 ? pv : Math.max(0, d - zakl);
		var nproc = pred ? proc : up(proc * 1.002), nove = d + 270 + (nproc - proc);
		show(pre, kc(nove) + ' měsíčně', [['Zvýšení celkem', '+' + kc(nove - d)], ['Základní výměra', '+270 Kč'], ['Procentní výměra', '+' + kc(nproc - proc)]],
			pred ? 'U předčasného důchodu přiznaného po 30. 9. 2023 se procentní výměra nezvyšuje, dokud nedosáhnete důchodového věku (před 1. 1. 2027 jste ho nedosáhli). Zvýší se jen základní výměra.' :
			'Od ledna 2027 roste základní výměra o 270 Kč na 5 170 Kč a procentní výměra o 0,2 %.' + (pv > 0 ? '' : ' Procentní výměru jsme odvodili jako důchod minus 4 900 Kč; přesnou najdete v rozhodnutí o důchodu.'));
	};

	// ── předčasný důchod ── § 31 a § 36 zákona 155/1995 Sb.
	C.k7k = function (pre) {
		var ovz = num(pre + '-ovz'), roky = num(pre + '-roky'), mes = num(pre + '-mesice'), deti = num(pre + '-deti'), r45 = val(pre + '-r45') === '1';
		if (!(ovz > 0)) return fail(pre, 'Zadejte průměrný hrubý měsíční příjem.');
		if (!(roky > 0)) return fail(pre, 'Zadejte dobu pojištění.');
		if (!(mes > 0)) return fail(pre, 'Zadejte, o kolik měsíců dříve chcete odejít.');
		if (!(deti >= 0)) deti = 0;
		roky = Math.floor(roky); mes = Math.round(mes);
		if (mes > 36) return show(pre, 'Nárok nevznikne', [], 'Předčasně můžete odejít nejvýš 3 roky (36 měsíců) před důchodovým věkem.', false);
		if (roky < 40) return show(pre, 'Nárok nevznikne', [], 'Na předčasný důchod je potřeba aspoň 40 let pojištění. Zkuste počítat s řádným důchodem.', false);
		var d = STAR[2027], vz = up(Math.min(ovz, d.h1) * d.k1 + Math.max(0, Math.min(ovz, d.h2) - d.h1) * 0.26);
		var dny = Math.round(mes * 365.25 / 12), obdobi = Math.ceil(dny / 90), sazba = r45 ? 0.0075 : 0.015;
		var plna = up(roky * d.sazba * vz), snizeni = up(obdobi * sazba * vz), vych = Math.min(Math.floor(deti), 10) * 500;
		var pv = Math.max(plna - snizeni + vych, d.zakl), riadny = d.zakl + Math.max(plna + vych, d.zakl);
		show(pre, kc(d.zakl + pv) + ' měsíčně', [['Krácení', '−' + kc(snizeni)], ['Stejný důchod bez krácení', kc(riadny)], ['Období po 90 dnech', String(obdobi)], ['Krácení za období', r45 ? '0,75 %' : '1,5 %']],
			'Krácení je trvalé: ' + obdobi + ' × ' + (r45 ? '0,75' : '1,5') + ' % výpočtového základu ' + kc(vz) + '. Do důchodového věku si navíc smíte přivydělávat jen v omezeném rozsahu. Výsledek je orientační (přiznání v roce 2027).');
	};

	// ══ kolo 3 (13. 12. 2026): stravenkový paušál, inflace, náhrada mzdy ══
	// § 6 odst. 9 písm. b) ZDP: 70 % horní hranice stravného 5–12 h (§ 176 ZP, vyhláška MPSV); 2027 = 192 Kč podle vyhlášky 301/2026 Sb.
	var STRAV = { 2026: 185, 2027: 192 };
	C.k8s = function (pre) {
		var dny = num(pre + '-dny'), dl = num(pre + '-dlouhe'), c = num(pre + '-castka'), rok = val(pre + '-rok') || '2027';
		var lim = Math.round(STRAV[rok] * 0.7 * 100) / 100;
		if (!(dny > 0)) return fail(pre, 'Zadejte počet odpracovaných dní.');
		if (!(dl >= 0)) dl = 0;
		if (dl > dny) return fail(pre, 'Dlouhých směn nemůže být víc než odpracovaných dní.');
		if (!(c > 0)) c = lim;
		var kusu = Math.round(dny) + Math.round(dl), celkem = c * kusu, osv = Math.min(c, lim) * kusu, nad = celkem - osv;
		var cisty = osv + nad * (1 - 0.15 - 0.071 - 0.045);
		show(pre, kc2(Math.round(cisty * 100) / 100), [['Limit na den', kc2(lim)], ['Od daně osvobozeno', kc2(osv)], ['Zdaněná část', kc2(nad)], ['Příspěvek celkem', kc2(celkem)]],
			(nad > 0 ? 'Část nad limit ' + kc2(lim) + ' za den se daní a platí se z ní pojistné jako ze mzdy (odhad 15 % daň, 7,1 % sociální a 4,5 % zdravotní). ' : 'Celý příspěvek je bez daně a pojistného. ') +
			'Nárok je jen za dny, kdy jste odpracovali aspoň 3 hodiny a nedostali stravné z pracovní cesty.' + (rok === '2027' ? ' Limit pro rok 2027 je 70 % z horní hranice stravného 192 Kč (vyhláška 301/2026 Sb.).' : ''));
	};

	// průměrná roční míra inflace ČSÚ (12měsíční klouzavý průměr k prosinci); 2026 = údaj za listopad 2026
	var INF = { 2000: 3.9, 2001: 4.7, 2002: 1.8, 2003: 0.1, 2004: 2.8, 2005: 1.9, 2006: 2.5, 2007: 2.8, 2008: 6.3, 2009: 1.0, 2010: 1.5, 2011: 1.9, 2012: 3.3,
		2013: 1.4, 2014: 0.4, 2015: 0.3, 2016: 0.7, 2017: 2.5, 2018: 2.1, 2019: 2.8, 2020: 3.2, 2021: 3.8, 2022: 15.1, 2023: 10.7, 2024: 2.4, 2025: 2.5, 2026: 2.0 };
	C.k7f = function (pre) {
		var c = num(pre + '-castka'), od = parseInt(val(pre + '-od'), 10), dk = parseInt(val(pre + '-do'), 10);
		if (!(c > 0)) return fail(pre, 'Zadejte částku.');
		if (!INF[od] || !INF[dk]) return fail(pre, 'Vyberte roky 2000 až 2026.');
		if (od === dk) return fail(pre, 'Vyberte dva různé roky.');
		var a = Math.min(od, dk), b = Math.max(od, dk), k = 1;
		for (var y = a + 1; y <= b; y++) k *= 1 + INF[y] / 100;
		var vysl = od < dk ? c * k : c / k;
		var t = od < dk ? kc(c) + ' z roku ' + od + ' má v roce ' + dk + ' stejnou kupní sílu jako ' + kc(vysl) + '. Ceny mezi těmito roky vzrostly o ' + pct(Math.round((k - 1) * 1000) / 10) + '.'
			: kc(c) + ' v roce ' + od + ' odpovídá ' + kc(vysl) + ' v cenách roku ' + dk + '.';
		show(pre, kc(vysl), [['Růst cen ' + a + '–' + b, '+' + pct(Math.round((k - 1) * 1000) / 10)], ['Kupní síla původní částky', od < dk ? kc(c / k) : kc(c * k)]],
			t + (b === 2026 ? ' Rok 2026 počítá s inflací 2,0 % za 12 měsíců do listopadu; definitivní údaj ČSÚ zveřejní v lednu 2027.' : ''));
	};

	// § 192 ZP: 60 % průměrného hodinového výdělku po redukci; hranice = hranice nemocenského × 0,175 (zaokrouhleno na haléře nahoru)
	var NAHR = { 2027: [1723, 2584, 5167], 2026: [1633, 2449, 4897] };
	C.k8r = function (pre) {
		var hr = num(pre + '-hruba'), ty = num(pre + '-tyden'), hod = num(pre + '-hod'), dny = num(pre + '-dny'), rok = val(pre + '-rok') || '2027';
		if (!(hr > 0)) return fail(pre, 'Zadejte hrubou měsíční mzdu.');
		if (!(ty > 0)) ty = 40;
		if (!(hod > 0)) hod = 8;
		if (!(dny >= 0)) dny = 10;
		if (dny > 10) return fail(pre, 'Náhrada mzdy se platí jen za pracovní dny v prvních 14 kalendářních dnech nemoci — obvykle nejvýš 10 dní.');
		var H = NAHR[rok].map(function (x) { return Math.ceil(x * 0.175 * 100 - 1e-6) / 100; });
		var h = Math.round(hr * 12 / 52 / ty * 100) / 100;
		var red = 0.9 * Math.min(h, H[0]) + 0.6 * Math.max(0, Math.min(h, H[1]) - H[0]) + 0.3 * Math.max(0, Math.min(h, H[2]) - H[1]);
		var nh = Math.round(red * 0.6 * 100) / 100, den = nh * hod, celk = den * dny;
		show(pre, kc(celk), [['Náhrada za hodinu', kc2(nh)], ['Za pracovní den', kc2(Math.round(den * 100) / 100)], ['Průměrný hodinový výdělek', kc2(h)], ['Mzda za stejnou dobu', kc(h * hod * dny)]],
			'Náhradu mzdy platí zaměstnavatel za pracovní dny v prvních 14 dnech nemoci, od 15. dne platí nemocenskou ČSSZ. Zákonná náhrada mzdy je osvobozená od daně a neplatí se z ní pojistné, takže ji dostanete celou.');
	};

	// ══ kolo 4 (13. 12. 2026): minimální a průměrná mzda, zálohy OSVČ, daň z nemovitosti, sleva na dítě, půjčka ══
	// minimální mzda (MPSV), průměrná mzda pro pojistné (§ 14 zák. 589/1992, § 3a zák. 592/1992), zvýhodnění § 35c ZDP
	var MZ = { 2027: { mm: 24900, hod: 148.3, avg: 51663, d23: 154989 }, 2026: { mm: 22400, hod: 0, avg: 48967, d23: 146901 } };
	var DITE = [15204, 22320, 27840];
	function cista(hr, deti, rok) {
		var p = MZ[rok], sp = up(hr * 0.071), zp = up(hr * 0.045), z = up(hr / 100) * 100;
		var dan = z <= p.d23 ? z * 0.15 : p.d23 * 0.15 + (z - p.d23) * 0.23;
		dan = Math.max(0, Math.round(dan) - 2570);
		var zv = 0;
		for (var i = 0; i < deti; i++) zv += Math.round(DITE[Math.min(i, 2)] / 12);
		var sleva = Math.min(zv, dan), bonus = hr >= p.mm / 2 ? zv - sleva : 0;
		return { sp: sp, zp: zp, dan: dan - sleva, bonus: bonus, zv: zv, sleva: sleva, net: hr - sp - zp - (dan - sleva) + bonus };
	}
	C.k8n = function (pre) {
		var rok = val(pre + '-rok') || '2027', ty = num(pre + '-tyden'), deti = parseInt(val(pre + '-deti'), 10) || 0, p = MZ[rok];
		if (!(ty > 0)) ty = 40;
		if (ty > 40) return fail(pre, 'Týdenní pracovní doba může být nejvýš 40 hodin.');
		var hr = Math.round(p.mm * ty / 40), c = cista(hr, deti, rok);
		var g = [['Hrubá minimální mzda', kc(hr)], ['Sociální a zdravotní', kc(c.sp + c.zp)], ['Daň po slevách', kc(c.dan)]];
		if (c.bonus > 0) g.push(['Daňový bonus', '+' + kc(c.bonus)]);
		if (p.hod) g.push(['Hodinová minimální mzda', kc2(p.hod)]);
		show(pre, kc(c.net), g, (ty < 40 ? 'Při kratším úvazku se minimální mzda snižuje úměrně odpracované době. Zdravotní pojištění se ale platí aspoň z celé minimální mzdy, pokud vás nekryje stát (student, důchodce) — rozdíl doplácí zaměstnanec. ' : '') +
			'Výpočet počítá se slevou na poplatníka' + (deti ? ' a daňovým zvýhodněním na ' + deti + (deti === 1 ? ' dítě' : deti < 5 ? ' děti' : ' dětí') : '') + '. Zaměstnavatel smí dát víc, nikdy méně.');
	};
	C.k8g = function (pre) {
		var hr = num(pre + '-hruba'), deti = parseInt(val(pre + '-deti'), 10) || 0, AVG = 50463;
		if (!(hr > 0)) return fail(pre, 'Zadejte hrubou měsíční mzdu.');
		var c = cista(hr, deti, '2027'), a = cista(AVG, 0, '2027'), r = hr / AVG * 100;
		show(pre, String(Math.round(r)) + ' % průměru', [['Vaše čistá mzda (2027)', kc(c.net)], ['Průměrná hrubá mzda', kc(AVG)], ['Čistá z průměrné mzdy', kc(a.net)], ['Rozdíl hrubé mzdy', (hr >= AVG ? '+' : '−') + kc(Math.abs(hr - AVG))]],
			'Srovnání s průměrnou hrubou mzdou za 3. čtvrtletí 2026 podle ČSÚ (50 463 Kč). Průměr zvedají vysoké příjmy — většina zaměstnanců bere méně než průměrnou mzdu.');
	};
	C.k8z = function (pre) {
		var rok = val(pre + '-rok') || '2027', typ = val(pre + '-typ') || 'hlavni', zisk = num(pre + '-zisk'), avg = MZ[rok].avg;
		var minS = typ === 'vedlejsi' ? up(up(avg * 0.11) * 0.292) : typ === 'zacinajici' ? up(up(avg * 0.25) * 0.292) : up(up(avg * 0.35) * 0.292);
		var minZ = typ === 'vedlejsi' ? 0 : up(up(avg * 0.5) * 0.135), s = minS, z = minZ;
		if (zisk > 0) { s = Math.max(minS, up(up(zisk * 0.55 / 12) * 0.292)); z = Math.max(minZ, up(up(zisk * 0.5 / 12) * 0.135)); }
		show(pre, kc(s + z), [['Sociální pojištění', kc(s)], ['Zdravotní pojištění', kc(z)], ['Minimum sociální', kc(minS)], ['Minimum zdravotní', minZ ? kc(minZ) : 'neplatí se']],
			(zisk > 0 ? 'Zálohy z vašeho zisku (55 % na sociální, 50 % na zdravotní pojištění, rozpočteno na 12 měsíců), nejméně však minimum. ' : 'Minimální měsíční zálohy. Vyšší zálohu platíte, pokud vám ji určí zisk z přehledu za minulý rok. ') +
			(typ === 'vedlejsi' ? 'U vedlejší činnosti se sociální zálohy platí jen při účasti na pojištění (v roce 2027 při zisku nad 123 991 Kč) a zdravotní minimum neplatí.' : 'Sazby: sociální 29,2 %, zdravotní 13,5 % z vyměřovacího základu.'));
	};
	C.k8m = function (pre) {
		var typ = val(pre + '-typ') || 'byt', m2 = num(pre + '-plocha'), pod = num(pre + '-podlazi') || 0, k = parseFloat(val(pre + '-obec')) || 1, mk = num(pre + '-mistni');
		if (!(m2 > 0)) return fail(pre, 'Zadejte výměru v m².');
		if (!(mk >= 0.5 && mk <= 5)) mk = 1;
		var T = { byt: [3.5, 1, 1.22], byt2: [3.5, 1, 1.2], dum: [3.5, 1, 1], chata: [11, 0, 1], garaz: [14.5, 0, 1], pozemek: [3.5, 1, 1], zastaveny: [0.35, 0, 1] }[typ];
		var stavba = typ === 'dum' || typ === 'chata' || typ === 'garaz';
		var zakl = up(m2 * T[2]), sazba = (T[0] + (stavba ? 1.4 * Math.max(0, Math.round(pod)) : 0)) * (T[1] ? k : 1);
		var vych = up(zakl * sazba), dan = up(vych * mk);
		show(pre, kc(dan), [['Základ daně', zakl + ' m²'], ['Sazba za m²', kc2(Math.round(sazba * 100) / 100)], ['Místní koeficient', String(mk).replace('.', ',')], ['Splatnost', dan > 5000 ? 'dvě splátky do 31. 5. a 30. 11.' : 'najednou do 31. 5.']],
			'Inflační koeficient je pro rok 2027 stále 1,0. Místní koeficient zjistíte v obecně závazné vyhlášce své obce nebo na webu finanční správy.' + (typ === 'byt' || typ === 'byt2' ? ' U bytu je základem podlahová plocha z katastru vynásobená koeficientem ' + String(T[2]).replace('.', ',') + '.' : ''));
	};
	C.k8b = function (pre) {
		var deti = parseInt(val(pre + '-deti'), 10) || 1, hr = num(pre + '-hruba');
		if (!(hr > 0)) return fail(pre, 'Zadejte hrubou měsíční mzdu.');
		var c = cista(hr, deti, '2027'), rocne = 0;
		for (var i = 0; i < deti; i++) rocne += DITE[Math.min(i, 2)];
		show(pre, kc(c.sleva + c.bonus), [['Zvýhodnění za rok', kc(rocne)], ['Sleva na dani měsíčně', kc(c.sleva)], ['Daňový bonus měsíčně', kc(c.bonus)], ['Čistá mzda s dětmi', kc(c.net)]],
			(c.bonus === 0 && c.zv > c.sleva ? 'Daňový bonus náleží jen při příjmu aspoň poloviny minimální mzdy (v roce 2027 12 450 Kč měsíčně). ' : '') +
			'Zvýhodnění nejdřív sníží daň; co zbude, vyplatí zaměstnavatel jako daňový bonus. Počítá se slevou na poplatníka 2 570 Kč měsíčně.');
	};
	C.k8p = function (pre) {
		var P = num(pre + '-castka'), r = num(pre + '-urok'), n = Math.round(num(pre + '-mesice')), fee = num(pre + '-poplatek') || 0;
		if (!(P > 0)) return fail(pre, 'Zadejte výši půjčky.');
		if (!(n > 0)) return fail(pre, 'Zadejte dobu splácení v měsících.');
		if (!(r >= 0)) r = 0;
		var i = r / 1200, spl = i ? P * i / (1 - Math.pow(1 + i, -n)) : P / n;
		spl = Math.round(spl * 100) / 100;
		var celk = spl * n + fee, f = function (x) { var v = -(P - fee); for (var k = 1; k <= n; k++) v += spl / Math.pow(1 + x, k); return v; };
		var lo = 0, hi = 1;
		if (P - fee <= 0) return fail(pre, 'Poplatek nemůže být vyšší než půjčka.');
		for (var j = 0; j < 100; j++) { var mid = (lo + hi) / 2; if (f(mid) > 0) lo = mid; else hi = mid; }
		var rpsn = (Math.pow(1 + lo, 12) - 1) * 100;
		show(pre, kc2(spl) + ' měsíčně', [['Zaplatíte celkem', kc(celk)], ['Přeplatek', kc(celk - P)], ['RPSN', pct(Math.round(rpsn * 100) / 100)], ['Počet splátek', String(n)]],
			'Splátka je anuitní — stejná po celou dobu. RPSN zahrnuje úrok i poplatek za poskytnutí, proto je vyšší než úroková sazba. Porovnávejte nabídky podle RPSN a celkové zaplacené částky.');
	};

	// ── round 5: tax year 2026 (přiznání, roční zúčtování), DPP, refinancování ──
	var T26 = { d23y: 36 * 48967, d23m: 146901, bonusMin: 6 * 22400, sleva: 30840, manz: 24840 };
	function danRok(zd) {
		zd = Math.floor(Math.max(0, zd) / 100) * 100;
		return { zd: zd, dan: Math.ceil(zd <= T26.d23y ? zd * 0.15 : T26.d23y * 0.15 + (zd - T26.d23y) * 0.23) };
	}
	function zalohaMes(hr) {
		var z = up(hr / 100) * 100;
		return up(z <= T26.d23m ? z * 0.15 : T26.d23m * 0.15 + (z - T26.d23m) * 0.23);
	}
	function odpocty(zd, uroky, stari, dary) {
		var o = Math.min(uroky || 0, 150000) + Math.min(stari || 0, 48000), d = 0;
		if (dary > 0 && (dary >= 1000 || dary > zd * 0.02)) d = Math.min(dary, Math.floor(zd * 0.15));
		return { celkem: o + d, dary: d };
	}
	C.k9a = function (pre) {
		var druh = val(pre + '-druh') || 'ziv', pr = num(pre + '-prijmy') || 0, sk = num(pre + '-vydaje') || 0, mz = num(pre + '-mzda') || 0, zal = num(pre + '-zalohy') || 0;
		var deti = parseInt(val(pre + '-deti'), 10) || 0, man = val(pre + '-manzel') === '1', ur = num(pre + '-uroky') || 0, st = num(pre + '-stari') || 0;
		if (!(pr > 0) && !(mz > 0)) return fail(pre, 'Zadejte příjmy z podnikání nebo hrubou mzdu za rok 2026.');
		var P = { rem: [0.8, 1600000], ziv: [0.6, 1200000], jine: [0.4, 800000], najem: [0.3, 600000] };
		var vyd = druh === 'skut' ? sk : Math.min(pr * P[druh][0], P[druh][1]), dzd = Math.max(0, pr - vyd);
		var o = odpocty(mz + dzd, ur, st, 0), r = danRok(mz + dzd - o.celkem);
		var slevy = Math.min(r.dan, T26.sleva + (man ? T26.manz : 0)), d1 = r.dan - slevy;
		var zv = 0;
		for (var i = 0; i < deti; i++) zv += DITE[Math.min(i, 2)];
		var sl = Math.min(zv, d1), bonus = mz + pr >= T26.bonusMin ? zv - sl : 0;
		if (bonus < 100) bonus = 0;
		var vysl = d1 - sl - bonus - zal;
		var g = [];
		if (pr > 0) g.push(['Výdaje ' + (druh === 'skut' ? '(skutečné)' : 'paušálem ' + Math.round(P[druh][0] * 100) + ' %'), kc(vyd)]);
		g.push(['Základ daně po odpočtech', kc(r.zd)], ['Daň před slevami', kc(r.dan)], ['Slevy na dani', '−' + kc(slevy)]);
		if (zv) g.push(['Zvýhodnění na děti', '−' + kc(sl) + (bonus ? ', bonus ' + kc(bonus) : '')]);
		if (zal) g.push(['Zaplacené zálohy', '−' + kc(zal)]);
		show(pre, vysl >= 0 ? kc(vysl) : 'přeplatek ' + kc(-vysl), g,
			(vysl >= 0 ? 'Daň k zaplacení za rok 2026. ' : 'Finanční úřad vám vrátí přeplatek, pokud o něj požádáte. ') +
			(pr > 0 ? 'Sociální a zdravotní pojištění OSVČ v částce není — to vyúčtujete v přehledech. ' : '') +
			(zv && !bonus && zv > sl ? 'Na daňový bonus nemáte nárok: příjmy za rok musí být aspoň 134 400 Kč (šestinásobek minimální mzdy). ' : '') +
			'Výpočet počítá se slevou na poplatníka 30 840 Kč' + (man ? ' a na manžela 24 840 Kč' : '') + '.');
	};
	C.k9r = function (pre) {
		var mz = num(pre + '-mzda'), m = num(pre + '-mesice') || 12, zal = num(pre + '-zalohy'), man = val(pre + '-manzel') === '1';
		var ur = num(pre + '-uroky') || 0, st = num(pre + '-stari') || 0, da = num(pre + '-dary') || 0;
		if (!(mz > 0)) return fail(pre, 'Zadejte úhrn hrubých mezd za rok 2026.');
		if (m < 1 || m > 12) return fail(pre, 'Počet měsíců musí být 1 až 12.');
		var odh = !(zal > 0);
		if (odh) zal = Math.max(0, zalohaMes(mz / m) - 2570) * m;
		var o = odpocty(mz, ur, st, da), r = danRok(mz - o.celkem);
		var slevy = Math.min(r.dan, T26.sleva + (man ? T26.manz : 0)), dan = r.dan - slevy, pre2 = zal - dan;
		var g = [['Sražené zálohy' + (odh ? ' (odhad)' : ''), kc(zal)], ['Daň za rok po slevách', kc(dan)], ['Odpočty od základu', kc(o.celkem)]];
		if (da > 0 && !o.dary) g.push(['Dary', 'pod limitem — neodečtou se']);
		show(pre, kc(Math.max(0, pre2)), g,
			(pre2 > 50 ? 'Přeplatek vám zaměstnavatel vrátí nejpozději ve mzdě za březen 2027. Požádejte o roční zúčtování do 15. února 2027. ' : 'Roční zúčtování vám nic nevrátí — zálohy během roku odpovídaly dani. Přeplatek vzniká hlavně při odpočtech nebo když jste nepracovali celý rok. ') +
			(odh ? 'Zálohy jsme odhadli z průměrné mzdy; přesnou částku najdete na výplatních páskách nebo v potvrzení o zdanitelných příjmech. ' : '') +
			'Daňové zvýhodnění na děti v kalkulačce není, protože se vyrovnává už ve výplatách.');
	};
	C.k9d = function (pre) {
		var rok = val(pre + '-rok') || '2027', od = num(pre + '-odmena'), pr = val(pre + '-prohl') === '1', L = rok === '2026' ? 12000 : 12500;
		if (!(od > 0)) return fail(pre, 'Zadejte měsíční odměnu z dohody.');
		var sp = 0, zp = 0, dan, zam = od, typ;
		if (od >= L) {
			sp = up(od * 0.071); zp = up(od * 0.045);
			zam = od + up(od * 0.248) + (up(od * 0.135) - zp);
		}
		if (od < L && !pr) { dan = Math.floor(Math.floor(od) * 0.15); typ = 'Srážková daň 15 %'; }
		else { dan = Math.max(0, zalohaMes(od) - (pr ? 2570 : 0)); typ = 'Záloha na daň' + (pr ? ' po slevě' : ''); }
		var net = od - sp - zp - dan;
		show(pre, kc(net), [['Pojistné zaměstnance', od >= L ? kc(sp + zp) : 'neplatí se'], [typ, kc(dan)], ['Náklady zaměstnavatele', kc(zam)], ['Limit bez pojištění (' + rok + ')', 'pod ' + kc(L)]],
			(od >= L ? 'Odměna dosáhla ' + kc(L) + ', proto se z ní platí sociální (7,1 %) a zdravotní (4,5 %) pojištění. ' : 'Odměna je pod limitem ' + kc(L) + ', pojistné se neplatí. ') +
			(pr ? 'S podepsaným prohlášením si odečtete slevu na poplatníka 2 570 Kč měsíčně.' : od < L ? 'Bez prohlášení je srážková daň konečná; zpět ji dostanete jen přes daňové přiznání.' : 'Bez prohlášení se nepočítá sleva na poplatníka.'));
	};
	function splatka(P, r, n) { var i = r / 1200; return i ? P * i / (1 - Math.pow(1 + i, -n)) : P / n; }
	function uroky(P, r, n, m) {
		var a = splatka(P, r, n), i = r / 1200, s = 0;
		for (var k = 0; k < m && P > 0.005; k++) { var u = P * i; s += u; P -= a - u; }
		return s;
	}
	C.k9h = function (pre) {
		var P = num(pre + '-zustatek'), r1 = num(pre + '-urok'), roky = num(pre + '-roky'), r2 = num(pre + '-novy'), fx = num(pre + '-fixace') || 5, pop = num(pre + '-poplatky') || 0;
		if (!(P > 0) || !(roky > 0)) return fail(pre, 'Zadejte zůstatek hypotéky a zbývající dobu splácení.');
		if (!(r1 >= 0) || !(r2 >= 0) || r1 > 30 || r2 > 30) return fail(pre, 'Zadejte současnou a novou úrokovou sazbu v procentech.');
		var n = Math.round(roky * 12), m = Math.min(n, Math.round(fx * 12)), a1 = splatka(P, r1, n), a2 = splatka(P, r2, n);
		var u1 = uroky(P, r1, n, m), u2 = uroky(P, r2, n, m), cist = u1 - u2 - pop, d = a1 - a2;
		show(pre, (d >= 0 ? '−' : '+') + kc(Math.abs(d)), [['Současná splátka', kc(a1)], ['Nová splátka', kc(a2)], ['Úspora na úrocích za ' + fx + ' let', kc(u1 - u2)], ['Po odečtení poplatků', kc(cist)], ['Poplatky se vrátí za', d > 0 && pop > 0 ? Math.ceil(pop / d) + ' měs.' : '—']],
			cist > 0 ? 'Refinancování se vyplatí: za dobu nové fixace ušetříte na úrocích víc, než zaplatíte za převod. Splatnost zůstává stejná.' : 'Při těchto sazbách a poplatcích se refinancování nevyplatí. Zkuste vyjednat lepší sazbu u současné banky.');
	};
	// ══ kolo 6 (1. 1. 2027): cestovní náhrady ══
	// 2027: vyhláška MPSV č. 301/2026 Sb.; 2026: vyhláška č. 573/2025 Sb. ve znění 78/2026 Sb. (nafta od 1. 6.) a 175/2026 Sb. (benzín 95 od 1. 10.).
	// str = [nejméně podle § 163 ZP, horní hranice podle § 176 ZP = nejvýš bez daně] za 5–12 h, 12–18 h, nad 18 h
	var CESTA = {
		2026: { km: 5.9, phm: { b95: 41.8, b98: 39, nafta: 44.5, el: 7.2 }, str: [[155, 185], [236, 284], [370, 442]] },
		2027: { km: 6, phm: { b95: 39.7, b98: 43.3, nafta: 44.9, el: 6.5 }, str: [[162, 192], [245, 296], [385, 460]] }
	};
	var JIDLO = [0.7, 0.35, 0.25]; // § 163 odst. 2 ZP: za každé bezplatné jídlo se stravné snižuje nejvýš o 70 / 35 / 25 %
	C.k10c = function (pre) {
		var y = rok(pre), p = CESTA[y], km = num(pre + '-km'), sp = num(pre + '-spotreba'), dny = num(pre + '-dny'), own = num(pre + '-cena');
		var band = +val(pre + '-pasmo') || 0, jidla = +val(pre + '-jidla') || 0, fuel = val(pre + '-palivo') || 'b95';
		km = km > 0 ? km : 0; dny = dny > 0 ? Math.floor(dny) : 0;
		if (!km && !dny) return fail(pre, 'Zadejte ujeté kilometry nebo počet dnů pracovní cesty.');
		if (km && !(sp > 0)) return fail(pre, 'Zadejte spotřebu vozidla podle technického průkazu.');
		var cena = own > 0 ? own : p.phm[fuel], el = fuel === 'el';
		var zakl = km * p.km, phm = km * (sp || 0) / 100 * cena, f = Math.max(0, 1 - jidla * JIDLO[band]);
		var smin = dny * p.str[band][0] * f, smax = dny * p.str[band][1] * f;
		show(pre, kc2(zakl + phm + smin), [['Základní náhrada za km', kc2(zakl)], [el ? 'Náhrada za elektřinu' : 'Náhrada za pohonné hmoty', kc2(phm)], ['Stravné (zákonné minimum)', kc2(smin)], ['Stravné nejvýš bez daně', kc2(smax)]],
			'Sazba ' + kc2(p.km) + ' za km, ' + (own > 0 ? 'vaše cena ' : 'průměrná cena podle vyhlášky ') + kc2(cena) + (el ? ' za kWh' : ' za litr') + '. Zaměstnavatel může dát víc, ale částka nad zákonné hodnoty je pro vás zdanitelný příjem. Výsledek je orientační, rozhoduje cestovní příkaz.');
	};
	Object.keys(C).forEach(function (pre) {
		var b = $(pre + '-go');
		if (!b) return;
		var run = function () { C[pre](pre); };
		b.addEventListener('click', run);
		var form = b.closest('.hyk-form');
		if (!form) return;
		Array.prototype.forEach.call(form.querySelectorAll('input'), function (e) {
			e.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') run(); });
		});
		Array.prototype.forEach.call(form.querySelectorAll('select'), function (e) {
			e.addEventListener('change', function () { if (!$(pre + '-out').hidden) run(); });
		});
	});
	if (typeof module !== 'undefined') module.exports = { C: C, P: P };
})();
