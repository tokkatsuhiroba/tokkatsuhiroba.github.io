/* 特活ひろば アプリの画面の部品（ホームとひろばの一覧で同じものを使う。2026-12-19）
 *   ・選び方（5つの活動・今月・新しいもの・次の研究会）はここ1か所
 *   ・一覧の1行（gyo）もここ1か所
 */
(function (g) {
  'use strict';
  var SHU = { jissen: '実践', goods: 'グッズ', komari: 'お悩み', kotae: '答え', news: 'ニュース', nittei: '研究会', neta: '今月のネタ', shiryo: '文科省資料', douga: '動画' };   // 呼び名はサイトと同じ「お悩み」（2027-01-02）
  var ICON = { jissen: 'hiroba', goods: 'print', komari: 'komari', kotae: 'komari', news: 'bell', shiryo: 'manabu', douga: 'douga' };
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
    return { shu: 'douga', id: 'yt-' + d[0], v: d[0], title: d[1], desc: d[2] + '・' + d[3] + '分', url: '/app/douga.html?v=' + d[0] };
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
    return ((feed && feed.items) || []).concat(DOUGA).filter(function (t) {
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
    var w = a.querySelector('.ha-gyo-e'), moto = w.innerHTML, mc = w.className, im = new Image(), soto = !g.HIROBA_WEB;
    w.className = cls; w.textContent = '';
    im.onerror = function () {
      if (soto) { soto = false; im.src = 'https://tokkatsuhiroba.github.io/a/t/' + e + '.webp'; return; }
      w.className = mc; w.innerHTML = moto;
    };
    im.alt = ''; im.src = '/app/t/' + e + '.webp'; w.appendChild(im);
    return a;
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

  g.HirobaUI = { sam: sam, mark: mark, bamenNo: bamenNo, nenMijika: nenMijika, SHU: SHU, ICON: ICON, YOUBI: YOUBI, DOUGA: DOUGA, kyonoHitotsu: kyonoHitotsu, KATSUDO: KATSUDO, katsudoNo: katsudoNo, kongetsu: kongetsu,
    atarashii: atarashii, tsugiNittei: tsugiNittei, shimekiri: shimekiri, tsukiNoNittei: tsukiNoNittei, hiNoNittei: hiNoNittei, ymd: ymd,
    gyo: gyo, mk: mk, icon: icon };
})(window);
