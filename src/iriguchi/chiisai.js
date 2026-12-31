/* 長いカードを題だけにして並べ、押したら開く（見た目は、スマホ＝chiisai.css・PC＝pc.css） */
(function(){
var sp=matchMedia('(max-width:719px)').matches;
/* ニュース：日付と「外部」を分ける（スマホは日付だけ）。研究会：スマホは閉じて1行ずつ */
[].forEach.call(document.querySelectorAll('#news .hyo .d'),function(d){var p=d.textContent.split(/\s*・/);if(p.length<2)return;d.textContent=p[0];var s=document.createElement('span');s.className='cs-soto';s.textContent=' ・'+p[1];d.appendChild(s)});
[].forEach.call(document.querySelectorAll('.hyo--ken .ken'),function(k){var t=k.querySelector('.t'),n=k.dataset.mi;if(t&&n)[].forEach.call(t.childNodes,function(c){if(c.nodeType===3&&c.textContent.trim())c.textContent=n});if(location.hash!=='#'+k.id)k.open=false});
[].forEach.call(document.querySelectorAll('.okuru-yomi--sub'),function(p){if(!/サイト|リンク|名前|10字/.test(p.textContent))p.classList.add('cs-nashi')});
var K=[].slice.call(document.querySelectorAll('#news .gyo--sh,.okuru-g:has(>.okuru-l .okuru-nin),.bantana>.bfuda,.kotoba-ran>.kotoba,#manabu #goods-f,.gtl>.gt,.komari-fuda,.monka-l>.monka-k,.manabu-box'));if(!K.length)return;
function ake(k,a){k.classList.toggle('cs-ake',a);k.querySelector('.cs-o').setAttribute('aria-expanded',a);var d=k.matches('.manabu-box')&&k.querySelector(':scope>details.hiraku');if(d&&a)d.open=true}
K.forEach(function(k,i){var h=k.matches('.okuru-g')?k.querySelector('.okuru-l'):k.querySelector('.sh-na,.bfuda-h,.kotoba-go,.okuru-midashi,.gt-na,.komari-dai,.monka-h,.manabu-h')||k.querySelector('.komari-hon'),b=document.createElement('button');if(!h)return;h.id=h.id||'cs-h'+i;h.classList.add('cs-h');var n=k.matches('.komari-fuda')&&k.querySelector('.kotae-kazu');if(n){n=n.cloneNode(true);n.className='cs-n';k.insertBefore(n,k.firstChild)}b.type='button';b.className='cs-o';b.setAttribute('aria-labelledby',h.id);b.setAttribute('aria-expanded','false');b.onclick=function(){ake(k,!k.classList.contains('cs-ake'))};k.insertBefore(b,k.firstChild);k.classList.add('cs-k')});
/* PC：お悩み・特活とは の題を2列にならべる入れもの */
[].forEach.call(document.querySelectorAll('.komari-fuda.cs-k,.manabu-box.cs-k'),function(k){k.parentNode.classList.add('pc-2')});
/* PC：実践と研究会の地図は、押したら開く */
if(!sp)[].forEach.call(document.querySelectorAll('#sagasu details,#kaichizu details,details#kaichizu'),function(d){d.open=false});
/* 行き先が閉じたカードのときは、開いてから見せる */
function saki(id){try{id=decodeURIComponent(id)}catch(e){}var e=id&&document.getElementById(id),k=e&&e.closest('.cs-k');if(k)ake(k,true);return k}
saki(location.hash.slice(1));
addEventListener('hashchange',function(){var k=saki(location.hash.slice(1));if(k)k.scrollIntoView({block:'start'})});
document.addEventListener('click',function(ev){var a=ev.target.closest&&ev.target.closest('a[href^="#"]');if(a)saki(a.getAttribute('href').slice(1))},true);
})();
