/* 学ぶ（実践・グッズ・文科省資料・ニュース・保存）。LINE のトーク一覧のように1行ずつ。
   押すとサイトのそのページを開く（アプリの帯が付く）。
   2026-12-19 分け直し：「ひろば」を「学ぶ」に。文科省資料もここ。お悩みはお悩みのタブ */
(function () {
  'use strict';
  var A = window.HirobaApp, U = window.HirobaUI, feedOf = window.HirobaFeed;
  var SHIBORI = [['shiryo', '答申'], ['jissen', '実践'], ['goods', 'グッズ'], ['kiroku', '研究会']];
  var DASANAI = { komari: 1, kotae: 1 };
  // 文科省資料（サイトの「特活とは」と答申のページ）。並びはよく見る順
  var SHIRYO = [
    { shu: 'shiryo', id: 's-monka', title: '学習指導要領と解説', desc: '文部科学省の資料（特別活動）', url: 'shiru.html#monka' },
    { shu: 'shiryo', id: 's-toshin-k', title: '答申を教科ごとに読む', desc: '国語・算数…11教科と特別活動のつながり', url: 'toshin-an-kyouka.html' },
    { shu: 'shiryo', id: 's-toshin', title: '答申を図解で読む', desc: '図解とキーワード', url: 'toshin-an.html' },
    { shu: 'shiryo', id: 's-toshin-g', title: '答申をことばで引く', desc: 'ことばを入れると、原文のページが出ます', url: 'toshin-genbun.html' },
    { shu: 'shiryo', id: 's-yotsu', title: '特別活動の4つの内容', desc: '学級活動・児童会活動・クラブ活動・学校行事', url: 'shiru.html#yotsu' },
    { shu: 'shiryo', id: 's-katei', title: '学習過程', desc: '話合いから実践、ふり返りまで', url: 'shiru.html#katei' },
    { shu: 'shiryo', id: 's-ichiji', title: '一次資料', desc: '元の資料を読む', url: 'shiru.html#ichiji' },
    { shu: 'shiryo', id: 's-kotoba', title: 'ことばの意味', desc: '特別活動でよく使うことば', url: 'shiru.html#kotoba' }
  ];
  var ima = (A && A.yomu('manabu-shibori', '')) || 'jissen', kotoba = '';
  // ホームの5つの絵（?k=gakkyu）と、さがす（?q=ことば）から来たとき
  var P = new URLSearchParams(location.search), katsudo = U.KATSUDO.filter(function (x) { return x[0] === P.get('k'); })[0] || null;
  kotoba = (P.get('q') || '').trim();
  if (P.get('s')) ima = P.get('s');
  if (!SHIBORI.some(function (s) { return s[0] === ima; })) ima = 'jissen';

  document.getElementById('hb-sagasu-e').innerHTML = U.icon('search');
  var sb = document.getElementById('hb-shibori');
  SHIBORI.forEach(function (s) {
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = s[1]; b.dataset.k = s[0];
    b.addEventListener('click', function () { ima = s[0]; if (A) A.kaku('manabu-shibori', ima); kaku(); });
    sb.appendChild(b);
  });
  document.getElementById('hb-sagasu').value = kotoba;
  if (katsudo) {
    document.title = document.querySelector('.ha-bar-dai').textContent = katsudo[1];
    document.querySelector('.hb-ue').hidden = true;
  }
  if (katsudo || kotoba) {
    var mb = document.createElement('button'); mb.type = 'button'; mb.className = 'ha-bar-modoru'; mb.innerHTML = U.icon('back') + '<span>戻る</span>';
    mb.addEventListener('click', function () { if (history.length > 1) history.back(); else location.href = '/index.html'; });
    document.querySelector('.ha-bar').appendChild(mb);
  }
  document.getElementById('hb-sagasu').addEventListener('input', function (e) { kotoba = e.target.value.trim(); kaku(); });

  document.getElementById('a-okuru').innerHTML = U.icon('edit') + '<span>送る</span>';
  var hb = document.getElementById('a-hozon'); hb.innerHTML = U.icon('save') + '<span>保存</span>'; hb.addEventListener('click', function () { ima = 'hozon'; kotoba = ''; kaku(); });
  function kaku() {
    [].forEach.call(sb.children, function (b) { b.setAttribute('aria-pressed', String(!kotoba && b.dataset.k === ima)); });
    // 覚えておいた札が画面の外に隠れて、減ったように見えないように
    var on = sb.querySelector && sb.querySelector('[aria-pressed="true"]');
    if (on && (on.offsetLeft - sb.offsetLeft < sb.scrollLeft || on.offsetLeft - sb.offsetLeft + on.offsetWidth > sb.scrollLeft + sb.clientWidth)) sb.scrollLeft = on.offsetLeft - sb.offsetLeft - 20;
    var feed = (feedOf && feedOf()) || { items: [] };
    var zenbu = feed.items.filter(function (t) { return !DASANAI[t.shu]; }).concat(SHIRYO, U.DOUGA);
    var l;
    if (katsudo) {
      l = U.katsudoNo(katsudo[0], feed);
    } else if (kotoba) {
      // さがすときは、実践・グッズ・資料・ニュース・お悩みをまとめて
      l = zenbu.concat(feed.items.filter(function (t) { return t.shu === 'komari'; })).filter(function (t) { return ((t.title || '') + (t.desc || '')).indexOf(kotoba) >= 0; });
    } else if (ima === 'kiroku') {
      l = (feed.nittei || []).slice().reverse().map(function (n) { var p = n.day.split('-'), ato = n.day >= U.ymd(new Date()); return { shu: 'nittei', icon: 'calendar', title: n.title, desc: p[0] + '年' + (+p[1]) + '月' + (+p[2]) + '日' + (ato ? '（これから）' : ''), url: '/app/nittei.html' }; });
    } else if (ima === 'hozon') {
      var hz = (A && A.hozon) ? A.hozon.zenbu() : [];
      l = hz.map(function (h) { return zenbu.filter(function (t) { return t.id === h.id; })[0] || h; });
    } else {
      l = (ima === 'shiryo' ? SHIRYO.concat(U.DOUGA, feed.items) : zenbu).filter(function (t) { return t.shu === ima || (ima === 'shiryo' && (t.shu === 'douga' || t.shu === 'news')); });
    }
    var box = document.getElementById('hb-list'); box.textContent = '';
    if (!l.length) {
      box.appendChild(U.mk('p', 'hb-nashi', ima === 'hozon' && !kotoba ? 'まだ保存したものはありません' : '見つかりませんでした'));
      return;
    }
    l.forEach(function (t) {
      var g = U.gyo(t);
      if (t.shu === 'goods') {
        var w = g.querySelector('.ha-gyo-e'), im = new Image(), moto = w.innerHTML; w.className = 'n-sam'; w.textContent = '';
        im.onerror = function () { w.className = 'ha-gyo-e'; w.innerHTML = moto; };   // あとから増えたグッズは、しるしのまま
        im.alt = ''; im.src = '/app/t/' + t.id + '.webp'; w.appendChild(im);
      }
      box.appendChild(g);
    });
  }
  kaku();
  if (A && A.torikomi) A.torikomi(false).then(kaku);
})();
