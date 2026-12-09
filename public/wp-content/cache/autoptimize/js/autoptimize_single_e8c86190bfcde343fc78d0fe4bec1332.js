/*!
 * Úvěrko v4 — chování šablon. Bez jQuery, bez knihoven.
 * Menu, hledání, spodní lišta, lepivé CTA recenze a průvodce výběrem půjčky.
 */
(function(){'use strict';var $=function(s,r){return(r||document).querySelector(s);};var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s));};function udalost(jmeno,data){if(typeof window.gtag==='function'){window.gtag('event',jmeno,data||{});}}
function prepni(panel,otevrit,spoustec){if(!panel){return;}
panel.classList.toggle('je-otevrene',otevrit);panel.setAttribute('aria-hidden',otevrit?'false':'true');document.documentElement.classList.toggle('uv4-zamknuto',otevrit);if(spoustec){spoustec.setAttribute('aria-expanded',otevrit?'true':'false');}
if(otevrit){var pole=panel.querySelector('input,a,button,summary');if(pole){setTimeout(function(){pole.focus();},60);}}}
function initMenu(){var menu=$('[data-menu]'),hledani=$('[data-hledani]');$$('[data-otevri-menu]').forEach(function(b){b.addEventListener('click',function(){var cil=b.getAttribute('data-menu-cil'),sekce=cil&&menu&&menu.querySelector('[data-menu-sekce="'+cil+'"]');if(sekce){sekce.open=true;}
prepni(menu,true,b);if(sekce){setTimeout(function(){sekce.scrollIntoView({block:'start'});},80);}});});$$('[data-zavri-menu]').forEach(function(b){b.addEventListener('click',function(){prepni(menu,false);});});$$('[data-otevri-hledani]').forEach(function(b){b.addEventListener('click',function(){prepni(hledani,true,b);});});if(menu){menu.addEventListener('click',function(e){if(e.target===menu){prepni(menu,false);}});}
if(hledani){hledani.addEventListener('click',function(e){if(e.target===hledani){prepni(hledani,false);}});}
document.addEventListener('keydown',function(e){if(e.key==='Escape'){prepni(menu,false);prepni(hledani,false);}});}
function initNav(){var polozky=$$('.v5-nav-polozka');function zavri(krome){polozky.forEach(function(p){if(p!==krome){p.classList.remove('je-otevrene');var t=p.querySelector('button');if(t){t.setAttribute('aria-expanded','false');}}});}
polozky.forEach(function(p){var t=p.querySelector('button.v5-nav-tlacitko');if(!t){return;}
t.addEventListener('click',function(){var otevrit=!p.classList.contains('je-otevrene');zavri(p);p.classList.toggle('je-otevrene',otevrit);t.setAttribute('aria-expanded',otevrit?'true':'false');});});document.addEventListener('click',function(e){if(!e.target.closest('.v5-nav')){zavri(null);}});document.addEventListener('keydown',function(e){if(e.key==='Escape'){zavri(null);}});if(window.matchMedia('(min-width: 900px)').matches){$$('.v5-paticka-sloupec').forEach(function(d){d.open=true;});}
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('[data-situace]');if(!a){return;}
var misto=a.closest('.v5-nav')?'menu':(a.closest('.v4-menu')?'menu-mobil':(a.closest('.v4-situace')?'dlazdice':'jinde'));udalost('navigace_situace',{situace:a.getAttribute('data-situace'),misto:misto});},true);}
function initLepivaNabidka(){var pruh=$('[data-lepiva-nabidka]'),seznam=$('.uverko-toplist');if(!pruh||!seznam||!('IntersectionObserver'in window)){return;}
pruh.hidden=false;document.body.classList.add('uv4-lepive-cta');new IntersectionObserver(function(z){pruh.classList.toggle('je-videt',!z[0].isIntersecting&&z[0].boundingClientRect.top<0);}).observe(seznam);document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('[data-zachranna]')){udalost('zachranna_sit',{odkud:location.pathname});}},true);}
function initLepiveCta(){var cta=$('[data-lepive-cta]'),karta=$('[data-verdikt]');if(!cta||!karta||!('IntersectionObserver'in window)){return;}
document.body.classList.add('uv4-lepive-cta');new IntersectionObserver(function(z){cta.classList.toggle('je-videt',!z[0].isIntersecting&&z[0].boundingClientRect.top<0);}).observe(karta);}
function rpsnText(r){return r===null?'ověřujeme':r.toLocaleString('cs-CZ',{maximumFractionDigits:2})+' %';}
function kc(n){return n.toLocaleString('cs-CZ')+' Kč';}
function prunik(a,b){return a[0]<=b[1]&&b[0]<=a[1];}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function pocet(n){return n+' '+(n===1?'poskytovatel':(n>=2&&n<=4?'poskytovatelé':'poskytovatelů'));}
function vyber(data,volby){var a=volby.kolik.split('-').map(Number),t=volby.doba.split('-').map(Number);var sit=volby.situace.filter(function(s){return s!=='nic'&&data.s[s];});var zaklad=data.p.filter(function(p){return prunik(p.a,a)&&prunik(p.t,t);});var splnuje=function(p,s){return data.s[s].t.some(function(id){return p.c.indexOf(id)!==-1;});};var vse=sit.length?zaklad.filter(function(p){return sit.every(function(s){return splnuje(p,s);});}):zaklad;var castecne=false;if(!vse.length&&sit.length){vse=zaklad.filter(function(p){return sit.some(function(s){return splnuje(p,s);});});castecne=vse.length>0;}
vse.sort(function(x,y){var rx=x.r===null?Infinity:x.r,ry=y.r===null?Infinity:y.r;return rx-ry||x.n.localeCompare(y.n,'cs');});var mimo=sit.length?data.p.filter(function(p){return splnuje(p,sit[0]);}).length:0;return{seznam:vse,sit:sit,castecne:castecne,mimo:mimo};}
function vykresli(cil,data,v){var h='';var dluhy=v.sit.indexOf('exekuce')!==-1||v.sit.indexOf('insolvence')!==-1;if(dluhy){h+='<div class="v4-pruvodce-varovani"><svg class="uv-i" aria-hidden="true"><use href="#uv-varovani"></use></svg><div>'
+'<b>Než si půjčíte:</b> v exekuci nebo insolvenci další půjčka situaci většinou zhorší. '
+'Zdarma vám poradí <a href="https://www.mpsv.cz/web/cz/-/dluhove-poradenstvi" target="_blank" rel="noopener">dluhová poradna MPSV</a>, '
+'a <a href="/nezabavitelna-castka/">kolik vám musí zůstat</a> si spočítáte u nás.</div></div>';}
if(!v.seznam.length){var sit0=v.sit.length?data.s[v.sit[0]]:null;h+='<div class="v4-nic"><p><b>Na tuhle kombinaci jsme nikoho nenašli.</b></p>'
+(sit0&&v.mimo?'<p>Pro vaši situaci '+(v.mimo>=2&&v.mimo<=4?'půjčují ':'půjčuje ')+pocet(v.mimo)+', jen s jinou částkou nebo dobou splácení. '
+'<a href="'+esc(sit0.u)+'">Projít je</a> nebo zkuste jinou částku či dobu.</p>':'<p>Zkuste jinou částku nebo dobu, nebo projděte celé <a href="/srovnani-pujcek/">srovnání půjček</a>.</p>')
+'<p><a class="v4-btn v4-btn--les" href="/zadost-o-pujcku/" data-zachranna>Poslat jednu žádost víc poskytovatelům</a></p>'
+'</div>';cil.innerHTML=h;return;}
if(v.castecne){h+='<p class="v4-pruvodce-pozn" style="margin:0 0 12px">Všechno najednou nesplňuje nikdo — tihle splňují aspoň část.</p>';}
var top=v.seznam.slice(0,3);if(top[0].r!==null&&top[0].r>=100){h+='<div class="v4-pruvodce-varovani"><svg class="uv-i" aria-hidden="true"><use href="#uv-varovani"></use></svg><div>'
+'<b>RPSN ve stovkách procent.</b> Krátkodobé půjčky jsou nejdražší, co na trhu je — vyplatí se jen při splacení přesně v termínu.</div></div>';}
h+='<div class="v4-vysledky">';top.forEach(function(p,i){h+='<div class="v4-vysledek'+(i===0&&p.r!==null?' je-prvni':'')+'">'
+'<div class="v4-vysledek-logo"><img src="'+esc(p.l)+'" alt="'+esc(p.n)+'" width="160" height="64" loading="lazy"></div>'
+'<div class="v4-vysledek-jmeno">'+esc(p.n)+'</div>'
+'<div class="v4-vysledek-cisla">RPSN <b>'+rpsnText(p.r)+'</b>'+(p.o?' · ověřeno '+esc(p.o):'')
+' · až '+kc(p.a[1])+'</div>'
+'<a class="uverko-btn-green" href="'+esc(p.u)+'" target="_blank" rel="sponsored nofollow noopener" data-pr-cta="'+esc(p.s)+'">'
+'Přejít na '+esc(p.n)+' <svg class="uv-i" aria-hidden="true"><use href="#uv-sipka-vpravo"></use></svg></a></div>';});h+='</div><div class="v4-vysledky-pata">';var hlavni=v.sit.length?data.s[v.sit[0]]:null;h+='<span class="v4-vysledky-pocet">Odpovídá vám '+pocet(v.seznam.length)+'</span>';h+=hlavni?'<a class="v4-odkaz-sipka" href="'+esc(hlavni.u)+'">Celá kategorie</a>':'<a class="v4-odkaz-sipka" href="/srovnani-pujcek/">Celé srovnání</a>';h+='<button type="button" class="v4-pruvodce-zpet" data-znovu>Začít znovu</button></div>';cil.innerHTML=h;udalost('pruvodce_vysledek',{pocet:v.seznam.length,situace:v.sit.join(',')||'nic',castecne:v.castecne});}
function initPruvodce(){$$('[data-pruvodce]').forEach(function(koren){var data;try{data=JSON.parse($('[data-pruvodce-data]',koren).textContent);}catch(e){return;}
var form=$('[data-pruvodce-form]',koren),dal=$('[data-dal]',koren),zpet=$('[data-zpet]',koren);var panely=$$('[data-krok]',koren),tecky=$$('.v4-pruvodce-tecky i',koren),text=$('[data-krok-text]',koren);var krok=1;function hodnota(jmeno){var vybrane=$$('input[name="'+jmeno+'"]:checked',form).map(function(i){return i.value;});return jmeno==='situace'?vybrane:vybrane[0];}
function muzeDal(){if(krok===1){return!!hodnota('kolik');}
if(krok===2){return!!hodnota('doba');}
return true;}
function ukaz(n,tiche){krok=n;panely.forEach(function(p){p.hidden=Number(p.getAttribute('data-krok'))!==n;});tecky.forEach(function(t,i){t.classList.toggle('je-hotove',i<Math.min(n,3));});text.textContent=n<4?'Krok '+n+' ze 3':'Vaše výsledky';zpet.hidden=n===1;dal.hidden=n===4;dal.innerHTML=n===3?'Ukázat nabídky <svg class="uv-i" aria-hidden="true"><use href="#uv-sipka-vpravo"></use></svg>':'Pokračovat <svg class="uv-i" aria-hidden="true"><use href="#uv-sipka-vpravo"></use></svg>';dal.disabled=!muzeDal();if(!tiche){udalost('pruvodce_krok',{krok:n});}}
function vysledek(){var v=vyber(data,{kolik:hodnota('kolik'),doba:hodnota('doba'),situace:hodnota('situace')});vykresli($('[data-vysledky]',koren),data,v);ukaz(4);koren.scrollIntoView({behavior:'smooth',block:'start'});}
form.addEventListener('change',function(e){var t=e.target;if(t.name==='situace'){if(t.value==='nic'&&t.checked){$$('input[name="situace"]',form).forEach(function(i){if(i!==t){i.checked=false;}});}else if(t.checked){var nic=$('#pr-sit-nic',form);if(nic){nic.checked=false;}}}
dal.disabled=!muzeDal();if((t.name==='kolik'&&krok===1)||(t.name==='doba'&&krok===2)){setTimeout(function(){ukaz(krok+1);},220);}});dal.addEventListener('click',function(){if(krok<3){ukaz(krok+1);}else{vysledek();}});zpet.addEventListener('click',function(){ukaz(Math.max(1,krok===4?3:krok-1));});koren.addEventListener('click',function(e){if(e.target.closest('[data-znovu]')){form.reset();ukaz(1);}
var cta=e.target.closest('[data-pr-cta]');if(cta){udalost('pruvodce_proklik',{poskytovatel:cta.getAttribute('data-pr-cta')});}});ukaz(1,true);});}
function initSpodni(){var odkaz=$('[data-spodni-pruvodce]');if(odkaz&&$('#pruvodce')){odkaz.setAttribute('href','#pruvodce');}}
function start(){initMenu();initNav();initLepivaNabidka();initLepiveCta();initPruvodce();initSpodni();}
if(document.readyState!=='loading'){start();}else{document.addEventListener('DOMContentLoaded',start);}})();