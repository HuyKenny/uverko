
(function () {
	'use strict';
	var KLIC = 'uverko-souhlas', VER = 1, ID = 'G-SB9EQRWR75';
	var PLATNOST = 183 * 24 * 3600 * 1000; // 6 měsíců
	var lista = document.getElementById('uv-souhlas');
	var nacteno = false;

	function precti() {
		try {
			var d = JSON.parse(localStorage.getItem(KLIC) || 'null');
			if (d && d.v === VER && d.t && Date.now() - d.t < PLATNOST) { return d; }
		} catch (e) { return 'nelze'; }
		return null;
	}
	function zapis(stat) {
		try { localStorage.setItem(KLIC, JSON.stringify({ v: VER, stat: stat ? 1 : 0, t: Date.now() })); } catch (e) {}
	}
	function smazGa() {
		var host = location.hostname.replace(/^www\./, '');
		document.cookie.split(';').forEach(function (c) {
			var j = c.split('=')[0].trim();
			if (j === '_ga' || j.indexOf('_ga_') === 0 || j === '_gid' || j.indexOf('_gat') === 0) {
				['', '; domain=' + host, '; domain=.' + host, '; domain=www.' + host].forEach(function (d) {
					document.cookie = j + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + d;
				});
			}
		});
	}
	function nactiGa() {
		if (nacteno) { return; }
		nacteno = true;
		window['ga-disable-' + ID] = false;
		window.dataLayer = window.dataLayer || [];
		window.gtag = function () { window.dataLayer.push(arguments); };
		window.gtag('js', new Date());
		window.gtag('config', ID);
		var s = document.createElement('script');
		s.async = true;
		s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ID);
		document.head.appendChild(s);
	}
	function vypniGa() {
		window['ga-disable-' + ID] = true;
		smazGa();
	}
	function pouzij(stat) {
		if (stat) { nactiGa(); } else { vypniGa(); }
	}
	function skryj() { if (lista) { lista.hidden = true; } }
	function ukaz(rozbalene) {
		if (!lista) { return; }
		var d = precti();
		lista.querySelector('#uv-souhlas-stat').checked = !!(d && d.stat);
		lista.querySelector('.uv-souhlas-nastaveni').hidden = !rozbalene;
		lista.querySelector('[data-souhlas=ulozit]').hidden = !rozbalene;
		lista.querySelector('[data-souhlas=nastaveni]').hidden = !!rozbalene;
		lista.hidden = false;
	}
	function rozhodni(stat) {
		zapis(stat);
		pouzij(stat);
		skryj();
	}

	var drive = precti();
	if (drive && drive !== 'nelze') {
		pouzij(!!drive.stat);
	} else if (!drive && lista) {
		// Nerozhodnuto: ukázat po vykreslení, ať lišta nesoutěží o LCP s obsahem.
		var ukazLiliu = function () { ukaz(false); };
		if ('requestIdleCallback' in window) { requestIdleCallback(ukazLiliu, { timeout: 1500 }); } else { setTimeout(ukazLiliu, 800); }
	}
	// 'nelze' (soukromé okno, zakázané úložiště): nic se neměří a lišta se nepřipomíná.

	document.addEventListener('click', function (e) {
		var t = e.target.closest ? e.target.closest('[data-souhlas],[data-uv-souhlas-otevri]') : null;
		if (!t) { return; }
		if (t.hasAttribute('data-uv-souhlas-otevri')) { ukaz(true); return; }
		var a = t.getAttribute('data-souhlas');
		if (a === 'ano') { rozhodni(true); }
		else if (a === 'ne') { rozhodni(false); }
		else if (a === 'nastaveni') { ukaz(true); }
		else if (a === 'ulozit') { rozhodni(lista.querySelector('#uv-souhlas-stat').checked); }
	});
	if (lista) {
		lista.addEventListener('keydown', function (e) { if (e.key === 'Escape') { rozhodni(false); } });
	}
}());
