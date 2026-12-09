/*!
 * Úvěrko — chování stránek. Bez knihoven.
 * Menu, hledání, mega menu, měření situací a průvodce výběrem půjčky (logika beze změny z WordPressu).
 */
(function () {
	'use strict';

	var $ = function (s, r) { return (r || document).querySelector(s); };
	var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

	/* GA4 jen když ho souhlas pustil — bez gtag se nic neposílá. */
	function udalost(jmeno, data) {
		if (typeof window.gtag === 'function') { window.gtag('event', jmeno, data || {}); }
	}

	/* ---------- Mobilní menu a hledání ---------- */
	function prepni(panel, otevrit, spoustec) {
		if (!panel) { return; }
		panel.classList.toggle('is-open', otevrit);
		panel.setAttribute('aria-hidden', otevrit ? 'false' : 'true');
		document.documentElement.classList.toggle('is-locked', otevrit);
		if (spoustec) { spoustec.setAttribute('aria-expanded', otevrit ? 'true' : 'false'); }
		if (otevrit) {
			var pole = panel.querySelector('input,summary,a,button');
			if (pole) { setTimeout(function () { pole.focus(); }, 60); }
		}
	}
	function initMenu() {
		var menu = $('[data-menu]'), hledani = $('[data-search]'), hlava = $('.hd');
		if (hlava) {
			var stin = function () { hlava.classList.toggle('is-scrolled', window.scrollY > 4); };
			window.addEventListener('scroll', stin, { passive: true }); stin();
		}
		$$('[data-open-menu]').forEach(function (b) { b.addEventListener('click', function () { prepni(menu, true, b); }); });
		$$('[data-close-menu]').forEach(function (b) { b.addEventListener('click', function () { prepni(menu, false); }); });
		$$('[data-open-search]').forEach(function (b) { b.addEventListener('click', function () { prepni(hledani, true, b); }); });
		[menu, hledani].forEach(function (p) {
			if (p) { p.addEventListener('click', function (e) { if (e.target === p) { prepni(p, false); } }); }
		});
		document.addEventListener('keydown', function (e) {
			if (e.key === 'Escape') { prepni(menu, false); prepni(hledani, false); }
			if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); prepni(hledani, true); }
		});
	}

	/* ---------- Desktopová navigace: panely na klik, najetí i z klávesnice ---------- */
	function initNav() {
		var polozky = $$('.nav-item');
		var cas;
		function zavri(krome) {
			polozky.forEach(function (p) {
				if (p !== krome) { p.classList.remove('is-open'); var t = p.querySelector('button'); if (t) { t.setAttribute('aria-expanded', 'false'); } }
			});
		}
		function otevri(p) {
			zavri(p);
			p.classList.add('is-open');
			p.querySelector('button').setAttribute('aria-expanded', 'true');
		}
		var najeti = window.matchMedia('(hover: hover)').matches;
		polozky.forEach(function (p) {
			var t = p.querySelector('button.nav-btn');
			t.addEventListener('click', function () {
				if (p.classList.contains('is-open')) { zavri(null); } else { otevri(p); }
			});
			if (najeti) {
				p.addEventListener('mouseenter', function () { clearTimeout(cas); cas = setTimeout(function () { otevri(p); }, 90); });
				p.addEventListener('mouseleave', function () { clearTimeout(cas); cas = setTimeout(function () { p.classList.remove('is-open'); t.setAttribute('aria-expanded', 'false'); }, 220); });
			}
		});
		document.addEventListener('click', function (e) { if (!e.target.closest('.nav')) { zavri(null); } });
		document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { zavri(null); } });
		if (window.matchMedia('(min-width: 1040px)').matches) {
			$$('.ft-col').forEach(function (d) { d.open = true; });
		}
		/* Kudy lidé hledají svou situaci (menu, dlaždice, čipy) — stejná událost jako dřív. */
		document.addEventListener('click', function (e) {
			var a = e.target.closest && e.target.closest('[data-situace]');
			if (!a) { return; }
			var misto = a.closest('.nav') ? 'menu' : (a.closest('.drawer') ? 'menu-mobil' : (a.closest('.v4-situace, .situace') ? 'dlazdice' : 'jinde'));
			udalost('navigace_situace', { situace: a.getAttribute('data-situace'), misto: misto });
		}, true);
		document.addEventListener('click', function (e) {
			if (e.target.closest && e.target.closest('[data-zachranna]')) { udalost('zachranna_sit', { odkud: location.pathname }); }
		}, true);
	}

	/* Tlačítko „Najít půjčku" na homepage skočí rovnou na průvodce. */
	function initCta() {
		if ($('#pruvodce')) { $$('[data-cta-pruvodce]').forEach(function (a) { a.setAttribute('href', '#pruvodce'); }); }
	}

	/* ---------- Průvodce výběrem půjčky ---------- */
	function rpsnText(r) { return r === null ? 'ověřujeme' : r.toLocaleString('cs-CZ', { maximumFractionDigits: 2 }) + ' %'; }
	function kc(n) { return n.toLocaleString('cs-CZ') + ' Kč'; }
	function prunik(a, b) { return a[0] <= b[1] && b[0] <= a[1]; }
	function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

	/* 1 poskytovatel, 2–4 poskytovatelé, 5+ poskytovatelů */
	function pocet(n) {
		return n + ' ' + (n === 1 ? 'poskytovatel' : (n >= 2 && n <= 4 ? 'poskytovatelé' : 'poskytovatelů'));
	}

	function vyber(data, volby) {
		var a = volby.kolik.split('-').map(Number), t = volby.doba.split('-').map(Number);
		var sit = volby.situace.filter(function (s) { return s !== 'nic' && data.s[s]; });
		var zaklad = data.p.filter(function (p) { return prunik(p.a, a) && prunik(p.t, t); });
		var splnuje = function (p, s) { return data.s[s].t.some(function (id) { return p.c.indexOf(id) !== -1; }); };
		var vse = sit.length ? zaklad.filter(function (p) { return sit.every(function (s) { return splnuje(p, s); }); }) : zaklad;
		var castecne = false;
		if (!vse.length && sit.length) {
			/* Nikdo nesplňuje všechno najednou — pak aspoň jednu situaci, a řekneme to rovnou. */
			vse = zaklad.filter(function (p) { return sit.some(function (s) { return splnuje(p, s); }); });
			castecne = vse.length > 0;
		}
		/* Stejné řazení jako toplist: ověřené RPSN vzestupně, neověřené až za všemi. */
		vse.sort(function (x, y) {
			var rx = x.r === null ? Infinity : x.r, ry = y.r === null ? Infinity : y.r;
			return rx - ry || x.n.localeCompare(y.n, 'cs');
		});
		/* Pro prázdný výsledek: kolik jich na situaci půjčuje bez ohledu na částku a dobu. */
		var mimo = sit.length ? data.p.filter(function (p) { return splnuje(p, sit[0]); }).length : 0;
		return { seznam: vse, sit: sit, castecne: castecne, mimo: mimo };
	}

	function vykresli(cil, data, v) {
		var h = '';
		var dluhy = v.sit.indexOf('exekuce') !== -1 || v.sit.indexOf('insolvence') !== -1;
		if (dluhy) {
			h += '<div class="v4-pruvodce-varovani"><svg class="uv-i" aria-hidden="true"><use href="#uv-varovani"></use></svg><div>'
				+ '<b>Než si půjčíte:</b> v exekuci nebo insolvenci další půjčka situaci většinou zhorší. '
				+ 'Zdarma vám poradí <a href="https://www.mpsv.cz/web/cz/-/dluhove-poradenstvi" target="_blank" rel="noopener">dluhová poradna MPSV</a>, '
				+ 'a <a href="/nezabavitelna-castka/">kolik vám musí zůstat</a> si spočítáte u nás.</div></div>';
		}
		if (!v.seznam.length) {
			var sit0 = v.sit.length ? data.s[v.sit[0]] : null;
			h += '<div class="v4-nic"><p><b>Na tuhle kombinaci jsme nikoho nenašli.</b></p>'
				+ (sit0 && v.mimo
					? '<p>Pro vaši situaci ' + (v.mimo >= 2 && v.mimo <= 4 ? 'půjčují ' : 'půjčuje ') + pocet(v.mimo) + ', jen s jinou částkou nebo dobou splácení. '
						+ '<a href="' + esc(sit0.u) + '">Projít je</a> nebo zkuste jinou částku či dobu.</p>'
					: '<p>Zkuste jinou částku nebo dobu, nebo projděte celé <a href="/srovnani-pujcek/">srovnání půjček</a>.</p>')
				+ '<p><a class="v4-btn v4-btn--les" href="/zadost-o-pujcku/" data-zachranna>Poslat jednu žádost víc poskytovatelům</a></p>'
				+ '</div>';
			cil.innerHTML = h;
			return;
		}
		if (v.castecne) {
			h += '<p class="v4-pruvodce-pozn" style="margin:0 0 12px">Všechno najednou nesplňuje nikdo — tihle splňují aspoň část.</p>';
		}
		var top = v.seznam.slice(0, 3);
		if (top[0].r !== null && top[0].r >= 100) {
			h += '<div class="v4-pruvodce-varovani"><svg class="uv-i" aria-hidden="true"><use href="#uv-varovani"></use></svg><div>'
				+ '<b>RPSN ve stovkách procent.</b> Krátkodobé půjčky jsou nejdražší, co na trhu je — vyplatí se jen při splacení přesně v termínu.</div></div>';
		}
		h += '<div class="v4-vysledky">';
		top.forEach(function (p, i) {
			h += '<div class="v4-vysledek' + (i === 0 && p.r !== null ? ' je-prvni' : '') + '">'
				+ '<div class="v4-vysledek-logo"><img src="' + esc(p.l) + '" alt="' + esc(p.n) + '" width="160" height="64" loading="lazy"></div>'
				+ '<div class="v4-vysledek-jmeno">' + esc(p.n) + '</div>'
				+ '<div class="v4-vysledek-cisla">RPSN <b>' + rpsnText(p.r) + '</b>' + (p.o ? ' · ověřeno ' + esc(p.o) : '')
				+ ' · až ' + kc(p.a[1]) + '</div>'
				+ '<a class="uverko-btn-green" href="' + esc(p.u) + '" target="_blank" rel="sponsored nofollow noopener" data-pr-cta="' + esc(p.s) + '">'
				+ 'Přejít na ' + esc(p.n) + ' <svg class="uv-i" aria-hidden="true"><use href="#uv-sipka-vpravo"></use></svg></a></div>';
		});
		h += '</div><div class="v4-vysledky-pata">';
		var hlavni = v.sit.length ? data.s[v.sit[0]] : null;
		h += '<span class="v4-vysledky-pocet">Odpovídá vám ' + pocet(v.seznam.length) + '</span>';
		h += hlavni
			? '<a class="v4-odkaz-sipka" href="' + esc(hlavni.u) + '">Celá kategorie</a>'
			: '<a class="v4-odkaz-sipka" href="/srovnani-pujcek/">Celé srovnání</a>';
		h += '<button type="button" class="v4-pruvodce-zpet" data-znovu>Začít znovu</button></div>';
		cil.innerHTML = h;
		udalost('pruvodce_vysledek', { pocet: v.seznam.length, situace: v.sit.join(',') || 'nic', castecne: v.castecne });
	}

	function initPruvodce() {
		$$('[data-pruvodce]').forEach(function (koren) {
			var data;
			try { data = JSON.parse($('[data-pruvodce-data]', koren).textContent); } catch (e) { return; }
			var form = $('[data-pruvodce-form]', koren), dal = $('[data-dal]', koren), zpet = $('[data-zpet]', koren);
			var panely = $$('[data-krok]', koren), tecky = $$('.v4-pruvodce-tecky i', koren), text = $('[data-krok-text]', koren);
			var krok = 1;

			function hodnota(jmeno) {
				var vybrane = $$('input[name="' + jmeno + '"]:checked', form).map(function (i) { return i.value; });
				return jmeno === 'situace' ? vybrane : vybrane[0];
			}
			function muzeDal() {
				if (krok === 1) { return !!hodnota('kolik'); }
				if (krok === 2) { return !!hodnota('doba'); }
				return true;   /* situace jsou dobrovolné */
			}
			function ukaz(n, tiche) {
				krok = n;
				panely.forEach(function (p) { p.hidden = Number(p.getAttribute('data-krok')) !== n; });
				tecky.forEach(function (t, i) { t.classList.toggle('je-hotove', i < Math.min(n, 3)); });
				text.textContent = n < 4 ? 'Krok ' + n + ' ze 3' : 'Vaše výsledky';
				zpet.hidden = n === 1;
				dal.hidden = n === 4;
				dal.innerHTML = n === 3 ? 'Ukázat nabídky <svg class="uv-i" aria-hidden="true"><use href="#uv-sipka-vpravo"></use></svg>'
					: 'Pokračovat <svg class="uv-i" aria-hidden="true"><use href="#uv-sipka-vpravo"></use></svg>';
				dal.disabled = !muzeDal();
				/* Krok 1 při načtení stránky není akce návštěvníka — neposílat. */
				if (!tiche) { udalost('pruvodce_krok', { krok: n }); }
			}
			function vysledek() {
				var v = vyber(data, { kolik: hodnota('kolik'), doba: hodnota('doba'), situace: hodnota('situace') });
				vykresli($('[data-vysledky]', koren), data, v);
				ukaz(4);
				koren.scrollIntoView({ behavior: 'smooth', block: 'start' });
			}

			form.addEventListener('change', function (e) {
				var t = e.target;
				/* „Nic z toho" a konkrétní situace se vylučují. */
				if (t.name === 'situace') {
					if (t.value === 'nic' && t.checked) {
						$$('input[name="situace"]', form).forEach(function (i) { if (i !== t) { i.checked = false; } });
					} else if (t.checked) {
						var nic = $('#pr-sit-nic', form); if (nic) { nic.checked = false; }
					}
				}
				dal.disabled = !muzeDal();
				/* Kroky 1 a 2 jsou jeden klik — po krátkém potvrzení rovnou dál. */
				if ((t.name === 'kolik' && krok === 1) || (t.name === 'doba' && krok === 2)) {
					setTimeout(function () { ukaz(krok + 1); }, 220);
				}
			});
			dal.addEventListener('click', function () { if (krok < 3) { ukaz(krok + 1); } else { vysledek(); } });
			zpet.addEventListener('click', function () { ukaz(Math.max(1, krok === 4 ? 3 : krok - 1)); });
			koren.addEventListener('click', function (e) {
				if (e.target.closest('[data-znovu]')) { form.reset(); ukaz(1); }
				var cta = e.target.closest('[data-pr-cta]');
				if (cta) { udalost('pruvodce_proklik', { poskytovatel: cta.getAttribute('data-pr-cta') }); }
			});
			ukaz(1, true);
		});
	}


	/* Staré WordPress hledání /?s=… → nové /hledat/ */
	if (location.pathname === '/' && /[?&]s=/.test(location.search)) { location.replace('/hledat/?q=' + encodeURIComponent(new URLSearchParams(location.search).get('s') || '')); }

	function start() { initMenu(); initNav(); initCta(); initPruvodce(); }
	if (document.readyState !== 'loading') { start(); } else { document.addEventListener('DOMContentLoaded', start); }
})();
