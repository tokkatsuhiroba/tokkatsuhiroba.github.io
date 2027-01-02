/* 動画の画面（2026-12-20）。?v=（11字）の動画を、アプリの中でその場で再生する。
   ・表は ui.js の DOUGA 1か所。表にない番号は出さない
   ・サイトの app-douga.html を通して映す。アプリ（capacitor://）から YouTube を直接はめこむと
     「エラー153（動画プレーヤーの設定エラー）」で断られたため（2026-12-20 試し用 iPhone）。
     youtube-nocookie・その場で再生・全画面なし は、そのページの中で決めている
   ・うまく再生できないときのために［YouTube で開く］（アプリの外の YouTube で開く） */
(function () {
  'use strict';
  var U = window.HirobaUI;
  var DOUGA_PAGE = 'https://tokkatsuhiroba.github.io/app-douga.html';
  var m = location.search.match(/[?&]v=([\w-]{11})(?:&|$)/);
  var d = m && U && U.DOUGA.filter(function (x) { return x.v === m[1]; })[0];
  document.getElementById('dg-modoru-e').innerHTML = window.haIcon ? window.haIcon('back') : '';
  document.getElementById('dg-modoru').addEventListener('click', function () {
    if (history.length > 1) history.back(); else location.href = '/app/hiroba.html';
  });
  var soto = document.getElementById('dg-soto');
  if (!d) { document.getElementById('dg-t').textContent = '動画が見つかりませんでした'; soto.hidden = true; return; }
  document.getElementById('dg-t').textContent = d.title;
  document.getElementById('dg-d').textContent = d.desc + '・文部科学省';
  soto.setAttribute('href', 'https://www.youtube.com/watch?v=' + d.v);
  var f = document.createElement('iframe');
  f.src = DOUGA_PAGE + '?v=' + d.v;
  f.title = d.title;
  f.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture');
  f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
  document.getElementById('dg-waku').appendChild(f);
})();
