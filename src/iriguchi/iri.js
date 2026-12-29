(function(){
var D=__DATA__,$=function(i){return document.getElementById(i)},A=$('ir-app'),P=$('ir-p'),S=$('ir-si'),E=$('ir-e'),B=[].slice.call(document.querySelectorAll('#ir-6 button'));
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
var X=[].slice.call(document.querySelectorAll('#ir-ba button')),ba=0;
function era(n){ba=n;X.forEach(function(x,i){x.setAttribute('aria-pressed',i===n)});B.forEach(function(b){b.hidden=+b.dataset.b!==n});$('ir-hoka').hidden=D.ba[n].length>5;$('ir-hoka').style.gridColumn=D.ba[n].length===4?'span 2':''}
function osu(k){if(k)era(+$('ir-6').querySelector('[data-k="'+k+'"]').dataset.b);B.forEach(function(b){b.setAttribute('aria-pressed',b.dataset.k===k)})}
function hako(k){P.textContent='';var n=el('div','ir-naka');if(k)n.style.setProperty('--ir-iro',D.b[k].iro);P.appendChild(n);return n}
function atama(n,k,t,modoru){var d=el('div','ir-atama'),m=el('button','ir-modoru');m.type='button';m.setAttribute('aria-label','もどる');m.onclick=modoru;d.appendChild(m);
 if(k)d.appendChild(document.querySelector('#ir-6 [data-k="'+k+'"] svg').cloneNode(true));var h=el('h2','',t);h.tabIndex=-1;h.style.outline='none';d.appendChild(h);n.appendChild(d);return h}
function fo(h){var d=document.querySelector('#zt-dai h1');(d&&d.offsetHeight?d:h).focus({preventScroll:true})}
function toi(t,f){var b=el('button','ir-q',t);b.type='button';b.onclick=f;return b}
function dai(k,t){window.irDai=t?[t,k&&document.querySelector('#ir-6 [data-k="'+k+'"] svg'),modoru,k&&D.b[k].na]:null;if(window.ztDai)window.ztDai()}
function ie(){A.dataset.s='ie';dai();osu('');P.textContent='';P.appendChild(E);H()}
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
 if(r.e){var m=el('div','ir-mihon'),g=el('img');g.src=r.e;g.alt=r.alt;m.appendChild(g);n.appendChild(m)}
 if(r.z){var w=el('div','ir-zu');w.appendChild(el('b','ir-zu-na','図で見ると'));w.appendChild(zu(r.z));n.appendChild(w)}
 var a=el('a','ir-saki',r.s);a.href=r.h;n.appendChild(a);H(k,i);fo(h)}
function kaku(s,f){if(!s)ie();else if(!s.k){era(s.ba);ie()}else if(s.i==null)l(s.k,f);else ko(s.k,s.i);if(innerWidth<720&&s&&s.k)scrollTo({top:0,behavior:'instant'})}
var st=[];window.irZu=zu;window.irIe=function(){st=[];S.value="";ie()};
function iku(s){st.push(s);S.value='';try{history.pushState({ir:st.length},'')}catch(e){}kaku(s,true)}
function modoru(){if(!st.length){S.value='';ie();return}if(history.state&&history.state.ir)history.back();else{st.pop();kaku(st[st.length-1],true)}}
window.addEventListener('popstate',function(e){var n=e.state&&e.state.ir||0;st=st.slice(0,n);kaku(st[st.length-1],true)});
B.forEach(function(b){b.onclick=function(){var k=b.dataset.k;iku({k:k,i:0})}});
X.forEach(function(x,i){x.onclick=function(){if(A.dataset.s==='ato')iku({ba:i});else{S.value='';era(i);ie()}}});
function nor(s){return s.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,function(c){return String.fromCharCode(c.charCodeAt(0)-96)})}
var N=[];Object.keys(D.b).forEach(function(k){D.b[k].l.forEach(function(r,i){N.push({t:r.t,n:nor(r.t),m:nor(r.kw+' '+D.b[k].na),g:9,f:function(){iku({k:k,i:i})}})})});
D.saga.forEach(function(r){N.push({t:r.t,n:nor(r.t),m:nor(r.k),g:r.g,f:function(){window.mieru(r.h)}})});
S.addEventListener('input',function(){var q=nor(S.value).split(/\s+/).filter(Boolean);if(!q.length){ie();return}A.dataset.s='saga';osu('');
 var L=N.map(function(r){var p=0;for(var i=0;i<q.length;i++){if(r.n.indexOf(q[i])>=0)p+=20;else if(r.m.indexOf(q[i])>=0)p+=6;else return null}return[p+r.g,r]}).filter(Boolean).sort(function(a,b){return b[0]-a[0]}).slice(0,5);
 var n=hako('');n.style.setProperty('--ir-iro','#fff');
 if(L.length)L.forEach(function(x){n.appendChild(toi(x[1].t,x[1].f))});else{n.appendChild(el('p','ir-kiku','見つかりませんでした'));var a=el('a','ir-saki','ほかの先生に聞く');a.href=D.kiku;a.style.marginTop='0';n.appendChild(a)}});
$('ir-s').addEventListener('submit',function(e){e.preventDefault();S.blur()});
})();
