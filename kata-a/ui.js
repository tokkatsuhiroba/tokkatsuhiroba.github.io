/* 特活ひろば アプリの画面の部品（ホームとひろばの一覧で同じものを使う。2026-12-19）
 *   ・選び方（5つの活動・今月・新しいもの・次の研究会）はここ1か所
 *   ・一覧の1行（gyo）もここ1か所
 */
(function (g) {
  'use strict';
  var SHU = { jissen: '実践', goods: 'グッズ', komari: 'お悩み', kotae: '答え', news: 'ニュース', nittei: '研究会', neta: '今月のネタ', shiryo: '文科省資料', douga: '動画', manabi: 'みんなの学び' };   // 呼び名はサイトと同じ「お悩み」（2027-01-02）
  var ICON = { jissen: 'hiroba', goods: 'print', komari: 'komari', kotae: 'komari', news: 'bell', shiryo: 'manabu', douga: 'douga', manabi: 'hiroba' };
  var YOUBI = ['日', '月', '火', '水', '木', '金', '土'];
  // 文部科学省 公式チャンネル（mextchannel）の特別活動の動画（2026-12-20 依頼「すぐ出るように」「アプリで見たい」）。
  //   元は国立教育政策研究所の「小学校特別活動映像資料」2ページ。番号と題名は YouTube で確かめた（30本）。
  //   表はここ1か所。学ぶの「動画」（hiroba.js）に並び、押すと動画の画面（douga.html）で見る
  var DOUGA = [
    ['TAFLPYbblKE', '学級会をしよう（入門期の学級会）', '学級活動(1)・低学年の子ども向け', 11],
    ['RFTx54MW1j0', '学級会を開こう', '学級活動(1)・中高学年の子ども向け', 15],
    ['Quzd_1wLM_o', '計画委員会の進め方', '学級活動(1)・中高学年の子ども向け', 10],
    ['mNjfIBhpqS8', 'よりよい話合いにするために', '学級活動(1)・中高学年の子ども向け', 15],
    ['xXVfL1T8G5A', '係活動をしよう', '学級活動(1)・中学年の子ども向け', 11],
    ['nTSOvS9rgIg', '学級集会を開こう', '学級活動(1)・子ども向け', 11],
    ['0Xb1XnKG-GM', '学級活動(1)の指導の工夫〈学級会編〉', '先生向け', 20],
    ['8il67HbTXZY', '学級活動(1)の指導の工夫〈係活動編〉', '先生向け', 16],
    ['hvVFakabrQQ', '学級活動(1)の指導の工夫〈学級集会活動編〉', '先生向け', 11],
    ['D626c0MN2s0', 'みのまわりのせいりせいとん', '学級活動(2)・低学年の授業で使える', 7],
    ['LyPTWYnQkzY', 'すききらいのない食べ方', '学級活動(2)・低学年の授業で使える', 8],
    ['8ms0ZS1YQJI', '大切な友達', '学級活動(2)・中学年の授業で使える', 7],
    ['PhbGY_0dSUA', '感せんしょうからの身の守り方', '学級活動(2)・中学年の授業で使える', 9],
    ['UAe8k4oYGM4', 'SNSとの上手な付き合い方', '学級活動(2)・高学年の授業で使える', 8],
    ['PXdO7WbEiEE', '学級活動(2)の指導について', '先生向け', 15],
    ['NJwrlI8X5-Q', '当番のしごと', '学級活動(3)・低学年の授業で使える', 9],
    ['R-573DRHAww', '学びのパワーアップ', '学級活動(3)・高学年の授業で使える', 14],
    ['_TUti-GTDYA', '学級活動(3)の指導について', '先生向け', 19],
    ['afUZ0NUGouU', '児童会活動ってどんなことをするの？', '児童会活動・子ども向け', 8],
    ['c8sV5dHdbAw', '代表委員会ってどんなことをするの？', '児童会活動・子ども向け', 11],
    ['rEJRRXDar_o', '委員会活動ってどんなことをするの？', '児童会活動・子ども向け', 8],
    ['afK4gBM_xR0', '児童会活動の指導のポイント', '先生向け', 10],
    ['SO0L9x9BATc', '代表委員会の指導のポイント', '先生向け', 10],
    ['FZelgzWmM4I', '委員会活動の指導のポイント', '先生向け', 10],
    ['hPofDvget7A', 'クラブ活動を始めよう', 'クラブ活動・子ども向け', 8],
    ['Fg8ZxYXWMuc', '工夫してよりよいクラブ活動にしよう', 'クラブ活動・子ども向け', 9],
    ['AyglqOuIQh0', 'クラブの成果を発表しよう', 'クラブ活動・子ども向け', 6],
    ['WTAVqTEUvgk', 'クラブ活動の指導のポイント（基礎編）', '先生向け', 12],
    ['J1i22H6DmLI', 'クラブ活動の指導のポイント（実践編）', '先生向け', 10],
    ['u3Bj6rroYpM', 'クラブ活動の指導のポイント（設置・所属編）', '先生向け', 7]
  ].map(function (d) {
    return { shu: 'douga', id: 'yt-' + d[0], v: d[0], title: d[1], desc: d[2] + '・' + d[3] + '分', e: 'https://i.ytimg.com/vi/' + d[0] + '/mqdefault.jpg', url: '/app/douga.html?v=' + d[0] };
  });

  /* 5つの活動（2027-01-02。サイトのホームと同じ並び）。決まりはここ1か所
     [印, 名前, 実践の分類（scene）, 題や説明のことば, グッズぜんぶを入れるか]
     ★グッズは今ぜんぶ学級会のもの。ほかの活動のグッズが届いたら、ことばで分かれる */
  var KATSUDO = [
    ['gakkyu', '学級会', '学級活動(1)', /学級会|議題|計画委員会|学級活動\(1\)/, true],
    ['jido', '児童会', '児童会活動', /児童会|代表委員会|(^|[^画])委員会/],
    ['club', 'クラブ', 'クラブ活動', /クラブ/],
    ['gyoji', '学校行事', '学校行事', /学校行事|運動会|音楽会|学芸会|卒業式|入学式|遠足|修学旅行/],
    ['tate', '縦割り', '縦割り', /縦割り|縦わり|たてわり|異学年/]
  ];
  function katsudoNo(k, feed) {
    var x = KATSUDO.filter(function (y) { return y[0] === k; })[0];
    if (!x) return [];
    return ((feed && feed.items) || []).concat(DOUGA, (feed && feed.manabi) || []).filter(function (t) {
      if (t.shu === 'manabi') return t.k === k || (k === 'tate' && x[3].test(t.title + ' ' + t.desc));   // 場面は「みんなの学び」の内容の分け方から
      if (t.shu === 'news' || t.shu === 'kotae') return false;
      // 実践は先生が選んだ分類を先に見る。縦割りだけは分類に無いので、ことばで
      if (t.shu === 'jissen' && t.scene && k !== 'tate') return t.scene === x[2];
      if (t.shu === 'goods' && x[4]) return !KATSUDO.some(function (y) { return !y[4] && y[3].test(t.title); });
      return x[3].test((t.title || '') + ' ' + (t.desc || ''));
    });
  }

  function ikko(t) { return t.shu === 'jissen' || t.shu === 'goods'; }
  function tsukiNo(feed, m) {
    return (feed.items || []).filter(function (t) { return ikko(t) && t.tsuki && t.tsuki.indexOf(m) >= 0; });
  }
  // 今日の1つ：その月のもの（無ければ実践とグッズぜんぶ）から、日がわりで1つ
  function kyonoHitotsu(feed, hi) {
    if (!feed) return null;
    var m = hi.getMonth() + 1, kouho = tsukiNo(feed, m);
    if (!kouho.length) kouho = (feed.items || []).filter(ikko);
    if (!kouho.length) return null;
    var n = Math.floor(Date.UTC(hi.getFullYear(), hi.getMonth(), hi.getDate()) / 86400000);
    return kouho[n % kouho.length];
  }
  function kongetsu(feed, hi) {
    return tsukiNo(feed, hi.getMonth() + 1).slice(0, 6);
  }
  function atarashii(feed, n) {
    return (feed.items || []).filter(function (t) { return t.date && t.shu !== 'kotae'; })
      .sort(function (a, b) { return b.date < a.date ? -1 : b.date > a.date ? 1 : 0; }).slice(0, n || 3);
  }
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function tsugiNittei(feed, hi) {
    var kyo = ymd(hi);
    var e = (feed.nittei || []).filter(function (x) { return (x.day2 || x.day) >= kyo; })
      .sort(function (a, b) { return a.day < b.day ? -1 : 1; })[0];
    if (!e) return null;
    var p = e.day.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]);
    var ato = Math.round((d - new Date(hi.getFullYear(), hi.getMonth(), hi.getDate())) / 86400000);
    return { e: e, tsuki: +p[1], hi: +p[2], youbi: YOUBI[d.getDay()], ato: ato };
  }
  function hiduke(t) { return t.date ? +t.date.slice(5, 7) + '/' + +t.date.slice(8, 10) : ''; }

  // 研究会のカレンダー（2026-12-19）。日程は day〜day2（day2 が無ければ1日だけ）。日付は 'YYYY-MM-DD' の字のまま比べる
  function owari(e) { return e.day2 || e.day; }
  function pad(n) { return ('0' + n).slice(-2); }
  function tsukiNoNittei(feed, y, m) {
    var a = y + '-' + pad(m) + '-01', b = y + '-' + pad(m) + '-31';
    return (feed.nittei || []).filter(function (e) { return e.day <= b && owari(e) >= a; })
      .sort(function (p, q) { return p.day < q.day ? -1 : p.day > q.day ? 1 : 0; });
  }
  function hiNoNittei(feed, ymdS) {
    return (feed.nittei || []).filter(function (e) { return e.day <= ymdS && owari(e) >= ymdS; });
  }

  // 申込みの締切が2週間以内の会（2027-01-02）。締切のいちばん近い1つ
  function shimekiri(feed, hi) {
    var a = ymd(hi), b = ymd(new Date(hi.getFullYear(), hi.getMonth(), hi.getDate() + 14));
    return ((feed && feed.nittei) || []).filter(function (e) { return e.shime && e.shime >= a && e.shime <= b; })
      .sort(function (p, q) { return p.shime < q.shime ? -1 : 1; })[0] || null;
  }

  function mk(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }
  function icon(name, size) {
    if (!g.haIcon) return '';
    if (g.HA_ICONS && !g.HA_ICONS[name]) name = 'hiroba';   // まだ無いアイコンは、代わりの形で
    return g.haIcon(name, size);
  }
  // 「2年・3年・4年・5年・6年」→「2〜6年」（3つ以上つづくときだけ）
  function nenMijika(s) {
    var n = (s.match(/[1-6](?=年)/g) || []).map(Number);
    if (n.length < 3 || s.replace(/[1-6]年|[・,、\s]/g, '') || n.some(function (x, i) { return i && x !== n[i - 1] + 1; })) return s;
    return n.length === 6 ? '全学年' : n[0] + '〜' + n[n.length - 1] + '年';
  }
  // 一覧の1行（LINE のトーク一覧のように：左に印・題名・1行・右に日付）
  function gyo(t) {
    var a = mk('a', 'ha-gyo');
    a.setAttribute('href', t.url);
    var m = mk('span', 'ha-gyo-e'); m.innerHTML = icon(t.icon || ICON[t.shu] || 'hiroba');
    var c = mk('span', 'ha-gyo-naka');
    c.appendChild(mk('span', 'ha-gyo-shu', (SHU[t.shu] || '') + (t.nen ? '・' + nenMijika(t.nen) : '')));
    c.appendChild(mk('span', 'ha-gyo-t', t.title));
    if (t.desc) c.appendChild(mk('span', 'ha-gyo-d', t.desc));
    a.appendChild(m); a.appendChild(c);
    var h = hiduke(t); if (h) a.appendChild(mk('time', 'ha-gyo-hi', h));
    return a;
  }

  // しるしの代わりに小さい絵（2027-01-02）。アプリにまだ無い絵はサイトから、それも無ければ元のしるしのまま
  function sam(a, e, cls) {
    var w = a.querySelector('.ha-gyo-e'), moto = w.innerHTML, mc = w.className, im = new Image(), soto = !g.HIROBA_WEB && !/^https:/.test(e);
    w.className = cls; w.textContent = '';
    im.onerror = function () {
      if (soto) { soto = false; im.src = 'https://tokkatsuhiroba.github.io/a/t/' + e + '.webp'; return; }
      w.className = mc; w.innerHTML = moto;
    };
    im.alt = ''; im.loading = 'lazy'; im.src = /^https:/.test(e) ? e : '/app/t/' + e + '.webp'; w.appendChild(im);
    return a;
  }
  // チラシのある1行：押すと、チラシを画面いっぱいに出す（2027-01-02「押したらチラシがバーンって出るように」）
  function chirashi(t, chiisai) {
    var a = sam(gyo(t), t.e, chiisai ? 'h-chirashi' : 'n-sam');
    a.setAttribute('aria-haspopup', 'dialog');
    a.addEventListener('click', function (ev) { ev.preventDefault(); ookiku(t, a); });
    return a;
  }
  function ookiku(t, moto) {
    var d = mk('div', 'h-oo'), ue = mk('div', 'h-oo-ue'), naka = mk('div', 'h-oo-naka'), im = new Image(), soto = !g.HIROBA_WEB;
    d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', t.title + 'のチラシ');
    var toji = mk('button', 'ha-b', 'とじる'); toji.type = 'button';
    var iku = mk('a', 'ha-b', '研究会を見る'); iku.setAttribute('href', t.url);
    ue.appendChild(toji); ue.appendChild(iku); naka.appendChild(im); d.appendChild(ue); d.appendChild(naka);
    im.alt = t.title + 'のチラシ';
    im.onerror = function () {
      if (soto) { soto = false; im.src = 'https://tokkatsuhiroba.github.io/a/t/' + t.e + '-dai.webp'; return; }
      location.href = t.url;   // 大きい絵が無いときは、これまでどおり研究会の画面へ
    };
    im.src = '/app/t/' + t.e + '-dai.webp';
    im.addEventListener('click', function (ev) {   // 押した所を中心に、大きく・もどす
      var r = im.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height, z = naka.classList.toggle('h-oo-zoom');
      if (z) { naka.scrollLeft = x * naka.scrollWidth - naka.clientWidth / 2; naka.scrollTop = y * naka.scrollHeight - naka.clientHeight / 2; }
    });
    function owaru() { document.removeEventListener('keydown', key); document.documentElement.classList.remove('h-oo-aki'); d.remove(); moto.focus({ preventScroll: true }); }
    function key(ev) { if (ev.key === 'Escape') owaru(); else if (ev.key === 'Tab') { ev.preventDefault(); (document.activeElement === toji ? iku : toji).focus(); } }
    toji.addEventListener('click', owaru); document.addEventListener('keydown', key);
    naka.addEventListener('click', function (ev) { if (ev.target === naka) owaru(); });
    document.body.appendChild(d); document.documentElement.classList.add('h-oo-aki'); toji.focus({ preventScroll: true });
  }
  // どの場面のものか（KATSUDO の番目。分からなければ -1）。写真がない行に、場面の色とマークを出すのに使う
  function bamenNo(t) {
    if (t.shu === 'news' || t.shu === 'shiryo' || t.shu === 'nittei') return -1;
    for (var i = 0; i < KATSUDO.length; i++) if (katsudoNo(KATSUDO[i][0], { items: [t] }).indexOf(t) >= 0) return i;
    return -1;
  }
  function mark(a, no) {
    if (no < 0) return a;
    var w = a.querySelector('.ha-gyo-e'), im = mk('img', ''); w.className += ' ha-mark ha-mark-' + no; w.textContent = '';
    im.alt = ''; im.src = '/app/e/f-' + no + '.svg'; w.appendChild(im);
    return a;
  }

  /* どの1行にも、左に小さい絵（2027-01-02「サムネイルは基本全部に」）。決まりはここ1か所
       写真・表紙・グッズの絵 → 無ければ 場面の色とマーク → 研究会とニュースは日付 → 種類のしるし */
  function fuda(a, t) {
    var w = a.querySelector('.ha-gyo-e'), no = bamenNo(t), hi = t.shu === 'nittei' ? t.day : t.shu === 'news' ? t.date : '';
    if (t.men) {   // 4つの内容：場面の絵を4つ
      w.className += ' ha-mark ha-yotsu'; w.textContent = '';
      [0, 1, 2, 3].forEach(function (i) { var im = mk('img', ''); im.alt = ''; im.src = '/app/e/f-' + i + '.svg'; w.appendChild(im); });
    } else if (no >= 0) mark(a, no);
    else if (hi) { w.className += ' ha-hi'; w.textContent = ''; w.appendChild(mk('small', '', +hi.slice(5, 7) + '月')); w.appendChild(mk('b', '', String(+hi.slice(8, 10)))); }
    else w.className += ' ha-shirushi';
    return a;
  }
  function samune(t, chiisai) { var a = samune1(t, chiisai); a.haT = t.moto || t; return a; }   // haT＝長押しのときに使う中身
  function samune1(t, chiisai) {
    if (/^chirashi-/.test(t.e || '') && t.shu === 'nittei') return chirashi(t, chiisai);
    var a = fuda(gyo(t), t), e = t.shu === 'goods' ? t.id : t.e;
    return e ? sam(a, e, chiisai ? 'h-chirashi' : 'n-sam') : a;
  }
  function soto(a) { if (g.HIROBA_WEB && /^https?:/.test(a.getAttribute('href'))) { a.target = '_blank'; a.rel = 'noopener noreferrer'; } return a; }   // 外の資料は新しいタブ
  /* 横に指で流せる棚（2027-01-02「縦に長く並んで使いにくい」）。tate＝縦長の表紙 */
  function tanaE(t) {
    var a = soto(samune(t)); a.className = 'tn-1'; return a;
  }
  function tana(midashi, l, tate, zenbu) {
    var s = mk('section', 'tn' + (tate ? ' tn-tate' : '')), ue = mk('div', 'tn-ue'), r = mk('div', 'tn-r');
    ue.appendChild(mk('h2', '', midashi)); s.setAttribute('aria-label', midashi);
    if (zenbu) { var z = mk('a', 'tn-z', 'ぜんぶ見る'); z.setAttribute('href', zenbu); ue.appendChild(z); }
    [['前へ', -1], ['次へ', 1]].forEach(function (x) {   // マウスで使うとき用（指のときは出さない）
      var b = mk('button', 'tn-b' + (x[1] > 0 ? ' tn-tsugi' : '')); b.type = 'button'; b.innerHTML = icon('back'); b.setAttribute('aria-label', midashi + 'の' + x[0]);
      b.addEventListener('click', function () { r.scrollBy({ left: x[1] * r.clientWidth * .8, behavior: 'smooth' }); }); ue.appendChild(b);
    });
    l.forEach(function (t) { r.appendChild(tanaE(t)); });
    s.appendChild(ue); s.appendChild(r);
    return s;
  }

  /* ── 下から出る紙（長押し・メモとフォルダで同じもの）── */
  function kami(na, naka) {
    var m = mk('div', 'ha-mado'), n = mk('div', 'ha-mado-naka ha-kami'), mae = document.activeElement;
    n.setAttribute('role', 'dialog'); n.setAttribute('aria-modal', 'true'); n.setAttribute('aria-label', na); n.tabIndex = -1;
    function toji() { document.removeEventListener('keydown', key); m.remove(); if (mae && mae.focus) mae.focus({ preventScroll: true }); }
    function key(ev) { if (ev.key === 'Escape') toji(); }
    m.addEventListener('click', function (ev) { if (ev.target === m) toji(); });
    document.addEventListener('keydown', key);
    naka(n, toji); m.appendChild(n); document.body.appendChild(m); n.focus({ preventScroll: true });
    return toji;
  }
  function botan(ic, ji, f, shu) { var b = mk('button', 'ha-b' + (shu ? ' ha-b--shu' : '')); b.type = 'button'; b.innerHTML = (ic ? icon(ic, 20) : '') + '<span>' + ji + '</span>'; b.addEventListener('click', f); return b; }
  // みんなに送れる住所（サイトの住所。動画は YouTube）
  function sotoUrl(t) {
    if (t.v) return 'https://youtu.be/' + t.v;
    return /^https?:/.test(t.url) ? t.url : 'https://tokkatsuhiroba.github.io/' + t.url.replace(/^\/app\/nittei/, 'nittei').replace(/^\/(site\/)?/, '');
  }
  function kyoyu(t) {
    var d = { title: t.title, url: sotoUrl(t) }, S = g.Capacitor && g.Capacitor.Plugins && g.Capacitor.Plugins.Share;
    (S ? S.share(d) : navigator.share ? navigator.share(d) : Promise.reject())['catch'](function () {});
  }
  /* 長押し（2027-01-02）：中身を少し見せて、保存・カレンダー・共有。アプリだけ。
       同じことは、押して開いた画面の［保存］や研究会の画面でもできる */
  function nagaoshi(t) {
    var A = g.HirobaApp, moto = t.shu === 'nittei' && !t.id ? Object.assign({ id: 'nt-' + t.day + '-' + t.title }, t) : t;
    A.buru();
    kami(t.title, function (n, toji) {
      var e = samune1(t).firstChild; e.classList.add('ha-k-e'); n.appendChild(e);
      n.appendChild(mk('p', 'ha-k-shu', (SHU[t.shu] || '') + (t.nen ? '・' + nenMijika(t.nen) : '')));
      n.appendChild(mk('p', 'ha-mado-h', t.title));
      if (t.desc) n.appendChild(mk('p', 'ha-mado-b', t.desc));
      var te = mk('div', 'ha-k-te');
      te.appendChild(botan('save', A.hozon.aru(moto.id) ? '保存を外す' : '保存', function () { var on = A.hozon.kaeru(moto); toji(); A.shirase(on ? '保存しました。「学ぶ」の左上の［保存］に入ります。' : '保存を外しました。'); }));
      if (t.shu === 'nittei' && t.day && A.calendar) te.appendChild(botan('calendar', 'カレンダー', function () { toji(); A.calendar(t)['catch'](function () {}); }));
      te.appendChild(botan('share', '共有', function () { toji(); kyoyu(t); }));
      n.appendChild(te);
      n.appendChild(botan('', '開く', function () { toji(); if (/^https?:/.test(t.url)) g.open(t.url, '_blank'); else A.hiraku(t.url); }, true));
      n.appendChild(botan('', 'とじる', toji));
    });
  }
  (function () {
    if (g.HIROBA_WEB || !g.HirobaApp || !g.HirobaApp.hozon) return;
    document.documentElement.classList.add('ha-naga');   // iPhone のリンクの見本を出さない
    var t0 = 0, x = 0, y = 0, tome = false, mati = null, hajime = 0;   // mati：まだ紙を出していない、押されている物
    function dasu() { var t = mati; yameru(); tome = true; nagaoshi(t); }
    function yameru() { clearTimeout(t0); mati = null; }
    addEventListener('touchstart', function (ev) {
      yameru(); tome = false;
      var a = ev.target.closest && ev.target.closest('a'); if (!a || !a.haT || ev.touches.length > 1) return;
      x = ev.touches[0].clientX; y = ev.touches[0].clientY;
      mati = a.haT; hajime = ev.timeStamp; t0 = setTimeout(dasu, 450);
    }, { passive: true });
    addEventListener('touchmove', function (ev) { var p = ev.touches[0]; if (Math.abs(p.clientX - x) > 10 || Math.abs(p.clientY - y) > 10) yameru(); }, { passive: true });
    // はなしたときに、下の行も紙のボタンも押されないように
    // iPhone が重いと、はなした知らせが時計より先に来る。そのときは押していた長さで決める
    addEventListener('touchend', function (ev) { if (mati && ev.timeStamp - hajime >= 450) dasu(); yameru(); if (tome) { ev.preventDefault(); tome = false; } }, { passive: false });
    addEventListener('touchcancel', function () { yameru(); tome = false; });
  })();

  /* 保存したものの、ひとことメモとフォルダ。フォルダは入れなくてよい */
  function memoKami(h, owattara) {
    var A = g.HirobaApp, f = h.f || '';
    kami('メモとフォルダ', function (n, toji) {
      n.appendChild(mk('p', 'ha-mado-h', h.title));
      var l1 = mk('label', 'ha-k-l', 'ひとことメモ'), t = mk('textarea', 'ha-k-i'); t.maxLength = 100; t.rows = 2; t.value = h.m || ''; t.placeholder = '例：来月の学級会で使う'; l1.appendChild(t); n.appendChild(l1);
      n.appendChild(mk('p', 'ha-k-l', 'フォルダ（入れなくてもよい）'));
      var r = mk('div', 'ha-k-f'); r.setAttribute('role', 'group'); r.setAttribute('aria-label', 'フォルダ'); n.appendChild(r);
      var s = mk('input', 'ha-k-i'); s.type = 'text'; s.maxLength = 12; s.placeholder = '新しいフォルダの名前'; s.setAttribute('aria-label', '新しいフォルダの名前'); n.appendChild(s);
      function narabe() {
        r.textContent = '';
        [''].concat(A.hozon.folda()).forEach(function (x) {
          var b = mk('button', 'hb-chip', x || 'なし'); b.type = 'button'; b.setAttribute('aria-pressed', String(!s.value.trim() && x === f));
          b.addEventListener('click', function () { f = x; s.value = ''; narabe(); }); r.appendChild(b);
        });
      }
      s.addEventListener('input', narabe); narabe();
      n.appendChild(mk('p', 'ha-k-chu', g.HIROBA_WEB ? 'このブラウザの中だけに残ります' : 'この iPhone の中だけに残ります'));
      n.appendChild(botan('', 'できた', function () { A.hozon.kaku(h.id, t.value.trim(), s.value.trim() || f); A.buru('ok'); toji(); owattara(); }, true));
      n.appendChild(botan('', 'とじる', toji));
    });
  }

  g.HirobaUI = { memoKami: memoKami, samune: samune, soto: soto, tana: tana, tanaE: tanaE, sam: sam, chirashi: chirashi, mark: mark, bamenNo: bamenNo, nenMijika: nenMijika, SHU: SHU, ICON: ICON, YOUBI: YOUBI, DOUGA: DOUGA, kyonoHitotsu: kyonoHitotsu, KATSUDO: KATSUDO, katsudoNo: katsudoNo, kongetsu: kongetsu,
    atarashii: atarashii, tsugiNittei: tsugiNittei, shimekiri: shimekiri, tsukiNoNittei: tsukiNoNittei, hiNoNittei: hiNoNittei, ymd: ymd,
    gyo: gyo, mk: mk, icon: icon };
})(window);
