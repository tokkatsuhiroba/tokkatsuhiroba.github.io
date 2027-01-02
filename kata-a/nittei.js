/* 研究会のカレンダー（2026-12-19「研究会の日程で」）
   月の表に、研究会のある日を緑の丸で出す。日を押すと、その日の研究会だけを下に出す（もう一度押すと月ぜんぶ）。
   ［カレンダーに入れる］で iPhone のカレンダーへ。選び方は ui.js の tsukiNoNittei / hiNoNittei */
(function () {
  'use strict';
  var A = window.HirobaApp, U = window.HirobaUI, feedOf = window.HirobaFeed;
  var kyo = new Date(), y = kyo.getFullYear(), m = kyo.getMonth() + 1, erabi = '';
  var kyoS = U.ymd(kyo);

  document.getElementById('nt-mae').innerHTML = U.icon('back');
  document.getElementById('nt-tsugi').innerHTML = U.icon('back');
  document.getElementById('nt-mae').addEventListener('click', function () { m--; if (m < 1) { m = 12; y--; } erabi = ''; kaku(); });
  document.getElementById('nt-tsugi').addEventListener('click', function () { m++; if (m > 12) { m = 1; y++; } erabi = ''; kaku(); });

  function pad(n) { return ('0' + n).slice(-2); }
  function hiS(d) { return y + '-' + pad(m) + '-' + pad(d); }
  function hyouji(e) {
    var a = e.day.split('-'), b = (e.day2 || e.day).split('-');
    var da = new Date(+a[0], +a[1] - 1, +a[2]), db = new Date(+b[0], +b[1] - 1, +b[2]);
    var s = (+a[1]) + '月' + (+a[2]) + '日（' + U.YOUBI[da.getDay()] + '）';
    if ((e.day2 || e.day) !== e.day) s += '〜' + (a[1] === b[1] ? '' : (+b[1]) + '月') + (+b[2]) + '日（' + U.YOUBI[db.getDay()] + '）';
    return s;
  }

  function kaku() {
    var feed = (feedOf && feedOf()) || { nittei: [] };
    document.getElementById('nt-midashi').textContent = y + '年' + m + '月';
    var hyo = document.getElementById('nt-hyo'); hyo.textContent = '';
    U.YOUBI.forEach(function (w) { hyo.appendChild(U.mk('div', 'nt-yo', w)); });
    var hajime = new Date(y, m - 1, 1).getDay(), nissu = new Date(y, m, 0).getDate();
    for (var i = 0; i < hajime; i++) { var k = U.mk('button', 'nt-hi'); k.disabled = true; k.setAttribute('aria-hidden', 'true'); hyo.appendChild(k); }
    for (var d = 1; d <= nissu; d++) {
      var s = hiS(d), ev = U.hiNoNittei(feed, s);
      var b = U.mk('button', 'nt-hi' + (ev.length ? ' nt-aru' : '') + (s === kyoS ? ' nt-kyo' : ''));
      b.type = 'button';
      b.appendChild(U.mk('span', 'nt-su', String(d)));
      // 色だけで伝えない：研究会のある日は、丸の下に件数も出す
      b.appendChild(U.mk('span', 'nt-ken', ev.length ? ev.length + '件' : ''));
      b.setAttribute('aria-label', m + '月' + d + '日' + (s === kyoS ? '（今日）' : '') + (ev.length ? '、研究会 ' + ev.length + '件' : ''));
      b.setAttribute('aria-pressed', String(erabi === s));
      if (!ev.length) b.disabled = false;
      (function (s) { b.addEventListener('click', function () { erabi = erabi === s ? '' : s; kaku(); }); })(s);
      hyo.appendChild(b);
    }
    var list = document.getElementById('nt-list'); list.textContent = '';
    var l = erabi ? U.hiNoNittei(feed, erabi) : U.tsukiNoNittei(feed, y, m);
    var p = erabi.split('-');
    list.appendChild(U.mk('h3', '', erabi ? (+p[1]) + '月' + (+p[2]) + '日の研究会' : m + '月の研究会'));
    if (!l.length) { list.appendChild(U.mk('p', 'h-nashi', erabi ? 'この日の研究会はありません' : 'この月の研究会はありません')); return; }
    l.forEach(function (e) {
      var c = U.mk('div', 'nt-e');
      c.appendChild(U.mk('div', 'nt-e-hi', hyouji(e)));
      c.appendChild(U.mk('div', 'nt-e-t', e.title));
      var te = U.mk('div', 'nt-e-te');
      if (A && A.calendar) {
        var k = U.mk('button', 'ha-b'); k.type = 'button';
        k.innerHTML = U.icon('calendar') + '<span>カレンダーに入れる</span>';
        k.addEventListener('click', function () { A.calendar(e)['catch'](function () {}); });
        te.appendChild(k);
      }
      var a = U.mk('a', 'ha-b'); a.setAttribute('href', e.url || 'atsumaru.html');
      a.appendChild(U.mk('span', '', 'くわしく'));
      te.appendChild(a);
      c.appendChild(te);
      list.appendChild(c);
    });
  }
  kaku();
  if (A && A.torikomi) A.torikomi(false).then(kaku);

  // 戻る：研究会はタブでなくなったので、来た画面へ（直接ひらいたときは「学ぶ」の研究会へ）2027-01-02
  var nm = document.getElementById('n-modoru');
  if (nm) { nm.innerHTML = U.icon('back') + '<span>戻る</span>'; nm.addEventListener('click', function () { if (history.length > 1) history.back(); else location.href = '/app/hiroba.html?s=kiroku'; }); }
})();
