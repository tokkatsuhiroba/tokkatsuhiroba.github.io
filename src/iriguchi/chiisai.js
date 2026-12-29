/* スマホでは、長いカードを題だけにして並べ、押したら開く（見た目は chiisai.css。PC では何も変わらない） */
(function(){
var K=[].slice.call(document.querySelectorAll('.bantana>.bfuda,.kotoba-ran>.kotoba,#manabu #goods-f,.gtl>.gt,.komari-fuda,.monka-l>.monka-k,.manabu-box'));if(!K.length)return;
function ake(k,a){k.classList.toggle('cs-ake',a);k.querySelector('.cs-o').setAttribute('aria-expanded',a);var d=k.matches('.manabu-box')&&k.querySelector(':scope>details.hiraku');if(d&&a)d.open=true}
K.forEach(function(k,i){var h=k.querySelector('.bfuda-h,.kotoba-go,.okuru-midashi,.gt-na,.komari-dai,.monka-h,.manabu-h')||k.querySelector('.komari-hon'),b=document.createElement('button');if(!h)return;h.id=h.id||'cs-h'+i;h.classList.add('cs-h');var n=k.matches('.komari-fuda')&&k.querySelector('.kotae-kazu');if(n){n=n.cloneNode(true);n.className='cs-n';k.insertBefore(n,k.firstChild)}b.type='button';b.className='cs-o';b.setAttribute('aria-labelledby',h.id);b.setAttribute('aria-expanded','false');b.onclick=function(){ake(k,!k.classList.contains('cs-ake'))};k.insertBefore(b,k.firstChild);k.classList.add('cs-k')});
/* 行き先が閉じたカードのときは、開いてから見せる */
function saki(id){try{id=decodeURIComponent(id)}catch(e){}var e=id&&document.getElementById(id),k=e&&e.closest('.cs-k');if(k)ake(k,true);return k}
saki(location.hash.slice(1));
addEventListener('hashchange',function(){var k=saki(location.hash.slice(1));if(k)k.scrollIntoView({block:'start'})});
document.addEventListener('click',function(ev){var a=ev.target.closest&&ev.target.closest('a[href^="#"]');if(a)saki(a.getAttribute('href').slice(1))},true);
})();
