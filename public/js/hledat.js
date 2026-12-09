/* Úvěrko — hledání přes Pagefind (statický index, žádný server). */
(function () {
	'use strict';
	var form = document.querySelector('[data-find]');
	var input = document.getElementById('find-q');
	var status = document.querySelector('[data-find-status]');
	var list = document.querySelector('[data-find-results]');
	var pf;
	function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
	function hledej(q) {
		q = (q || '').trim();
		list.innerHTML = '';
		if (!q) { status.textContent = ''; return; }
		status.textContent = 'Hledám…';
		(pf ? Promise.resolve(pf) : import('/_pagefind/pagefind.js').then(function (m) { pf = m; return m; }))
			.then(function (m) { return m.search(q); })
			.then(function (r) { return Promise.all(r.results.slice(0, 20).map(function (x) { return x.data(); })); })
			.then(function (rows) {
				status.textContent = rows.length ? 'Nalezeno: ' + rows.length + (rows.length === 20 ? '+' : '') : 'Nic jsme nenašli. Zkuste jiné slovo, třeba „RPSN“ nebo jméno poskytovatele.';
				list.innerHTML = rows.map(function (d) {
					return '<li><a href="' + esc(d.url) + '">' + esc(d.meta.title || d.url) + '</a><p>' + d.excerpt + '</p></li>';
				}).join('');
				if (typeof window.gtag === 'function') { window.gtag('event', 'search', { search_term: q, vysledky: rows.length }); }
			})
			.catch(function () { status.textContent = 'Hledání se nepovedlo načíst. Zkuste to prosím znovu.'; });
	}
	var q = new URLSearchParams(location.search).get('q') || new URLSearchParams(location.search).get('s') || '';
	input.value = q;
	hledej(q);
	form.addEventListener('submit', function (e) {
		e.preventDefault();
		var v = input.value;
		history.replaceState(null, '', '/hledat/?q=' + encodeURIComponent(v));
		hledej(v);
	});
})();
