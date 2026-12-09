(function () {
	// Klíče bez ohledu na velikost písmen: Pretty Link „KB" vede na uverko.cz/kb a prokliky na Komerční
	// banku se do 18. 10. 2026 vůbec neměřily (mapa měla „KB", adresa „kb").
	var mapa = {}, zdroj = {"acema-cz":["Acema","espoluprace"],"airbank-cz":["Airbank","espoluprace"],"avafin-cz":["AvaFin","primy"],"axa-cz":["AXA Assistance","cj"],"bankerat-cz":["Bankerat","vlastni"],"birne-com":["Birne","ehub"],"coolcredit-cz":["Coolcredit","espoluprace"],"creditea-cz":["Creditea","primy"],"creditgo-cz":["Creditgo","espoluprace"],"crediton-cz":["CreditOn","primy"],"creditportal-cz":["Creditportal","primy"],"csas-cz":["\u010cesk\u00e1 spo\u0159itelna","primy"],"csob-cz":["\u010cSOB","primy"],"csob-pojisteni":["\u010cSOB Poji\u0161\u0165ovna","ehub"],"epojisteni-cz":["ePoji\u0161t\u011bn\u00ed","espoluprace"],"ervpojistovna-cz":["ERV \/ Ergo","cj"],"expresscash-cz":["Expresscash","espoluprace"],"ferratum-credit":["Ferratum","espoluprace"],"flexifin-cz":["Flexifin","espoluprace"],"generaliceska-cz":["Generali \u010cesk\u00e1","cj"],"home-credit-cz":["Home Credit","espoluprace"],"kamali-cz":["Kamali","primy"],"KB":["Kb","primy"],"kb-zadost":["Komer\u010dn\u00ed banka","primy"],"klik-cz":["Klik.cz","cj"],"konsolidace-home-credit":["Home Credit konsolidace","espoluprace"],"mbank-cz":["mBank","ehub"],"moneta-cz":["Moneta","primy"],"movinero-cz":["Movinero","espoluprace"],"mutumutu-cz":["Mutumutu","ehub"],"openfactor-cz":["Openfactor","espoluprace"],"petexpert-cz":["PetExpert","ehub"],"pojistenapujcka-cz":["Profi Credit","primy"],"pojisteni-cz":["Pojisteni.cz","vlastni"],"portu":["Portu","ehub"],"provident-cz":["Provident","espoluprace"],"pujcimevsem-cz":["Puj\u010d\u00edmeV\u0161em","primy"],"pujcka-plus-cz":["Pujcka Plus","espoluprace"],"raiffeisenbank-cz":["Raiffeisenbank Pujcka","ehub"],"razdvapujcka-cz":["Razdva","espoluprace"],"rixo-cz":["Rixo","vlastni"],"srovnejto-cz":["Srovnejto","espoluprace"],"skip-pay-cz":["Skip Pay","primy"],"soscredit-cz":["Soscredit","espoluprace"],"top-pojisteni-cz":["Top-pojisteni","primy"],"twisto-cz":["Twisto","ehub"],"via-sms-cz":["ViaSMS","espoluprace"],"vistacredit-cz":["Vistacredit","espoluprace"],"xtb":["XTB","vlastni"],"zaplo-cz":["Zaplo","espoluprace"],"zaplo-na-splatky-cz":["Zaplo na spl\u00e1tky","espoluprace"],"zonky-cz":["Zonky","espoluprace"],"hypospace-cz":["HypoSpace","ehub"],"hyponamiru-cz":["Hyponamiru","ehub"],"fermakleri-cz":["FerMakleri","ehub"],"csobpojistovna-cz":["CSOB Pojistovna","ehub"],"patria-cz":["Patria","ehub"],"bondster-cz":["BONDSTER","ehub"],"conseq-cz":["Conseq","ehub"],"rondainvest-cz":["Rondainvest","ehub"],"rb-kreditni-karta":["Raiffeisenbank kreditni karta","ehub"],"rb-bezny-ucet":["Raiffeisenbank bezny ucet","ehub"],"rb-podnikatelsky-ucet":["Raiffeisenbank podnikatelsky ucet","ehub"],"rb-chytry-ucet":["Raiffeisenbank Chytry ucet","ehub"],"rb-chytry-ucet-tab":["Raiffeisenbank Chytry ucet","ehub"],"homecredit-konsolidace":["Home Credit konsolidace","espoluprace"],"roier-cz":["Roier","ehub"],"portugallery-cz":["PortuGallery","ehub"],"fondee-cz":["Direct Fondee","ehub"],"etoro":["eToro","ehub"],"zadost-o-pujcku-form":["Multipujcka","espoluprace"],"cestovni-pojisteni-form":["ePojisteni cestovni","espoluprace"],"havarijni-pojisteni-form":["ePojisteni havarijni","espoluprace"],"povinne-ruceni-form":["ePojisteni povinne","espoluprace"],"driveto-cz":["Driveto","ehub"],"flowpay-cz":["Flowpay","ehub"],"cebia-cz":["Cebia","ehub"],"rb-pujcka":["Raiffeisenbank Pujcka","ehub"],"fingood-cz":["Fingood","cj"],"kalkulator-pujcky":["Kalkulator.cz pujcky","cj"],"kalkulator-pojisteni-auta":["Kalkulator.cz pojisteni auta","cj"]};
	Object.keys(zdroj).forEach(function (k) { mapa[k.toLowerCase()] = zdroj[k]; });
	var host = window.location.hostname.replace(/^www\./, '');
	document.addEventListener('click', function (e) {
		var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
		if (!a) { return; }
		var u;
		try { u = new URL(a.href, window.location.origin); } catch (err) { return; }
		if (u.hostname.replace(/^www\./, '') !== host) { return; }
		var slug = u.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
		if (!Object.prototype.hasOwnProperty.call(mapa, slug)) { return; }
		if (typeof window.gtag !== 'function') { return; }
		// Odkud na stránce proklik přišel a z kolikáté pozice (18. 10. 2026) — podklad pro další úpravy
		// rozvržení: které bloky prodávají a jestli lidé klikají jen na první nabídku.
		var mista = [['.v5-alternativy', 'alternativy'], ['.v4-lepive-cta,.v5-lepive-nabidka', 'lepive'], ['.v4-verdikt', 'recenze'],
			['.v4-vysledky', 'pruvodce'], ['.uverko-calc', 'kalkulacka'], ['.v4-bok', 'bok'], ['.v5-co-dal', 'clanek-box'],
			['.uverko-tl-item', 'toplist'], ['.uverko-unit,.v4-dalsi,.uverko-acctab', 'jine-produkty']];
		var misto = a.getAttribute('data-misto') || 'obsah';
		if (!a.getAttribute('data-misto')) {
			for (var i = 0; i < mista.length; i++) { if (a.closest(mista[i][0])) { misto = mista[i][1]; break; } }
		}
		var pozice = parseInt(a.getAttribute('data-pozice') || '0', 10);
		if (!pozice) {
			var karta = a.closest('.uverko-offer,.v4-vysledek,.v4-bok li,.v5-mini-nabidka');
			if (karta && karta.parentElement) { pozice = Array.prototype.indexOf.call(karta.parentElement.children, karta) + 1; }
		}
		window.gtag('event', 'affiliate_click', {
			link_slug: slug,
			link_partner: mapa[slug][0],
			link_network: mapa[slug][1],
			link_misto: misto,
			link_pozice: pozice || 0,
			page_path: window.location.pathname,
			page_title: document.title,
			transport_type: 'beacon'
		});
	}, true);
})();