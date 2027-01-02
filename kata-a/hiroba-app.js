/* 特活ひろば アプリ｜サイトのどのページにも差しこむ「アプリだけの部品」
 *
 *   ★ <head> の中で、ふつうの <script>（defer なし）として読みこむ。
 *     サイトの送る仕組み（fetch）や写真の入力より先に動く必要があるため。
 *   ★ ブラウザ（Safari など）で開いたときは、何もしない。
 *     サイトの「A」の形（tools/site-a/kata_a.py が HIROBA_WEB を付ける）のときだけ、帯・タブ・1つずつ見せる所を使う
 *
 *   ここでやること
 *     1. 下のタブ（ホーム／ひろば／送る／困りごと／設定）
 *     2. 保存の控え（localStorage → iPhoneの保存領域。アプリを消すまで残る）
 *     3. 新しい版の取りこみ（GitHub Pages から。圏外なら入っている版のまま）
 *     4. 圏外で「送る」を押したら、つながったときに送る
 *     5. 書きかけの下書きを残す
 *     6. 写真の顔さがし・顔ぼかし、カメラで撮る
 *     7. 投稿の「通報」「表示しない」
 *     8. 通知（Firebase）と、日程・時期のお知らせ（iPhoneの中だけ）
 */
(function (g) {
  'use strict';
  var C = g.Capacitor;
  var WEB = !!g.HIROBA_WEB;
  if (!WEB && (!C || !C.isNativePlatform || !C.isNativePlatform())) return;
  var P = WEB ? {} : (C.Plugins || {});

  /* 写真の「全画面」（requestFullscreen）はアプリの中では使わせない。
     WKWebView が全画面に入るとアプリが落ちる（2026-12-19 試し用 iPhone で SIGABRT）。
     サイトは全画面が無い端末では「画面いっぱいの表示」に自分で回るので、命令を無くすだけでよい */
  if (!WEB) try {
    var EP = g.Element && g.Element.prototype;
    if (EP) ['requestFullscreen', 'webkitRequestFullscreen', 'webkitRequestFullScreen'].forEach(function (k) { if (EP[k]) EP[k] = undefined; });
    ['fullscreenEnabled', 'webkitFullscreenEnabled'].forEach(function (k) {
      try { Object.defineProperty(document, k, { value: false, configurable: true }); } catch (e) { document[k] = false; }
    });
  } catch (e) {}

  var SITE = 'https://tokkatsuhiroba.github.io/';
  var OKURU_URL = 'https://script.google.com/macros/s/AKfycbwb0xkl5HpPDX2WqSov42N8L2FkAVD6ZYx5sbbs_7r332mmsRYY8_VYDyfD29yqKHCH/exec';
  var BUNDLE_AT = (g.HIROBA_BUNDLE_AT || '0');   // make-www.mjs が書く（入っている版の作った時こく）
  var PAGES = ['index', 'shiru', 'manabu', 'atsumaru', 'komari', 'bansho', 'news', 'okuru', 'shirabe', 'manabi'];
  var OMOI = { bansho: 1 };                       // 重いページ。Wi-Fi のときだけ取りこむ
  var K = 'tokkatsu.app.';

  /* ── 小さな道具 ─────────────────────────────── */
  function yomu(k, d) { try { var v = localStorage.getItem(K + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function kaku(k, v) { try { localStorage.setItem(K + k, JSON.stringify(v)); } catch (e) {} }
  function hash(s) { var h = 5381, i = s.length; while (i) h = (h * 33) ^ s.charCodeAt(--i); return (h >>> 0).toString(36) + ':' + s.length; }
  function pageName() {
    var p = decodeURIComponent(location.pathname.split('/').pop() || 'index.html');
    return p.replace(/\.html$/, '');
  }
  var isAppPage = WEB ? /\/((index|ichiran|nittei|douga)(\.html)?)?$/.test(location.pathname) : /^\/app\//.test(location.pathname) || location.pathname === '/' || location.pathname === '/index.html';
  // 組み上がったら動かす物。app/owari.js（見せる直前）か DOMContentLoaded の、早いほうで1回だけ
  var junbi = [], junbiZumi = false;
  function onReady(fn) { if (junbiZumi || document.readyState === 'complete' || (document.readyState !== 'loading' && !document.querySelector('script[src="/app/owari.js"]'))) fn(); else junbi.push(fn); }
  g.haJunbi = function () { if (junbiZumi) return; junbiZumi = true; junbi.splice(0).forEach(function (f) { try { f(); } catch (e) { setTimeout(function () { throw e; }); } }); };
  document.addEventListener('DOMContentLoaded', g.haJunbi);

  /* 画面の上下のはしまで使う指定を、どのページにも付ける（2027-01-02）。
     無いページでは、はしの余白（safe-area）が 0 になり、帯が時計の下にもぐる */
  onReady(function () {
    var m = document.querySelector('meta[name="viewport"]');
    if (!m) { m = document.createElement('meta'); m.setAttribute('name', 'viewport'); m.setAttribute('content', 'width=device-width, initial-scale=1'); document.head.appendChild(m); }
    var c = m.getAttribute('content') || m.content || '';
    if (!/viewport-fit/.test(c)) m.setAttribute('content', c + ', viewport-fit=cover');
  });

  /* 説明の文（サイトの「〜とは？」など）は、アプリでは初めの1回だけ出す（2026-12-19 依頼）。
     隠す節は app.css の html.ha-igi-mita の決まり1か所 */
  if (!isAppPage && pageName() === 'index') {
    if (yomu('igiMita', false)) document.documentElement.classList.add('ha-igi-mita');
    else kaku('igiMita', true);
  }

  var toastT;
  function shirase(msg, ms) {
    onReady(function () {
      var t = document.getElementById('ha-toast');
      if (!t) { t = document.createElement('div'); t.id = 'ha-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
      t.textContent = msg; t.className = 'ha-toast ha-toast--mie';
      clearTimeout(toastT); toastT = setTimeout(function () { t.className = 'ha-toast'; }, ms || 3500);
    });
  }

  // ブルッ（アプリだけ。古い版のアプリには無いので、だまって何もしない）
  function buru(k) { var T = P.HirobaTools; if (!WEB && T && T.buru) try { Promise.resolve(T.buru({ k: k || 'karui' }))['catch'](function () {}); } catch (e) {} }

  /* 自分で作る確かめの窓（alert/confirm は使わない）。えらんだ番号を返す */
  function tou(midashi, bun, botan) {
    return new Promise(function (ok) {
      var m = document.createElement('div');
      m.className = 'ha-mado';
      m.innerHTML = '<div class="ha-mado-naka" role="dialog" aria-modal="true"><p class="ha-mado-h"></p><p class="ha-mado-b"></p><div class="ha-mado-te"></div></div>';
      m.querySelector('.ha-mado-h').textContent = midashi;
      m.querySelector('.ha-mado-b').textContent = bun;
      botan.forEach(function (b, i) {
        var e = document.createElement('button');
        e.type = 'button'; e.textContent = b; e.className = i === 0 ? 'ha-b ha-b--shu' : 'ha-b';
        e.addEventListener('click', function () { m.remove(); ok(i); });
        m.querySelector('.ha-mado-te').appendChild(e);
      });
      document.body.appendChild(m);
    });
  }

  /* ── 利用規約への同意（App Store の決まり 1.2。2026-12-19）──────────
     はじめて送る（実践・相談・答え）前に、同意の窓を出す。同意したら二度と出さない。
     規約（app/kiyaku.html）を大きく変えたら KIYAKU_BAN を上げる → もう一度聞く。通報は同意なしで送れる */
  var KIYAKU_BAN = '2026-12-19';
  var KIYAKU_FORM = { 'okuru-f': 1, 'komari-f': 1, 'kotae-f': 1 };
  document.addEventListener('submit', function (ev) {
    var f = ev.target;
    if (WEB || !f || !KIYAKU_FORM[f.id] || yomu('kiyaku', '') === KIYAKU_BAN) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    tou('送る前に、利用規約に同意してください',
      '子どもの顔・名前・学校名を載せない、悪口を書かない、などの決まりです。決まりに合わない投稿は消すことがあります。',
      ['同意して送る', '利用規約を読む', 'やめる']).then(function (i) {
      if (i === 0) {
        kaku('kiyaku', KIYAKU_BAN);
        if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
      } else if (i === 1) hiraku('/app/kiyaku.html');
    });
  }, true);

  /* ── 1. ページの行き先 ─────────────────────────────
     行き先はいつも /site/〇〇.html。取りこんだ新しい版があれば、iPhone 側の HirobaRouter
     （CapacitorView.swift）がそちらを出す。★Capacitor 9 は /_capacitor_file_/ へページごと移れない（2026-12-19） */
  function dlMap() { return yomu('dl', {}); }
  function pageUrl(name, hashPart) {
    return '/site/' + name + '.html' + (hashPart || '');
  }
  // アプリを新しくしたら（入っている版の時こくが変わったら）、前に取りこんだ古い版を消す。
  // 消さないと、Router が古い取りこみを出し続けて、アプリに入れた新しいページが見えない
  (function () {
    if (yomu('dlBundleAt', '') === BUNDLE_AT) return;
    var fs = P.Filesystem;
    kaku('dl', {}); kaku('dlToki', 0); kaku('dlBundleAt', BUNDLE_AT);
    try { localStorage.removeItem(K + 'dlBase'); } catch (e) {}
    if (fs) fs.rmdir({ directory: 'DATA', path: 'site', recursive: true })['catch'](function () {});
  })();
  function hiraku(href) {
    // 'komari.html#k-…' / '/app/settei.html' / 'https://…'
    if (/^https?:/.test(href)) {
      if (href.indexOf(SITE) === 0) href = href.slice(SITE.length) || 'index.html';
      else { location.href = href; return; }
    }
    if (href.charAt(0) === '/') { location.href = href; return; }
    var m = href.match(/^([^#?]*?)(?:\.html)?([?#].*)?$/);
    var name = (m && m[1]) || 'index';
    if (PAGES.indexOf(name) < 0 && !/^toshin-an/.test(name)) { location.href = '/site/' + href; return; }
    location.href = pageUrl(name, m && m[2]);
  }
  g.HirobaFeed = function () {
    var a = yomu('feed', null), b = g.HIROBA_FEED_BUNDLE;
    if (!a) return b; if (!b) return a;
    if (!(a.tsukutta > b.tsukutta)) return b;
    (a.items || []).forEach(function (t) { if (t.shu === 'news' && t.url === 'news.html') t.url = 'news.html#n-' + t.id; });   // 前の道具で作った一覧でも、押した記事へ
    // サイトから取りこんだ一覧に申込みの締切やチラシの絵が無いときは、アプリに入っている分で補う（サイト側の道具が新しくなるまで）
    (a.nittei || []).forEach(function (e) {
      (b.nittei || []).some(function (x) { if (x.title !== e.title || x.day !== e.day) return false; if (!e.shime && x.shime) e.shime = x.shime; if (!e.e && x.e) e.e = x.e; return true; });
    });
    if (!a.manabi) a.manabi = b.manabi;
    (a.items || []).forEach(function (t) { if (!t.e && t.shu === 'jissen') (b.items || []).some(function (x) { if (x.id !== t.id) return false; if (x.e) t.e = x.e; return true; }); });
    return a;
  };
  g.HirobaApp = { buru: buru, hiraku: hiraku, pageUrl: pageUrl, shirase: shirase, tou: tou };

  /* 配るファイル（PDF など）はアプリに入れていない。サイトのほうの住所にして返す。ちがうものは ''
     （2027-01-02：答申のページの PDF が、アプリの中の無い場所を開いて行き止まりになっていた） */
  function sotoNoFile(h) {
    if (WEB) return '';
    var m = /^(?:\.\/|\/site\/|capacitor:\/\/localhost\/site\/)?(downloads\/[^?#]+\.(?:pdf|docx?|xlsx?|pptx?|zip))/i.exec(h || '');
    return m ? SITE + m[1] : '';
  }
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a[href]');
    var s = a && !ev.defaultPrevented && sotoNoFile(a.getAttribute('href'));
    if (s) { ev.preventDefault(); location.href = s; }
  }, false);
  /* 絵が出なかったとき、1回だけ出し直す。
     取りこんだ新しいページの新しい絵（アプリにまだ無い）→ サイトから。サイトの絵が圏外で出ない → アプリの中の絵 */
  document.addEventListener('error', function (ev) {
    var e = ev.target;
    if (WEB || !e || e.tagName !== 'IMG' || e.dataset.haDashinaoshi) return;
    var s = e.src || '', m = /^capacitor:\/\/localhost\/site\/((?:e|downloads|a\/s)\/[^?#]+)/.exec(s);
    var tsugi = m ? SITE + m[1] : s.indexOf(SITE + 'downloads/') === 0 ? '/site/' + s.slice(SITE.length) : '';
    if (!tsugi) return;
    e.dataset.haDashinaoshi = '1';
    e.src = tsugi;
  }, true);

  // サイトの中のリンクを押したら、上の決まりで開く
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a[href]');
    if (WEB || !a || a.target === '_blank' || ev.defaultPrevented) return;
    var h = a.getAttribute('href');
    if (!h || h.charAt(0) === '#' || /^(mailto|tel|javascript):/.test(h)) return;
    if (/^https?:/.test(h) && h.indexOf(SITE) !== 0) return;        // 外のサイトは Safari で
    if (!/\.html([?#].*)?$/.test(h) && h.indexOf(SITE) !== 0) return;
    ev.preventDefault();
    hiraku(h);
  }, false);

  /* ── 2. 保存の控え ─────────────────────────────
     サイトの保存（ストック・メモ・合いことば など）は localStorage にある。
     iPhoneが空きを作るときに消されることがあるので、アプリの保存領域にも控える。 */
  var Pref = P.Preferences;
  // 控えに入れないもの：ネットから取り直せる大きな表（feed）・取りこみの記録・共有の受けとり。
  // feed を入れると、開くたびに大きな控えを読み戻して起動が重くなる（2026-12-19）
  var HIKAE_NOZOKU = ['feed', 'dl', 'dlToki', 'dlBundleAt', 'dlBase', 'kyoyu'];
  function hikae() {
    if (!Pref) return;
    var o = {};
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (!/^tokkatsu/.test(k)) continue;
      if (k.indexOf(K) === 0 && HIKAE_NOZOKU.indexOf(k.slice(K.length)) >= 0) continue;
      o[k] = localStorage.getItem(k);
    }
    Pref.set({ key: 'hikae', value: JSON.stringify(o) });
  }
  function modosu() {
    if (!Pref) return Promise.resolve();
    return Pref.get({ key: 'hikae' }).then(function (r) {
      if (!r || !r.value) return;
      var o = JSON.parse(r.value), n = 0;
      Object.keys(o).forEach(function (k) { if (localStorage.getItem(k) === null) { localStorage.setItem(k, o[k]); n++; } });
      if (n && !sessionStorage.getItem('ha-modoshita')) { sessionStorage.setItem('ha-modoshita', '1'); location.reload(); }
    })['catch'](function () {});
  }
  modosu();
  document.addEventListener('visibilitychange', function () { if (document.hidden) hikae(); });
  g.addEventListener('pagehide', hikae);

  /* ── 3. 新しい版の取りこみ ───────────────────────── */
  var FS = P.Filesystem, Net = P.Network;
  function torikomi(tsuyoku) {
    if (!FS) return Promise.resolve(0);
    var mae = yomu('dlToki', 0);
    if (!tsuyoku && Date.now() - mae < 30 * 60 * 1000) return Promise.resolve(0);
    kaku('dlToki', Date.now());
    var netP = Net ? Net.getStatus() : Promise.resolve({ connected: true, connectionType: 'wifi' });
    return netP.then(function (st) {
      if (!st.connected) return 0;
      var wifi = st.connectionType === 'wifi';
      var map = dlMap(), kawatta = 0;
      var feedP = fetch(SITE + 'app-feed.json', { cache: 'no-cache' }).then(function (r) {
        return r.ok ? r.json() : null;
      }).then(function (f) { if (f && f.items) kaku('feed', f); })['catch'](function () {});
      var list = PAGES.filter(function (p) { return wifi || !OMOI[p]; });
      return Promise.all([feedP].concat(list.map(function (p) {
        return fetch(SITE + p + '.html', { cache: 'no-cache' }).then(function (r) {
          if (!r.ok) throw new Error(r.status);
          return r.text();
        }).then(function (t) {
          var h = hash(t);
          if (map[p] && map[p].h === h) return;
          if (!/^(toshin|uta)/.test(p)) t = t.replace(/<link[^>]+fonts\.googleapis\.com\/css[^>]*>/g, '');   // 字をそろえる（make-www.mjs と同じ決まり）
          t = sashikomu(t);
          return FS.writeFile({ directory: 'DATA', path: 'site/' + p + '.html', data: t, encoding: 'utf8', recursive: true })
            .then(function () { map[p] = { h: h, at: new Date().toISOString() }; kawatta++; });
        })['catch'](function () {});
      }))).then(function () { kaku('dl', map); return kawatta; });
    });
  }
  // 取りこんだページにも、この部品を差しこむ（make-www.mjs と同じ形）
  function sashikomu(t) {
    t = t.replace(/<!--KA-->[\s\S]*?<!--\/KA-->/g, '');   // サイトの「A」の形の部品は外す（アプリの部品と2重にしない）
    t = t.replace(/(<img\b[^>]*?\bsrc=")a\/s\//g, '$1/site/a/s/');   // 分けた写真は、アプリの中の絵を先に（無ければ上の「出し直す」がサイトから）
    // 差しこむ部品は make-www.mjs と同じ1つ（build.js の HIROBA_TAG）。無いとき（古い build.js）だけ最低限
    var tag = g.HIROBA_TAG || '<link rel="stylesheet" href="/app/app.css"><script src="/app/build.js"></script><script src="/app/feed.js"></script><script src="/app/icons.js"></script><script src="/app/hiroba-app.js"></script>';
    return /<head[^>]*>/i.test(t) ? t.replace(/<head[^>]*>/i, function (m) { return m + tag; }) : tag + t;
  }
  g.HirobaApp.torikomi = torikomi;

  /* ── 下に引っぱって更新（2027-01-02）。アプリだけ（サイトはブラウザの同じ動きにまかせる）──
     いちばん上で指を下へ動かすと丸いしるしが出て、70px をこえて はなすと取りに行く */
  function hippari(owattara) {
    if (WEB) return;
    var y0 = null, dy = 0, iru = false, furueta = false, m = document.createElement('div');
    m.className = 'ha-hippari'; m.setAttribute('role', 'status'); m.innerHTML = '<i></i><span></span>'; document.body.appendChild(m);
    var ji = m.querySelector('span');
    function dasu(n, t) { m.style.setProperty('--hi', n); m.classList.toggle('ha-hi-deru', n > 0); ji.textContent = t; }
    addEventListener('touchstart', function (e) { y0 = !iru && scrollY <= 0 && e.touches.length === 1 && !document.querySelector('[aria-modal="true"]:not([hidden])') ? e.touches[0].clientY : null; dy = 0; furueta = false; }, { passive: true });
    addEventListener('touchmove', function (e) {
      if (y0 === null) return;
      dy = scrollY > 0 ? 0 : e.touches[0].clientY - y0;
      if (dy > 70 && !furueta) { furueta = true; buru(); }
      dasu(dy > 12 ? Math.min(1, dy / 70) : 0, dy > 70 ? 'はなすと更新' : '引っぱって更新');
    }, { passive: true });
    function hanasu(e) {
      if (y0 === null) return;
      y0 = null;
      if (e.type === 'touchcancel' || dy <= 70) { dasu(0, ''); return; }
      iru = true; m.classList.add('ha-hi-mawaru'); dasu(1, '更新しています');
      var machi = new Promise(function (r) { setTimeout(r, 500); });
      var jikan = new Promise(function (r) { setTimeout(function () { r('x'); }, 15000); });
      var net = Net ? Net.getStatus().catch(function () { return { connected: true }; }) : Promise.resolve({ connected: true });
      net.then(function (st) { return st.connected ? Promise.race([torikomi(true), jikan]) : 'x'; }).catch(function () { return 'x'; })
        .then(function (k) { return machi.then(function () {
          iru = false; m.classList.remove('ha-hi-mawaru'); dasu(0, '');
          if (k === 'x') shirase('つながりませんでした。電波のある所でもう一度'); else { owattara(); buru('ok'); shirase('新しくしました'); }
        }); });
    }
    addEventListener('touchend', hanasu, { passive: true }); addEventListener('touchcancel', hanasu, { passive: true });
  }
  g.HirobaApp.hippari = hippari;

  /* ── 4. 圏外でも「送る」────────────────────────────
     サイトの送る仕組みは OKURU_URL へ fetch する。つながっていなければ
     ここで預かって、つながったときに送る。 */
  var motoFetch = g.fetch.bind(g);
  function machi() { return yomu('machi', []); }
  function okuruMachi() {
    var q = machi();
    if (!q.length) return;
    var nokori = [];
    q.reduce(function (p, x) {
      return p.then(function () {
        return motoFetch(OKURU_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: x.body })
          ['catch'](function () { nokori.push(x); });
      });
    }, Promise.resolve()).then(function () {
      kaku('machi', nokori);
      var n = q.length - nokori.length;
      if (n) shirase('預かっていた ' + n + ' 件を送りました。');
    });
  }
  if (!WEB) g.fetch = function (url, opt) {
    var u = typeof url === 'string' ? url : (url && url.url) || '';
    if (u !== OKURU_URL || !opt || opt.method !== 'POST') return motoFetch(url, opt);
    var body = opt.body;
    var azukaru = function () {
      if (typeof body !== 'string') return Promise.reject(new TypeError('送れませんでした'));
      if (/"kind":"miru"/.test(body)) return Promise.resolve(new Response(''));
      var q = machi(); q.push({ body: body, at: Date.now() }); kaku('machi', q);
      shirase('今は圏外なので、この1件を預かりました。つながったら自動で送ります。', 6000);
      return Promise.resolve(new Response(''));
    };
    if (navigator.onLine === false) return azukaru();
    return motoFetch(url, opt)['catch'](azukaru);
  };
  if (Net) Net.addListener('networkStatusChange', function (s) { if (s.connected) okuruMachi(); });
  onReady(function () { if (navigator.onLine !== false) okuruMachi(); });

  // 画面を見られた数（サイトと同じ。ページの名前だけ。端末やIPは送らない）
  onReady(function () {
    var na = pageName() || 'index';
    if (WEB ? (na !== 'index' || location.hostname !== 'tokkatsuhiroba.github.io') : isAppPage || !/^(index|okuru|bansho|atsumaru|komari|manabu|shiru|news)$/.test(na)) return;
    if (navigator.globalPrivacyControl === true) return;
    try { motoFetch(OKURU_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ kind: 'miru', p: na }) })['catch'](function () {}); } catch (e) {}
  });

  /* ── 5. 下書き ─────────────────────────────────
     送るフォーム（id が -f で終わる form）の書きかけを、この iPhone に残す。 */
  /*   残す＝字・えらんだボタン（学年・内容）・プルダウン。写真と「見ました」の印は残さない。
       消すのは、送れてフォームが空に戻ったとき（reset）だけ。送れなかったときは残す（2027-01-02）
       答えは、どのお悩みへの答えかごとに分けて残す（別のお悩みに出さない） */
  onReady(function () {
    var forms = document.querySelectorAll('form[id$="-f"]');
    Array.prototype.forEach.call(forms, function (f) {
      var toi = '', modoshi = false, kotae = f.id === 'kotae-f';
      var key = function () { return pageName() + '#' + f.id + (toi ? '#' + toi : ''); };
      var ran = f.querySelectorAll('textarea[id], input[type=text][id], input[type=url][id], input:not([type])[id], select[id]');
      var fuda = function () { return [].slice.call(f.querySelectorAll('button[aria-pressed]')); };
      function nokosu() {
        if (modoshi || (kotae && !toi)) return;
        var o = {}, all = yomu('shitagaki', {});
        [].forEach.call(ran, function (e) { if (e.value && !(e.tagName === 'SELECT' && !e.selectedIndex)) o[e.id] = e.value; });
        var p = fuda().map(function (b, i) { return b.getAttribute('aria-pressed') === 'true' ? i : -1; }).filter(function (i) { return i >= 0; });
        if (p.length) o['#fuda'] = p;
        if (Object.keys(o).length) all[key()] = o; else delete all[key()];
        kaku('shitagaki', all);
      }
      function modosu1() {
        var s = yomu('shitagaki', {})[key()], n = 0; if (!s) return 0;
        modoshi = true;
        [].forEach.call(ran, function (e) {
          if (!s[e.id] || (e.value && e.tagName !== 'SELECT')) return;
          e.value = s[e.id]; if (e.tagName === 'TEXTAREA' || /-t$/.test(e.id)) n++;
          e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
        });
        var b = fuda(); (s['#fuda'] || []).forEach(function (i) { if (b[i] && b[i].getAttribute('aria-pressed') !== 'true') { b[i].click(); n++; } });
        modoshi = false;
        if (n) shirase('書きかけの下書きを戻しました。');
      }
      f.addEventListener('input', nokosu); f.addEventListener('change', nokosu);
      f.addEventListener('click', function (ev) { if (ev.target.closest('button[aria-pressed]')) setTimeout(nokosu); });
      f.addEventListener('reset', function () {
        var k = key(); modoshi = true;
        var all = yomu('shitagaki', {}); delete all[k]; kaku('shitagaki', all);
        setTimeout(function () { modoshi = false; }, 300);
      });
      if (!kotae) { setTimeout(modosu1); return; }   // サイトの部品（ボタンの動き）が付いてから戻す
      document.addEventListener('click', function (ev) {
        var b = ev.target.closest && ev.target.closest('.komari-kotaeru'); if (!b) return;
        nokosu(); var m = document.getElementById('kotae-m'); toi = b.getAttribute('data-kotae') || '';
        if (m) m.value = '';
        setTimeout(modosu1);
      }, true);
    });

    // 名前が入っていそうなら、そっと知らせる
    var NAMAE = /[一-龥々ぁ-んァ-ヶー]{1,5}(さん|くん|君|ちゃん|先生)/;
    Array.prototype.forEach.call(document.querySelectorAll('form[id$="-f"] textarea'), function (t) {
      var hint = document.createElement('p');
      hint.className = 'ha-namae'; hint.hidden = true;
      hint.textContent = '「〇〇くん」「〇〇先生」のような名前が入っていませんか？ 子どもや同僚の名前は消してから送ってください。';
      t.insertAdjacentElement('afterend', hint);
      t.addEventListener('input', function () { hint.hidden = !NAMAE.test(t.value); });
    });
  });

  /* ── 6. 写真の顔さがし・カメラ ─────────────────────── */
  var Kao = P.KaoCheck, Cam = P.Camera;
  var sumi = new WeakSet();
  function fileToB64(f) {
    return new Promise(function (ok, ng) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = ng; r.readAsDataURL(f); });
  }
  function b64ToFile(b64, name) {
    var bin = atob(b64), a = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return new File([a], name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  }
  // 1枚ずつ顔をさがし、見つかったら「ぼかす／このまま」をたずねる
  function kaoCheck(files) {
    if (!Kao) return Promise.resolve(files);
    var out = [];
    return files.reduce(function (p, f) {
      return p.then(function () {
        if (!/^image\//.test(f.type)) { out.push(f); return; }
        return fileToB64(f).then(function (b64) {
          return Kao.sagasu({ data: b64 }).then(function (r) {
            if (!r.kazu) { out.push(f); return; }
            return tou('顔が ' + r.kazu + ' つ写っています',
              '子どもの顔は、ぼかしてから送ってください。この iPhone の中だけでぼかします（写真は外に出ません）。',
              ['ぼかす', 'このまま使う']).then(function (i) {
              if (i !== 0) { out.push(f); return; }
              return Kao.bokasu({ data: b64 }).then(function (b) { out.push(b64ToFile(b.data, f.name)); });
            });
          });
        })['catch'](function () { out.push(f); });
      });
    }, Promise.resolve()).then(function () { return out; });
  }
  function irekae(input, files) {
    var dt = new DataTransfer();
    files.forEach(function (f) { dt.items.add(f); });
    input.files = dt.files;
    sumi.add(input);
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }
  document.addEventListener('change', function (ev) {
    var t = ev.target;
    if (WEB || !t || t.type !== 'file' || !t.files || !t.files.length) return;
    if (sumi.has(t)) { sumi['delete'](t); return; }
    var fs = Array.prototype.slice.call(t.files);
    if (!fs.some(function (f) { return /^image\//.test(f.type); })) return;
    ev.stopImmediatePropagation();
    kaoCheck(fs).then(function (out) { irekae(t, out); });
  }, true);

  // 写真を選ぶ欄の横に「カメラで撮る」（撮った写真はカメラロールに残さない）
  onReady(function () {
    if (!Cam) return;
    Array.prototype.forEach.call(document.querySelectorAll('input[type=file]'), function (inp) {
      var ac = inp.getAttribute('accept') || '';
      if (ac && ac.indexOf('image') < 0) return;
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'ha-b ha-camera'; b.textContent = 'カメラで撮る';
      b.addEventListener('click', function () {
        Cam.getPhoto({ source: 'CAMERA', resultType: 'base64', saveToGallery: false, quality: 85, correctOrientation: true, width: 2000 })
          .then(function (ph) {
            var f = b64ToFile(ph.base64String, 'camera-' + Date.now() + '.jpg');
            return kaoCheck([f]).then(function (out) {
              var mae = inp.multiple ? Array.prototype.slice.call(inp.files || []) : [];
              irekae(inp, mae.concat(out));
            });
          })['catch'](function () {});
      });
      inp.insertAdjacentElement('afterend', b);
    });
  });

  /* ── 6b. 印刷・声で書く ─────────────────────────────
     グッズの PDF の横に［印刷］。学校のプリンター（AirPrint）へ iPhone から直接。 */
  var Tools = P.HirobaTools;
  /* 実践の［印刷］はサイトの window.print()。アプリの中では何も起きないので、iPhone の印刷の窓につなぐ（2027-01-02） */
  if (Tools) g.print = function () {
    Tools.insatsuGamen({ na: document.title })['catch'](function () { shirase('印刷できませんでした。もう一度押してください。'); });
  };
  onReady(function () {
    if (Tools) Array.prototype.forEach.call(document.querySelectorAll('a[href$=".pdf"]'), function (a) {
      if (a.haT || (a.nextElementSibling && a.nextElementSibling.classList.contains('ha-insatsu'))) return;   // 一覧や棚の中には入れない
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'ha-b ha-insatsu'; b.textContent = '印刷';
      b.addEventListener('click', function () {
        var fuda = a.closest('[id^="goods-"]'), t = fuda && fuda.querySelector('h3, h2');
        shirase('プリンターを選ぶ画面を出しています…', 2000);
        Tools.insatsu({ url: sotoNoFile(a.getAttribute('href')) || a.href, na: (t && t.textContent.trim()) || '特活ひろば' })['catch'](function () { shirase('印刷できませんでした。電波のいいところで、もう一度。'); });
      });
      a.insertAdjacentElement('afterend', b);
    });
    // 書く欄の下に「声でも書けます」
    if (!WEB) Array.prototype.forEach.call(document.querySelectorAll('form[id$="-f"] textarea'), function (t) {
      var p = document.createElement('p'); p.className = 'ha-koe';
      p.innerHTML = icon('mic', 20) + '<span>話して入力できます（キーボードのマイク）</span>';
      t.insertAdjacentElement('beforebegin', p);
    });
  });
  if (!WEB) g.HirobaApp.calendar = function (e) {
    if (!Tools) return Promise.reject();
    return Tools.calendar({ title: e.title, day: e.day, day2: e.day2 || e.day, url: e.url || '' })
      .then(function (r) { if (r && r.hozon) shirase('カレンダーに入れました。'); });
  };

  /* ── 7. 通報・表示しない ───────────────────────────
     送られたものがそのまま出る札に、［…］を付ける。 */
  var FUDA = 'article.komari-fuda, article.kotae-1, article.bfuda, [id^="goods-"]';
  function kakusuCss() {
    var h = yomu('kakusu', { id: [], nushi: [] });
    var s = document.getElementById('ha-kakusu') || document.head.appendChild(Object.assign(document.createElement('style'), { id: 'ha-kakusu' }));
    var sel = h.id.map(function (i) { return '#' + CSS.escape(i); })
      .concat(h.nushi.map(function (n) { return '[data-nushi="' + CSS.escape(n) + '"]'; }));
    s.textContent = sel.length ? sel.join(',') + '{display:none!important}' : '';
  }
  function tsuho(el) {
    tou('この投稿について', '内容に問題があれば、管理人に知らせてください。知らせても、あなたの名前は伝わりません。',
      ['不適切なので通報する', 'この投稿を表示しない', el.getAttribute('data-nushi') ? 'この人の投稿をすべて表示しない' : 'やめる', 'やめる'].filter(function (x, i, a) { return a.indexOf(x) === i; }))
      .then(function (i) {
        var h = yomu('kakusu', { id: [], nushi: [] });
        if (i === 0) {
          g.fetch(OKURU_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ kind: 'tsuho', id: el.id, p: pageName(), t: (el.getAttribute('data-t') || el.textContent || '').trim().slice(0, 80) }) });
          h.id.push(el.id); shirase('管理人に知らせました。この投稿はもう表示しません。');
        } else if (i === 1) { h.id.push(el.id); shirase('この投稿を表示しないようにしました。設定から戻せます。'); }
        else if (i === 2 && el.getAttribute('data-nushi')) { h.nushi.push(el.getAttribute('data-nushi')); shirase('この人の投稿を表示しないようにしました。設定から戻せます。'); }
        else return;
        kaku('kakusu', h); kakusuCss();
      });
  }
  onReady(function () {
    if (WEB) return;
    kakusuCss();
    Array.prototype.forEach.call(document.querySelectorAll(FUDA), function (el) {
      if (!el.id || el.querySelector('.ha-tsuho')) return;
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'ha-tsuho'; b.setAttribute('aria-label', 'この投稿を通報・非表示'); b.textContent = '…';
      b.addEventListener('click', function (ev) { ev.stopPropagation(); ev.preventDefault(); tsuho(el); });
      el.appendChild(b);
    });
  });

  /* ── 8. 通知 ─────────────────────────────────── */
  var FM = P.FirebaseMessaging, LN = P.LocalNotifications;
  var TSUCHI_KIHON = { jissen: true, news: true, komari: true, goods: true, kotae: true, nittei: true, jiki: true };
  function tsuchiSettei() { var s = yomu('tsuchi', {}); Object.keys(TSUCHI_KIHON).forEach(function (k) { if (!(k in s)) s[k] = TSUCHI_KIHON[k]; }); return s; }
  function jibunNoToi() {
    try { return (JSON.parse(localStorage.getItem('tokkatsu-aikotoba') || '[]') || []).map(function (h) { return h && h.n ? 'toi-' + h.n.slice(0, 24) : ''; }).filter(Boolean); }
    catch (e) { return []; }
  }
  function topicAwaseru() {
    if (!FM) return Promise.resolve();
    var s = tsuchiSettei(), mae = yomu('topics', []);
    var ima = ['jissen', 'news', 'komari', 'goods'].filter(function (k) { return s[k]; });
    if (s.kotae) ima = ima.concat(jibunNoToi());
    var tasu = ima.filter(function (t) { return mae.indexOf(t) < 0; });
    var hiku = mae.filter(function (t) { return ima.indexOf(t) < 0; });
    return Promise.all(tasu.map(function (t) { return FM.subscribeToTopic({ topic: t })['catch'](function () {}); })
      .concat(hiku.map(function (t) { return FM.unsubscribeFromTopic({ topic: t })['catch'](function () {}); })))
      .then(function () { kaku('topics', ima); });
  }
  function tsuchiHajimeru() {
    if (!FM) return Promise.resolve('nashi');
    return FM.requestPermissions().then(function (r) {
      if (r.receive !== 'granted') return r.receive;
      topicAwaseru();   // 届く通知の登録は待たない（返事が来ないと、日程のお知らせまで止まる。2027-01-02）
      return oshiraseYoyaku().then(function () { return 'granted'; });
    });
  }
  function tsuchiJotai() { return FM ? FM.checkPermissions().then(function (r) { return r.receive; }) : Promise.resolve('nashi'); }

  // 日程の前日・時期のお知らせ（iPhoneの中で鳴らす。外とは通信しない）
  function oshiraseYoyaku() {
    if (!LN) return Promise.resolve();
    var s = tsuchiSettei(), feed = g.HirobaFeed && g.HirobaFeed();
    if (!feed) return Promise.resolve();
    return LN.getPending().then(function (r) {
      var ids = (r.notifications || []).filter(function (n) { return n.id >= 1000 && n.id < 3000; }).map(function (n) { return { id: n.id }; });
      return ids.length ? LN.cancel({ notifications: ids }) : null;
    }).then(function () {
      var now = new Date(), list = [];
      if (s.nittei) {
        (feed.nittei || []).forEach(function (e, i) {
          var d = new Date(e.day + 'T18:00:00+09:00'); d.setDate(d.getDate() - 1);
          if (d > now && list.length < 25) list.push({ id: 1000 + i, title: '明日は「' + e.title + '」', body: '研究会・大会の日程です。', schedule: { at: d }, extra: { url: e.url || '/index.html' } });
        });
      }
      if (s.jiki) {
        for (var k = 0; k < 12; k++) {
          var d2 = new Date(now.getFullYear(), now.getMonth() + k, 20, 19, 0, 0);
          if (d2 <= now) continue;
          var tsugi = ((d2.getMonth() + 1) % 12) + 1, t = (feed.tema || {})[String(tsugi)];
          if (!t) continue;
          list.push({ id: 2000 + k, title: 'そろそろ ' + tsugi + '月「' + t.midashi + '」の準備', body: t.hito + '。今の時期のグッズと実践をまとめました。', schedule: { at: d2 }, extra: { url: '/index.html#jiki' } });
        }
      }
      return list.length ? LN.schedule({ notifications: list }) : null;
    })['catch'](function () {});
  }

  // 通知を押したら、その札を開く
  if (FM) FM.addListener('notificationActionPerformed', function (e) {
    var d = (e && e.notification && e.notification.data) || {};
    if (d.url) hiraku(d.url);
  });
  if (LN) LN.addListener('localNotificationActionPerformed', function (e) {
    var x = e && e.notification && e.notification.extra;
    if (x && x.url) hiraku(x.url);
  });
  // 困りごとを送ったら、その答えの通知も受けられるようにする
  document.addEventListener('submit', function () { setTimeout(topicAwaseru, 3000); }, true);

  // アプリに戻ってきたら、新しい版を見に行く
  if (P.App) P.App.addListener('resume', function () { torikomi(false); okuruMachi(); });

  /* ── 9. ウィジェットから開く・共有で受けとる ───────────────── */
  function urlKara(u) {
    try {
      var x = new URL(u);
      if (x.protocol === 'tokkatsuhiroba:') { var to = x.searchParams.get('u'); if (to) hiraku(to); }
    } catch (e) {}
  }
  if (P.App) {
    P.App.addListener('appUrlOpen', function (e) { if (e && e.url) urlKara(e.url); });
    if (isAppPage && !sessionStorage.getItem('ha-launch')) {
      sessionStorage.setItem('ha-launch', '1');
      P.App.getLaunchUrl().then(function (r) { if (r && r.url) urlKara(r.url); })['catch'](function () {});
    }
  }
  function kyoyuMiru() {
    if (!Tools) return;
    Tools.kyoyu().then(function (r) {
      if (!r || (!r.bun && !(r.shashin || []).length)) return;
      kaku('kyoyu', { bun: r.bun || '', shashin: r.shashin || [] });
      hiraku((r.shashin || []).length ? 'okuru.html#okuru-f' : 'komari.html#komari-f');
    })['catch'](function () {});
  }
  onReady(function () {
    var k = yomu('kyoyu', null);
    if (k) {
      var na = pageName();
      if (na === 'okuru' && document.getElementById('okuru-e')) {
        kaku('kyoyu', null); localStorage.removeItem(K + 'kyoyu');
        var fs = (k.shashin || []).map(function (b, i) { return b64ToFile(b, 'kyoyu-' + (i + 1) + '.jpg'); });
        var m = document.getElementById('okuru-m');
        if (m && k.bun && !m.value) { m.value = k.bun; m.dispatchEvent(new Event('input', { bubbles: true })); }
        if (fs.length) kaoCheck(fs).then(function (out) { irekae(document.getElementById('okuru-e'), out); shirase('共有で受けとった写真を入れました。'); });
      } else if (na === 'komari' && document.getElementById('komari-m')) {
        kaku('kyoyu', null); localStorage.removeItem(K + 'kyoyu');
        var km = document.getElementById('komari-m');
        if (!km.value) { km.value = k.bun; km.dispatchEvent(new Event('input', { bubbles: true })); }
        document.getElementById('komari-f').scrollIntoView({ block: 'start' });
        shirase('共有で受けとった文を入れました。名前が入っていないか見てから送ってください。', 5000);
      }
    }
    if (isAppPage) kyoyuMiru();
  });
  if (P.App) P.App.addListener('resume', kyoyuMiru);

  Object.assign(g.HirobaApp, {
    tsuchiHajimeru: tsuchiHajimeru, tsuchiJotai: tsuchiJotai, tsuchiSettei: tsuchiSettei,
    tsuchiKaeru: function (k, v) { var s = tsuchiSettei(); s[k] = v; kaku('tsuchi', s); topicAwaseru(); return oshiraseYoyaku(); },
    kakusuYomu: function () { return yomu('kakusu', { id: [], nushi: [] }); },
    kakusuKesu: function () { kaku('kakusu', { id: [], nushi: [] }); },
    machiKazu: function () { return machi().length; },
    oshiraseYoyaku: oshiraseYoyaku, yomu: yomu, kaku: kaku
  });

  /* ── 保存（ひろばの「保存」に並ぶ。決まりはここ1か所）──────────
     [{id, url, title, shu}] を新しい順に。tokkatsu. で始まるので、上の「保存の控え」にも入る */
  var hozon = {
    zenbu: function () { return yomu('hozon', []); },
    aru: function (id) { return hozon.zenbu().some(function (t) { return t.id === id; }); },
    kaeru: function (t) {
      var l = hozon.zenbu(), ima = l.filter(function (x) { return x.id === t.id; })[0], oki = yomu('hozonOki', {});
      // 外しても、メモとフォルダは控えておく（まちがえて外しても、もう一度保存すれば戻る）
      if (ima) { if (ima.m || ima.f) { oki[t.id] = { m: ima.m, f: ima.f }; kaku('hozonOki', oki); } kaku('hozon', l.filter(function (x) { return x.id !== t.id; })); }
      else {
        var n = { id: t.id, url: t.url, title: t.title, shu: t.shu }, mo = oki[t.id] || {};
        ['desc', 'e', 'day', 'day2', 'date', 'icon', 'men', 'k'].forEach(function (k) { if (t[k]) n[k] = t[k]; });
        if (mo.m) n.m = mo.m; if (mo.f) n.f = mo.f;
        kaku('hozon', [n].concat(l)); delete oki[t.id]; kaku('hozonOki', oki);
      }
      buru('ok');
      return !ima;
    },
    // ひとことメモ（m）と、フォルダ（f。空＝入れない）
    kaku: function (id, m, f) { kaku('hozon', hozon.zenbu().map(function (x) { if (x.id === id) { x.m = m; x.f = f; } return x; })); },
    folda: function () { return hozon.zenbu().map(function (x) { return x.f; }).filter(function (f, i, a) { return f && a.indexOf(f) === i; }).sort(); }
  };
  g.HirobaApp.hozon = hozon;

  /* ── 画面の切りかわりの向き（2027-01-02）─────────────────
     進む＝右から、戻る＝左から、タブ＝そのまま入れかわる。動きは app.css の view-transition の決まり1か所。
     帯とタブは動かさないので、同じアプリの中で中身だけが進んだように見える */
  function muki(m) { try { sessionStorage.setItem('ha-muki', m); } catch (e) {} document.documentElement.setAttribute('data-ha-muki', m); }
  addEventListener('pagereveal', function () {
    var m = ''; try { m = sessionStorage.getItem('ha-muki') || ''; sessionStorage.removeItem('ha-muki'); } catch (e) {}
    document.documentElement.setAttribute('data-ha-muki', m || 'susumu');
  });
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a,button'); if (!a) return;
    muki(a.closest('.ha-tab') ? 'tab' : a.classList.contains('ha-bar-modoru') ? 'modoru' : 'susumu');
  }, true);
  // 同じページの中の切りかわり（お悩みの一覧→1件）も、同じ動きにする
  function ugokasu(f) { if (document.startViewTransition && document.visibilityState === 'visible') document.startViewTransition(f); else f(); }

  /* ── サイトのページをアプリで開いたとき ─────────────────
     サイトの飾り（上の題名・帯・下の飾り）は app.css の html.ha-site で隠し、
     かわりにアプリの帯（戻る・題名・保存）を付ける。タブの先のページ（送る・困りごと）は戻るなし */
  var DAI = { okuru: '送る', komari: 'お悩み', bansho: '実践', manabu: 'グッズ', news: 'ニュース',
    shiru: '特活とは', atsumaru: '研究会', shirabe: '特活しらべ', index: 'ひろば', annai: '前のホーム', privacy: 'プライバシー', manabi: 'みんなの学び', uta: '卒業式の歌' };
  var TAB_NO_SAKI = { komari: 1 };
  if (!isAppPage) document.documentElement.classList.add('ha-site');
  function icon(n, s) { return g.haIcon ? g.haIcon(n, s) : ''; }
  function kokoNoItem() {
    var h = location.hash, f = g.HirobaFeed && g.HirobaFeed();
    if (!h || !f) return null;
    return (f.items || []).filter(function (t) { return t.url && t.url.slice(t.url.indexOf('#')) === h; })[0] || null;
  }
  function obi() {
    var na = pageName(), bar = document.createElement('div');
    bar.className = 'ha-bar';
    if (!TAB_NO_SAKI[na] || (na === 'komari' && location.hash.length > 1)) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'ha-bar-modoru';
      b.innerHTML = icon('back') + '<span>戻る</span>';
      b.addEventListener('click', function () { if (history.length > 1) history.back(); else hiraku(na === 'komari' ? 'komari.html' : na === 'okuru' ? '/index.html' : '/app/hiroba.html'); });
      bar.appendChild(b);
    }
    var h = document.createElement('h1');
    h.className = 'ha-bar-dai';
    h.textContent = na === 'komari' && location.hash === '#komari-f' ? '相談する' : na === 'shiru' && location.hash.length > 1 ? '文科省資料' : /^toshin/.test(na) ? '答申' : (DAI[na] || 'ひろば');
    bar.appendChild(h);
    var it = kokoNoItem();
    if (it) {
      var s = document.createElement('button');
      s.type = 'button'; s.className = 'ha-bar-hozon';
      var nuru = function () { var on = hozon.aru(it.id); s.setAttribute('aria-pressed', String(on)); s.innerHTML = icon('save') + '<span>' + (on ? '保存済み' : '保存') + '</span>'; };
      nuru();
      s.addEventListener('click', function () { shirase(hozon.kaeru(it) ? '保存しました。「学ぶ」の左上の［保存］に入ります。' : '保存を外しました。'); nuru(); });
      bar.appendChild(s);
    }
    document.body.insertBefore(bar, document.body.firstChild);
  }

  /* ── 送る画面の説明を、アプリの中だけ短くする（2026-12-19「説明の文字は減らす」）──
     ["#入力のid", 文] … その入力と同じまとまりにある説明（.okuru-yomi--sub）を、文に置きかえる
     [".クラス", 文]   … その場所の字を、文に置きかえる
     文が '' のときは、出さない。子どもの顔・名前・学校名の確認（.okuru-kiwo）は必ず残す */
  var OKURU_MIJIKAKU = [
    ['.okuru-midashi', ''], ['.okuru-f > .okuru-yomi', ''], ['.onegai', ''], ['.bansho-iri', ''], ['.btn-ya', ''],
    ['.okuru-shashin-chu', '写真4枚・PDF1つまで'],
    ['.kakusu-yomi', '隠したい所を指でなぞると、黒くぬれます'],
    ['#okuru-u', '「リンクを知っている全員が閲覧可」に'],
    ['#okuru-nn', ''], ['#okuru-gn', ''], ['#okuru-m', ''],
    ['#okuru-ken', 'サイトに出ます'],
    ['#okuru-o', 'ひとことで。40字まで'],
    ['#okuru-nk', 'サイトには出ません'], ['#okuru-nk-yobi', ''],
    ['#okuru-sh', 'サイトには出ません'],
    ['.okuru-check-chu', '入れないと「送ってくださった先生」と出ます'],
    ['.okuru-kiwo', '子どもの顔・名前・学校名が写っていませんか']
  ];
  function okuruMijikaku() {
    OKURU_MIJIKAKU.forEach(function (x) {
      var el;
      if (x[0].charAt(0) === '#') {
        var i = document.querySelector(x[0]);
        if (!i) return;
        if (i.id === 'okuru-nk-yobi') { el = i; }
        else { var g = i.closest('.okuru-g'); el = g && g.querySelector('.okuru-yomi--sub'); }
      } else el = document.querySelector(x[0]);
      if (!el) return;
      if (x[1]) { el.textContent = x[1]; el.classList.add('ha-mijikai'); } else el.setAttribute('data-ha-kakusu', '');
    });
  }

  /* ── 呼び名は、サイトと同じ「お悩み」1つ（2027-01-02。前は「相談」）──────────
     サイトのボタン・見出し・ラベルの「困りごと」を、アプリの中だけ「お悩み」にする。
     ★先生が書いた投稿の中（article の中）と入力欄は変えない */
  var YOBINA = [['困りごと', 'お悩み']];
  function yobinaSoroeru() {
    if (!document.createTreeWalker || !document.body) return;
    var w = document.createTreeWalker(document.body, 4 /* 字だけ */, null), n, l = [];
    while ((n = w.nextNode())) l.push(n);
    l.forEach(function (t) {
      var e = t.parentElement;
      // 投稿の中（article）は、ボタン・リンク・ラベルの字だけ変える（先生が書いた文は変えない）
      if (!e || (e.closest('article') && !e.closest('a,button,label')) || e.closest('script,style,textarea,input,select,option')) return;
      var v = t.nodeValue, x = v;
      YOBINA.forEach(function (y) { x = x.split(y[0]).join(y[1]); });
      if (x !== v) t.nodeValue = x;
    });
    ['placeholder', 'aria-label'].forEach(function (a) {
      [].forEach.call(document.querySelectorAll('[' + a + ']'), function (e) {
        if (e.closest('article')) return;
        var v = e.getAttribute(a), x = v;
        YOBINA.forEach(function (y) { x = x.split(y[0]).join(y[1]); });
        if (x !== v) e.setAttribute(a, x);
      });
    });
  }

  /* ── お悩みのページは、1画面に1つだけ見せる（2027-01-02 依頼「一画面に対しての情報が多い」）──
     住所の # で3つに分ける：なし＝一覧／#k-…＝1件（ふきだし）／#komari-f＝書く。
     ★送る・答える・通報・合いことばは、サイトのフォームをそのまま使う（送り方の決まりは1か所） */
  function nayamiGamen() {
    var d = document, root = d.documentElement, id = '', kaku1 = location.hash === '#komari-f', fuda = null;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) {}
    if (id && !kaku1) { fuda = d.getElementById(id); fuda = fuda && fuda.closest('.komari-fuda'); }
    var bar = d.querySelector('.ha-bar'); if (bar) bar.remove(); obi();
    [].forEach.call(d.querySelectorAll('[data-ha-yoso]'), function (e) { e.removeAttribute('data-ha-yoso'); });
    [].forEach.call(d.querySelectorAll('.ha-n-l,.ha-n-b,.ha-n-line'), function (e) { e.remove(); });
    root.classList.add('ha-nayami');
    root.classList.toggle('ha-n-ikken', !!fuda); root.classList.toggle('ha-n-kaku', kaku1);
    var f = d.getElementById('komari-f'), kf = d.getElementById('kotae-f'), miseru;
    if (kf) kf.hidden = true;
    var botan = mkN('a', 'ha-n-b', icon('edit') + '<span>' + (fuda ? '答える' : '相談する') + '</span>');
    botan.href = fuda ? '#' : '#komari-f';
    if (kaku1 && f) {
      miseru = f; kakuMijikaku(f);
      var l = d.querySelector('a[href*="line.me/ti/g2/"]');
      if (l) { var ln = mkN('a', 'ha-n-line', 'LINEのみんなに聞く'); ln.href = l.href; f.insertAdjacentElement('afterend', ln); }
    } else if (fuda) {
      miseru = fuda; fuda.classList.add('cs-ake');
      botan.addEventListener('click', function (ev) { ev.preventDefault(); var b = fuda.querySelector('.komari-kotaeru'); if (b) b.click(); });
    } else {
      miseru = mkN('div', 'ha-n-l', '');
      var kk = yomu('kakusu', { id: [], nushi: [] });
      var mieru = function (e) { return kk.id.indexOf(e.id) < 0 && kk.nushi.indexOf(e.getAttribute('data-nushi')) < 0; };
      [].forEach.call(d.querySelectorAll('article.komari-fuda'), function (e) {
        if (!mieru(e)) return;
        var t = e.querySelector('.komari-dai') || e.querySelector('.komari-hon'), a = mkN('a', '', ''), b = d.createElement('b'), i = d.createElement('i');
        var ji = (t ? t.textContent : '').trim().replace(/\s+/g, ' '), n = [].filter.call(e.querySelectorAll('.kotae-1'), mieru).length;
        // お悩みの吹き出し → 答えの吹き出し（2027-01-02「こういうお悩みに、こういう回答」が分かるように）
        b.textContent = ji.length > 44 ? ji.slice(0, 43) + '…' : ji;
        var hon = e.querySelector('.komari-dai') && e.querySelector('.komari-hon'), hj = hon ? hon.textContent.trim().replace(/\s+/g, ' ') : '';
        if (hj) { var hs = d.createElement('span'); hs.textContent = hj.length > 46 ? hj.slice(0, 45) + '…' : hj; b.appendChild(hs); }   // 題だけでは分からないので、困っている中身も
        a.href = '#' + e.id;
        // 吹き出しの左に、場面の絵（縦割りは分類に無いので、ことばで）
        var bn = (e.querySelector('.bfuda-tag') || {}).textContent || '', no = /縦割り|縦わり|たてわり|異学年/.test(ji) ? 4 : ['学級活動(1)', '児童会活動', 'クラブ活動', '学校行事'].indexOf(bn.trim());
        var kao = mkN('span', 'ha-n-kao' + (no < 0 ? '' : ' ha-mark-' + no), no < 0 ? icon('komari') : '<img alt="" src="/app/e/f-' + no + '.svg">'), gy = mkN('span', 'ha-n-1', '');
        gy.appendChild(kao); gy.appendChild(b); a.appendChild(gy);
        if (n) {
          var k1 = [].filter.call(e.querySelectorAll('.kotae-1'), mieru)[0].querySelector('.kotae-hon'), kj = k1 ? k1.textContent.trim().replace(/\s+/g, ' ') : '';
          i.className = 'ha-n-ari'; i.appendChild(mkN('em', '', n > 1 ? '答え（ほか' + (n - 1) + '件）' : '答え'));
          var sp = d.createElement('span'); sp.textContent = kj.length > 46 ? kj.slice(0, 45) + '…' : kj; i.appendChild(sp);
        } else i.textContent = '答えを待っています';
        a.appendChild(i); miseru.appendChild(a);
      });
      var mm = mkN('a', 'ha-n-manabi', icon('hiroba') + '<span>前に出たお悩みと答えも見る</span>'); mm.href = WEB ? 'ichiran.html?s=manabi' : '/app/hiroba.html?s=manabi'; miseru.appendChild(mm);
      d.querySelector('.ha-bar').insertAdjacentElement('afterend', miseru);
    }
    dakeMiseru(miseru);
    if (kf) kf.removeAttribute('data-ha-yoso');   // 答える欄は、押したときに札の中へ移ってくる（閉じているあいだは hidden）
    if (!kaku1) d.body.appendChild(botan);
    yobinaSoroeru(); ueKara();   // 外から #komari-f へ直に来ても、書く欄のいちばん上から
  }
  // 見せる物から上へたどり、となりを全部かくす（アプリの帯・タブ・窓は残す）
  function dakeMiseru(el) {
    [].forEach.call(document.querySelectorAll('[data-ha-yoso]'), function (e) { e.removeAttribute('data-ha-yoso'); });
    for (var e = el; e && e !== document.body; e = e.parentElement) {
      if (e !== el) e.setAttribute('data-ha-oya', '');
      if (e.tagName === 'DETAILS') e.open = true;
      [].forEach.call(e.parentElement.children, function (x) {
        if (x !== e && !/^(SCRIPT|STYLE)$/.test(x.tagName) && !/(^|\s)(ha-|aiko)/.test(x.className && x.className.baseVal === undefined ? x.className : '')) x.setAttribute('data-ha-yoso', '');
      });
    }
  }

  /* ── 一覧から1つ押したら、その1つだけを同じ見た目で出す（2027-01-02 依頼「タップしても統一感あるように」）──
     実践・グッズ・ニュース・文科省資料。題と札はアプリの一覧と同じ形で上に出し、中身はサイトの札をそのまま使う。
     行き先が見つからないとき（# なし・新しいページと合わない）は、これまでどおりページ全体を出す */
  function hitotsuGamen() {
    var d = document, na = pageName(), id = '', el = null, it = kokoNoItem(), me = '', dai = '', hi = '';
    try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) {}
    if (!id) return;
    if (na === 'manabi') {
      it = (((g.HirobaFeed && g.HirobaFeed()) || {}).manabi || []).filter(function (x) { return 'm-' + x.id === id; })[0];
      var c = it && [].filter.call(d.querySelectorAll('.mn-card'), function (x) { return x.querySelector('.mn-dai').textContent === it.title; })[0];
      if (c) { el = c; c.open = true; c.querySelector('summary').setAttribute('data-ha-kakusu', ''); }
    } else if (na === 'news') el = it && newsFuda(it);
    else el = d.getElementById(id);
    if (!el) return;
    if (na === 'shiru') {
      el = el.closest('section.sec'); if (!el) return;
      var h = el.querySelector('.midashi .ja') || el.querySelector('h2');
      dai = h ? h.textContent.trim() : ''; me = dai === '文科省資料' ? '' : '文科省資料';
      if (h) (h.closest('.midashi') || h).setAttribute('data-ha-kakusu', '');
    } else if (it) {
      me = (DAI[na] || '') + (it.nen ? '・' + it.nen : ''); dai = it.title;
      if (/^\d{4}-/.test(it.date)) hi = (+it.date.slice(5, 7)) + '月' + (+it.date.slice(8, 10)) + '日';
    } else return;
    var at = mkN('div', 'ha-h', '<p class="ha-h-me"><b></b><span></span></p><h2 class="ha-h-dai"></h2>');
    if (!me && !hi) at.querySelector('.ha-h-me').remove(); else at.querySelector('b').textContent = me, at.querySelector('.ha-h-me span').textContent = hi; at.querySelector('h2').textContent = dai;
    d.querySelector('.ha-bar').insertAdjacentElement('afterend', at);
    d.documentElement.classList.add('ha-hitotsu');
    el.classList.add('ha-h-naka', 'cs-ake');
    dakeMiseru(el);
    [].forEach.call(el.querySelectorAll('.shot img'), function (x) { x.loading = 'eager'; });   // 見る1つぶんの写真は、すぐ全部取りに行く（印刷で抜けないように）
    ueKara();
  }
  // サイトの「#の場所まで流れて行く」動きを、指でさわるまで止めて、いつも題から見せる
  var ueOwari = null;
  function ueKara() {
    if (ueOwari) ueOwari();   // 前の分を終えてから（重ねると、元の動きに戻らなくなる）
    var P0 = Element.prototype, moto = P0.scrollIntoView, owatta = false;
    var modosu = function () { if (!owatta && scrollY > 0) scrollTo({ top: 0, left: 0, behavior: 'instant' }); };
    P0.scrollIntoView = function () {};
    addEventListener('scroll', modosu, { passive: true });
    var owari = function () { if (owatta) return; owatta = true; P0.scrollIntoView = moto; removeEventListener('scroll', modosu); };
    ueOwari = owari;
    ['touchstart', 'pointerdown', 'wheel', 'keydown'].forEach(function (n) { addEventListener(n, owari, { capture: true, passive: true, once: true }); });
    setTimeout(owari, 3000);
    scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }
  // ニュース：サイトの1行（題・出どころ・まとめた資料）を、読む形に組みなおす
  function newsFuda(it) {
    var gyo = [].filter.call(document.querySelectorAll('#news .hyo > *'), function (e) {
      var a = e.querySelector('.sh-na') || e.querySelector('.t'), s = a ? a.cloneNode(true) : null;
      if (s) [].forEach.call(s.querySelectorAll('.sub'), function (x) { x.remove(); });
      return s && s.textContent.trim() === it.title;
    })[0];
    if (!gyo) return null;
    var c = mkN('div', '', ''), sub = gyo.querySelector('.sub'), dl = gyo.querySelector('.sh-dl'), a = gyo.matches('a') ? gyo : gyo.querySelector('a.sh-na');
    if (sub) { var p = mkN('p', 'ha-h-de', ''); p.textContent = sub.textContent; c.appendChild(p); }
    if (dl) c.appendChild(dl);
    if (a) { var b = mkN('a', 'ha-b ha-h-soto', '<span>もとのページを読む</span>'); b.href = a.href; b.target = '_blank'; b.rel = 'noopener noreferrer'; c.appendChild(b); }
    document.body.appendChild(c);   // サイトの行の決まり（枠・2列）がかからない所に置く
    return c;
  }
  function mkN(t, c, h) { var e = document.createElement(t); if (c) e.className = c; e.innerHTML = h; return e; }
  // 相談する画面：書く所・内容・「見ました」・送る だけ。名前の欄はかくし、前の書きかけが残っていても送らない
  var KAKUSU_RAN = ['komari-t', 'komari-na', 'komari-sh', 'komari-ko', 'komari-gn'];
  function namaeKara() {
    ['komari-t', 'komari-na', 'komari-sh'].forEach(function (i) { var e = document.getElementById(i); if (e) e.value = ''; });
    var k = document.getElementById('komari-ko'); if (k) k.checked = false;
  }
  function kakuMijikaku(f) {
    var md = f.querySelector('.okuru-midashi'); if (md) md.textContent = '何に困っていますか？';
    namaeKara();
    if (f.hasAttribute('data-ha-mijikai')) return;
    f.setAttribute('data-ha-mijikai', '');
    KAKUSU_RAN.forEach(function (i) { var e = document.getElementById(i), g1 = e && e.closest('.okuru-g, .okuru-check'); if (g1) g1.setAttribute('data-ha-kakusu', ''); });
    [].forEach.call(f.querySelectorAll('.okuru-yomi, label[for="komari-m"], .btn-ya'), function (e) { e.setAttribute('data-ha-kakusu', ''); });
    var k = f.querySelector('.okuru-kiwo'), n = document.getElementById('komari-nn-l'), t = document.getElementById('komari-m');
    if (t) { t.setAttribute('aria-label', '困っていること'); t.placeholder = '例：学級会の話合いが、いつも同じ子だけで進む'; }
    if (n) n.textContent = '何の話ですか（1つえらぶ）';
    if (k) { k.textContent = '名前は出ません。送ると、みんなが見るページに出ます。'; k.classList.add('ha-mijikai'); }
    f.addEventListener('submit', namaeKara, true);
    var s = document.getElementById('komari-shirase');
    if (s && g.MutationObserver) new MutationObserver(function () { if (/この下に出ます/.test(s.textContent)) { s.textContent = '送りました。数分で、お悩みの一覧に出ます。'; if (md) md.textContent = '送りました'; scrollTo(0, 0); } }).observe(s, { childList: true });
  }

  /* ── 下のタブ（アイコン＋字）──────────────────────────
     2027-01-02 形「A」：ホーム・学ぶ・お悩み の3つ（依頼「下のボタンは4つか3つがいい」）。
     ［送る］はホームと学ぶの右上。研究会は、ホームのお知らせと「学ぶ」の中。設定はホームの左上の歯車 */
  onReady(function () {
    var pn = pageName();
    var na = isAppPage ? (/hiroba|ichiran|douga|nittei/.test(location.pathname) ? 'manabu' : 'home')
      : (pn === 'okuru' || pn === 'annai' ? 'home' : pn === 'komari' ? 'komari' : 'manabu');
    // どのタブから来たかを覚え、中身の画面でも同じタブを光らせる（ホームから開いた物はホームのまま。2027-01-02）
    var ne = /^\/(index\.html)?$/.test(location.pathname) ? 'home' : /\/(app\/hiroba|ichiran)\.html$/.test(location.pathname) ? 'manabu' : pn === 'komari' ? 'komari' : '';
    try { if (ne) sessionStorage.setItem('ha-moto', ne); else if (na === 'manabu') na = sessionStorage.getItem('ha-moto') === 'home' ? 'home' : 'manabu'; } catch (e) {}
    var tabs = [['home', 'ホーム', '/index.html', 'home'], ['manabu', '学ぶ', '/app/hiroba.html', 'manabu'], ['komari', 'お悩み', 'komari.html', 'komari']];
    var nav = document.createElement('nav');
    nav.className = 'ha-tab'; nav.setAttribute('aria-label', 'アプリのタブ');
    tabs.forEach(function (t) {
      var a = document.createElement('a');
      var ima = t[0] === na;
      a.setAttribute('href', t[2]); a.className = 'ha-tab-' + t[0] + (ima ? ' ha-ima' : '');
      var m = document.createElement('span'); m.className = 'ha-tab-m'; m.innerHTML = icon(t[3]);
      var j = document.createElement('span'); j.className = 'ha-tab-ji'; j.textContent = t[1];
      a.appendChild(m); a.appendChild(j);
      if (ima) a.setAttribute('aria-current', 'page');
      if (!WEB) a.addEventListener('click', function (ev) { ev.preventDefault(); hiraku(t[2]); });
      nav.appendChild(a);
    });
    if (!isAppPage) obi();
    if (pageName() === 'okuru') okuruMijikaku();
    if (!isAppPage && /^(bansho|manabu|news|shiru|manabi)$/.test(pageName())) { hitotsuGamen(); addEventListener('hashchange', function () { location.reload(); }); }
    if (pageName() === 'komari') { nayamiGamen(); addEventListener('hashchange', function () { ugokasu(nayamiGamen); }); }
    yobinaSoroeru();
    document.body.appendChild(nav);
    document.documentElement.classList.add('ha-app');
    if (!isAppPage) torikomi(false);
  });
})(window);
