/* いま見ている画面を共有する。スマホは共有の画面（LINEなど）、無い機械はリンクをコピー */
(function(){var b=document.querySelector('.ks'),T;if(!b)return;
function shirase(t){var p=document.querySelector('.ks-t');if(!p){p=document.createElement('p');p.className='ks-t';p.setAttribute('role','status');document.body.appendChild(p)}p.textContent=t;p.hidden=false;clearTimeout(T);T=setTimeout(function(){p.hidden=true},2600)}
function copy(u,m){function f(){prompt(m?'この文をコピーしてください':'このリンクをコピーしてください',u)}if(!navigator.clipboard)return f();navigator.clipboard.writeText(u).then(function(){shirase(m||'リンクをコピーしました')},f)}
window.ksCopy=copy;
b.onclick=function(){var u=location.href,h=document.querySelector('.zt-dai h1,#zv h1'),t=location.hash.indexOf('#v=')===0&&h&&h.textContent?h.textContent+'｜みんなの特活ひろば':document.title;
if(navigator.share&&matchMedia('(pointer:coarse)').matches)navigator.share({title:t,url:u}).catch(function(e){if(e&&e.name!=='AbortError')copy(u)});else copy(u)}})();
