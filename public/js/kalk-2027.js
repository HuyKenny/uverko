/* Úvěrko — kalkulačky dávek, daní a srážek pro roky 2026 a 2027 (vlastní, bez externích widgetů).
   Parametry ověřeny 13. 12. 2026: ČSSZ „Přehled nejdůležitějších údajů … v roce 2027“ (9. 12. 2026),
   Finanční správa (paušální daň 2027, 3. 12. 2026), vláda (minimální mzda 2027), ČSÚ (průměrná mzda
   1.–3. čtvrtletí 2026), zákony 586/1992, 589/1992, 155/1995, 117/1995, 435/2004, 110/2006 Sb. a NV 595/2006 Sb. */
(function () {
	'use strict';
	var P = {
		2026: {
			prumer: 48967, minMzda: 22400, hranice: [1633, 2449, 4897], zakl: 4900,
			sleva: 2570, student: 0, inv12: 210, inv3: 420, ztpp: 1345, deti: [1267, 1860, 2320],
			nzBase: 16590, nzNote: ''
		},
		2027: {
			prumer: 51663, minMzda: 24900, hranice: [1723, 2584, 5167], zakl: 5170,
			sleva: 2570, student: 335, inv12: 210, inv3: 420, ztpp: 1345, deti: [1267, 1860, 2320],
			// 85 % / 1,9× ze součtu: životní minimum 5 500 + normativní nájemné 9 430 (na rok 2027 zatím nevyhlášeno) + energetický paušál 2 300
			nzBase: 17230, nzNote: 'Rok 2027 je orientační: normativní nájemné na rok 2027 ministerstvo zatím nevyhlásilo, počítáme s dosavadními 9 430 Kč.'
		}
	};
	// 2027 only
	var DUCH = { zakl: 5170, h1: 22732, h2: 206652, k1: 0.98, k2: 0.26, sazba: 0.0149, valorizace: 1.002, zakl2026: 4900 };
	var PODPORA_MAX = 40306; // 0,8 × 50 383 Kč (průměrná mzda 1.–3. čtvrtletí 2026, ČSÚ); MPSV ji vyhlásí sdělením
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
		var pz = proc27(zem), vd = DUCH.zakl + up(pz * 0.5);
		var grid = [['Základní výměra 2027', kc(DUCH.zakl)], ['Procentní výměra (50 %)', kc(up(pz * 0.5))], ['Vdovský důchod sám', kc(vd)]];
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
		var nc = up(p.nzBase * 0.85 + dep * p.nzBase * 0.85 / 4), hr = up(p.nzBase * 1.9), s = 0;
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
			(net > r.hr ? 'Příjem nad ' + kc(r.hr) + ' se sráží celý. ' : '') + (p.nzNote || 'Hodnoty platné pro rok 2026.'));
	};
	C.k7s = function (pre) {
		var y = rok(pre), p = P[y], net = num(pre + '-net'), dep = num(pre + '-dep');
		if (!(net > 0)) return fail(pre, 'Zadejte čistou měsíční mzdu.');
		if (!(dep >= 0)) dep = 0;
		var r = srazka(p, net, Math.floor(dep), 2), spr = 1089, ver = Math.max(0, r.s - spr);
		if (r.s < 2 * spr) return show(pre, kc(r.s) + ' / měsíc', [['Nezabavitelná částka', kc(r.nc)], ['Potřebné minimum', kc(2 * spr)]],
			'Zabavitelná částka je nízká. Pro oddlužení splátkovým kalendářem je obvykle potřeba měsíčně alespoň ' + kc(2 * spr) + ' (odměna správce a stejně tolik věřitelům). Poraďte se v bezplatné dluhové poradně.', false);
		show(pre, kc(r.s) + ' / měsíc', [['Odměna správce', kc(spr)], ['Věřitelům měsíčně', kc(ver)], ['Věřitelům za 5 let', kc(ver * 60)], ['Nezabavitelná částka', kc(r.nc)]],
			p.nzNote || 'Hodnoty platné pro rok 2026.');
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
