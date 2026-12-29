(function(){
var D=__ZEN__,$=function(i){return document.getElementById(i)},V=$('zv'),G=$('zg'),T=[].slice.call(document.querySelectorAll('.zt-tab button'));
function el(t,c){var e=document.createElement(t);if(c)e.className=c;for(var i=2;i<arguments.length;i++){var x=arguments[i];if(x==null)continue;e.appendChild(typeof x==='string'?document.createTextNode(x):x)}return e}
function ico(k){var d=document.createElement('div');d.innerHTML=D.ico[k];return d.firstElementChild}
function osu(c,f){var b=el.apply(null,['button',c].concat([].slice.call(arguments,2)));b.type='button';b.onclick=f;return b}
function soto(c,h){var a=el.apply(null,['a',c].concat([].slice.call(arguments,2)));a.href=h;if(/^https?:/.test(h)){a.target='_blank';a.rel='noopener noreferrer'}return a}
function ko(t,v){return function(){iku({t:t,v:v})}}
function chip(na,ima,f,yoko){var d=el('div','zv-chip'+(yoko?' zv-chip--yoko':''));na.forEach(function(n){var b=osu('',function(){f(n)},n);b.setAttribute('aria-pressed',n===ima);d.appendChild(b)});return d}
function ue(t,c){var d=el('div','zv-ue',el('h1','',t));if(c)d.appendChild(c);return d}
function modoru(t){var m=osu('ir-modoru',function(){history.state&&history.state.z?history.back():iku({t:tabu()})});m.setAttribute('aria-label','もどる');var h=el('h1','',t);h.style.flex='1';h.tabIndex=-1;h.style.outline='none';var d=el('div','zv-ue',m,h);d.style.flexWrap='nowrap';return d}
function e(src,alt){var i=el('img');i.onload=function(){if(i.naturalWidth>i.naturalHeight*1.7&&i.closest('.zv-ka'))i.style.objectFit='contain'};i.loading='lazy';i.decoding='async';i.src=src;i.alt=alt;return i}
function gyo(f,t,s,hi){var a=[f?'button':'div','zv-g'];if(hi)a.push(el('time','',hi));a.push(el('span','',el('span','zg',t),s?el('small','',s):null));var b=el.apply(null,a);if(f){b.type='button';b.onclick=f}return b}
var era={dogu:'すべて',jissen:'すべて',manabi:D.bun[0]};
function kago(t,na,l,cls){var c=era[t],k=el('div','zv-kago '+(cls||''));
 l.forEach(function(r,i){if(c!=='すべて'&&r.g!==c)return;k.appendChild(osu('zv-ka',ko(t,r.id),el('i','',r.e.length?e(r.e[0],''):ico('bansho')),el('b','',r.t),el('span','',r.s)))});
 return[ue(na,chip(D.chip[t],c,function(n){era[t]=n;kaku()},1)),k]}
/* ボタンは横1行に並べる */
function narabe(l){var d=el('div','zv-dl');l.forEach(function(x){d.appendChild(x)});return d}
function shosai(r,saki){var L=el('div','zv-j');if(r.o)L.appendChild(el('p','zv-oshi',r.o));if(r.d)L.appendChild(el('p','',r.d));var B=r.f&&r.f.length?window.irDl(r.f):narabe([]);(r.l||[]).forEach(function(x){B.appendChild(soto('ir-saki',x[1],x[0]))});B.appendChild(soto('ir-saki zv-usu',r.h,saki));L.appendChild(B);
 var s=el('div','zv-s'+(r.e.length?'':' zv-s--1')+(r.f?' zv-s--do':''));if(r.e.length){var g=el('div','zv-e');r.e.forEach(function(x){g.appendChild(e(x,r.t))});s.appendChild(g)}s.appendChild(L);return[modoru(r.t),s]}
function sagasu(l,i){return l.filter(function(r){return r.id===i})[0]}
var W={
dogu:function(v){return v?shosai(sagasu(D.dogu,v),'見本を見る'):kago('dogu','明日使える道具',D.dogu)},
jissen:function(v){return v?shosai(sagasu(D.jissen,v),'実践のページ'):kago('jissen','ほかの学級の実践',D.jissen,'zv-kago--5')},
soudan:function(v){if(v){var r=sagasu(D.soudan,v),k=el('div','zv-j',el('p','zv-toi',r.d));r.k.forEach(function(x){var q=el('div','zv-kotae',el('p','',x.d));if(x.e)q.appendChild(e(x.e,'届いた写真')).style.cssText='max-width:100%;margin-top:8px';k.appendChild(q)});if(!r.k.length)k.appendChild(el('p','','まだ答えが届いていません。'));k.appendChild(soto('ir-saki',r.h,'答えを書く'));return[modoru(r.t),el('div','zv-s zv-s--1',k)]}
 var a=soto('',D.kiku,ico('komari'),'お悩みを書く'),b=soto('',D.line,ico('hanashi'),'LINEで聞く'),l=el('div','zv-l');D.soudan.forEach(function(r){l.appendChild(gyo(ko('soudan',r.id),r.t,r.s))});
 return[ue('ほかの先生に聞く'),el('div','zv-kiku',a,b),ue('みんなのお悩み'),l]},
manabu:function(v){if(!v){ /* 資料：中を先に並べて、1回で開けるようにする */
 var k=el('div','zs');[['monka','monka','文科省資料'],['news','news','ニュース'],['kenkyu','nittei','研究会']].forEach(function(c){var L=D.list[c[0]].l,h=el('div','zs-ue',ico(c[1]),el('h2','',c[2])),d=el('section','zs-k zs-'+c[0],h);
  if(c[0]==='news'){h.appendChild(osu('zs-z',ko('manabu','news'),'ぜんぶ見る'));L=L.slice(0,3)}L.forEach(function(r){d.appendChild(r.id?gyo(ko('manabu',r.id),r.t,c[0]==='news'?'':r.s,r.hi):soto('zv-g',r.h,el('span','',r.t,r.s?el('small','',r.s):null)))});k.appendChild(d)});
 var s=el('div','zs-2');D.manabu.forEach(function(r){s.appendChild(soto('zv-g',r.h,ico(r.i),el('span','',r.t,el('small','',r.s))))});return[ue('資料'),k,s]}
 var l=el('div','zv-l');
 if(v==='manabi'){D.manabi.forEach(function(m,i){if(m.b===era.manabi)l.appendChild(gyo(ko('manabu',String(i)),m.t))});return[modoru('みんなの学び'),el('div','zv-ue',chip(D.bun,era.manabi,function(n){era.manabi=n;kaku()},1)),l]}
 if(D.list[v]){D.list[v].l.forEach(function(r){l.appendChild(r.id?gyo(ko('manabu',r.id),r.t,r.s,r.hi):r.h?soto('zv-g',r.h,r.hi?el('time','',r.hi):null,el('span','',r.t,r.s?el('small','',r.s):null)):gyo(null,r.t,r.s,r.hi))});return[modoru(D.list[v].t),l]}
 var n=sagasu(D.list.news.l,v);if(n){var o=el('div','zv-j',el('p','zn-hi',n.hi+'・'+n.s));dan(n.d).forEach(function(s){o.appendChild(el('p','zh-k',s))});o.appendChild(narabe(n.f.map(function(x){return soto('ir-saki zn-f',x[1],x[0])}).concat(soto('ir-saki',n.u,'もとのページ'))));return[modoru(n.t),el('div','zv-s zv-s--1',o)]}
 var g=sagasu(D.list.kenkyu.l,v);if(g){var q=el('div','zv-j',el('p','zn-hi',g.hi+(g.b?'・'+g.b:'')));if(g.d)dan(g.d).forEach(function(s){q.appendChild(el('p','zh-k',s))});if(g.m)q.appendChild(el('p','zh-k','申込み：'+g.m));q.appendChild(narabe((g.u?[soto('ir-saki',g.u,'申込み・会のサイト')]:[]).concat(soto('ir-saki zv-usu',g.c,'カレンダーに入れる'))));return[modoru(g.t),el('div','zv-s zv-s--1',q)]}
 if(!D.manabi[+v])return W.manabu('news');
 var m=D.manabi[+v],s=el('div','zv-s'+(m.z?'':' zv-s--1')),j=el('div','zv-j'),u=el('ul','zv-ten');if(m.q)j.appendChild(el('div','ir-nayami',el('b','','お悩み'),el('p','',m.q)));m.p.forEach(function(x){u.appendChild(el('li','',x))});if(m.p.length)j.appendChild(u);dan(m.k).forEach(function(s){j.appendChild(el('p','zh-k',s))});if(m.sa)j.appendChild(el('p','zh-sa','LINEのトークで元の話をさがすとき\n'+hiduke(m.hi)+'・「'+m.sa+'」'));j.appendChild(line('ir-saki zh-hanasu'));
 if(m.z){var z=window.irZu(m.z);z.style.setProperty('--ir-iro','#FBF2D8');s.appendChild(el('div','ir-zu',el('b','ir-zu-na','図で見ると'),z))}s.insertBefore(j,s.firstChild);return[modoru(m.t),s]}
};
window.irDan=dan;
function dan(t){return [].concat.apply([],t.split(/\n\s*\n/).map(function(k){return k.split(/(?<=。)(?![」』）])/).reduce(function(a,s){var n=a.length-1;if(n<0||a[n].length>85)a.push(s);else a[n]+=s;return a},[])}))}
function hiduke(h){var p=h.split('-');return +p[1]+'月'+ +p[2]+'日'}
function line(c){return soto(c,D.line,ico('hanashi'),'LINEで話す')}
/* 押したものに合わせて、LINEで出た話を下に出す（ks＝その活動のボタン・k＝押したボタン・m＝答えのもとの話） */
var BU=['学級会・話し合い','児童会・委員会','クラブ活動','児童会・委員会'];
window.irHanashi=function(ks,k,m,ba){var h=$('zh'),l=[];(k?[k]:ks).forEach(function(x){(D.hana[x]||[]).forEach(function(i){if(i!==m&&l.indexOf(i)<0)l.push(i)})});
 if(!k)l.sort(function(a,b){return D.manabi[b].hi<D.manabi[a].hi?-1:1});
 h.textContent='';var u=el('div','zv-ue',el('h2','',m!=null?'ほかにも出た話':'LINEで出た話'));
 u.appendChild(osu('zh-hoka',function(){era.manabi=BU[ba];iku({t:'manabu',v:'manabi'})},'みんなの学びを見る'));h.appendChild(u);
 var g=el('div','zh-l');
 l.slice(0,3).forEach(function(i){var r=D.manabi[i];g.appendChild(osu('zh-f',ko('manabu',String(i)),el('time','',hiduke(r.hi)),el('b','',r.t)))});h.appendChild(g);
 h.appendChild(el('div','zh-3',soto('',D.kiku,'お悩みを書く'),soto('',D.line,'LINEで聞く'),osu('',ko('soudan'),'みんなのお悩み')))};
var ima={t:'gakkyu'};
/* いまの画面が、4つのボタンのどれに入るか（相談と、みんなの学びの話は、お悩みの仲間） */
function tabu(){return ima.t==='soudan'||ima.t==='manabu'&&(ima.v==='manabi'||D.manabi[+ima.v])?'gakkyu':ima.t}
/* スマホ：何かを押したら、上の帯をサイトの名前から、いま見ているものの名前に入れかえる */
window.ztDai=function(){var d=$('zt-dai'),r=ima.t==='gakkyu'?window.irDai:null;d.textContent='';
 if(ima.t!=='gakkyu'){var h=V.querySelector('h1'),m=V.querySelector('.ir-modoru'),b=ima.v?0:document.querySelector('.zt-tab [data-t="'+ima.t+'"] svg');if(h)r=[h.textContent,b,m&&m.onclick]}
 document.body.classList.toggle('zt-naka',!!r);document.body.classList.remove('zt-nagai');document.body.classList.toggle('zt-oku',ima.t==='jissen'&&!ima.v);if(!r)return;
 if(r[2]){var k=osu('ir-modoru',r[2]);k.setAttribute('aria-label','もどる');d.appendChild(k)}var s=r[1]&&r[1].cloneNode(true);if(s){s.removeAttribute('role');d.appendChild(s)}
 var t=el('h1','',r[0]);t.tabIndex=-1;d.appendChild(t);
 /* 題は必ず1行。字を小さくして収め、16px でも入らない長い題は、帯には種類の名前を出して、題は中に大きく出す */
 function hairu(m){for(var z=21;z>=m;z--){t.style.fontSize=z+'px';if(t.scrollWidth<=t.clientWidth)return 1}}
 if(!d.offsetHeight||hairu(17))return;if(s)s.remove();if(hairu(16))return;
 document.body.classList.add('zt-nagai');t.textContent=ima.t==='gakkyu'?r[3]:ima.t==='manabu'?(/^n-/.test(ima.v)?'ニュース':/^k-/.test(ima.v)?'研究会':'みんなの学び'):{dogu:'道具',jissen:'実践',soudan:'相談'}[ima.t];hairu(16)};
addEventListener('resize',function(){window.ztDai()});if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){window.ztDai()});
function kaku(){var g=ima.t==='gakkyu';G.hidden=!g;V.hidden=g;T.forEach(function(b){if(b.dataset.t===tabu())b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
 V.textContent='';if(!g)(W[ima.t](ima.v)).forEach(function(x){V.appendChild(x)});window.ztDai()}
function iku(s){s.z=1;history.pushState(s,'',s.t==='gakkyu'?location.pathname+location.search:'#v='+s.t+(s.v?'/'+s.v:''));ima=s;kaku();if(s.t==='gakkyu')window.irIe();scrollTo({top:0,behavior:'instant'})}
window.mieru=function(h){var p=decodeURIComponent(h.slice(3)).split('/');iku({t:p[0],v:p[1]||undefined})};
T.forEach(function(b){b.onclick=function(){iku({t:b.dataset.t})}});$('zt-na').onclick=function(){iku({t:'gakkyu'})};
document.addEventListener('click',function(ev){var a=ev.target.closest&&ev.target.closest('a[href^="#v="]');if(a){ev.preventDefault();window.mieru(a.getAttribute('href'))}});
window.addEventListener('popstate',function(ev){var s=ev.state;ima=s&&s.t?s:{t:'gakkyu'};kaku();if(s&&s.t==='gakkyu')window.irIe();scrollTo({top:0,behavior:'instant'})});
/* 送られてきたリンク（#v=dogu/…）と、ほかのページからもどったとき */
var hj=/^#v=(\w+)(?:\/([^\/]+))?$/.exec(location.hash);if(hj&&W[hj[1]]){ima={t:hj[1],v:hj[2]&&decodeURIComponent(hj[2])};try{history.replaceState(ima,'')}catch(e){}}
try{kaku()}catch(e){ima={t:'gakkyu'};kaku()}window.irIe();
})();
