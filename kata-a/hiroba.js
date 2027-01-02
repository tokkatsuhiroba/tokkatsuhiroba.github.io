/* 学ぶ（実践・グッズ・文科省資料・ニュース・保存）。LINE のトーク一覧のように1行ずつ。
   押すとサイトのそのページを開く（アプリの帯が付く）。
   2026-12-19 分け直し：「ひろば」を「学ぶ」に。文科省資料もここ。お悩みはお悩みのタブ */
(function () {
  'use strict';
  var A = window.HirobaApp, U = window.HirobaUI, feedOf = window.HirobaFeed;
  var SHIBORI = [['jissen', '実践'], ['manabi', '学び'], ['goods', 'グッズ'], ['kiroku', '研究会'], ['shiryo', '資料']];
  var NARABI = [['jissen', '実践'], ['manabi', '学び'], ['goods', 'グッズ'], ['douga', '動画'], ['komari', 'お悩み']];   // 場面の中の並び
  var JUN = ['jissen', 'manabi', 'goods', 'shiryo', 'douga', 'komari', 'news'];   // さがしたときの並び
  var DASANAI = { komari: 1, kotae: 1 };
  // 資料（公式の指導資料・答申・特活の基本）。表はここ1か所。tana＝どの棚に置くか（無い物は、さがすときと保存だけ）
  var NIER = 'https://www.nier.go.jp/kaihatsu/';
  var KYOUKA = [['kokugo', '国語'], ['shakai', '社会'], ['sansu', '算数'], ['rika', '理科'], ['seikatsu', '生活'], ['geijutsu', '音楽・図画工作'], ['katei', '家庭'], ['taiiku', '体育'], ['gaikokugo', '外国語'], ['doutoku', '道徳'], ['sougou', '総合']];
  var SHIRYO = [
    { shu: 'shiryo', tana: 'shido', id: 's-midori', e: 's-midori', title: '指導資料（緑本）', desc: '学級会の進め方と板書の例', url: NIER + 'pdf/tokkatsu_20240722-01.pdf' },
    { shu: 'shiryo', tana: 'shido', id: 's-kaisetsu', e: 's-kaisetsu', title: '学習指導要領解説 特別活動編', desc: '目標と内容の公式の説明', url: 'https://www.mext.go.jp/content/20221213-mxt_kyoiku02-100002607_014.pdf' },
    { shu: 'shiryo', tana: 'shido', id: 's-hyoka', e: 's-hyoka', title: '学習評価の参考資料', desc: '評価規準の立て方と事例', url: NIER + 'pdf/hyouka/r020326_pri_tokubetsuk.pdf' },
    { shu: 'shiryo', tana: 'shido', id: 's-eizo', e: 's-eizo-gakkatsu', title: '映像資料 学級活動編', desc: '話合いを動画で見る', url: NIER + 'shidousiryou/sho_tokkatsueizo/' },
    { shu: 'shiryo', tana: 'shido', id: 's-eizo2', e: 's-eizo-club', title: '映像資料 児童会・クラブ編', desc: '代表委員会やクラブの実際', url: NIER + 'shidousiryou/sho_tokkatsueizo2/' },
    { shu: 'shiryo', tana: 'shido', id: 's-dotoku', e: 's-dotoku', title: '道徳教育アーカイブ', desc: '授業の映像・指導案・教材', url: 'https://doutoku.mext.go.jp/' },
    { shu: 'shiryo', tana: 'toshin', id: 's-toshin', e: 's-toshin-tokkatsu', title: '特別活動', desc: '図解とキーワード', url: 'toshin-an.html' }
  ].concat(KYOUKA.map(function (k) { return { shu: 'shiryo', tana: 'toshin', id: 's-toshin-' + k[0], e: 's-toshin-' + k[0], title: k[1], desc: '答申の図解', url: 'toshin-an-' + k[0] + '.html' }; }), [
    { shu: 'shiryo', tana: 'toshin', id: 's-toshin-g', icon: 'search', title: 'ことばで引く', desc: '原文のページが出ます', url: 'toshin-genbun.html' },
    { shu: 'shiryo', tana: 'kihon', id: 's-yotsu', men: 1, title: '特別活動の4つの内容', desc: '学級活動・児童会・クラブ・行事', url: 'shiru.html#yotsu' },
    { shu: 'shiryo', tana: 'kihon', id: 's-katei', icon: 'hiroba', title: '学習過程', desc: '話合いから実践、ふり返りまで', url: 'shiru.html#katei' },
    { shu: 'shiryo', tana: 'kihon', id: 's-kotoba', icon: 'search', title: 'ことばの意味', desc: '特別活動でよく使うことば', url: 'shiru.html#kotoba' },
    { shu: 'shiryo', tana: 'kihon', id: 's-ichiji', icon: 'manabu', title: '一次資料', desc: '元の資料を読む', url: 'shiru.html#ichiji' },
    { shu: 'shiryo', id: 's-monka', e: 's-midori', title: '学習指導要領と解説', desc: '文部科学省の資料（特別活動）', url: 'shiru.html#monka' },
    { shu: 'shiryo', id: 's-toshin-k', e: 's-toshin-kokugo', title: '答申を教科ごとに読む', desc: '国語・算数…11教科と特別活動のつながり', url: 'toshin-an-kyouka.html' }
  ]);
  var ima = (A && A.yomu('manabu-shibori', '')) || 'jissen', kotoba = '';
  // ホームの5つの絵（?k=gakkyu）と、さがす（?q=ことば）から来たとき
  var P = new URLSearchParams(location.search), katsudo = U.KATSUDO.filter(function (x) { return x[0] === P.get('k'); })[0] || null;
  kotoba = (P.get('q') || '').trim();
  if (P.get('s')) ima = P.get('s');
  if (P.get('s') !== 'hozon' && !SHIBORI.some(function (s) { return s[0] === ima; })) ima = 'jissen';   // ?s=hozon … アイコンの長押し「保存したもの」から

  document.getElementById('hb-sagasu-e').innerHTML = U.icon('search');
  /* 2段のボタン（2027-01-02「学ぶの中もカテゴライズ」）。上＝場面、下＝種類。
       「すべて」のとき … 下は 実践・学び・グッズ・研究会・資料 から1つ（資料はいちばん右）
       場面のとき     … 下は その場面にある種類だけ。押さなければ全部を見出しつきで並べ、押すとそれだけにする（もう一度押すと全部） */
  var ba = katsudo ? katsudo[0] : '', shu = '', folda = '';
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
  // 資料：種類ごとに、横へ流せる棚
  function tanaNarabe(feed) {
    var box = document.getElementById('hb-list'), no = function (k) { return SHIRYO.filter(function (t) { return t.tana === k; }); };
    var sensei = function (t) { return /^先生向け/.test(t.desc); };
    shuBotan([]);
    [['指導資料', no('shido'), 0, 'shiru.html#monka'], ['答申を図解で読む', no('toshin'), 1, 'toshin-an-kyouka.html'],
      ['動画（子どもと見る）', U.DOUGA.filter(function (t) { return !sensei(t); })], ['動画（先生向け）', U.DOUGA.filter(sensei)],
      ['特活の基本', no('kihon')], ['ニュース', feed.items.filter(function (t) { return t.shu === 'news'; })]
    ].forEach(function (x) { if (x[1].length) box.appendChild(U.tana.apply(null, x)); });
  }
  function kaku() {
    [].forEach.call(bb.children, function (b) { b.setAttribute('aria-pressed', String(!kotoba && ima !== 'hozon' && b.dataset.k === ba)); });
    var feed = (feedOf && feedOf()) || { items: [] };
    var zenbu = feed.items.filter(function (t) { return !DASANAI[t.shu]; }).concat(feed.manabi || [], SHIRYO, U.DOUGA);
    var l, box = document.getElementById('hb-list'); box.textContent = '';
    if (ba && !kotoba) {
      l = U.katsudoNo(ba, feed);
      var aru = NARABI.filter(function (s) { return l.some(function (t) { return t.shu === s[0]; }); });
      if (!aru.some(function (s) { return s[0] === shu; })) shu = '';
      l = aru.reduce(function (o, s) { return o.concat(shu && shu !== s[0] ? [] : l.filter(function (t) { return t.shu === s[0]; })); }, []);
    } else if (kotoba) {
      // さがすときは、実践・グッズ・資料・ニュース・お悩みをまとめて
      l = zenbu.concat(feed.items.filter(function (t) { return t.shu === 'komari'; })).filter(function (t) { return ((t.title || '') + (t.desc || '')).indexOf(kotoba) >= 0; });
    } else if (ima === 'kiroku') {
      l = (feed.nittei || []).slice().reverse().map(function (n) { var p = n.day.split('-'), ato = n.day >= U.ymd(new Date()); return { shu: 'nittei', icon: 'calendar', title: n.title, desc: p[0] + '年' + (+p[1]) + '月' + (+p[2]) + '日' + (ato ? '（これから）' : ''), url: '/app/nittei.html', e: n.e, day: n.day }; });
    } else if (ima === 'hozon') {
      var hz = (A && A.hozon) ? A.hozon.zenbu() : [];
      // フォルダのボタンは、1つでも作ったときだけ出す（はじめは「すべて」だけなので出さない）
      var fl = A && A.hozon ? A.hozon.folda() : []; if (fl.indexOf(folda) < 0) folda = '';
      if (fl.length) {
        var fr = U.mk('div', 'hb-shibori'); fr.setAttribute('role', 'group'); fr.setAttribute('aria-label', 'フォルダ');
        [''].concat(fl).forEach(function (x) { var b = U.mk('button', 'hb-chip', x || 'すべて'); b.type = 'button'; b.setAttribute('aria-pressed', String(x === folda)); b.addEventListener('click', function () { folda = x; kaku(); }); fr.appendChild(b); });
        box.appendChild(fr);
      }
      l = hz.filter(function (h) { return !folda || h.f === folda; }).map(function (h) { return zenbu.filter(function (t) { return t.id === h.id; })[0] || h; });
    } else if (ima === 'shiryo') {
      tanaNarabe(feed); return;
    } else {
      l = zenbu.filter(function (t) { return t.shu === ima; });
    }
    shuBotan(aru || []);
    if (!l.length) {
      box.appendChild(U.mk('p', 'hb-nashi', ima === 'hozon' && !kotoba ? 'まだ保存したものはありません' : '見つかりませんでした'));
      return;
    }
    var kugiru = ima !== 'hozon' && l.some(function (t) { return t.shu !== l[0].shu; }), mae = '';
    if (kugiru && kotoba) l = l.map(function (t, i) { return [t, i]; }).sort(function (p, q) { return JUN.indexOf(p[0].shu) - JUN.indexOf(q[0].shu) || p[1] - q[1]; }).map(function (x) { return x[0]; });
    var mas = null;
    l.forEach(function (t, i) {
      if (kugiru && t.shu !== mae) {
        mae = t.shu;
        if (t.shu === 'douga') { box.appendChild(U.tana(U.SHU.douga, l.filter(function (x) { return x.shu === 'douga'; }))); return; }   // 動画はここでも横の棚
        box.appendChild(U.mk('h2', 'hb-midashi', U.SHU[t.shu]));
      }
      if (t.shu === 'douga' && kugiru) return;
      if (t.shu === 'douga' && ima !== 'hozon') { if (!mas) { mas = U.mk('div', 'tn-mas'); box.appendChild(mas); } mas.appendChild(U.tanaE(t)); return; }   // 動画だけのときは、2つずつ並べる
      var g = U.soto(U.samune(t)); g.classList.add('hb-dai'); box.appendChild(g);
      if (ima === 'hozon' && !kotoba) {   // 保存：行の下に、メモと［メモ・フォルダ］
        var h = hz.filter(function (x) { return x.id === t.id; })[0], w = U.mk('div', 'hb-memo'), b = U.mk('button', 'hb-memo-b'); b.type = 'button';
        w.appendChild(U.mk('p', '', h.m || '')); b.innerHTML = U.icon('memo') + '<span>' + (h.m || h.f ? 'なおす' : 'メモ・フォルダ') + '</span>'; b.setAttribute('aria-label', t.title + 'のメモとフォルダ');
        b.addEventListener('click', function () { U.memoKami(h, kaku); }); w.appendChild(b); box.appendChild(w); g.classList.add('hb-memo-ue');
      }
    });
  }
  kaku();
  if (A && A.torikomi) A.torikomi(false).then(kaku);
  if (A && A.hippari) A.hippari(kaku);
})();
