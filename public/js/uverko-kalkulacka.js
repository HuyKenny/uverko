/* Úvěrko – vlastní kalkulačka půjček (vanilla JS) */
(function () {
  'use strict';

  function czk(n) {
    return Math.round(n).toLocaleString('cs-CZ').replace(/ /g, ' ') + ' Kč';
  }
  function monthsLabel(m) {
    return m + ' ' + (m === 1 ? 'měsíc' : (m >= 2 && m <= 4 ? 'měsíce' : 'měsíců'));
  }
  // anuitní měsíční splátka; rpsn v % p.a.
  // Neověřené RPSN (null) = splátku nepočítáme. Dřív z něj vyšla nula úroku, tedy
  // 200 000 / 60 = 3 333 Kč, a poskytovatel bez ověřené sazby se řadil jako nejlevnější.
  function payment(amount, months, rpsn) {
    if (rpsn === null || rpsn === undefined || rpsn === '') return null;
    var r = (rpsn / 100) / 12;
    if (r <= 0) return amount / months;
    return amount * r / (1 - Math.pow(1 + r, -months));
  }

  function offerCard(p, amount, months) {
    var pay = payment(amount, months, p.rpsn);
    var logo = p.logo
      ? '<img src="' + p.logo + '" alt="' + p.name + '" loading="lazy">'
      : '<span class="uverko-offer-logo-txt">' + p.name + '</span>';
    var badge = p.typ === 'banka' ? '<span class="uverko-offer-badge bank">Banka</span>' : '';
    var card = document.createElement('a');
    card.className = 'uverko-offer';
    card.href = p.url || '#';
    card.target = '_blank';
    card.rel = 'sponsored nofollow noopener';
    card.setAttribute('role', 'listitem');
    card.innerHTML =
      '<div class="uverko-offer-logo">' + logo + badge + '</div>' +
      '<div class="uverko-offer-mid">' +
        '<div class="uverko-offer-name">' + p.name + '</div>' +
        '<div class="uverko-offer-tag">' + (p.tag || '') + '</div>' +
      '</div>' +
      '<div class="uverko-offer-num uverko-offer-rpsn">' +
        '<span class="uverko-offer-num-lbl">RPSN od</span>' +
        '<strong>' + (pay === null ? 'ověřujeme' : String(p.rpsn).replace('.', ',') + ' %') + '</strong>' +
      '</div>' +
      '<div class="uverko-offer-num uverko-offer-pay">' +
        '<span class="uverko-offer-num-lbl">Splátka od</span>' +
        '<strong>' + (pay === null ? '—' : czk(pay)) + '</strong>' +
      '</div>' +
      '<div class="uverko-offer-cta"><span class="uverko-btn-green">Mám zájem</span></div>';
    card._pay = pay;
    card._np = (p.partner === false) ? 1 : 0; // nepartner = dole
    return card;
  }

  function initCalc(root) {
    var data = (window.UVERKO_DATA || []).filter(function (p) { return p.calc !== false; });
    var amountEl = root.querySelector('.uv-amount');
    var termEl = root.querySelector('.uv-term');
    var amountOut = root.querySelector('.uv-amount-out');
    var termOut = root.querySelector('.uv-term-out');
    var bestEl = root.querySelector('.uv-best');
    var countEl = root.querySelector('.uv-count');
    var results = root.querySelector('.uverko-calc-results');
    var limit = parseInt(root.getAttribute('data-limit'), 10) || 6;

    function fillTrack(el) {
      var min = +el.min, max = +el.max, val = +el.value;
      var pct = ((val - min) / (max - min)) * 100;
      el.style.setProperty('--uv-fill', pct + '%');
    }

    function render() {
      var amount = +amountEl.value;
      var months = +termEl.value;
      amountOut.textContent = czk(amount);
      termOut.textContent = monthsLabel(months);
      fillTrack(amountEl); fillTrack(termEl);

      var matches = data.filter(function (p) {
        return amount >= p.minA && amount <= p.maxA && months >= p.minT && months <= p.maxT;
      });
      var cards = matches.map(function (p) { return offerCard(p, amount, months); });
      // Neověřené RPSN vždy až za všemi ověřenými, pak nepartneři, pak podle splátky.
      var bezSazby = function (c) { return c._pay === null ? 1 : 0; };
      cards.sort(function (a, b) { return (bezSazby(a) - bezSazby(b)) || (a._np - b._np) || ((a._pay || 0) - (b._pay || 0)); });

      results.innerHTML = '';
      if (!cards.length) {
        bestEl.textContent = '—';
        countEl.textContent = 'Pro tuto kombinaci nemáme nabídku. Zkuste upravit částku nebo dobu.';
        return;
      }
      var nejlevnejsi = cards.filter(function (c) { return c._pay !== null; })[0];
      bestEl.textContent = nejlevnejsi ? czk(nejlevnejsi._pay) + ' / měs.' : '—';
      countEl.textContent = 'Našli jsme ' + matches.length + ' ' +
        (matches.length === 1 ? 'pasující nabídku' : (matches.length <= 4 ? 'pasující nabídky' : 'pasujících nabídek'));
      cards.slice(0, limit).forEach(function (c) { results.appendChild(c); });
    }

    amountEl.addEventListener('input', render);
    termEl.addEventListener('input', render);
    render();
  }

  function boot() {
    var nodes = document.querySelectorAll('.uverko-calc');
    for (var i = 0; i < nodes.length; i++) initCalc(nodes[i]);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else { boot(); }
})();
