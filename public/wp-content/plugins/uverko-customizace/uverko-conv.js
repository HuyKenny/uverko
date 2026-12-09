/* Úvěrko – konverze: header CTA, sticky shadow, mobilní CTA */
(function () {
  'use strict';
  function ctaHref() {
    return document.querySelector('.uverko-calc') ? '#uverko-kalkulacka' : '/srovnani-pujcek/';
  }
  /* CTA vykresluje PHP (filtr wp_nav_menu_items). Tahle funkce zůstává jen jako
     pojistka pro stránky, kde se menu nevykreslí přes wp_nav_menu — kdyby ho
     vkládala vždycky, hlavička by se po načtení překreslila a CLS by vyskočilo. */
  function injectHeaderCTA() {
    var menu = document.querySelector('.space-header-menu') || document.querySelector('.space-header-ins');
    if (menu && !menu.querySelector('.uverko-head-cta')) {
      var a = document.createElement('a');
      a.className = 'uverko-head-cta uverko-btn-green';
      a.textContent = 'Spočítat půjčku';
      a.href = ctaHref();
      menu.appendChild(a);
    }
  }
  function setMobHref() {
    var m = document.querySelector('.uverko-mobcta a');
    if (m) m.setAttribute('href', ctaHref());
  }
  function onScroll() {
    var h = document.querySelector('.space-header');
    if (h) h.classList.toggle('uverko-stuck', window.scrollY > 8);
  }
  // toplist: přečíslování viditelných + top3
  function renumberToplist() {
    var list = document.querySelector('.uverko-toplist');
    if (!list) return;
    var n = 0;
    var items = list.querySelectorAll('.uverko-tl-item');
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (it.style.display === 'none') { it.classList.remove('top3'); continue; }
      n++;
      var rank = it.querySelector('.uverko-tl-rank');
      if (rank) rank.textContent = n;
      it.classList.toggle('top3', n <= 3);
    }
  }
  function applyFilter(f) {
    document.querySelectorAll('.uverko-tl-item').forEach(function (it) {
      var typ = it.getAttribute('data-typ');
      var show = (f === 'all') || (typ === f) || (f === 'dop' && (typ === 'banka' || typ === 'splatkova'));
      it.style.display = show ? '' : 'none';
    });
    renumberToplist();
    slozZbytek();
  }

  /* Dlouhé srovnání se složí po osmém řádku. Skrývá se třídou, ne inline stylem —
     filtr záložek pracuje s it.style.display a ty dvě věci si nesmí šlapat po nohou.
     Řádky zůstávají v HTML, takže se nic neztrácí ani pro vyhledávač. */
  function slozZbytek() {
    var btn = document.querySelector('.uverko-tl-vic');
    if (!btn) { return; }
    var limit = parseInt(btn.getAttribute('data-limit'), 10) || 8;
    if (btn.dataset.rozbaleno === '1') { return; }
    var n = 0, skryto = 0;
    document.querySelectorAll('.uverko-tl-item').forEach(function (it) {
      if (it.style.display === 'none') { it.classList.remove('uverko-tl-skryty'); return; }
      n++;
      var skryj = n > limit;
      it.classList.toggle('uverko-tl-skryty', skryj);
      if (skryj) { skryto++; }
    });
    btn.hidden = skryto === 0;
    var b = btn.querySelector('b');
    if (b) { b.textContent = String(skryto); }
  }

  function initVic() {
    var btn = document.querySelector('.uverko-tl-vic');
    if (!btn) { return; }
    btn.addEventListener('click', function () {
      btn.dataset.rozbaleno = '1';
      document.querySelectorAll('.uverko-tl-skryty').forEach(function (it) {
        it.classList.remove('uverko-tl-skryty');
      });
      btn.hidden = true;
    });
  }
  function tabMatch(f, typ) {
    return (f === 'all') || (typ === f) || (f === 'dop' && (typ === 'banka' || typ === 'splatkova'));
  }
  function initTabs() {
    var tabs = document.querySelectorAll('.uverko-tl-tab');
    if (!tabs.length) return;
    var items = document.querySelectorAll('.uverko-tl-item');
    // skryj záložky, které pro tuto (kategoriovou) tabulku nemají žádné položky
    var visibleTabs = [];
    for (var i = 0; i < tabs.length; i++) {
      var f = tabs[i].getAttribute('data-f');
      var n = 0;
      for (var j = 0; j < items.length; j++) {
        if (tabMatch(f, items[j].getAttribute('data-typ'))) n++;
      }
      if (n === 0) { tabs[i].style.display = 'none'; }
      else { visibleTabs.push(tabs[i]); }
      tabs[i].addEventListener('click', function () {
        document.querySelectorAll('.uverko-tl-tab').forEach(function (t) { t.classList.remove('active'); });
        this.classList.add('active');
        applyFilter(this.getAttribute('data-f'));
      });
    }
    // pokud zůstala jediná smysluplná záložka, schovej celý pruh
    if (visibleTabs.length <= 1) {
      var bar = document.querySelector('.uverko-tl-tabs');
      if (bar) bar.style.display = 'none';
    }
    // aktivní = první viditelná, pokud původní "dop" nemá položky
    var active = document.querySelector('.uverko-tl-tab.active');
    if (active && active.style.display === 'none') {
      active.classList.remove('active');
      if (visibleTabs.length) { visibleTabs[0].classList.add('active'); active = visibleTabs[0]; }
    }
    applyFilter(active ? active.getAttribute('data-f') : 'all');
  }

  function fixSearchPlaceholder() {
    document.querySelectorAll('input[name="s"]').forEach(function (i) {
      if ((i.getAttribute('placeholder') || '').toLowerCase().indexOf('keyword') !== -1) i.setAttribute('placeholder', 'Zadejte hledaný výraz…');
    });
  }
  function boot() { injectHeaderCTA(); setMobHref(); onScroll(); initVic(); initTabs(); fixSearchPlaceholder(); }
  window.addEventListener('scroll', onScroll, { passive: true });
  if (document.readyState !== 'loading') boot();
  else document.addEventListener('DOMContentLoaded', boot);
})();
