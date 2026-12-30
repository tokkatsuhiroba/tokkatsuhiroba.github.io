(function(){
var D=__DATA__,$=function(i){return document.getElementById(i)},A=$('ir-app'),P=$('ir-p'),E=$('ir-e'),B=[].slice.call(document.querySelectorAll('#ir-6 button'));
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
var X=[].slice.call(document.querySelectorAll('#ir-ba button')),ba=0;
function era(n){ba=n;A.dataset.ba=n;X.forEach(function(x,i){x.setAttribute('aria-pressed',i===n)});B.forEach(function(b){b.hidden=+b.dataset.b!==n});$('ir-hoka').hidden=D.ba[n].length>5;$('ir-hoka').style.gridColumn=D.ba[n].length===4?'span 2':''}
function osu(k){if(k)era(+$('ir-6').querySelector('[data-k="'+k+'"]').dataset.b);B.forEach(function(b){b.setAttribute('aria-pressed',b.dataset.k===k)})}
function hako(k){P.textContent='';var n=el('div','ir-naka');if(k)n.style.setProperty('--ir-iro',D.b[k].iro);P.appendChild(n);return n}
function atama(n,k,t,modoru){var d=el('div','ir-atama'),m=el('button','ir-modoru');m.type='button';m.setAttribute('aria-label','もどる');m.onclick=modoru;d.appendChild(m);
 if(k)d.appendChild(document.querySelector('#ir-6 [data-k="'+k+'"] svg').cloneNode(true));var h=el('h2','',t);h.tabIndex=-1;h.style.outline='none';d.appendChild(h);n.appendChild(d);return h}
function fo(h){var d=document.querySelector('#zt-dai h1');(d&&d.offsetHeight?d:h).focus({preventScroll:true})}
function toi(t,f){var b=el('button','ir-q',t);b.type='button';b.onclick=f;return b}
function dai(k,t){window.irDai=t?[t,k&&document.querySelector('#ir-6 [data-k="'+k+'"] svg'),modoru,k&&D.b[k].na]:null;if(window.ztDai)window.ztDai()}
/* er：活動を選んだか。はじめは4つの活動だけを見せ、選んだら6つの中身を出す（2026-12-31 依頼「ボタンが多すぎる」） */
function ie(er){A.dataset.s='ie';A.dataset.er=er?1:0;if(!er){era(0);X.forEach(function(x){x.setAttribute('aria-pressed',false)})}dai();osu('');P.textContent='';P.appendChild(E);H()}
function H(k,i){if(window.irHanashi)window.irHanashi(D.ba[ba],k,k&&i!=null?D.b[k].l[i].m:null,ba)}
function l(k,f){A.dataset.s='ato';osu(k);var n=hako(k),h=atama(n,k,D.b[k].na,modoru);dai(k,D.b[k].na);D.b[k].l.forEach(function(r,i){n.appendChild(toi(r.t,function(){iku({k:k,i:i})}))});H(k);if(f)fo(h)}
function zu(z){var d;
 if(z.kata==='nagare'||z.kata==='wa'){d=el('ol','ir-nagare');z.koma.forEach(function(x){d.appendChild(el('li','',x))});if(z.kata==='wa')d.appendChild(el('li','ir-wa','1にもどって、くり返す'))}
 else if(z.kata==='kurabe'){d=el('div','ir-kurabe');[z.hidari,z.migi].forEach(function(g){var c=el('div');var h=el('b'),j=g.na.indexOf('（');h.appendChild(el('i','',j>0?g.na.slice(0,j):g.na));if(j>0)h.appendChild(el('i','ir-chu',g.na.slice(j+1).replace('）','')));c.appendChild(h);g.ko.forEach(function(x){c.appendChild(el('span','',x))});d.appendChild(c)})}
 else{d=el('div','ir-eda');d.appendChild(el('b','',z.naka));z.koma.forEach(function(x){d.appendChild(el('span','',x))})}
 return d}
function ko(k,i){A.dataset.s='ato';osu(k);var L=D.b[k].l,r=L[i],n=hako(k),h=atama(n,k,D.b[k].na,modoru);dai(k,D.b[k].na);
 var e=el('div','ir-era');L.forEach(function(x,j){var c=toi(x.t,function(){if(j!==i){st[st.length-1]={k:k,i:j};ko(k,j);var g=$('ir-p').querySelector('.ir-era [aria-pressed=true]');if(g)g.focus({preventScroll:true})}});c.className='ir-erab';c.setAttribute('aria-pressed',j===i);e.appendChild(c)});if(L.length>1||!r.q)n.appendChild(e);
 /* 読む順：お悩み → 答えの文 → 補足の図 */
 if(r.q){var q=el('div','ir-nayami');q.appendChild(el('b','','お悩み'));q.appendChild(el('p','',r.q));n.appendChild(q)}
 var y=el('div','ir-kotae');if(r.q||r.m!=null)y.appendChild(el('b','',r.q?'先生たちの答え':'LINEで出た話'));
 r.d.forEach(function(d){var g=el('div');(window.irDan?window.irDan(d):[d]).forEach(function(x){g.appendChild(el('p','',x))});y.appendChild(g)});n.appendChild(y);
 if(r.f){n.appendChild(window.irDl(r.f)).style.marginBottom='12px'}
 if(r.e){var m=el('div','ir-mihon'),g=el('img');g.src=r.e;g.alt=r.alt;m.appendChild(g);n.appendChild(m)}
 if(r.z){var w=el('div','ir-zu');w.appendChild(el('b','ir-zu-na','図で見ると'));w.appendChild(zu(r.z));n.appendChild(w)}
 if(!r.f){var a=el('a','ir-saki',r.s);a.href=r.h;n.appendChild(a)}H(k,i);fo(h)}
function kaku(s,f){if(!s)ie();else if(!s.k){era(s.ba);ie(1)}else if(s.i==null)l(s.k,f);else ko(s.k,s.i);if(innerWidth<720&&s&&s.k)scrollTo({top:0,behavior:'instant'})}
var st=[];window.irZu=zu;
/* 保存のボタン（押したらその場で保存。src/hiroba.html の a.gt-b[data-na] のしくみを使う） */
window.irDl=function(f){var d=el('div','zv-dl');f.forEach(function(x){var a=el('a','ir-saki gt-b',x[0]+'を保存');a.href=x[1];a.setAttribute('download',x[2]);a.dataset.na=x[2];d.appendChild(a)});return d};window.irIe=function(){st=[];ie()};
function iku(s){st.push(s);try{history.pushState({ir:st.length},'')}catch(e){}kaku(s,true)}
function modoru(){if(!st.length){ie();return}if(history.state&&history.state.ir)history.back();else{st.pop();kaku(st[st.length-1],true)}}
window.addEventListener('popstate',function(e){var n=e.state&&e.state.ir||0;st=st.slice(0,n);kaku(st[st.length-1],true)});
B.forEach(function(b){b.onclick=function(){var k=b.dataset.k;iku({k:k,i:0})}});
X.forEach(function(x,i){x.onclick=function(){if(A.dataset.s==='ie'&&A.dataset.er==='1'&&st.length){st[st.length-1]={ba:i};era(i);ie(1)}else iku({ba:i})}});
})();
