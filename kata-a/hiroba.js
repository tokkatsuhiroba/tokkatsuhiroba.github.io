/* 学ぶ（実践・グッズ・文科省資料・ニュース・保存）。LINE のトーク一覧のように1行ずつ。
   押すとサイトのそのページを開く（アプリの帯が付く）。
   2026-12-19 分け直し：「ひろば」を「学ぶ」に。文科省資料もここ。お悩みはお悩みのタブ */
(function () {
  'use strict';
  var A = window.HirobaApp, U = window.HirobaUI, feedOf = window.HirobaFeed;
  var SHIBORI = [['shiryo', '答申'], ['jissen', '実践'], ['goods', 'グッズ'], ['kiroku', '研究会']];
  var NARABI = [['jissen', '実践'], ['goods', 'グッズ'], ['douga', '動画'], ['komari', 'お悩み']];   // 場面の中の並び
  var JUN = ['jissen', 'goods', 'shiryo', 'douga', 'komari', 'news'];   // さがしたときの並び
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
  /* 2段のボタン（2027-01-02「学ぶの中もカテゴライズ」）。上＝場面、下＝種類。
       「すべて」のとき … 下は 答申・実践・グッズ・研究会 の4つから1つ
       場面のとき     … 下は その場面にある種類だけ。押さなければ全部を見出しつきで並べ、押すとそれだけにする（もう一度押すと全部） */
  var ba = katsudo ? katsudo[0] : '', shu = '';
  var bb = document.getElementById('hb-ba'), sb = document.getElementById('hb-shibori');
  [['', 'すべて']].concat(U.KATSUDO).forEach(function (x, i) {
    var b = U.mk('button', ''), e = U.mk('i', ''); b.type = 'button'; b.dataset.k = x[0];
    if (i) { var im = U.mk('img', ''); im.alt = ''; im.src = '/app/e/f-' + (i - 1) + '.svg'; e.appendChild(im); } else e.innerHTML = U.icon('manabu');
    b.appendChild(e); b.appendChild(U.mk('span', '', x[1]));
    b.addEventListener('click', function () { ba = x[0]; shu = ''; if (ima === 'hozon') ima = 'jissen'; kesu(); oboeru(); kaku(); });
    bb.appendChild(b);
  });
  function kesu() { kotoba = ''; document.getElementById('hb-sagasu').value = ''; scrollTo(0, 0); }
  // 1つ見て［戻る］を押したとき、えらんだ場面のままにする
  function oboeru() { try { history.replaceState(null, '', location.pathname + (ba ? '?k=' + ba + (shu ? '&t=' + shu : '') + (P.get('k') && !P.get('n') ? '' : '&n=1') : '')); } catch (e) {} }
  function shuBotan(aru) {
    var l = ba ? aru : SHIBORI; sb.textContent = ''; sb.hidden = ba && l.length < 2;
    l.forEach(function (s) {
      var b = U.mk('button', '', s[1]); b.type = 'button'; b.dataset.k = s[0];
      b.addEventListener('click', function () {
        if (ba) { shu = shu === s[0] ? '' : s[0]; oboeru(); } else { ima = s[0]; if (A) A.kaku('manabu-shibori', ima); }
        kesu(); kaku();
      });
      b.setAttribute('aria-pressed', String(!kotoba && s[0] === (ba ? shu : ima))); sb.appendChild(b);
    });
  }
  document.getElementById('hb-sagasu').value = kotoba;
  shu = (ba && P.get('t')) || '';
  if ((katsudo && !P.get('n')) || kotoba) {   // ホームの絵やさがすから来たときだけ［戻る］
    var mb = document.createElement('button'); mb.type = 'button'; mb.className = 'ha-bar-modoru'; mb.innerHTML = U.icon('back') + '<span>戻る</span>';
    mb.addEventListener('click', function () { if (history.length > 1) history.back(); else location.href = '/index.html'; });
    document.querySelector('.ha-bar').appendChild(mb); document.getElementById('a-hozon').hidden = true;   // 左上は1つだけ
  }
  document.getElementById('hb-sagasu').addEventListener('input', function (e) { kotoba = e.target.value.trim(); kaku(); });

  document.getElementById('a-okuru').innerHTML = U.icon('edit') + '<span>送る</span>';
  var hb = document.getElementById('a-hozon'); hb.innerHTML = U.icon('save') + '<span>保存</span>'; hb.addEventListener('click', function () { ima = 'hozon'; ba = ''; shu = ''; kesu(); oboeru(); kaku(); });
  function kaku() {
    [].forEach.call(bb.children, function (b) { b.setAttribute('aria-pressed', String(!kotoba && ima !== 'hozon' && b.dataset.k === ba)); });
    var feed = (feedOf && feedOf()) || { items: [] };
    var zenbu = feed.items.filter(function (t) { return !DASANAI[t.shu]; }).concat(SHIRYO, U.DOUGA);
    var l;
    if (ba && !kotoba) {
      l = U.katsudoNo(ba, feed);
      var aru = NARABI.filter(function (s) { return l.some(function (t) { return t.shu === s[0]; }); });
      if (!aru.some(function (s) { return s[0] === shu; })) shu = '';
      l = aru.reduce(function (o, s) { return o.concat(shu && shu !== s[0] ? [] : l.filter(function (t) { return t.shu === s[0]; })); }, []);
    } else if (kotoba) {
      // さがすときは、実践・グッズ・資料・ニュース・お悩みをまとめて
      l = zenbu.concat(feed.items.filter(function (t) { return t.shu === 'komari'; })).filter(function (t) { return ((t.title || '') + (t.desc || '')).indexOf(kotoba) >= 0; });
    } else if (ima === 'kiroku') {
      l = (feed.nittei || []).slice().reverse().map(function (n) { var p = n.day.split('-'), ato = n.day >= U.ymd(new Date()); return { shu: 'nittei', icon: 'calendar', title: n.title, desc: p[0] + '年' + (+p[1]) + '月' + (+p[2]) + '日' + (ato ? '（これから）' : ''), url: '/app/nittei.html', e: n.e }; });
    } else if (ima === 'hozon') {
      var hz = (A && A.hozon) ? A.hozon.zenbu() : [];
      l = hz.map(function (h) { return zenbu.filter(function (t) { return t.id === h.id; })[0] || h; });
    } else {
      l = (ima === 'shiryo' ? SHIRYO.concat(U.DOUGA, feed.items) : zenbu).filter(function (t) { return t.shu === ima || (ima === 'shiryo' && (t.shu === 'douga' || t.shu === 'news')); });
    }
    shuBotan(aru || []);
    var box = document.getElementById('hb-list'); box.textContent = '';
    if (!l.length) {
      box.appendChild(U.mk('p', 'hb-nashi', ima === 'hozon' && !kotoba ? 'まだ保存したものはありません' : '見つかりませんでした'));
      return;
    }
    var kugiru = ima !== 'hozon' && l.some(function (t) { return t.shu !== l[0].shu; }), mae = '';
    if (kugiru && kotoba) l = l.map(function (t, i) { return [t, i]; }).sort(function (p, q) { return JUN.indexOf(p[0].shu) - JUN.indexOf(q[0].shu) || p[1] - q[1]; }).map(function (x) { return x[0]; });
    l.forEach(function (t) {
      if (kugiru && t.shu !== mae) { mae = t.shu; box.appendChild(U.mk('h2', 'hb-midashi', U.SHU[t.shu])); }
      var g = U.mark(U.gyo(t), U.bamenNo(t));
      if (t.shu === 'goods' || t.shu === 'jissen') {   // 絵のある種類は大きめ。写真がなければ場面のマークのまま
        g.classList.add('hb-dai');
        if (t.shu === 'goods' || t.e) U.sam(g, t.shu === 'goods' ? t.id : t.e, 'n-sam');
      } else if (t.e) U.sam(g, t.e, 'h-chirashi');
      box.appendChild(g);
    });
  }
  kaku();
  if (A && A.torikomi) A.torikomi(false).then(kaku);
})();
