/* アプリのホーム（2027-01-02 形「A」）：新しく届いたもの・困ったら・今月の準備（5つの絵）・今日の1つ
   はじめて開いたときだけ、3枚の「はじめに」を出す（説明の文はそこだけ） */
(function () {
  'use strict';
  var A = window.HirobaApp, U = window.HirobaUI, feedOf = window.HirobaFeed;

  // 今日の1つ・今月のカードの左にも、一覧と同じ小さい絵
  function chiisaiE(a, t) { a.haT = t; a.classList.add('h-e-aru'); a.appendChild(U.samune(t, true).firstChild); }

  function kaku() {
    var feed = feedOf && feedOf(), hi = new Date();
    var st = document.getElementById('h-settei'); if (st) st.innerHTML = U.icon('settei');   // サイトには設定が無い
    var kb = document.getElementById('katsudo');
    if (!kb.children.length) U.KATSUDO.forEach(function (x, i) {
      var a = U.mk('a', ''), e = U.mk('img', ''); a.setAttribute('href', '/app/hiroba.html?k=' + x[0]);
      e.setAttribute('src', '/app/e/f-' + i + '.svg'); e.setAttribute('alt', ''); a.appendChild(e); a.appendChild(U.mk('span', '', x[1])); kb.appendChild(a);
    });
    document.getElementById('a-okuru').innerHTML = U.icon('edit') + '<span>送る</span>';
    document.getElementById('koma').innerHTML = U.icon('komari') + '<span>お悩みを見る・相談する</span>';
    if (!feed) return;
    var k = U.kyonoHitotsu(feed, hi), ky = document.getElementById('kyo'); ky.textContent = '';
    if (k) { ky.setAttribute('href', k.url); chiisaiE(ky, k); var kn = U.mk('span', 'h-e-naka'); kn.appendChild(U.mk('span', 'h-kyo-shu', (U.SHU[k.shu] || '') + (k.nen ? '・' + U.nenMijika(k.nen) : ''))); kn.appendChild(U.mk('span', 'h-kyo-t', k.title)); ky.appendChild(kn); }

    var m = hi.getMonth() + 1, tema = (feed.tema || {})[String(m)];
    document.getElementById('jiki-tema').textContent = m + '月 · ' + (tema ? tema.midashi : '特活のいま');
    var jl = document.getElementById('jiki-l'); jl.textContent = '';
    U.kongetsu(feed, hi).filter(function (x) { return !k || x.id !== k.id; }).forEach(function (t) {
      var a = U.mk('a', 'h-kado'); a.setAttribute('href', t.url);
      chiisaiE(a, t); var n = U.mk('span', 'h-e-naka'); a.appendChild(n);
      n.appendChild(U.mk('span', 'h-kado-shu', U.SHU[t.shu] || ''));
      n.appendChild(U.mk('span', 'h-kado-t', t.title));
      if (t.nen) n.appendChild(U.mk('span', 'h-kado-d', t.nen));
      jl.appendChild(a);
    });
    jl.closest('section').hidden = !jl.children.length;

    var al = document.getElementById('atarashii-l'); al.textContent = '';
    var nx = U.tsugiNittei(feed, hi), km = U.kongetsu(feed, hi).filter(function (x) { return !k || x.id !== k.id; })[0], a3 = [];
    var sm = U.shimekiri(feed, hi);   // 申込みの締切が近い会は、いちばん上に
    if (sm) a3.push({ shu: 'nittei', icon: 'calendar', title: sm.title, desc: '申込みは ' + (+sm.shime.slice(5, 7)) + '月' + (+sm.shime.slice(8)) + '日まで', url: '/app/nittei.html', e: sm.e, day: sm.day });
    if (nx && !(sm && sm.title === nx.e.title)) a3.push({ shu: 'nittei', icon: 'calendar', title: nx.e.title, desc: nx.tsuki + '月' + nx.hi + '日（' + nx.youbi + '）・あと' + nx.ato + '日', url: '/app/nittei.html', e: nx.e.e, day: nx.e.day });
    if (km) a3.push({ shu: 'neta', icon: 'print', title: km.title, desc: m + '月に使える' + U.SHU[km.shu], url: km.url, moto: km, e: km.shu === 'goods' ? km.id : km.e });
    a3.concat(U.atarashii(feed, 1)).forEach(function (t) { al.appendChild(U.samune(t, true)); });
  }

  /* はじめに（3枚）。見たら二度と出さない */
  var HJ = [
    { e: ['hiroba'], bun: '特活の実践が、ここに集まる' },
    { e: ['okuru', 'komari'], bun: '写真1枚から送れる。お悩みも書ける' },
    { e: ['bell'], bun: '新しい実践をお知らせ' }
  ];
  function hajimeni() {
    if (!A || window.HIROBA_WEB || A.yomu('hajimeMita', false)) return;
    var box = document.getElementById('hj'), no = 0, x0 = null;
    function owari() { A.kaku('hajimeMita', true); box.hidden = true; }
    function e() {
      var h = HJ[no];
      document.getElementById('hj-e').innerHTML = h.e.map(function (n) { return U.icon(n, h.e.length > 1 ? 56 : 80); }).join('');
      document.getElementById('hj-bun').textContent = h.bun;
      var te = document.getElementById('hj-te'); te.textContent = '';
      if (no < HJ.length - 1) {
        var nx = U.mk('button', 'ha-b ha-b--shu', '次へ'); nx.type = 'button';
        nx.addEventListener('click', function () { no++; e(); }); te.appendChild(nx);
      } else {
        var ok = U.mk('button', 'ha-b ha-b--shu', '通知を受け取る'); ok.type = 'button';
        ok.addEventListener('click', function () {
          owari();
          A.tsuchiHajimeru().then(function (j) { A.shirase(j === 'granted' ? '通知を受け取るようにしました' : '通知はオフのままです。設定でいつでも変えられます'); });
        });
        var ato = U.mk('button', 'ha-b', 'あとで'); ato.type = 'button'; ato.addEventListener('click', owari);
        te.appendChild(ok); te.appendChild(ato);
      }
      var ten = document.getElementById('hj-ten'); ten.textContent = '';
      HJ.forEach(function (_, i) {
        var t = U.mk('button', 'hj-tenb'); t.type = 'button'; t.setAttribute('aria-label', (i + 1) + '枚目');
        if (i === no) t.setAttribute('aria-current', 'step');
        t.appendChild(document.createElement('i'));
        t.addEventListener('click', function () { no = i; e(); });
        ten.appendChild(t);
      });
    }
    var naka = document.getElementById('hj-naka');
    naka.addEventListener('touchstart', function (ev) { x0 = ev.touches[0].clientX; }, { passive: true });
    naka.addEventListener('touchend', function (ev) {
      if (x0 === null) return;
      var dx = ev.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 45) { no = Math.max(0, Math.min(HJ.length - 1, no + (dx < 0 ? 1 : -1))); e(); }
    });
    document.getElementById('hj-tobasu').addEventListener('click', owari);
    e(); box.hidden = false;
  }

  function machi() {
    if (!A) return;
    A.tsuchiJotai().then(function (j) { if (j === 'granted') A.oshiraseYoyaku(); });
    var n = A.machiKazu();
    if (n) { var p = document.getElementById('h-machi'); p.hidden = false; p.textContent = '圏外で預かっている投稿が ' + n + ' 件。つながったら送ります'; }
  }

  kaku();
  machi();
  hajimeni();
  if (A && A.torikomi) A.torikomi(false).then(kaku);
  if (A && A.hippari) A.hippari(kaku);
})();
