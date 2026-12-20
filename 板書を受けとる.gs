/**
 * 板書を受けとる（サイトの中の入力欄 → ここ → 管理人 → GitHub）
 * ─────────────────────────────────────────────────────────
 * 2026-09-21
 *
 * なぜ要るのか
 *   実践フォームには「ファイル添付」の設問があります。添付が1つでもあると、
 *   Googleは**全員にログインを求めます**（実機で確認しました）。
 *   ログイン画面が出たら、そこで終わりです。「誰でも簡単に」になりません。
 *   だから、写真はサイトの入力欄から ここへ直接送ります。ログインは要りません。
 *
 * 流れ
 *   1. サイトの「送る」を押す
 *   2. ブラウザが写真を その場で小さくして（長辺1400px・JPEG）ここへ送る
 *   3. ここが Drive に保存し、管理人にメールを1通出す
 *      （メールの中に［載せる］［載せない］のボタン）
 *   4. ［載せる］を押すと、GitHub に写真が増える
 *   5. Actions が build.py を走らせて、板書のページが新しくなる
 *
 *   押すまでは、サイトには1枚も出ません。
 *
 * 置き方
 *   Apps Script の新しいプロジェクト → このコードを貼る
 *   → デプロイ → 新しいデプロイ → 種類「ウェブアプリ」
 *       次のユーザーとして実行：自分
 *       アクセスできるユーザー：**全員**      ← ログイン無しで送るのに要ります
 *   → 出てきたURL（https://script.google.com/macros/s/……/exec）を
 *     src/hiroba.html の  var OKURU_URL = '';  に貼る
 *
 * 先に入れておくもの（プロジェクトの設定 → スクリプト プロパティ）
 *   ★ GITHUB_TOKEN … GitHubの細かい権限つきトークン（Contents: Read and write）
 *      これ **1つだけ** 入れてください。ほかは空でも動きます。
 *
 *   ほかのものは、空なら次のように自分で決めます。
 *     ADMIN_MAIL    … デプロイした人（あなた）のアドレス
 *     GITHUB_REPO   … tokkatsuhiroba/tokkatsuhiroba.github.io
 *     GITHUB_BRANCH … main
 *     WEBAPP_URL    … このウェブアプリ自身のURL
 *     DRIVE_FOLDER  … マイドライブの直下
 *
 * ★ 置き場所について（tokkatu-78 が作っている板書のページに合わせるところ）
 *   写真は  src/bansho/<フォルダ名>/01.jpg 02.jpg …  に置きます
 *   （しっぽは中身に合わせます。WebP で送られたら 01.webp です → _shippo）。
 *   フォルダ名は英小文字・数字・- だけ（build.py がそう検問しています）。
 *   ★ 写真だけ置いても、板書のページには出ません（2026-09-21 実測）。
 *     build.py は写真のフォルダを直接は見ず、src/jissen/*.md の bansho: から
 *     辿ります。だから .md も一緒に作ります（MD_MO_TSUKURU = true）。
 */

/* ══ 0. 設定 ══════════════════════════════════════════════ */

var P = PropertiesService.getScriptProperties();

var MAI_MAX      = 6;        // 1回に受けとる枚数（2026-09-23：3→6）
/* ★フォーム（src/hiroba.html の MAI）は 4枚です。ここを **わざと多め**に
   してあります。理由は2つ。
     ・ここを超えたぶんは .slice で **黙って捨てます**。送信は no-cors
       なので、断っても画面には「送りました」と出ます。つまり受け口が
       フォームより少ないと、先生の写真が音もなく消えます。
     ・ここを直すには clasp の貼り直しが要ります（フォームは push だけ）。
   だから 4枚 → 6枚 までは、貼り直さずにフォームだけで動かせます。
   ★逆に、フォームをここより多くしてはいけません。 */
var KB_MAX       = 400;      // 写真1枚の上限（これを超えたら断る）
var PDF_MB_MAX   = 8;        // PDF1つの上限。GitHubに置いたあと Actions が画像にします
var MD_MO_TSUKURU = true;    // 写真だけ置いても出ません。.md が要ります（2026-09-21 確認）

/* ── 1日に受けとる上限（2026-09-21）────────────────────────
   URLは公開なので、誰でも送れます。それが狙いですが、裏返すと
   誰でも送れます。いたずらが続くと、Driveと受信箱が埋まります。
   ★ふつうの先生が1日に40件も送ることはありません。
     つまり これに当たるのは、いたずらのときだけです。
   上限に当たったら、その回は保存もメールもしません。
   知らせは1日1通だけ出します（同じ知らせで受信箱を埋めないため）。 */
var HI_MAX = 40;

function _p(k, moto) { return (P.getProperty(k) || moto || '').trim(); }

/* ══ 0の2. あいことば（2026-09-22 夜）════════════════════════
   ここを入れるまで、消すところは **誰でも押せました**。
   ウェブアプリのURLは公開ページのソースに書いてあり（書かないと送れない）、
   消す先の名前も id="b-bansho-…" としてページに出ています。
   つまり、ソースを見た人なら誰でも どの1件でも消せる状態でした。

   直し方は「合いことば」です。ログインは要りません。
     ・送るとき、送る人のブラウザが長いでたらめな合いことばを1つ作る
     ・**そのハッシュだけ**を投稿にくっつけて送る（合いことばは送らない）
     ・合いことばは、その人のブラウザの中にだけ残る
     ・消す／なおすときは合いことばを添える。こちらはハッシュと
       突き合わせて、合った人だけ通す
     ・管理人のあいことば（KANRI_KEY）は、ぜんぶにきく

   ★KANRI_KEY が無ければ、初めて要るときに自分で作って控えます。
     入れてもらう設定を1つも増やさないためです。作った合いことばは、
     そのときの知らせのメールに1度だけ出します。                    */
function _kanri_key() {
  var k = _p('KANRI_KEY');
  if (!k) {
    k = Utilities.getUuid().replace(/-/g, '');
    P.setProperty('KANRI_KEY', k);
  }
  return k;
}

/* 合いことば → ハッシュ（16進の字）。同じ字からは いつも同じ答えが出ます。
   逆に、ハッシュから合いことばは出せません。だから公開の .md に
   書いてあっても、そこから消せるようにはなりません。 */
function _hash(s) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,
                                  String(s), Utilities.Charset.UTF_8);
  var ji = '';
  for (var i = 0; i < b.length; i++) {
    ji += ('0' + (b[i] & 0xFF).toString(16)).slice(-2);
  }
  return ji;
}

/* 送られてきたハッシュが、本物の形をしているか。
   でたらめな字を .md に書きこませないための関門です。 */
function _nushi_arau(s) {
  s = String(s || '').trim().toLowerCase();
  return /^[0-9a-f]{64}$/.test(s) ? s : '';
}

/* 入れてもらうものを1つに減らすため、空のときは自分で決めます。
   ここで決められないのは GITHUB_TOKEN だけです（合言葉なので、
   人の手で入れてもらうしかありません）。 */
/* ★ 匿名で開かれたとき、Session.getEffectiveUser().getEmail() は **空** を返します
   （2026-09-21、メールが1通も来なくてここに行き当たりました）。
   だから ADMIN_MAIL を先に控えておきます。控えるのが saisho_ni_ichido()。 */
function _mail() {
  return _p('ADMIN_MAIL') || Session.getEffectiveUser().getEmail();
}

/* ══ 最初に1回だけ ════════════════════════════════════════
   Apps Script のエディタで、この関数をえらんで ▶ を押してください。
   あなたのアドレスを覚えます。**これをやらないと、メールは飛びません。**
   （エディタから走らせたときだけ、Apps Script はアドレスを教えてくれます） */
function saisho_ni_ichido() {
  var m = Session.getEffectiveUser().getEmail();
  if (!m) throw new Error('アドレスが取れませんでした。ログインを確かめてください');
  P.setProperty('ADMIN_MAIL', m);
  MailApp.sendEmail(m, '【みんなの特活ひろば（仮）】板書の受け口、ここまで届いています',
    'このメールが読めていれば、板書の知らせも届きます。\n\n' +
    '　覚えたアドレス：' + m + '\n');
  return m;
}
function _webapp() {
  var u = _p('WEBAPP_URL');
  if (u) return u;
  try { return ScriptApp.getService().getUrl(); } catch (e) { return ''; }
}


/* ══ 1. サイトからの受け口 ════════════════════════════════ */

function doPost(e) {
  try {
    /* 管理画面の入り口。管理キーはURLに入れず、POSTで受けます。
       返事は隠し iframe から postMessage で親の画面へ戻します。
       ここを通っても編集権限を渡すわけではありません。
       実際の更新は _naosu がもう1度 KANRI_KEY を確かめます。 */
    if (e.parameter && e.parameter.kind === 'kanri-check') {
      return _kanri_check(e.parameter);
    }
    if (e.parameter && e.parameter.kind === 'kanri-kesu') {
      return _kanri_kesu(e.parameter);
    }
    /* どの画面が見られているか（2026-09-22）。管理人だけが読めます。 */
    if (e.parameter && e.parameter.kind === 'kanri-miru') {
      return _kanri_miru(e.parameter);
    }
    /* その数を、ぜんぶ 0 に戻す（2026-09-23 依頼）。管理人だけができます。 */
    if (e.parameter && e.parameter.kind === 'kanri-miru-kesu') {
      return _kanri_miru_kesu(e.parameter);
    }
    /* 管理人だけのメモ（2026-09-22）。公開ページにも GitHub にも出ません。 */
    if (e.parameter && e.parameter.kind === 'kanri-memo-yomu') {
      return _kanri_memo_yomu(e.parameter);
    }
    if (e.parameter && e.parameter.kind === 'kanri-memo-kaku') {
      return _kanri_memo_kaku(e.parameter);
    }
    /* 管理画面内の編集。通常のJSON送信と違い、form POSTで
       送るので、ここで受ける。返事はpostMessageで元の画面へ戻す。 */
    if (e.parameter && e.parameter.kind === 'kanri-naosu') {
      e.parameter.kanri = '1';
      e.parameter.by_atarashii = '1';
      /* 管理画面から、載ったあとに塗った写真が来ることがあります（2026-09-22 夜）。
         form POST なので、同じ名前の欄が写真の枚数だけ並びます。
         ★e.parameter は1つめの**字**しか持ちません。そのまま _naosu へ渡すと
           (d.e||[]).slice(0,3) が「字の先頭3文字」を切り出し、写真が壊れます。
           何枚めかを持っている e.parameters のほうを渡します。 */
      if (e.parameters && e.parameters.e && e.parameters.e.length) {
        e.parameter.e = e.parameters.e;
      } else {
        delete e.parameter.e;      // 空の欄が来ても「差しかえ」にしない
      }
      return _naosu(e.parameter, true);
    }
    var d = JSON.parse(e.postData.contents);

    // LINE の AI の会話のためし口（2026-12-20）。決まった会話を本物の AI に流して、答えを返すだけ。
    //   LINE には送らない・サイトにものせない。1日10回まで（AI の上限 300 の内でもある）
    if (d.kind === 'line-tameshi') return _line_tameshi_kuchi();
    // 下のメニューを LINE に登録する（版ごとに1回だけ。2026-12-20）
    if (d.kind === 'line-menu') return _line_menu_tsukuru();
    // 答えのカード（図つき）を LINE が受けつけるかだけを確かめる（送らない・AI も使わない。2026-12-20）
    if (d.kind === 'line-kado-tameshi') return _line_kado_tameshi();
    if (d.kind === 'line-kanri-annai') return _line_kanri_annai();

    // LINE公式アカウント（2026-12-19）。LINE から届いた悩みを困りごとにします（→ _line）
    if (d.events && d.destination) return _line(d);

    // 見られた数（2026-09-22）。いちばん軽いので、いちばん先に返します。
    if (d.kind === 'miru') return _miru(d);

    // やってみたい（2026-09-23 依頼）。押した1回を、その実践に足します。
    if (d.kind === 'yaritai') return _yaritai(d);

    // 困りごと（2026-09-21 夜）。字だけなので、Driveには残しません。
    if (d.kind === 'komari') return _komari(d);

    // 研究日程（2026-09-22）。これも字だけです。
    if (d.kind === 'nittei') return _nittei(d);

    // お悩みへの答え（2026-09-24）。字だけ。お悩みにぶら下がります。
    if (d.kind === 'kotae') return _kotae_okuru(d);

    // 学級会グッズ（2026-09-24 依頼）。PDF・Word・PowerPoint・Excel を
    //   そのまま配ります（画像に変えません）。→ _goods
    if (d.kind === 'goods') return _goods(d);

    // なおす（2026-09-22 夜）。本人と管理人だけ通ります（→ _naosu）
    if (d.kind === 'naosu') return _naosu(d);

    // 通報（2026-12-19・iPhoneアプリ）。どの札かだけを管理人にメールします。
    //   App Store の決まり（利用者の投稿には通報の窓口が要る）のためです。
    if (d.kind === 'tsuho') return _tsuho(d);

    var shashin = (d.e || []).slice(0, MAI_MAX);
    var pdfs    = (d.p || []).slice(0, 1);        // PDFは1つまで（2026-09-21 夜）
    if (!shashin.length && !pdfs.length) {
      return _kotae({ ok: false, riyu: '写真もPDFもありません' });
    }

    if (!_kazoeru()) return _kotae({ ok: false, riyu: '今日はもう受けとれません' });

    var slug = _slug();
    var folder = _folder(slug);
    var uri = [], pdf = null;

    for (var i = 0; i < shashin.length; i++) {
      var b = _dataURI(shashin[i]);
      if (!b) return _kotae({ ok: false, riyu: '写真の形が読めません' });
      /* しっぽは中身から決めます（→ _shippo）。知らない形は断ります。
         置いてから気づくと、その1枚が数に入らず、ビルドが止まります。 */
      var shippo = _shippo(b);
      if (!shippo) {
        return _kotae({ ok: false, riyu: 'この形の写真は受けとれません（JPEG・PNG・WebPだけ）' });
      }
      if (b.getBytes().length > KB_MAX * 1024) {
        return _kotae({ ok: false, riyu: '写真が大きすぎます（1枚 ' + KB_MAX + 'KBまで）' });
      }
      var na = ('0' + (i + 1)).slice(-2) + shippo;
      folder.createFile(b.setName(na));
      uri.push({ na: na, b64: Utilities.base64Encode(b.getBytes()) });
    }

    /* PDFは縮めずにそのまま。GitHubに置いたあと、Actions が
       1ページ＝1枚の画像に変えて、HTMLの中に入れます。 */
    if (pdfs.length) {
      var pb = _dataURI_pdf(pdfs[0]);
      if (!pb) return _kotae({ ok: false, riyu: 'PDFの形が読めません' });
      if (pb.getBytes().length > PDF_MB_MAX * 1024 * 1024) {
        return _kotae({ ok: false, riyu: 'PDFが大きすぎます（' + PDF_MB_MAX + 'MBまで）' });
      }
      folder.createFile(pb.setName('shiryo.pdf'));
      pdf = Utilities.base64Encode(pb.getBytes());
    }

    /* ★ 2026-09-21 夜、ここを変えました。
       いままでは「管理人が［載せる］を押すまで、サイトには1枚も出ない」でした。
       いまは **そのまま載せます**。誰の目も通りません。
       そのかわり、知らせに［すぐ消す］を付けています。 */
    var n = { uri: uri, pdf: pdf, t: d.t || '', g: d.g || '', m: d.m || '',
              n: d.n || '', na: d.na || '', sh: d.sh || '', ko: !!d.ko,
              nk: d.nk || '',     // よみがな（2026-10-02）→ _yomi
              /* 送った人の合いことばの**ハッシュ**。合いことばそのものは
                 こちらには来ません（来ないほうが安全です）。 */
              nushi: _nushi_arau(d.nushi) };
    var nose = { ok: false, riyu: '' };
    try {
      _noseru(slug, n);
      nose.ok = true;
    } catch (err2) {
      nose.riyu = String(err2);   // 載せられなくても、写真はDriveに残っています
    }

    _shiraseru(slug, d, folder, nose);
    return _kotae({ ok: true, noseta: nose.ok });

  } catch (err) {
    return _kotae({ ok: false, riyu: String(err) });
  }
}

/* ══ 1の2. 困りごと ═══════════════════════════════════════
   字だけです。送られたら、そのまま komari.html に出ます。
   ★誰の目も通りません。知らせの［すぐ消す］で1押しで下ろせます。 */
function _komari(d) {
  var m = _arau_hon(d.m);
  if (!m) return _kotae({ ok: false, riyu: '中身がありません' });
  if (!_kazoeru()) return _kotae({ ok: false, riyu: '今日はもう受けとれません' });

  var slug = _slug('komari');
  var nose = { ok: false, riyu: '' };
  try {
    _github('src/komari/' + _kyou() + '_' + slug + '.md',
            Utilities.base64Encode(_md_komari(d, m), Utilities.Charset.UTF_8),
            '困りごとを1件のせる（' + slug + '）');
    nose.ok = true;
  } catch (err) {
    nose.riyu = String(err);
  }
  _shiraseru_komari(slug, d, m, nose);
  if (nose.ok && d._line) P.setProperty('LINEtoi_' + slug, d._line);   // 答えが付いたら LINE で知らせる先
  return _kotae({ ok: true, noseta: nose.ok, slug: slug });
}

/* ══ 1の3. お悩みへの答え（2026-09-24 依頼）════════════════
   「外部から答えとか『こんなふうにやっています』って回答できるように」
   LINEの答えは流れて消えます。ここに残れば、あとから同じ困りごとの人が
   読めます。字だけなので、Driveには残しません（困りごとと同じ）。

   ★ぶら下がる相手（toi）が、**いま本当にあるか**を確かめてから置きます。
     消えたお悩みへの答えを置くと、どこにも出ない .md が溜まります
     （build.py は相手のいない答えを飛ばすので、止まりはしません）。 */
function _kotae_okuru(d) {
  var m = _arau_hon(d.m);
  if (!m) return _kotae({ ok: false, riyu: '中身がありません' });
  var toi = String(d.toi || '').trim();
  if (!/^komari-[0-9]{8}-[0-9a-z]+$/.test(toi)) {
    return _kotae({ ok: false, riyu: '答える相手がありません' });
  }
  if (!_md_aru('src/komari', toi)) {
    return _kotae({ ok: false, riyu: 'そのお悩みは、もう残っていません' });
  }
  if (!_kazoeru()) return _kotae({ ok: false, riyu: '今日はもう受けとれません' });

  /* 添えられた写真とPDF（2026-09-24 依頼）。実践と**同じ置き場**に入れます
     （src/bansho/<slug>/ と src/shiryo/<slug>/）。同じ場所にすると、Actions の
     「JPEGをWebPにする」「PDFを画像にする」が、何も足さずにそのまま効きます。
     ★順番は なおすときと同じです。**先に ぜんぶ検めます**。
       途中で断ると、置きかけのフォルダだけが残るためです。 */
  var shashin = (d.e || []).slice(0, MAI_MAX);
  var pdfs    = (d.p || []).slice(0, 1);
  var slug = _slug('kotae');
  var uri = [];
  for (var i = 0; i < shashin.length; i++) {
    var b = _dataURI(shashin[i]);
    if (!b) return _kotae({ ok: false, riyu: '写真の形が読めません' });
    var shippo = _shippo(b);
    if (!shippo) {
      return _kotae({ ok: false, riyu: 'この形の写真は受けとれません（JPEG・PNG・WebPだけ）' });
    }
    if (b.getBytes().length > KB_MAX * 1024) {
      return _kotae({ ok: false, riyu: '写真が大きすぎます（1枚 ' + KB_MAX + 'KBまで）' });
    }
    uri.push({ na: ('0' + (i + 1)).slice(-2) + shippo, b: b,
               b64: Utilities.base64Encode(b.getBytes()) });
  }
  var pdf = null, pdfB = null;
  if (pdfs.length) {
    var pb = _dataURI_pdf(pdfs[0]);
    if (!pb) return _kotae({ ok: false, riyu: 'PDFの形が読めません' });
    if (pb.getBytes().length > PDF_MB_MAX * 1024 * 1024) {
      return _kotae({ ok: false, riyu: 'PDFが大きすぎます（' + PDF_MB_MAX + 'MBまで）' });
    }
    pdf = Utilities.base64Encode(pb.getBytes());
    pdfB = pb;
  }
  /* 手もとの控え（Drive）。ここから先は、もう断りません。 */
  if (uri.length || pdfB) {
    var folder = _folder(slug);
    for (var i2 = 0; i2 < uri.length; i2++) {
      folder.createFile(uri[i2].b.setName(uri[i2].na));
    }
    if (pdfB) folder.createFile(pdfB.setName('shiryo.pdf'));
  }

  var nose = { ok: false, riyu: '' };
  try {
    /* 絵が先。.md が先だと、絵の揃う前に組み立てが走ります */
    for (var j = 0; j < uri.length; j++) {
      _github('src/bansho/' + slug + '/' + uri[j].na, uri[j].b64,
              '答えの写真を1枚のせる（' + slug + '）');
    }
    if (pdf) {
      _github('src/shiryo/' + slug + '/shiryo.pdf', pdf,
              '答えの資料を1つのせる（' + slug + '）');
    }
    _github('src/kotae/' + _kyou() + '_' + slug + '.md',
            Utilities.base64Encode(_md_kotae(d, m, toi, uri.length ? slug : '',
                                             pdf ? slug : ''), Utilities.Charset.UTF_8),
            'お悩みに答えを1つのせる（' + slug + '）');
    nose.ok = true;
  } catch (err) {
    nose.riyu = String(err);
  }
  _shiraseru_kotae(slug, d, m, toi, nose);
  if (nose.ok) { try { _line_shiraseru(toi); } catch (e) {} }   // LINEで送った人へ（2026-12-19）
  return _kotae({ ok: true, noseta: nose.ok });
}

/* その名前の .md が、いまあるか。答える相手を確かめるのに使います。 */
function _md_aru(doko, slug) {
  var ichiran = _github_miru(doko);
  if (!ichiran) return false;
  for (var i = 0; i < ichiran.length; i++) {
    var na = ichiran[i].name || '';
    if (na.slice(-3) === '.md' && na.indexOf('_' + slug + '.') >= 0) return true;
  }
  return false;
}

function _md_kotae(d, m, toi, bansho, shiryo) {
  return [
    '---',
    'share: true',
    'date: ' + _kyou(),
    /* どのお悩みへの答えか。build.py はこれで札の中に入れます */
    'toi: ' + toi,
    /* 添えられた写真・資料の置き場（実践と同じ名前の欄・同じフォルダ） */
    bansho ? 'bansho: ' + bansho : null,
    shiryo ? 'shiryo: ' + shiryo : null,
    /* 送った人の合いことばのハッシュ。消すときの関門になります（→ doGet） */
    'nushi: ' + _nushi_arau(d.nushi),
    /* 名前は任意。印が入っているときだけ出します（困りごとと同じ） */
    (d.ko && String(d.na || '').trim()) ? 'by: ' + _by(d) : null,
    '---',
    '',
    m
  ].filter(function (x) { return x !== null; }).join('\n');
}

function _shiraseru_kotae(slug, d, m, toi, nose) {
  var url = _webapp();
  var honbun =
    (nose.ok ? 'お悩みに答えが1つとどき、そのまま載せました。数分でページに出ます。\n'
             : 'お悩みに答えが1つとどきましたが、載せられませんでした。\n' +
               '　理由：' + (nose.riyu || '（不明）') + '\n') +
    '\n' +
    '　答えた先：' + toi + '\n' +
    '　お名前　：' + (d.na || '（名乗られていません）')
      + (String(d.na || '').trim()
           ? (d.ko ? '　← サイトにも出しています' : '　← サイトには出していません')
           : '') + '\n' +
    '　所属　　：' + (d.sh || '（なし）') + '\n\n' +
    '＜中身＞\n' + m + '\n\n' +
    '★ 学校名・子どもの名前・同僚の名前が入っていたら、いますぐ下から消してください。\n\n' +
    (url ? 'すぐ消す：' + url + '?v=' + slug + '&k=' + _kanri_key() + '\n\n' +
           '（公開ページからは消えます。GitHubの履歴には残ります）\n'
         : '（WEBAPP_URL が空なので、消すところを出せていません）');

  var mail = _mail();
  if (mail) MailApp.sendEmail(mail, '【みんなの特活ひろば（仮）】お悩みに答えがとどきました', honbun);
}

/* 札に出す短い言葉。本文の1行目を、文の切れ目で切ります。
   ★これは「たたき台」です。長すぎたり、個別すぎたりしたら、
     あとから .md の title: を手で直してください。 */
function _mijikaku(hon, n) {
  n = n || 26;
  var gyo = String(hon).split('\n')[0].replace(/^[#\-・\s　]+/, '').trim();
  var ku = ['。', '？', '?', '！', '!'];
  for (var i = 0; i < ku.length; i++) {
    var j = gyo.indexOf(ku[i]);
    if (j > 0 && j <= n) return gyo.slice(0, j);
  }
  return gyo.length <= n ? gyo : gyo.slice(0, n) + '…';
}

function _md_komari(d, m) {
  return [
    '---',
    'share: true',
    'date: ' + _kyou(),
    /* 送った人の合いことばのハッシュ。消すときの関門になります（→ doGet） */
    'nushi: ' + _nushi_arau(d.nushi),
    /* 議題名があれば、それが札の言葉。無ければ本文の1行目から作ります
       （2026-09-22。実践と同じ項目にしたので、同じものが題になります） */
    'title: ' + (_arau(d.t) || _mijikaku(m)),
    'grade: ' + (_arau(d.g) || '学年なし'),
    /* 内容は送り手が選びます（実践と同じ6つ）。
       カードは4つなので、学級活動(1)(2)(3) は gakkyu にまとめます。 */
    'naiyo: ' + _naiyo(d.n)[0],
    'scene: ' + _naiyo(d.n)[1],
    /* saki は、あとから人が足す欄です（いまは空）。
         saki: 2 … 押せる札になり、学習過程の②が開きます
                   ＝ この悩みに答えが付いた、という印 */
    'saki: ',
    /* 提供（2026-09-22）。名前は任意で、**印が入っているときだけ**出します。
       印が無ければ行ごと出しません（「提供：名無し」も出しません）。
       困りごとは打ち明けごとなので、名乗らないほうが既定です。 */
    (d.ko && String(d.na || '').trim()) ? 'by: ' + _by(d) : null,
    '---',
    '',
    m
  ].filter(function (x) { return x !== null; }).join('\n');
}

function _shiraseru_komari(slug, d, m, nose) {
  var url = _webapp();
  var honbun =
    (nose.ok ? '困りごとが1件とどき、そのまま載せました。数分でページに出ます。\n'
             : '困りごとが1件とどきましたが、載せられませんでした。\n' +
               '　理由：' + (nose.riyu || '（不明）') + '\n') +
    '\n' +
    '　内容：' + _naiyo(d.n)[1] + '\n' +
    '　学年：' + (d.g || '（なし）') + '\n' +
    /* ★お名前は、サイトに出ていなくても ここには必ず出します。
       「出さない」を選んだ人の名前も、管理人には届いている、という約束です。 */
    '　お名前：' + (d.na || '（名乗られていません）')
      + (String(d.na || '').trim()
           ? (d.ko ? '　← サイトにも出しています' : '　← サイトには出していません')
           : '') + '\n' +
    '　所属　：' + (d.sh || '（なし）') + '\n\n' +
    '＜中身＞\n' + m + '\n\n' +
    '★ 学校名・子どもの名前・同僚の名前が入っていたら、いますぐ下から消してください。\n\n' +
    (url ? 'すぐ消す：' + url + '?v=' + slug + '&k=' + _kanri_key() + '\n\n' +
           '（公開ページからは消えます。GitHubの履歴には残ります）\n'
         : '（WEBAPP_URL が空なので、消すところを出せていません）');

  var mail = _mail();
  if (mail) MailApp.sendEmail(mail, '【みんなの特活ひろば（仮）】困りごとが1件とどきました', honbun);
}


/* ══ 1の2の2. 見られた数（2026-09-22 依頼）══════════════════
   「どの画面がいちばん使われているか」を、管理画面で見るためのものです。

   ★残すのは **ページの名前と 日づけ だけ** です。
     受けとらない／残さないもの … IPアドレス、ブラウザや端末の種類、
     どこから来たか（リファラ）、Cookie、端末の番号。
     ★同じ人が2回ひらいても、別々に数えます。
       だから「何人が来たか」は、この仕組みでは **永久に分かりません**。
       分かるのは「何回ひらかれたか」だけです。

   ★これは、このサイトで「開いただけで外へ出る」ただ1つの通信です。
     2026-09-22 までは1つもありませんでした。入れたのは管理人の判断です。

   ★管理画面（kanri.html）は数えません。管理人自身の動きだからです。

   ★1日ぶんを1つの覚え書き（miru_yyyyMMdd）にまとめます。
     日づけごとに1行なので、1年ぶんでも数十KBにしかなりません。       */

/* 数える画面。**帯に出ているものと同じ並び**にしてあります（2026-09-23）。
   ここと src/hiroba.html の正規表現は、いつも同じ顔ぶれにしてください。 */
var MIRU_PAGE = { index:1, okuru:1, bansho:1, atsumaru:1, komari:1,
                  manabu:1, shiru:1, news:1 };
var MIRU_HI_MAX = 120;      // 何日ぶん残すか（これより古い日は、読むときに消します）

function _miru(d) {
  var p = String(d.p || '').replace(/[^a-z]/g, '').slice(0, 16);
  if (!MIRU_PAGE[p]) return _kotae({ ok: true });     // 知らない名前は、数えません
  var lock = LockService.getScriptLock();
  /* 混み合っているときは、待たずに捨てます。
     数がすこし減るより、送った人を待たせないほうが大事なためです。 */
  try { lock.waitLock(3000); } catch (e) { return _kotae({ ok: true }); }
  try {
    var key = 'miru_' + Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyyMMdd');
    var hi;
    try { hi = JSON.parse(P.getProperty(key) || '{}') || {}; } catch (e) { hi = {}; }
    hi[p] = (hi[p] || 0) + 1;
    P.setProperty(key, JSON.stringify(hi));
  } finally {
    lock.releaseLock();
  }
  /* 「やってみたい」の数も、いっしょに返します（2026-09-23）。
     サイトは固定のページなので、数は開いたときに入れるしかありません。
     ★ここで返すことで、**通信が2回にならずに済みます**。
       どうせ1回投げているのだから、その返事に のせます。 */
  return _kotae({ ok: true, yaritai: _yaritai_yomu() });
}

/* ══ 1の2の4. やってみたい（2026-09-23 依頼）════════════════════
   届いた実践に「うちでもやってみたい」を返せるようにするものです。

   ★残すのは **実践の slug と、その回数だけ**。
     誰が押したかは、受けとりませんし、残しません。
     同じ端末から2回押せないようにしているのは、サイト側（localStorage）
     です。だから厳密な人数ではありません。**のべの回数**です。
   ★1つの覚え書き（yaritai）に、まとめて入れます。
     1件30字ほどなので、300件ぶんまでは 9KB の上限に当たりません。       */

function _yaritai_yomu() {
  try { return JSON.parse(P.getProperty('yaritai') || '{}') || {}; }
  catch (e) { return {}; }
}

function _yaritai(d) {
  var slug = String(d.v || '').trim();
  if (!/^bansho-[0-9]{8}-[0-9a-z]+$/.test(slug)) return _kotae({ ok: false });
  var lock = LockService.getScriptLock();
  try { lock.waitLock(5000); } catch (e) { return _kotae({ ok: false }); }
  try {
    var y = _yaritai_yomu();
    y[slug] = (y[slug] || 0) + 1;
    var moji = JSON.stringify(y);
    if (moji.length > 8500) return _kotae({ ok: false });   // 覚え書きの上限の手前
    P.setProperty('yaritai', moji);
    return _kotae({ ok: true, n: y[slug] });
  } finally {
    lock.releaseLock();
  }
}

/* 管理画面へ返す。ここでいちど、古い日を捨てます（掃除の場所はここ1か所）。 */
function _kanri_miru(d) {
  var nonce = String(d.nonce || '').replace(/[^0-9a-z_-]/gi, '').slice(0, 80);
  var kotae = { source: 'tokkatsu-kanri', action: 'miru', ok: false,
                nonce: nonce, riyu: '' };
  if (String(d.key || '').trim() !== _kanri_key()) {
    kotae.riyu = '合いことばがちがいます';
    return _kanri_mado(kotae);
  }
  /* 2026-09-23 依頼「数字をリセットしていいや」。
     合いことばは ここ（受け口）の中にしかないので、管理人が次に1回
     よみこんだ そのときに、いちどだけ 0 に戻します。
     戻したら MIRU_RESET に日づけを残すので、二度目はありません。
     そのあとは、管理画面の［数を0に戻す］から いつでもできます。 */
  if (!P.getProperty('MIRU_RESET')) {
    var mae = P.getProperties();
    for (var mk in mae) { if (mk.slice(0, 5) === 'miru_') P.deleteProperty(mk); }
    P.setProperty('MIRU_RESET',
                  Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyyMMdd'));
  }
  var subete = P.getProperties();
  var furui = new Date();
  furui.setDate(furui.getDate() - MIRU_HI_MAX);
  var kagiri = Utilities.formatDate(furui, 'Asia/Tokyo', 'yyyyMMdd');
  var hi = [];
  for (var k in subete) {
    if (k.slice(0, 5) !== 'miru_') continue;
    var ymd = k.slice(5);
    if (ymd < kagiri) { P.deleteProperty(k); continue; }   // 掃除
    var p;
    try { p = JSON.parse(subete[k]) || {}; } catch (e) { continue; }
    hi.push({ d: ymd, p: p });
  }
  hi.sort(function (a, b) { return a.d < b.d ? 1 : (a.d > b.d ? -1 : 0); });  // 新しい順
  kotae.ok = true;
  kotae.hi = hi;
  kotae.na = Object.keys(MIRU_PAGE);
  return _kanri_mado(kotae);
}


/* 数を ぜんぶ 0 に戻す（2026-09-23 依頼）。
   ★消すのは miru_yyyyMMdd の覚え書きだけです。実践・困りごと・研究日程・
     メモ・合いことばには 指1本ふれません。
   ★戻せません。消えたら、その日より前の回数は 二度と出ません。       */
function _kanri_miru_kesu(d) {
  var nonce = String(d.nonce || '').replace(/[^0-9a-z_-]/gi, '').slice(0, 80);
  var kotae = { source: 'tokkatsu-kanri', action: 'miru-kesu', ok: false,
                nonce: nonce, riyu: '', n: 0 };
  if (String(d.key || '').trim() !== _kanri_key()) {
    kotae.riyu = '合いことばがちがいます';
    return _kanri_mado(kotae);
  }
  var lock = LockService.getScriptLock();
  try { lock.waitLock(5000); } catch (e) {
    kotae.riyu = '混み合っています。少し待ってから、もう一度。';
    return _kanri_mado(kotae);
  }
  try {
    var subete = P.getProperties();
    for (var k in subete) {
      if (k.slice(0, 5) !== 'miru_') continue;
      P.deleteProperty(k);
      kotae.n++;
    }
    kotae.ok = true;
  } finally {
    lock.releaseLock();
  }
  return _kanri_mado(kotae);
}


/* ══ 1の2の3. 管理人だけのメモ（2026-09-22 依頼）════════════
   届いた1件ごとに、管理人が自分の読み取りを書きとめておく所です。

   ★**どこにも公開しません。**
     ・公開ページ（bansho.html など）には1文字も出ません
     ・GitHub にも置きません。ここ（スクリプトの覚え書き）にだけ残ります
     ・送ってくださった先生にも見えません
   ★だから、実践そのものを直すのではなく、**自分の言葉を溜める**ための欄です。

   ★入れ物の大きさ … 覚え書きは ぜんぶで 500KB までです。閲覧数の分と
     取り合いになるので、1件 MEMO_MOJI_MAX 字までにし、合計が近づいたら
     書くのを断ります（黙って消えるより、断られたほうがいいためです）。   */

var MEMO_MOJI_MAX = 800;        // メモ1件の字数
var MEMO_ZEN_MAX  = 380000;     // 覚え書き全体が、これを超えたら断る（500KBの手前）
var MEMO_SLUG = /^(bansho|komari|nittei)-[0-9]{8}-[0-9a-z]+$/;

function _kanri_memo_yomu(d) {
  var nonce = String(d.nonce || '').replace(/[^0-9a-z_-]/gi, '').slice(0, 80);
  var kotae = { source: 'tokkatsu-kanri', action: 'memo-yomu', ok: false,
                nonce: nonce, riyu: '' };
  if (String(d.key || '').trim() !== _kanri_key()) {
    kotae.riyu = '合いことばがちがいます';
    return _kanri_mado(kotae);
  }
  var subete = P.getProperties();
  var memo = {};
  for (var k in subete) {
    if (k.slice(0, 5) === 'memo_') memo[k.slice(5)] = subete[k];
  }
  kotae.ok = true;
  kotae.memo = memo;
  return _kanri_mado(kotae);
}

function _kanri_memo_kaku(d) {
  var nonce = String(d.nonce || '').replace(/[^0-9a-z_-]/gi, '').slice(0, 80);
  var slug = String(d.v || '').trim();
  var kotae = { source: 'tokkatsu-kanri', action: 'memo-kaku', ok: false,
                nonce: nonce, v: slug, riyu: '' };
  if (String(d.key || '').trim() !== _kanri_key()) {
    kotae.riyu = '合いことばがちがいます';
    return _kanri_mado(kotae);
  }
  if (!MEMO_SLUG.test(slug)) {
    kotae.riyu = '行き先がありません';
    return _kanri_mado(kotae);
  }
  var m = String(d.m || '').slice(0, MEMO_MOJI_MAX).trim();
  var lock = LockService.getScriptLock();
  try { lock.waitLock(10000); } catch (e) {
    kotae.riyu = '混み合っています。少し待ってから もう一度。';
    return _kanri_mado(kotae);
  }
  try {
    if (!m) {
      P.deleteProperty('memo_' + slug);      // 空にしたら、消す
    } else {
      /* 入れ物の残りを見ます。書いてから溢れると、**黙って消えます**。
         それがいちばん困るので、書くまえに断ります。 */
      var subete = P.getProperties(), zen = 0;
      for (var k in subete) zen += k.length + String(subete[k]).length;
      var ima = String(subete['memo_' + slug] || '').length;
      if (zen - ima + m.length > MEMO_ZEN_MAX) {
        kotae.riyu = '覚え書きがいっぱいです。古いメモを消してから もう一度。';
        return _kanri_mado(kotae);
      }
      P.setProperty('memo_' + slug, m);
    }
  } finally {
    lock.releaseLock();
  }
  kotae.ok = true;
  kotae.m = m;
  return _kanri_mado(kotae);
}


/* ══ 1の3. 研究日程 ═══════════════════════════════════════
   2026-09-22。これまで研究日程は src/app.js の EVENTS だけでした。
   手で書くしかないので、知っている人がいても、その人からは載りません。
   ここで受けて src/nittei/<日付>_<slug>.md に置くと、build.py の
   load_nittei() が こよみに合流させます。
   ★誰の目も通りません。板書・困りごとと同じです。
     知らせの［すぐ消す］で1押しで下ろせます。 */

var NITTEI_MOJI_MIN = 10;     // 「何をやる会か」の下限（サイト側と同じ線）
var NITTEI_MOJI_MAX = 300;

function _nittei(d) {
  var na = _arau(d.na);
  var m  = _arau_hon(d.m);
  if (!na)                       return _kotae({ ok: false, riyu: '会の名前がありません' });
  if (!_hiduke(d.h1))            return _kotae({ ok: false, riyu: '日がありません' });
  if (m.length < NITTEI_MOJI_MIN) return _kotae({ ok: false, riyu: '中身が短すぎます' });
  if (!_kazoeru())               return _kotae({ ok: false, riyu: '今日はもう受けとれません' });

  var slug = _slug('nittei');
  var nose = { ok: false, riyu: '' };
  try {
    _github('src/nittei/' + _kyou() + '_' + slug + '.md',
            Utilities.base64Encode(_md_nittei(d, na, m), Utilities.Charset.UTF_8),
            '研究日程を1件のせる（' + slug + '）');
    nose.ok = true;
  } catch (err) {
    nose.riyu = String(err);
  }
  _shiraseru_nittei(slug, d, na, m, nose);
  return _kotae({ ok: true, noseta: nose.ok });
}

/* 2026-10-09 の形だけ通します。ちがえば空を返します
   （front matter に変な字が入ると、その1件が こよみから落ちるだけで
     サイトは止まりません。build.py の load_nittei() が飛ばします）。 */
function _hiduke(s) {
  var t = String(s || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : '';
}

/* 外へ出る道は http(s) だけ。javascript: などは入れさせません。 */
function _url(s) {
  var t = _arau(s);
  return /^https?:\/\//.test(t) ? t : '';
}

function _md_nittei(d, na, m) {
  var hi = [_hiduke(d.h1), _hiduke(d.h2)].filter(String).join('|');
  return [
    '---',
    'share: true',
    'date: ' + _kyou(),
    'title: ' + na,
    'org: ' + _arau(d.sy),
    'days: ' + hi,
    'deadline: ' + _hiduke(d.sh),
    'venue: ' + _arau(d.ba),
    'place: ' + _arau(d.to),
    'apply: ' + _arau(d.mo),
    'url: ' + _url(d.u),
    /* 名前は、出してよいと押した人だけ出ます。
       押していなければ空にして、サイト側が「送ってくださった先生」と出します。 */
    'by: ' + (Number(d.ko) === 1 ? _arau(d.by) : ''),
    'nushi: ' + _nushi_arau(d.nushi),
    '---',
    '',
    m.slice(0, NITTEI_MOJI_MAX)
  ].join('\n');
}

/* 知らせのメール。★ここに「LINEに貼る文」も入れます（2026-09-22）。
   オープンチャットには外から書きこめないので（ボットは入れません。
   LINE Notify も2025年3月で終わりました）、
   **文はこちらで作っておいて、押すだけ**にします。
   スマホでこのメールを開いて、下のリンクを1回押せば、
   LINEが開いて送り先をえらぶところまで行きます。 */
function _shiraseru_nittei(slug, d, na, m, nose) {
  var url = _webapp();
  var bun = _line_bun(d, na, m);
  var honbun =
    (nose.ok ? '研究日程が1件とどき、そのまま載せました。数分でこよみに出ます。\n'
             : '研究日程が1件とどきましたが、載せられませんでした。\n' +
               '　理由：' + (nose.riyu || '（不明）') + '\n') +
    '\n' +
    '　会の名前：' + na + '\n' +
    '　いつ　　：' + _hiduke(d.h1) + (_hiduke(d.h2) ? '〜' + _hiduke(d.h2) : '') + '\n' +
    '　〆切　　：' + (_hiduke(d.sh) || '（なし）') + '\n' +
    '　会場　　：' + (_arau(d.ba) || '（なし）') + '　' + (_arau(d.to) || '') + '\n' +
    '　主催　　：' + (_arau(d.sy) || '（なし）') + '\n' +
    '　案内　　：' + (_url(d.u) || '（なし）') + '\n' +
    '　送り主　：' + (_arau(d.by) || '（名前なし）') +
        (Number(d.ko) === 1 ? '（出してよい）' : '（出しません）') + '\n\n' +
    '＜中身＞\n' + m + '\n\n' +
    '★ 主催の案内と、日づけを見くらべてください。ちがっていたら、下から消せます。\n\n' +
    '───────────────────────────\n' +
    '■ LINEに知らせる（スマホでこのメールを開いて、下を1回押す）\n\n' +
    'https://line.me/R/share?text=' + encodeURIComponent(bun) + '\n\n' +
    '　押すとLINEが開いて、送り先をえらぶだけです。\n' +
    '　「みんなの特活ひろば」をえらんでください。\n' +
    '　（パソコンのLINEでは開きません。下の文をコピーして貼ってください）\n\n' +
    '＜貼る文＞\n' + bun + '\n' +
    '───────────────────────────\n\n' +
    (url ? 'すぐ消す：' + url + '?v=' + slug + '&k=' + _kanri_key() + '\n\n' +
           '（公開ページからは消えます。GitHubの履歴には残ります）\n'
         : '（WEBAPP_URL が空なので、消すところを出せていません）');

  var mail = _mail();
  if (mail) MailApp.sendEmail(mail, '【みんなの特活ひろば（仮）】研究日程が1件とどきました', honbun);
}

/* LINEに貼る文。サイト側（src/hiroba.html の ntBun）と同じ形にそろえています。
   どちらを直すときも、もう一方も直してください。 */
function _line_bun(d, na, m) {
  var gyo = ['【みんなの特活ひろば（仮）】研究日程を更新しました！', ''];
  gyo.push(_hi_ja(_hiduke(d.h1))
           + (_hiduke(d.h2) ? '〜' + _hi_ja(_hiduke(d.h2)) : '') + '　' + na);
  var ba = [_arau(d.ba), _arau(d.to)].filter(String).join('　');
  if (ba) gyo.push('会場：' + ba);
  if (_hiduke(d.sh)) gyo.push('申込〆切：' + _hi_ja(_hiduke(d.sh)));
  gyo.push(m);
  if (_url(d.u)) gyo.push('案内：' + _url(d.u));
  gyo.push('');
  gyo.push('こよみで見てね！');
  gyo.push(SITE_URL + '#ima');
  return gyo.join('\n');
}

var SITE_URL = 'https://tokkatsuhiroba.github.io/';
var NITTEI_YOUBI = ['日', '月', '火', '水', '木', '金', '土'];

/* 2026-10-09 → 10月9日（木） */
function _hi_ja(ymd) {
  if (!ymd) return '';
  var a = ymd.split('-');
  var d = new Date(Number(a[0]), Number(a[1]) - 1, Number(a[2]));
  return Number(a[1]) + '月' + Number(a[2]) + '日（' + NITTEI_YOUBI[d.getDay()] + '）';
}


/* サイト側は fetch で投げっぱなしなので、返す中身は使われません。
   それでも、あとで見たときに分かるように返しておきます。 */
/* 通報（2026-12-19）。管理人（このスクリプトの持ち主）にメールで知らせます。
   ★通報した人のことは、何も受けとりません（送られてきません）。
   ★1日に数えきれないほど来ても困らないよう、_kazoeru の数に入れます。 */
function _tsuho(d) {
  var id = String(d.id || '').slice(0, 80), p = String(d.p || '').slice(0, 20);
  var t = String(d.t || '').slice(0, 120);
  if (!id) return _kotae({ ok: false, riyu: 'どの投稿かが分かりません' });
  if (!_kazoeru()) return _kotae({ ok: false, riyu: '今日はもう受けとれません' });
  // 宛先は _mail()。匿名で開かれた受け口では Session の宛先が空になるため（2026-12-20）
  var mail = _mail();
  if (!mail) return _kotae({ ok: false, riyu: '管理人のメールが決まっていません' });
  MailApp.sendEmail(mail,
    '【特活ひろば】通報が届きました：' + id,
    'アプリから通報がありました。24時間以内を目安に確かめてください。\n\n'
    + '投稿：' + id + '\nページ：' + p + '\n中身のはじめ：' + t + '\n\n'
    + 'https://tokkatsuhiroba.github.io/' + p + '.html#' + id);
  return _kotae({ ok: true });
}

/* ══ LINE公式アカウント（2026-12-19）═══════════════════════
   LINE の Webhook URL に、このスクリプトのURLをそのまま入れます。

   ・1対1のトークで送られた文 → Gemini（無料枠）がチャットの中で答える（→ _line_ai。2026-12-20）
   ・「そうだん」で始めた文 → 困りごとに1件のせる（名前は付けない）
   ・グループでは「#なやみ」で始まる発言だけ拾う（ほかの会話は読まない）
   ・オープンチャットには公式アカウントを入れられないので、
     管理人が拾いたい発言を、このアカウントに「転送」する
   ・答えが付いたら、送った人に LINE で「答えが届きました」（→ _kotae_okuru の終わり）

   スクリプトのプロパティに置くもの
     LINE_TOKEN … チャネルアクセストークン（長期）
     （Bot のユーザーID は、トークンから自分で調べて LINE_BOT に控えます）
   ★Apps Script は署名（X-Line-Signature）を読めないので、destination で
     自分あてかを確かめます。URL を人に教えないでください。 */
function _line(d) {
  if (!P.getProperty('LINE_TOKEN') || d.destination !== _line_bot()) {
    return _kotae({ ok: false });
  }
  (d.events || []).forEach(function (ev) {
    try {
      if (ev.type === 'follow') {
        _line_henji(ev.replyToken, 'みんなの特活ひろばです。友だちになってくれて、ありがとうございます。\n'
          + '特活のことを、このトークで気軽に聞いてください。学習指導要領・解説・ひろばの実践をもとに、その場で答えます。\n'
          + '下のメニューから、学習指導要領・グッズ・研究会の日程・動画も見られます。\n'
          + '答えは AI が作るので、まちがうこともあります。大事なことは、学習指導要領・解説で確かめてください。\n'
          + '子どもの名前・学校名は書かないでください。\n'
          + '何年生の担任ですか？えらぶと、その学年に合わせて答えます。', _line_gakunen_botan());
        return;
      }
      if (ev.type === 'postback') {          // 答えの下の［役に立った］［ちがう］
        if ((ev.source || {}).type === 'user') _line_koe(ev.replyToken, ev.source.userId || '', (ev.postback || {}).data);
        return;
      }
      if (ev.type !== 'message' || !ev.message || ev.message.type !== 'text') return;
      var t = String(ev.message.text || '').trim();
      var src = ev.source || {};
      if (src.type !== 'user') {
        if (!/^[#＃]なやみ/.test(t)) return;          // グループは「#なやみ」だけ
      }
      t = t.replace(/^[#＃]なやみ\s*/, '');
      // 1対1で「そうだん」と付けていない文は、AI がチャットで答える（相談にはのせない）
      var soudan = /^(そうだん|相談)[\s　:：、。]*/;
      if (src.type === 'user') {
        if (t === '関係する資料を見る') { _line_shiryo_miseru(ev.replyToken, src.userId || ''); return; }
        if (_line_tsuyoku(ev.replyToken, src.userId || '', t)) return;                     // 学年・ひとこと・計画や台本づくり
        if (_line_menu(ev.replyToken, t)) return;                                          // 下のメニューの6つ（AI を通さない）
        // 本文はそのまま（AI を通さない）。ただし「次の学習指導要領で…」のような、これからの話は AI へ（答申（案）を使う）
        if (/学習指導要領|指導要領/.test(t) && !/次の|次期|改訂|答申|変わ|新しい|これから/.test(t)) { _line_yoryo(ev.replyToken, t); return; }
        if (!soudan.test(t)) {
          // 答えをいつも最後に（2026-12-20 伊藤さん「質問すると下に下がって、上の答えが読みにくい」）。
          // 合うグッズ・実践・動画は、答えの下の［関係する資料（数）］を押したときだけ出す
          var kotae = _line_ai(t, src.userId || '');
          var w = _line_ai_wakeru(kotae);
          var erabi = _line_cards_erabu(t, src.userId || '', w.hon);
          var m = _line_ai_kado(w.hon, _line_koe_hikae(t, w.hon)), botan = [];
          if (erabi.length) botan.push(['関係する資料（' + erabi.length + '）', '関係する資料を見る']);
          w.tsugi.forEach(function (q) { botan.push([q, q]); });
          if (src.userId && !_line_gakunen(src.userId)) botan.push(['学年をおしえる', '学年をおしえる']);
          if (src.userId) CacheService.getScriptCache().put(_line_ai_na(src.userId) + 's',
            JSON.stringify({ c: erabi.map(function (c) { return c.k + c.id; }), q: w.tsugi }), LINE_AI_KIOKU_BYO);
          if (botan.length) m.quickReply = { items: botan.map(function (b) {
            return { type: 'action', action: { type: 'message', label: b[0].slice(0, 20), text: b[1] } }; }) };
          _line_okuru(ev.replyToken, [m], w.hon);
          return;
        }
        t = t.replace(soudan, '');
      }
      if (t.length < 10) {
        _line_henji(ev.replyToken, 'もう少しくわしく書いてもらえますか？（10字以上）');
        return;
      }
      var r = JSON.parse(_komari({
        kind: 'komari', m: t.slice(0, 1000), g: '', n: '', t: '', na: '', sh: '', ko: 0,
        nushi: _line_nushi(src.userId || ''), _line: src.userId || ''
      }).getContent());
      _line_henji(ev.replyToken, r.ok
        ? '受けとりました。数分で「困りごと」にのります。\nhttps://tokkatsuhiroba.github.io/komari.html'
          + (r.slug ? '#k-' + r.slug : '') + '\n答えが付いたら、ここでお知らせします。'
        : 'うまく受けとれませんでした（' + (r.riyu || '理由不明') + '）。');
    } catch (err) {
      console.error('LINE: ' + err);
    }
  });
  return _kotae({ ok: true });
}

/* ══ LINE で聞かれたら AI（Gemini の無料枠）が答える（2026-12-20）═════════
   ・手がかりは ひろばの実践・グッズ・ニュースの題名と、研究会の日程（app-feed.json）。相談の中身は渡さない
   ・1日 LINEai_上限 回まで（無料枠をこえないため）。こえたら、ことわりを返す
   ・カギ（GEMINI_KEY）は「Geminiのカギを入れる」で伊藤さんが入れる。モデルもそのとき自分で選んで GEMINI_MODEL に控える
   ★無料枠は、送った文が Google の改善に使われることがある。だから子どもの名前・学校名は書かないよう案内する */
var LINE_AI_JOGEN = 300;
// AI の答えの注意書き。文を変えるときはここだけ直す（答えの下・「AIに聞く」・友だちになったとき）
var LINE_AI_CHUI = 'AI の答えです。正解とはかぎらず、まちがうこともあります。大事なことは、学習指導要領・解説で確かめてください。';
var LINE_AI_ANNAI = '';   // 「そうだんと付けて」の案内は外した（2026-12-20 伊藤さん。相談はリッチメニューから）

/* 会話のつながり（2026-12-20 伊藤さん「会話のつながり性が弱い」）。
   同じ人の前のやりとりを 30分だけ・6つまで CacheService に覚えて、AI に渡す。
   覚えるときの名前は、LINE の利用者の番号をそのまま使わず、ハッシュにする。シートや GitHub には残さない */
var LINE_AI_KIOKU = 6, LINE_AI_KIOKU_BYO = 1800;
function _line_ai_na(uid) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'kaiwa:' + uid, Utilities.Charset.UTF_8);
  return 'LINEai_k_' + b.map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join('').slice(0, 40);
}

function _line_ai(t, uid) {
  var key = P.getProperty('GEMINI_KEY'), model = P.getProperty('GEMINI_MODEL');
  if (!key || !model) return 'いまは AI の答えを準備中です。' + LINE_AI_ANNAI;
  var hi = 'LINEai_' + Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd');
  var n = Number(P.getProperty(hi) || 0);
  if (n >= LINE_AI_JOGEN) return '今日は AI がたくさん答えたので、ここまでにします。明日また聞いてください。' + LINE_AI_ANNAI;
  P.setProperty(hi, String(n + 1));
  var cache = CacheService.getScriptCache(), na = uid ? _line_ai_na(uid) : '', mae = [];
  if (na) { try { mae = JSON.parse(cache.get(na) || '[]'); } catch (e) { mae = []; } }
  var contents = mae.map(function (x) { return { role: x.r, parts: [{ text: x.t }] }; });
  contents.push({ role: 'user', parts: [{ text: String(t).slice(0, 1000) }] });
  try {
    var r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'x-goog-api-key': key },
      payload: JSON.stringify({
        systemInstruction: { parts: [{ text: _line_ai_tebiki() + _line_gakunen_bun(uid) + '\n\n' + _line_ai_shiryo(t, mae) }] },
        contents: contents,
        generationConfig: { maxOutputTokens: 1100, temperature: 0.3 }
      })
    });
    var j = JSON.parse(r.getContentText());
    var a = ((((j.candidates || [])[0] || {}).content || {}).parts || []).map(function (x) { return x.text || ''; }).join('').trim();
    if (!a) throw new Error('こたえが空 ' + r.getResponseCode());
    a = _line_ai_tashikame(_line_ai_seiri(a, mae)).slice(0, 1800);
    if (na) {
      mae.push({ r: 'user', t: String(t).slice(0, 1000) }, { r: 'model', t: _line_ai_wakeru(a).hon });
      cache.put(na, JSON.stringify(mae.slice(-LINE_AI_KIOKU)), LINE_AI_KIOKU_BYO);
    }
    // 「そうだん」の案内は、会話のはじめの1回だけ（毎回つくと会話らしくない）
    return mae.length > 2 ? a : a + LINE_AI_ANNAI;
  } catch (e) {
    console.error('LINE AI: ' + e);
    return 'すみません、いまは答えられませんでした。少したってから、もう一度聞いてください。' + LINE_AI_ANNAI;
  }
}

/* ══ LINE の AI を強くする5つ（2026-12-20 伊藤さん「１から５までやって」）═══════════
   1 答えの下の［役に立った］［ちがう］（postback。押しても会話に字は出ない）。
     「ちがう」は質問と答えを lng_<id> に控え、管理人に直す画面のリンクつきメール（1日10通まで）
   2 確かめた答え lqa_<id>（管理人が「使う」にしたものだけ）。似た質問のとき AI にいちばん先に渡す。
     管理の画面は ?kind=kanri-line&key=合いことば（下書き＝サイトの downloads/line-qa-shitagaki.json・「ちがう」の声・確かめた答え）
   3 短い質問の言いかえ（資料をさがすときだけ。AI に渡す質問はそのまま）
   4 学年を覚える（lg_＋ハッシュ。LINE の番号そのものは残さない）
   5 学級会の計画・司会の台本を作る道具（長おしで写せる文で返す）
   どれも新しい Google の許可は要らない（スクリプト プロパティ・キャッシュ・メール・HtmlService だけ） */
var LINE_KOE_MAX = 60, LINE_KOE_MAIL = 10, LINE_JOTAI_BYO = 600;
var LINE_QA_SHITAGAKI = 'https://tokkatsuhiroba.github.io/downloads/line-qa-shitagaki.json';
function _line_hash(s) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'hiroba:' + s, Utilities.Charset.UTF_8);
  return b.map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join('').slice(0, 24);
}
// その人がいま何をしているか（ひとこと待ち・議題待ちなど）。10分だけ覚える
function _line_jotai(uid, v) {
  if (!uid) return null;
  var c = CacheService.getScriptCache(), k = 'LINEj_' + _line_hash(uid);
  if (v === undefined) { try { return JSON.parse(c.get(k) || 'null'); } catch (e) { return null; } }
  if (v === null) c.remove(k); else c.put(k, JSON.stringify(v), LINE_JOTAI_BYO);
  return v;
}

/* ── 1 役に立った・ちがう ── */
function _line_koe_hikae(q, a) {
  var id = Utilities.getUuid().replace(/-/g, '').toLowerCase().slice(0, 12);
  CacheService.getScriptCache().put('LINEkoe_' + id, JSON.stringify({ q: String(q).slice(0, 500), a: String(a).slice(0, 1200) }), 21600);
  return id;
}
function _line_koe(token, uid, data) {
  var m = String(data || '').match(/^koe=(ok|ng)&i=([0-9a-z]{4,20})$/);
  if (!m) return;
  if (m[1] === 'ok') { _line_henji(token, 'ありがとうございます。'); return; }
  var key = 'lng_' + m[2];
  if (!P.getProperty(key)) {
    var moto = null;
    try { moto = JSON.parse(CacheService.getScriptCache().get('LINEkoe_' + m[2]) || 'null'); } catch (e) {}
    if (!moto) { _line_henji(token, 'ありがとうございます。少し前の答えなので、控えられませんでした。'); return; }
    P.setProperty(key, JSON.stringify({ q: moto.q, a: moto.a, d: Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd HH:mm'), k: '' }));
    _line_koe_herasu();
    _line_koe_mail(moto);
  }
  _line_jotai(uid, { m: 'koe-kouho', i: m[2] });
  _line_henji(token, '教えてくれて、ありがとうございます。管理人が確かめて、正しい答えに直します。\nどこがちがうか、ひとこと書いてもらえると助かります。',
    [['ひとこと書く', 'ひとこと書く']]);
}
function _line_koe_herasu() {         // 声は新しい LINE_KOE_MAX 件まで（入れ物があふれないように）
  var all = P.getProperties(), ks = Object.keys(all).filter(function (k) { return k.slice(0, 4) === 'lng_'; });
  if (ks.length <= LINE_KOE_MAX) return;
  ks.sort(function (a, b) { return String((JSON.parse(all[a]) || {}).d).localeCompare(String((JSON.parse(all[b]) || {}).d)); });
  ks.slice(0, ks.length - LINE_KOE_MAX).forEach(function (k) { P.deleteProperty(k); });
}
function _line_koe_mail(moto) {
  var hi = 'LINEkoe_m_' + Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd'), n = Number(P.getProperty(hi) || 0);
  var mail = _mail();
  if (!mail || n >= LINE_KOE_MAIL) return;
  P.setProperty(hi, String(n + 1));
  MailApp.sendEmail(mail, '【みんなの特活ひろば】LINE の答えに「ちがう」が1件',
    'LINE の AI の答えに「ちがう」が押されました。\n\n■質問\n' + moto.q + '\n\n■AI の答え\n' + moto.a
    + '\n\n直す画面（正しい答えを書くと、次からその答えを使います）：\n' + _webapp() + '?kind=kanri-line&key=' + encodeURIComponent(_kanri_key()));
}
function _line_koe_kaku(uid, i, t) {
  var key = 'lng_' + i, x = null;
  try { x = JSON.parse(P.getProperty(key) || 'null'); } catch (e) {}
  if (x) { x.k = (x.k ? x.k + ' ／ ' : '') + String(t).slice(0, 300); P.setProperty(key, JSON.stringify(x)); }
  _line_jotai(uid, null);
}

/* ── 2 確かめた答え ── */
function _line_tashika() {
  var c = CacheService.getScriptCache(), m = c.get('LINEqa');
  if (m) { try { return JSON.parse(m); } catch (e) {} }
  var all = P.getProperties(), out = [];
  Object.keys(all).forEach(function (k) {
    if (k.slice(0, 4) !== 'lqa_') return;
    try { var x = JSON.parse(all[k]); x.id = k.slice(4); out.push(x); } catch (e) {}
  });
  c.put('LINEqa', JSON.stringify(out), 600);
  return out;
}
// 質問と確かめた答えの質問が、どちらから見ても半分以上同じ言葉なら「同じこと」とみなす
function _line_tashika_erabu(t) {
  var list = _line_tashika();
  if (!list.length) return [];
  function kasanari(a, b) {
    var ka = _chishiki_kumi(a), zen = 0, au = 0;
    Object.keys(ka).forEach(function (k) { zen += ka[k]; if (String(b).indexOf(k) >= 0) au += ka[k]; });
    return zen ? au / zen : 0;
  }
  return list.map(function (x) { return { x: x, sc: Math.min(kasanari(t, x.q), kasanari(x.q, t)) }; })
    .filter(function (y) { return y.sc >= 0.5; })
    .sort(function (a, b) { return b.sc - a.sc; }).slice(0, 2).map(function (y) { return y.x; });
}
function _kanri_line_yoi(key) { return String(key || '') === _kanri_key(); }
function kanriLine_yomu(key) {
  if (!_kanri_line_yoi(key)) return { ok: false, riyu: '合いことばがちがいます' };
  var all = P.getProperties(), tashika = [], koe = [], kimeta = {};
  Object.keys(all).forEach(function (k) {
    var he = k.slice(0, 4);
    if (he === 'lqs_') { kimeta[k.slice(4)] = 1; return; }
    if (he !== 'lqa_' && he !== 'lng_') return;
    try { var x = JSON.parse(all[k]); x.id = k.slice(4); (he === 'lqa_' ? tashika : koe).push(x); } catch (e) {}
  });
  var sh = [];
  try { sh = JSON.parse(UrlFetchApp.fetch(LINE_QA_SHITAGAKI, { muteHttpExceptions: true }).getContentText()).items || []; } catch (e) { sh = []; }
  sh = sh.filter(function (x) { return x && x.id && !kimeta[x.id]; });
  koe.sort(function (a, b) { return String(b.d).localeCompare(String(a.d)); });
  return { ok: true, tashika: tashika, koe: koe, shitagaki: sh };
}
function kanriLine_kaku(key, o) {
  if (!_kanri_line_yoi(key)) return { ok: false, riyu: '合いことばがちがいます' };
  o = o || {};
  var id = String(o.id || '');
  if (!/^[0-9a-z_]{1,40}$/i.test(id)) return { ok: false, riyu: '行き先がありません' };
  var q = String(o.q || '').trim().slice(0, 200), a = String(o.a || '').trim().slice(0, 1500);
  var hi = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd');
  if (o.op === 'tsukau') {
    if (!q || !a) return { ok: false, riyu: '質問と答えを書いてください' };
    var na = o.from === 'shitagaki' ? 's' + id : o.from === 'koe' ? 'k' + id : id;
    P.setProperty('lqa_' + na, JSON.stringify({ q: q, a: a, d: hi }));
    if (o.from === 'shitagaki') P.setProperty('lqs_' + id, '1');
    if (o.from === 'koe') P.deleteProperty('lng_' + id);
  } else if (o.op === 'yameru') {
    P.deleteProperty('lqa_' + id);
  } else if (o.op === 'tsukawanai') {
    if (o.from === 'shitagaki') P.setProperty('lqs_' + id, '0');
    if (o.from === 'koe') P.deleteProperty('lng_' + id);
  } else return { ok: false, riyu: 'できないことです' };
  CacheService.getScriptCache().remove('LINEqa');
  return { ok: true };
}
function _kanri_line_gamen(e) {
  var key = String((e.parameter || {}).key || '');
  if (!_kanri_line_yoi(key)) return _html('合いことばがちがいます');
  var h = '<!doctype html><html lang="ja"><head><meta charset="utf-8"><title>LINE の AI の答えを直す</title><style>'
    + 'body{margin:0;background:#fff;color:#202923;font:16px/1.7 -apple-system,"Hiragino Sans",sans-serif}'
    + '.kl-ue{padding:12px 16px;border-bottom:1px solid #D3D8D4}.kl-ue h1{font-size:20px;margin:0}.kl-ue p{margin:4px 0 0;font-size:14px;color:#505C54}'
    + '.kl-tabs{display:flex;gap:8px;padding:8px 16px}.kl-tabs button{min-height:44px;padding:0 16px;border:1px solid #1F5C3F;border-radius:22px;background:#fff;color:#1F5C3F;font:600 15px sans-serif}'
    + '.kl-tabs button[aria-pressed=true]{background:#1F5C3F;color:#fff}'
    + '.kl-list{height:calc(100vh - 150px);overflow:auto;padding:0 16px 16px}'
    + '.kl-item{border:1px solid #D3D8D4;border-radius:12px;padding:12px;margin:10px 0}'
    + '.kl-item label{display:block;font-size:14px;font-weight:700;color:#1F5C3F;margin-top:6px}'
    + '.kl-item input,.kl-item textarea{width:100%;box-sizing:border-box;font:16px/1.6 sans-serif;padding:8px;border:1px solid #9AA59E;border-radius:8px}'
    + '.kl-item textarea{min-height:150px}.kl-hi{font-size:14px;color:#505C54}'
    + '.kl-btn{display:flex;gap:8px;margin-top:8px}.kl-btn button{min-height:44px;padding:0 16px;border-radius:8px;font:700 15px sans-serif;border:1px solid #1F5C3F;background:#fff;color:#1F5C3F}'
    + '.kl-btn button.kl-tsuyoi{background:#1F5C3F;color:#fff}.kl-msg{padding:0 16px;color:#8A2B1F;font-weight:700;min-height:1.7em}'
    + '</style></head><body>'
    + '<div class="kl-ue"><h1>LINE の AI の答えを直す</h1><p>ここで「使う」にした答えは、似た質問が来たとき、LINE の AI がいちばん大事な根拠にします。</p></div>'
    + '<div class="kl-tabs" id="tabs"></div><div class="kl-msg" id="msg" role="status"></div><div class="kl-list" id="list">読みこみ中…</div>'
    + '<script>var KEY=' + JSON.stringify(key).replace(/</g, '\\u003c') + ';'
    + 'var D=null,TAB="koe";var NA={koe:"「ちがう」の声",shitagaki:"下書き",tashika:"確かめた答え"};'
    + 'var SETSU={koe:"AI の答えを正しく直してから［この答えで使う］を押します。",shitagaki:"中身を確かめて、よければ［使う］。直してから使ってもよいです。",tashika:"いま使っている答えです。"};'
    + 'function es(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;","\\"":"&quot;"}[c];});}'
    + 'function msg(t){document.getElementById("msg").textContent=t||"";}'
    + 'function yomu(){google.script.run.withSuccessHandler(function(d){if(!d.ok){msg(d.riyu);return;}D=d;kaku();}).withFailureHandler(function(e){msg("読めませんでした："+e.message);}).kanriLine_yomu(KEY);}'
    + 'function kaku(){var t=document.getElementById("tabs");t.innerHTML=["koe","shitagaki","tashika"].map(function(k){return "<button type=button data-t="+k+" aria-pressed="+(k===TAB)+">"+NA[k]+"（"+D[k].length+"）</button>";}).join("");'
    + 't.querySelectorAll("button").forEach(function(b){b.onclick=function(){TAB=b.dataset.t;kaku();};});'
    + 'var L=D[TAB],B={koe:[["tsukau","この答えで使う",1],["tsukawanai","消す"]],shitagaki:[["tsukau","使う",1],["tsukawanai","使わない"]],tashika:[["tsukau","直して保存",1],["yameru","使うのをやめる"]]}[TAB];'
    + 'document.getElementById("list").innerHTML="<p class=kl-hi>"+SETSU[TAB]+"</p>"+(L.length?L.map(function(x,i){return "<div class=kl-item data-i="+i+"><label>質問<input class=kl-q value=\\""+es(x.q)+"\\"></label><label>答え<textarea class=kl-a>"+es(x.a)+"</textarea></label>"'
    + '+(x.k?"<p class=kl-hi>先生のひとこと："+es(x.k)+"</p>":"")+(x.d?"<p class=kl-hi>"+es(x.d)+"</p>":"")'
    + '+"<div class=kl-btn>"+B.map(function(b){return "<button type=button data-op="+b[0]+(b[2]?" class=kl-tsuyoi":"")+">"+b[1]+"</button>";}).join("")+"</div></div>";}).join(""):"<p>ありません。</p>");'
    + 'document.querySelectorAll(".kl-item button").forEach(function(b){b.onclick=function(){var it=b.closest(".kl-item"),x=L[+it.dataset.i];b.disabled=true;msg("保存中…");'
    + 'google.script.run.withSuccessHandler(function(r){if(!r.ok){msg(r.riyu);b.disabled=false;return;}msg("保存しました");yomu();}).withFailureHandler(function(e){msg("保存できませんでした："+e.message);b.disabled=false;})'
    + '.kanriLine_kaku(KEY,{op:b.dataset.op,from:TAB,id:x.id,q:it.querySelector(".kl-q").value,a:it.querySelector(".kl-a").value});};});}'
    + 'yomu();<\/script></body></html>';
  return HtmlService.createHtmlOutput(h).setTitle('LINE の AI の答えを直す').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
// ためしに管理人へ、直す画面のリンクをメールで送る（doPost kind:'line-kanri-annai'）
function _line_kanri_annai() {
  var mail = _mail();
  if (!mail) return _kotae({ ok: false });
  MailApp.sendEmail(mail, '【みんなの特活ひろば】LINE の AI の答えを直す画面',
    'LINE の AI の「確かめた答え」を作る画面です。下書き30問を見て、よければ［使う］を押してください。\n'
    + '「ちがう」が押された答えも、ここで直せます。\n\n' + _webapp() + '?kind=kanri-line&key=' + encodeURIComponent(_kanri_key())
    + '\n\n※このリンクは管理人だけのものです。ほかの人に送らないでください。');
  return _kotae({ ok: true });
}

/* ── 3 短い質問の言いかえ（資料をさがすときだけ）── */
var TOKKATSU_IIKAE = [
  [/議題/, '学級会 議題 議題箱 集め方 提案'],
  [/司会/, '学級会 司会 司会グループ 計画委員会 進め方'],
  [/係/, '係活動 当番活動 ちがい 活発'],
  [/当番/, '当番活動 係活動 ちがい'],
  [/委員会/, '委員会活動 児童会活動 常時活動 計画'],
  [/クラブ/, 'クラブ活動 計画 運営 発表'],
  [/集会/, '集会活動 児童会集会 学級集会 計画'],
  [/行事/, '学校行事 儀式的行事 文化的行事 体育的行事 集団宿泊的行事 奉仕的行事'],
  [/振り?返/, '振り返り 評価 実践 次に生かす'],
  [/評価/, '評価 観点 評価規準 学習評価'],
  [/合意|まとま/, '合意形成 話合い 折り合い 比べ合う まとめる'],
  [/キャリア/, '学級活動(3) キャリア・パスポート キャリア形成'],
  [/縦割り|異年齢/, '異年齢集団 縦割り 児童会活動'],
  [/学級目標/, '学級目標 学級活動(1) 学級生活'],
  [/時数|時間数/, '授業時数 年間'],
  [/年間/, '年間指導計画 全体計画'],
  [/特活|特別活動/, '特別活動 目標 人間関係形成 社会参画 自己実現']
];
function _line_iikae(t) {
  t = String(t || '');
  if (t.replace(/[\s？?。、！!]/g, '').length > 15) return t;
  var tasu = [];
  TOKKATSU_IIKAE.forEach(function (k) { if (k[0].test(t)) tasu.push(k[1]); });
  return tasu.length ? t + ' ' + tasu.join(' ') : t;
}

/* ── 4 学年を覚える ── */
function _line_gakunen(uid, v) {
  if (!uid) return '';
  var k = 'lg_' + _line_hash(uid);
  if (v === undefined) return P.getProperty(k) || '';
  P.setProperty(k, v);
  return v;
}
function _line_gakunen_na(v) {
  if (!/^[1-6]$/.test(v)) return '';
  return v + '年（' + (v <= '2' ? '低' : v <= '4' ? '中' : '高') + '学年）';
}
function _line_gakunen_botan() {
  return ['1', '2', '3', '4', '5', '6'].map(function (n) { return [n + '年', '学年：' + n + '年']; }).concat([['そのほか', '学年：そのほか']]);
}
function _line_gakunen_bun(uid) {
  var na = _line_gakunen_na(_line_gakunen(uid));
  return na ? '\n・この先生は ' + na + ' の担任。質問に学年が書いていなければ、' + na.replace(/^.*（|）$/g, '') + 'に合わせて答える（ほかの学年のことを聞かれたら、その学年で答える）。' : '';
}

/* ── 5 学級会の計画・司会の台本を作る ── */
function _line_dougu_shurui(t) {
  t = String(t);
  if (/作り方|つくり方|どう(やって)?(作|つく)/.test(t)) return '';
  if (/台本/.test(t) && /(作|つく)/.test(t)) return 'daihon';
  if (/計画/.test(t) && /(作|つく)/.test(t) && /学級会|話合い|話し合い|議題|「/.test(t) && !/年間|全体計画|指導計画/.test(t)) return 'keikaku';
  return '';
}
function _line_dougu_gidai(t) {
  var m = String(t).match(/「([^」]{2,40})」/) || String(t).match(/議題[はが：:]\s*([^。\n]{2,40}?)(で|の(計画|台本))?$/);
  return m ? m[1].trim() : '';
}
function _line_dougu_kiku(token, uid, shu) {
  _line_jotai(uid, { m: shu });
  var rei = ({ '1': 'みんなでなかよくあそぶ会をしよう', '2': 'みんなでなかよくあそぶ会をしよう', '3': '2学期がんばったね会をしよう', '4': '2学期がんばったね会をしよう' })[_line_gakunen(uid)] || '学級のきまりを見直そう';
  _line_henji(token, (shu === 'keikaku' ? '学級会の計画' : '司会の台本') + 'を作ります。議題は何ですか？そのまま送ってください。',
    [[rei.slice(0, 20), rei], ['お楽しみ会をしよう', 'お楽しみ会をしよう'], ['学級の歌をつくろう', '学級の歌をつくろう']]);
}
function _line_dougu(token, uid, shu, gidai) {
  var a = _line_dougu_tsukuru(shu, gidai, uid);
  _line_jotai(uid, { m: 'owari', gidai: gidai });
  var botan = shu === 'keikaku' ? [['同じ議題で司会の台本', '同じ議題で司会の台本を作る']] : [['同じ議題で計画', '同じ議題で学級会の計画を作る']];
  botan.push(['ほかの議題で作る', shu === 'keikaku' ? '学級会の計画を作る' : '司会の台本を作る']);
  _line_henji(token, String(a).slice(0, 4600) + '\n\n' + LINE_AI_CHUI, botan);
}
var LINE_DOUGU_TEBIKI = {
  keikaku: '次の議題で、学級会の計画（話合いの計画）の例を作る。先生がそのまま写して、子どもと仕上げる下書き。\n'
    + '形（この順に。見出しは【】）：\n【議題】\n【提案理由】子どもが書いた言葉で2〜3文\n【話合いのめあて】\n'
    + '【話し合うこと】①…②…（決めることを2つ。「何をするか」「どのように（工夫）」など）\n'
    + '【決まっていること】日時・場所・時間など（分からなければ「（学級で決める）」）\n【役割】司会・黒板記録・ノート記録・提案者\n'
    + '【準備】計画委員会（司会グループ）がすること\n【先生の助言のポイント】・で2〜3つ\n',
  daihon: '次の議題で、学級会の司会の台本の例を作る。司会の子どもが読む言葉。\n'
    + '形：見出しは【】で、学級会の流れの順に【はじめの言葉】【司会グループの紹介】【議題の確認】【提案理由の説明】【決まっていることの確認】'
    + '【話合い（話し合うこと①）】【話合い（話し合うこと②）】【決まったことの発表】【振り返り】【先生の話】【おわりの言葉】。\n'
    + 'それぞれ 司会：「…」 の行で書く。黒板記録・ノート記録がすることは（黒板記録：…）のように1行で。\n'
    + '話合いでは、意見を出す→比べ合う→まとめる（合意形成）の順の言葉と、意見が分かれたときの言葉（理由を聞く・よいところを合わせる）を入れる。\n'
};
function _line_dougu_tsukuru(shu, gidai, uid) {
  var sys = 'あなたは小学校の特別活動にくわしい先生。' + LINE_DOUGU_TEBIKI[shu]
    + '・ことばは特活の言い方にする（司会・黒板記録・ノート記録・提案者。「書記」とは言わない）。\n'
    + '・下の「資料」に書いてある学級会の進め方に合わせる。資料に無い決まり・数字を作らない。子どもの名前は出さない。\n'
    + '・** や # や表は使わない。全部で1200字くらいまで。' + _line_gakunen_bun(uid) + '\n\n'
    + _line_ai_shiryo('学級会 ' + gidai + (shu === 'daihon' ? ' 司会 進め方 台本 話合い 合意形成 振り返り' : ' 計画 提案理由 話し合うこと めあて 計画委員会'), []);
  var a = _line_gemini(sys, '議題：' + gidai, 1500);
  if (!a) return 'すみません、いまは作れませんでした。少したってから、もう一度ためしてください。';
  return _line_ai_tashikame(_line_ai_seiri(a, []));
}
// AI に1回たずねる（1日の上限は _line_ai と同じ数え方）。だめなら ''
function _line_gemini(sys, user, maxTok) {
  var key = P.getProperty('GEMINI_KEY'), model = P.getProperty('GEMINI_MODEL');
  if (!key || !model) return '';
  var hi = 'LINEai_' + Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd'), n = Number(P.getProperty(hi) || 0);
  if (n >= LINE_AI_JOGEN) return '';
  P.setProperty(hi, String(n + 1));
  try {
    var r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': key },
      payload: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts: [{ text: String(user).slice(0, 500) }] }],
        generationConfig: { maxOutputTokens: maxTok || 1100, temperature: 0.3 } })
    });
    var j = JSON.parse(r.getContentText());
    return ((((j.candidates || [])[0] || {}).content || {}).parts || []).map(function (x) { return x.text || ''; }).join('').trim();
  } catch (e) { console.error('LINE AI: ' + e); return ''; }
}

/* 1対1の文のうち、AI にたずねる前に、ここで受けもつもの（学年・ひとこと・道具）。受けもったら true */
function _line_tsuyoku(token, uid, t) {
  var jo = _line_jotai(uid);
  if (t === 'ひとこと書く' && jo && jo.m === 'koe-kouho') {
    _line_jotai(uid, { m: 'koe', i: jo.i });
    _line_henji(token, 'どこがちがうか、そのまま送ってください。');
    return true;
  }
  if (jo && jo.m === 'koe') {
    _line_koe_kaku(uid, jo.i, t);
    _line_henji(token, 'ありがとうございます。管理人に伝えました。');
    return true;
  }
  var mg = t.match(/^学年[：:]\s*([1-6]年|そのほか)$/);
  if (mg) {
    var v = mg[1] === 'そのほか' ? 'hoka' : mg[1].charAt(0);
    _line_gakunen(uid, v);
    _line_henji(token, v === 'hoka' ? 'わかりました。学年を決めずに答えます。'
      : _line_gakunen_na(v) + 'に合わせて答えます。かえるときは「学年をかえる」と送ってください。');
    return true;
  }
  if (t === '学年をかえる' || t === '学年をおしえる') {
    _line_henji(token, '何年生の担任ですか？えらぶと、その学年に合わせて答えます。', _line_gakunen_botan());
    return true;
  }
  var shu = _line_dougu_shurui(t);
  if (shu) {
    var gidai = /同じ議題/.test(t) && jo && jo.gidai ? jo.gidai : _line_dougu_gidai(t);
    if (gidai) _line_dougu(token, uid, shu, gidai); else _line_dougu_kiku(token, uid, shu);
    return true;
  }
  if (jo && (jo.m === 'keikaku' || jo.m === 'daihon') && LINE_MENU.indexOf(t) < 0) {
    _line_dougu(token, uid, jo.m, t.slice(0, 60));
    return true;
  }
  return false;
}

/* ══ 相談の答えといっしょに送るカード（2026-12-20 伊藤さん「たくさん情報を教えてくれるBOTに」「写真とか資料とか」）══
   知識の束の cards（グッズ＝見本の絵＋PDF／実践＝板書の写真／文科省の動画）から、質問に合うものを5つまで。
   同じ会話で一度送ったものは送らない（30分覚える）。合うものが無ければ送らない */
function _line_cards(t, uid, kotae) {
  var erabi = _line_cards_erabu(t, uid, kotae);
  return erabi.length ? _line_carousel(erabi, 'ひろばのおすすめ：') : null;
}
function _line_cards_erabu(t, uid, kotae) {
  var cards = _chishiki_yomu().cards || [];
  if (!cards.length) return [];
  var cache = CacheService.getScriptCache(), na = uid ? _line_ai_na(uid) + 'c' : '', okutta = [], mae = [];
  if (na) { try { okutta = JSON.parse(cache.get(na) || '[]'); } catch (e) { okutta = []; } }
  if (uid) { try { mae = JSON.parse(cache.get(_line_ai_na(uid)) || '[]'); } catch (e) { mae = []; } }
  var maeq = mae.filter(function (x) { return x.r === 'user'; }).slice(-2, -1).map(function (x) { return x.t; }).join(' ');
  // ① AI の答えに題名が出たもの（いちばん確か）② 質問に強く合うもの（会話の後半で弱く合うものが付いたため、しきいを上げた）
  var kazu = {}, out = [];
  function ireru(c) {
    if (out.length >= 5 || okutta.indexOf(c.k + c.id) >= 0 || out.indexOf(c) >= 0) return;
    if ((kazu[c.k] || 0) >= 2) return;              // 同じ種類は2つまで（グッズ・実践・動画をまぜる）
    kazu[c.k] = (kazu[c.k] || 0) + 1; out.push(c);
  }
  var kt = String(kotae || '');
  cards.forEach(function (c) {
    var hon = String(c.t).replace(/[（(][^）)]*[）)]$/, '');
    if (kt && (kt.indexOf(c.t) >= 0 || (hon.length >= 5 && kt.indexOf(hon) >= 0))) ireru(c);
  });
  var cq = (String(t) + ' ' + maeq).replace(/[0-9０-９一二三四五六]\s*年生?/g, ' ');
  _bm25(cards, function (c) { return c.kw || c.t; }, cq, function (ten) {
    if (!ten.length) return [];
    var top = ten[0].sc;
    ten.forEach(function (x) { if (x.sc >= top * 0.6 && x.sc >= 2) ireru(x.k); });
    return [];
  });
  var erabi = out;
  if (na && erabi.length) cache.put(na, JSON.stringify(okutta.concat(erabi.map(function (c) { return c.k + c.id; })).slice(-40)), LINE_AI_KIOKU_BYO);
  return erabi;
}

/* ［関係する資料を見る］：さっきの答えで選んだカードを出す。下には、さっきの次の質問のボタンをもう一度 */
function _line_shiryo_miseru(token, uid) {
  var o = {};
  try { o = JSON.parse(CacheService.getScriptCache().get(_line_ai_na(uid) + 's') || '{}'); } catch (e) {}
  var ids = o.c || [], cards = (_chishiki_yomu().cards || []).filter(function (c) { return ids.indexOf(c.k + c.id) >= 0; });
  if (!cards.length) { _line_henji(token, '関係する資料は見つかりませんでした。下のメニューの［グッズ・資料］［動画］からも見られます。'); return; }
  var m = _line_carousel(cards, '関係する資料：');
  if ((o.q || []).length) m.quickReply = { items: o.q.map(function (q) { return { type: 'action', action: { type: 'message', label: q.slice(0, 20), text: q } }; }) };
  _line_okuru(token, [m]);
}

/* カード（グッズ・実践・動画）の束。横にめくる形。12枚まで */
function _line_carousel(list, mae) {
  var SHU = { goods: 'グッズ', jissen: 'ひろばの実践', douga: '文科省の動画' };
  // 小さいカード（micro）に、絵・種類・題名・ひとこと・ボタン1つ（2026-12-20「デカすぎる。小さくしてたくさん見れても」）
  var bubbles = list.slice(0, 12).map(function (c) {
    var pdf = c.k === 'goods' && c.pdf, saki = pdf ? c.pdf : c.url;
    var b = { type: 'bubble', size: 'micro',
      body: { type: 'box', layout: 'vertical', spacing: 'xs', paddingAll: '10px', action: { type: 'uri', uri: c.url }, contents: [
        { type: 'text', text: SHU[c.k], size: 'xxs', color: '#1F5C3F', weight: 'bold' },
        { type: 'text', text: c.t, weight: 'bold', size: 'xs', wrap: true, maxLines: 2 },
        { type: 'text', text: (c.d || ' ').replace(/[^。]*（[^）]*）より。?$/, '').trim() || ' ', size: 'xxs', color: '#505C54', wrap: true, maxLines: 2 }] },
      footer: { type: 'box', layout: 'vertical', paddingAll: '8px', contents: [
        { type: 'button', style: 'primary', color: '#1F5C3F', height: 'sm',
          action: { type: 'uri', label: pdf ? 'PDF をひらく' : c.k === 'douga' ? '動画を見る' : 'くわしく', uri: saki } }] } };
    if (c.img) b.hero = { type: 'image', url: c.img, size: 'full', aspectRatio: c.k === 'douga' ? '16:9' : '4:3', aspectMode: 'cover',
      action: { type: 'uri', uri: saki } };
    return b;
  });
  return { type: 'flex', altText: (mae + list.map(function (c) { return c.t; }).join('／')).slice(0, 300),
    contents: { type: 'carousel', contents: bubbles } };
}

/* ══ 下のメニュー（リッチメニュー）（2026-12-20 伊藤さん「いれていいよ」）════════════════
   絵は src/downloads/line-menu-1.png（見本 tokkatsuhiroba-app/mock/line-menu/）。押すと下の言葉を送る。
   ここは AI を通さずに、すぐ返す。「相談」は項目を選ぶ →「相談：学級会」→ 例のボタン → 押すと AI が答える */
var LINE_MENU = ['AIに聞く', '学習指導要領', 'グッズ・資料', '相談', '研究会の日程', '動画'];
var LINE_MENU_BAN = '1', LINE_MENU_E = 'https://tokkatsuhiroba.github.io/downloads/line-menu-1.png';
var LINE_SODAN = [
  ['学級会', ['議題が出てこない', '話合いがまとまらない', '司会の子が育たない', '少数意見をどう生かす？']],
  ['係活動', ['係が活発にならない', '係と当番のちがいは？', '係の発表の時間がとれない']],
  ['集会活動', ['学級集会のアイデアがほしい', '集会の準備を子どもに任せたい', 'みんなが楽しめる集会にしたい']],
  ['学級活動(2)(3)', ['学級活動(2)の題材の選び方', 'キャリア・パスポートの使い方', '学級活動(3)の進め方']],
  ['児童会・委員会', ['委員会が先生主導になる', '代表委員会の進め方', '縦割り活動のアイデア']],
  ['クラブ活動', ['クラブの計画の立て方', 'クラブの発表会のしかた', 'クラブ活動の時数は？']],
  ['学校行事', ['運動会を子ども主体にしたい', '行事のふり返りのしかた', '6年生を送る会のアイデア']],
  ['そのほか', []]
];
var LINE_DOUGA = [['学級活動(1)', /学級活動\(1\)/], ['学級活動(2)(3)', /学級活動\([23]\)/], ['児童会活動', /児童会|委員会|代表委員/],
  ['クラブ活動', /クラブ/], ['先生向け', /先生向け/]];
function _line_menu(token, t) {
  var m;
  if (t === 'AIに聞く') {
    _line_henji(token, '特活のことを、何でも聞いてください。学習指導要領・解説・ひろばの実践をもとに答えます。\n' + LINE_AI_CHUI + '\n例えば…',
      [['学級会の議題が出ない', '学級会の議題が出てこなくて困っています'], ['係活動を活発にしたい', '係活動を活発にしたい'],
       ['委員会が先生主導になる', '委員会活動が先生主導になってしまう'], ['話合いがまとまらない', '学級会の話合いがまとまらない'],
       ['学級会の計画を作る', '学級会の計画を作る'], ['司会の台本を作る', '司会の台本を作る']]);
    return true;
  }
  if (t === '学習指導要領') { _line_yoryo(token, t); return true; }
  if (t === 'グッズ・資料') {   // 分け方を選ぶ（分け方は知識の束の goods_bunrui。決まりは make-chishiki.py の GOODS_BUNRUI）
    var bu = _chishiki_yomu().goods_bunrui || [];
    _line_henji(token, 'すぐ使える学級会のグッズです。どれを見ますか？', bu.concat(['ぜんぶ見る']).map(function (x) { return [x, 'グッズ：' + x]; }));
    return true;
  }
  if ((m = t.match(/^グッズ：(.+)$/))) {
    var g = (_chishiki_yomu().cards || []).filter(function (c) { return c.k === 'goods' && (m[1] === 'ぜんぶ見る' || c.b === m[1]); });
    if (!g.length) return false;
    _line_okuru(token, [{ type: 'text', text: (m[1] === 'ぜんぶ見る' ? 'グッズ' : m[1]) + 'です。［PDF をひらく］で印刷できます。横にめくって見てください。' }]
      .concat([_line_carousel(g, 'グッズ：')]));
    return true;
  }
  if (t === '相談') {
    _line_henji(token, 'どんなことで困っていますか？近いものを選んでください。',
      LINE_SODAN.map(function (x) { return [x[0], '相談：' + x[0]]; }));
    return true;
  }
  if ((m = t.match(/^相談：(.+)$/))) {
    var so = LINE_SODAN.filter(function (x) { return x[0] === m[1]; })[0];
    if (!so) return false;
    _line_henji(token, so[1].length
      ? so[0] + 'のどんなことで困っていますか？近いものを選ぶか、学年や様子をそのまま書いてください。'
      : 'どんなことでも、学年や様子をそのまま書いてください。', so[1].map(function (q) { return [q, so[0] + '：' + q]; }));
    return true;
  }
  if (t === '研究会の日程') { _line_henji(token, _line_nittei_bun()); return true; }
  if (t === '動画') {
    _line_henji(token, '文部科学省の特別活動の動画です。どれを見ますか？', LINE_DOUGA.map(function (x) { return [x[0], '動画：' + x[0]]; }));
    return true;
  }
  if ((m = t.match(/^動画：(.+)$/))) {
    var dg = LINE_DOUGA.filter(function (x) { return x[0] === m[1]; })[0];
    if (!dg) return false;
    var vs = (_chishiki_yomu().cards || []).filter(function (c) { return c.k === 'douga' && dg[1].test(c.t + ' ' + c.d); });
    _line_okuru(token, [{ type: 'text', text: dg[0] + 'の動画です。押すと YouTube で見られます。' }].concat(vs.length ? [_line_carousel(vs, '動画：')] : []));
    return true;
  }
  return false;
}

/* 研究会の日程（これからの3つ・あと何日） */
function _line_nittei_bun() {
  var feed = {};
  try { feed = JSON.parse(UrlFetchApp.fetch('https://tokkatsuhiroba.github.io/app-feed.json', { muteHttpExceptions: true }).getContentText()); } catch (e) {}
  var kyo = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd'), YOUBI = '日月火水木金土';
  var ns = (feed.nittei || []).filter(function (e) { return (e.day2 || e.day || e.date || '') >= kyo; })
    .sort(function (a, b) { return (a.day || a.date) < (b.day || b.date) ? -1 : 1; }).slice(0, 3);
  if (!ns.length) return 'いま決まっている研究会の日程はありません。';
  var t0 = new Date(kyo + 'T00:00:00+09:00').getTime();
  return '近い研究会です。\n\n' + ns.map(function (e) {
    var d = e.day || e.date, dt = new Date(d + 'T00:00:00+09:00'), ato = Math.round((dt.getTime() - t0) / 864e5);
    return (dt.getMonth() + 1) + '月' + dt.getDate() + '日（' + YOUBI.charAt(dt.getDay()) + '）　' + e.title
      + '\n' + (ato <= 0 ? '今日から' : 'あと' + ato + '日') + (e.url ? '\n' + e.url : '');
  }).join('\n\n');
}

/* メニューを LINE に登録する（ためし口と同じく doPost の kind:'line-menu'）。版ごとに1回だけ。古いメニューは消す */
function _line_menu_tsukuru() {
  if (!P.getProperty('LINE_TOKEN')) return _kotae({ ok: false, riyu: 'LINE のトークンがありません' });
  if (P.getProperty('LINE_MENU_BAN') === LINE_MENU_BAN) return _kotae({ ok: true, riyu: 'もう作ってあります（版 ' + LINE_MENU_BAN + '）' });
  var H = { Authorization: 'Bearer ' + P.getProperty('LINE_TOKEN') };
  var W = [0, 833, 1667, 2500], areas = LINE_MENU.map(function (t, i) {
    var x = W[i % 3], y = i < 3 ? 0 : 843;
    return { bounds: { x: x, y: y, width: W[i % 3 + 1] - x, height: 843 }, action: { type: 'message', text: t } };
  });
  var r = UrlFetchApp.fetch('https://api.line.me/v2/bot/richmenu', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: H,
    payload: JSON.stringify({ size: { width: 2500, height: 1686 }, selected: true, name: 'ひろば ' + LINE_MENU_BAN, chatBarText: 'メニュー', areas: areas }) });
  var id = '';
  try { id = JSON.parse(r.getContentText()).richMenuId || ''; } catch (e) {}
  if (!id) return _kotae({ ok: false, riyu: 'メニューを作れませんでした ' + r.getResponseCode() + ' ' + String(r.getContentText()).slice(0, 200) });
  var e = UrlFetchApp.fetch(LINE_MENU_E, { muteHttpExceptions: true }).getBlob().setContentType('image/png');
  var u = UrlFetchApp.fetch('https://api-data.line.me/v2/bot/richmenu/' + id + '/content', { method: 'post', contentType: 'image/png', muteHttpExceptions: true, headers: H, payload: e });
  if (u.getResponseCode && u.getResponseCode() !== 200) return _kotae({ ok: false, riyu: '絵をのせられませんでした ' + u.getResponseCode() });
  UrlFetchApp.fetch('https://api.line.me/v2/bot/user/all/richmenu/' + id, { method: 'post', muteHttpExceptions: true, headers: H });
  var mae = P.getProperty('LINE_MENU_ID');
  if (mae && mae !== id) UrlFetchApp.fetch('https://api.line.me/v2/bot/richmenu/' + mae, { method: 'delete', muteHttpExceptions: true, headers: H });
  P.setProperty('LINE_MENU_ID', id); P.setProperty('LINE_MENU_BAN', LINE_MENU_BAN);
  return _kotae({ ok: true, id: id });
}

/* ══ 学習指導要領の本文をそのまま出す（2026-12-20 伊藤さん「学習指導要領もすぐ出たり教えてくれたり」）═════
   「学習指導要領」だけ → 6つのボタン。「学習指導要領 学級活動」や「学習指導要領で委員会は？」→ その所の本文を、AI を通さずそのまま。
   本文は知識の束（line-chishiki.json の yoryo。国の学習指導要領コード 82V12）から */
var YORYO_DOKO = [
  ['学級活動', /学級活動|学級会|係活動|当番|話合い|合意形成|キャリア|学級/],
  ['児童会活動', /児童会|委員会|代表委員|縦割り|たてわり|異年齢/],
  ['クラブ活動', /クラブ/],
  ['学校行事', /学校行事|行事|運動会|遠足|儀式|式/],
  ['指導計画の作成と内容の取扱い', /指導計画|取扱い|取り扱い|時数|配慮|全体計画/],
  ['目標', /目標|ねらい|全体|特別活動とは/]
];
var YORYO_BOTAN = [['目標', '学習指導要領 目標'], ['学級活動', '学習指導要領 学級活動'], ['児童会活動', '学習指導要領 児童会活動'],
  ['クラブ活動', '学習指導要領 クラブ活動'], ['学校行事', '学習指導要領 学校行事'], ['指導計画と内容の取扱い', '学習指導要領 指導計画']];
function _line_yoryo(token, t) {
  var d = _chishiki_yomu();
  var yo = d.yoryo || [], q = String(t).replace(/学習指導要領|指導要領/g, '');
  var doko = '';
  for (var i = 0; i < YORYO_DOKO.length && !doko; i++) if (YORYO_DOKO[i][1].test(q)) doko = YORYO_DOKO[i][0];
  var y = yo.filter(function (x) { return x.n === doko; })[0];
  if (!y) {
    _line_henji(token, '小学校学習指導要領（平成29年告示）第6章 特別活動です。\nどこを見ますか？下のボタンから選んでください。', YORYO_BOTAN);
    return;
  }
  _line_henji(token, '小学校学習指導要領（平成29年告示）第6章 特別活動\n■ ' + y.n + '\n\n' + y.t
    + '\n\n（文部科学省 学習指導要領コード 82V12 より）\nくわしく知りたいことは、そのまま質問してください。',
    YORYO_BOTAN.filter(function (b) { return y.n.indexOf(b[0].slice(0, 4)) !== 0; }));
}

/* ══ 特活の知識の束から、質問に合う所だけを選ぶ（2026-12-20）════════════════
   束は app/make-chishiki.py が作る src/downloads/line-chishiki.json（学習指導要領・解説・ことばの意味・実践・動画）。
   伊藤さん「間違っていることは教えないものにしたい」→ AI には、ここで選んだ所だけを根拠に答えさせる。
   選び方：質問の2字ずつの組（漢字・カタカナを重く）が多く重なるかけらを、多い順に。解説は3つまで、全部で5つ・3200字まで */
var CHISHIKI_URL = 'https://tokkatsuhiroba.github.io/downloads/line-chishiki.json';
function _chishiki_kumi(t) {
  t = String(t || '').replace(/[\s、。，．・「」『』（）()！？!?：:…ー〜~]/g, '');
  var o = {};
  for (var i = 0; i < t.length - 1; i++) {
    var k = t.substr(i, 2);
    if (/^[ぁ-ん]{2}$/.test(k)) continue;           // ひらがなだけの組（「ので」「から」）は使わない
    o[k] = /[一-龥ァ-ヶ]/.test(k) ? 2 : 1;
  }
  return o;
}
var _CHISHIKI = null;
function _chishiki_yomu() {        // 1回の呼び出しの中では、1度だけ読む
  if (_CHISHIKI) return _CHISHIKI;
  try { _CHISHIKI = JSON.parse(UrlFetchApp.fetch(CHISHIKI_URL, { muteHttpExceptions: true }).getContentText()); } catch (e) { _CHISHIKI = {}; }
  return _CHISHIKI;
}
function _line_chishiki(q) {
  return _bm25(_chishiki_yomu().kake || [], function (k) { return k.t; }, q, function (ten) {
    var out = [], jisu = 0, kazu = {}, JOGEN = { '解説': 3, '指導資料': 3, '文科省の事例': 2, '評価の参考資料': 2, '答申案': 2, '答申案の概要': 1, 'みんなの学び': 2 };
    for (var i = 0; i < ten.length && out.length < 8; i++) {
      var k = ten[i].k;
      if (JOGEN[k.s] && (kazu[k.s] || 0) >= JOGEN[k.s]) continue;
      if (jisu + k.t.length > 5200) continue;
      kazu[k.s] = (kazu[k.s] || 0) + 1;
      out.push(k); jisu += k.t.length;
    }
    return out;
  });
}
/* BM25（何回出てくるか・どれだけ珍しいか・長さ）で、q に合う順に並べて erabu にわたす */
function _bm25(kake, mojiOf, q, erabu) {
  var qk = _chishiki_kumi(q), N = kake.length, df = {};
  var keys = Object.keys(qk);
  if (!keys.length) return [];
  var heikin = 0;
  kake.forEach(function (k) { var m = mojiOf(k); heikin += m.length; keys.forEach(function (x) { if (m.indexOf(x) >= 0) df[x] = (df[x] || 0) + 1; }); });
  heikin = heikin / Math.max(1, N);
  // BM25（何回出てくるか・どれだけ珍しいか・かけらの長さ）で点をつける
  var ten = kake.map(function (k) {
    var m = mojiOf(k), sc = 0, L = m.length / heikin;
    keys.forEach(function (x) {
      if (!df[x]) return;
      var tf = m.split(x).length - 1;
      if (!tf) return;
      var idf = Math.log(1 + (N - df[x] + 0.5) / (df[x] + 0.5));
      sc += qk[x] * idf * (tf * 2.2) / (tf + 1.2 * (0.25 + 0.75 * L));
    });
    return { k: k, sc: sc };
  }).filter(function (x) { return x.sc > 0; }).sort(function (a, b) { return b.sc - a.sc; });
  return erabu(ten);
}
var CHISHIKI_PAGE = { '解説': 1, '指導資料': 1, '文科省の事例': 1, '評価の参考資料': 1, '答申案': 1, '答申案の概要': 1 };   // ページで示す資料
function _chishiki_mie(k) {
  var p = k.p ? (CHISHIKI_PAGE[k.s] ? (/^PDF/.test(k.p) ? ' ' + k.p : ' p.' + k.p) : '「' + k.p + '」') : '';
  return '【' + k.s + p + '】' + k.t;
}

/* 答えをカードの形（Flex）にする（2026-12-20 伊藤さん「返答文を読みやすく」）
   ・はじめの段落＝要点（少し大きく）・「■」＝見出し（緑の太字）・「・」＝1行ずつの項目・「」で始まる行＝声かけ（うすい緑の枠）
   ・（解説 p.71）のような出どころは、小さい灰色の字 */
var LINE_AO = '#1F5C3F', LINE_MUTE = '#505C54';
function _line_kumi_moji(t, size, color, weight) {
  var parts = String(t).split(/(（(?:解説|指導資料|文科省の事例|評価の参考資料|答申案の概要|答申案|学習指導要領|ひろばの実践|みんなの学び|グッズ|文科省)[^）]*）)/).filter(function (x) { return x; });
  var o = { type: 'text', wrap: true, size: size || 'md', color: color || '#202923', lineSpacing: '6px' };
  if (weight) o.weight = weight;
  if (parts.length === 1 && !/^（/.test(parts[0])) { o.text = parts[0]; return o; }
  o.contents = parts.map(function (x) {
    return /^（(解説|指導資料|文科省の事例|評価の参考資料|答申案の概要|答申案|学習指導要領|ひろばの実践|みんなの学び|グッズ|文科省)/.test(x)
      ? { type: 'span', text: x, size: 'xs', color: LINE_MUTE }
      : { type: 'span', text: x };
  });
  return o;
}
/* 図（2026-12-20 伊藤さん「もっと見やすく図解で」）。絵ではなく、カードの中に箱と矢印で組む
   ながれ：①②③…の行 → 番号の丸つきの箱を縦に並べ、↓ でつなぐ
   くらべ：「｜いま｜答申（案）」の見出しの行と「時数｜35｜35」の行 → 左右に並べた表 */
function _line_zu_nagare(gyo) {
  var bs = [];
  gyo.forEach(function (g, i) {
    var t = g.replace(/^([①-⑳]|\d+[.．)）]|[・･])\s*/, '');
    if (i) bs.push({ type: 'text', text: '↓', size: 'sm', color: LINE_AO, align: 'center', weight: 'bold' });
    bs.push({ type: 'box', layout: 'horizontal', spacing: 'md', alignItems: 'center', paddingAll: '10px', cornerRadius: 'md',
      borderWidth: '1px', borderColor: '#C9D6CE', backgroundColor: '#F2F5F2', contents: [
        { type: 'box', layout: 'vertical', width: '26px', height: '26px', cornerRadius: '13px', backgroundColor: LINE_AO, justifyContent: 'center',
          contents: [{ type: 'text', text: String(i + 1), size: 'xs', color: '#FFFFFF', align: 'center', weight: 'bold' }] },
        { type: 'text', text: t || ' ', size: 'sm', wrap: true, flex: 1, color: '#202923' }] });
  });
  return { type: 'box', layout: 'vertical', spacing: 'xs', margin: 'md', contents: bs };
}
function _line_zu_kurabe(gyo) {
  var rows = gyo.map(function (g) { return g.replace(/^[｜|]/, '').split(/[｜|]/).map(function (x) { return x.trim(); }); })
    .filter(function (r) { return r.length >= 2; });
  if (!rows.length) return { type: 'filler' };
  var midashi = gyo[0] && /^[｜|]/.test(gyo[0]);   // 1行目が「｜いま｜これから」なら見出しの行
  var out = [];
  rows.forEach(function (r, i) {
    var mid = midashi && i === 0, cells = midashi ? r : r;
    if (midashi && i === 0) cells = [''].concat(r);
    out.push({ type: 'box', layout: 'horizontal', spacing: 'sm', paddingAll: '8px', cornerRadius: 'sm',
      backgroundColor: mid ? LINE_AO : (i % 2 ? '#FFFFFF' : '#F2F5F2'),
      contents: cells.slice(0, 3).map(function (c, j) {
        return { type: 'text', text: c || ' ', size: 'xs', wrap: true, flex: j === 0 ? 2 : 3,
          color: mid ? '#FFFFFF' : (j === 0 ? LINE_AO : '#202923'), weight: (mid || j === 0) ? 'bold' : 'regular' };
      }) });
  });
  return { type: 'box', layout: 'vertical', spacing: 'none', margin: 'md', cornerRadius: 'md', borderWidth: '1px', borderColor: '#C9D6CE', contents: out };
}

function _line_kado_tameshi() {
  if (!P.getProperty('LINE_TOKEN')) return _kotae({ ok: false, riyu: 'LINE のトークンがありません' });
  var rei = '学級会は、子どもが議題を出し、話し合って決め、実践するまでの流れです（解説 p.71）。\n\n'
    + '■図：ながれ\n①議題を集める\n②計画委員会で準備\n③学級会で話し合う\n④決めたことを実践\n⑤ふり返る\n\n'
    + '■図：くらべ\n｜いま｜答申（案）\n時数｜35時間｜35時間\n大事にすること｜合意形成｜合意形成と意思決定\n\n'
    + '■すぐできること\n・議題箱を置く（指導資料 p.12-13）\n・朝の会で1分聞く\n\n■声かけの例\n「どんなことを話し合いたい？」\n\n■つぎに\n・①をくわしく\n・低学年ではどうする？';
  var w = _line_ai_wakeru(rei), m = _line_ai_kado(w.hon, 'tameshi01');
  m.quickReply = { items: w.tsugi.map(function (q) { return { type: 'action', action: { type: 'message', label: q.slice(0, 20), text: q } }; }) };
  var r = UrlFetchApp.fetch('https://api.line.me/v2/bot/message/validate/reply', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + P.getProperty('LINE_TOKEN') }, payload: JSON.stringify({ messages: [m,
      _line_carousel((_chishiki_yomu().cards || []).filter(function (c) { return c.k === 'goods' || c.k === 'douga'; }).slice(0, 4), 'ためし：')] }) });
  return _kotae({ ok: r.getResponseCode() === 200, code: r.getResponseCode(), henji: String(r.getContentText()).slice(0, 600) });
}

/* 答えの終わりの「■つぎに」を分ける（2026-12-20 伊藤さん「段階的にどんどん深く・広く」）
   → { hon: カードにする本文, tsugi: ['①つかむをくわしく', …] }。tsugi は LINE の下のボタンにする */
function _line_ai_wakeru(a) {
  var gyo = String(a).split('\n'), hon = [], tsugi = [], naka = false;
  gyo.forEach(function (g) {
    var t = g.trim();
    if (/^■\s*つぎに/.test(t)) { naka = true; return; }
    if (naka) {
      if (/^■/.test(t)) { naka = false; hon.push(g); return; }
      if (/^[・･\-]/.test(t)) { var q = t.replace(/^[・･\-]\s*/, '').trim(); if (q && tsugi.length < 4) tsugi.push(q); }
      return;
    }
    hon.push(g);
  });
  return { hon: hon.join('\n').trim(), tsugi: tsugi };
}

/* 行の中に、グッズ・実践・動画の題名があればそのカード */
function _line_namae_card(g) {
  var cards = _chishiki_yomu().cards || [];
  for (var i = 0; i < cards.length; i++) {
    var t = String(cards[i].t), hon = t.replace(/[（(][^）)]*[）)]$/, '');
    if (g.indexOf(t) >= 0 || (hon.length >= 5 && g.indexOf(hon) >= 0)) return cards[i];
  }
  return null;
}
/* 答えに出てくる出どころ → [見出し, 開くアドレス]（4つまで） */
var LINE_SITE = 'https://tokkatsuhiroba.github.io/';
function _line_demoto(a) {
  var d = _chishiki_yomu(), files = d.files || {}, kake = d.kake || [], out = [], mita = {};
  function ireru(na, uri) { if (uri && !mita[na] && out.length < 4) { mita[na] = 1; out.push([na, uri]); } }
  (String(a).match(/（[^（）]+）/g) || []).forEach(function (m) {
    var x = m.slice(1, -1).trim(), mm;
    if ((mm = x.match(/^(解説|指導資料|文科省の事例|評価の参考資料)\s*(?:p\.?\s*([0-9\-]+))?/))) {
      var p = mm[2] || '', k = kake.filter(function (k) { return k.s === mm[1] && k.f && (!p || String(k.p) === p || String(k.p).split('-').indexOf(p) >= 0); })[0]
        || kake.filter(function (k) { return k.s === mm[1] && k.f; })[0];
      if (k && files[k.f]) ireru(mm[1] + (p ? ' p.' + p : ''), files[k.f] + (p && k.pg ? '#page=' + k.pg : ''));
      return;
    }
    if (/^答申案/.test(x)) { ireru('答申（案）を読む', LINE_SITE + 'toshin-an.html'); return; }
    if (/^学習指導要領/.test(x)) { ireru('学習指導要領と解説', LINE_SITE + 'shiru.html#monka'); return; }
    if (/^みんなの学び/.test(x)) { ireru('みんなの学び', LINE_SITE + 'manabi.html'); return; }
    var c = _line_namae_card(x);
    if (c && /^(ひろばの実践|グッズ|文科省の動画)/.test(x)) ireru((c.k === 'goods' ? 'グッズ：' : c.k === 'douga' ? '動画：' : '実践：') + c.t, (c.k === 'goods' && c.pdf) ? c.pdf : c.url);
  });
  return out;
}

function _line_ai_kado(a, koeId) {
  var gyo = String(a).split('\n').map(function (g) { return g.trim(); }), naka = [], hajime = true, koe = [];
  function koe_dasu() {
    if (!koe.length) return;
    naka.push({ type: 'box', layout: 'vertical', spacing: 'sm', backgroundColor: '#F2F5F2', cornerRadius: 'md', paddingAll: '12px',
      contents: koe.map(function (k) { return _line_kumi_moji(k, 'sm'); }) });
    koe = [];
  }
  var zu = null;                         // いま組んでいる図 { kata: 'ながれ'|'くらべ', gyo: [] }
  function zu_dasu() {
    if (!zu) return;
    if (zu.kata === 'ながれ') naka.push(_line_zu_nagare(zu.gyo));
    if (zu.kata === 'くらべ') naka.push(_line_zu_kurabe(zu.gyo));
    zu = null;
  }
  gyo.forEach(function (g) {
    var mz = g.match(/^■\s*図[：:]\s*(ながれ|くらべ)/);
    if (mz) { koe_dasu(); zu_dasu(); zu = { kata: mz[1], gyo: [] }; hajime = false; return; }
    if (zu) {
      if (!g || /^■/.test(g)) { zu_dasu(); if (!g) return; }
      else { zu.gyo.push(g); return; }
    }
    if (!g) { koe_dasu(); return; }
    if (/^■/.test(g)) {
      koe_dasu();
      naka.push({ type: 'separator', margin: 'lg', color: '#D3D8D4' });
      naka.push({ type: 'text', text: g.replace(/^■\s*/, ''), weight: 'bold', size: 'sm', color: LINE_AO, margin: 'lg' });
      hajime = false; return;
    }
    if (/^「/.test(g)) { koe.push(g); hajime = false; return; }
    koe_dasu();
    if (/^[・･\-]/.test(g)) {
      var row = { type: 'box', layout: 'baseline', spacing: 'sm', contents: [
        { type: 'text', text: '・', flex: 0, size: 'sm', color: LINE_AO, weight: 'bold' },
        (function () { var x = _line_kumi_moji(g.replace(/^[・･\-]\s*/, ''), 'sm'); x.flex = 1; return x; })()] };
      var c = _line_namae_card(g);
      if (c) {   // グッズ・実践・動画の名前が出た行は押すと開く（2026-12-20「タップ押すと資料出る」）
        row.action = { type: 'uri', uri: (c.k === 'goods' && c.pdf) ? c.pdf : c.url };
        row.contents.push({ type: 'text', text: 'ひらく', flex: 0, size: 'xs', color: LINE_AO, weight: 'bold', decoration: 'underline' });
      }
      naka.push(row);
      hajime = false; return;
    }
    naka.push(_line_kumi_moji(g, 'sm', null, hajime ? 'bold' : null));   // 要点も本文と同じ大きさ（太字だけ）。字は sm（2026-12-20「まだフォントでかい」）
  });
  koe_dasu(); zu_dasu();
  if (!naka.length) naka.push({ type: 'text', text: String(a) || ' ', wrap: true });
  var bubble = { type: 'bubble', size: 'giga', body: { type: 'box', layout: 'vertical', spacing: 'md', paddingAll: '16px', contents: naka } };
  var de = _line_demoto(String(a)), shita = [];
  if (de.length) shita = [{ type: 'text', text: '出どころ（押すと開きます）', size: 'xs', color: LINE_MUTE, weight: 'bold' }].concat(de.map(function (d) {
      return { type: 'button', style: 'link', height: 'sm', color: LINE_AO, action: { type: 'uri', label: d[0].slice(0, 40), uri: d[1] } }; }));
  // 注意書きは、どの答えにも必ず下に出す（2026-12-20 伊藤さん「正解ではないという注意書きも入れたいね」）
  if (koeId) shita.push({ type: 'box', layout: 'horizontal', spacing: 'sm', margin: de.length ? 'md' : 'none', contents: [
    { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: '役に立った', data: 'koe=ok&i=' + koeId } },
    { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: 'ちがう', data: 'koe=ng&i=' + koeId } }] });
  shita.push({ type: 'text', text: LINE_AI_CHUI, size: 'xs', color: LINE_MUTE, wrap: true, margin: shita.length ? 'md' : 'none' });
  bubble.footer = { type: 'box', layout: 'vertical', spacing: 'xs', paddingAll: '12px', backgroundColor: '#F2F5F2', contents: shita };
  return { type: 'flex', altText: String(a).replace(/\s+/g, ' ').slice(0, 380), contents: bubble };
}

/* 答えを整える（2026-12-20 ためし口で見つけた）
   ・LINE では ** や # がそのまま見えるので消す
   ・「ひろばのおすすめ」は、この会話ですでに出したアドレスを消す。全部消えたら節ごと消す */
/* 特活のことば（2026-12-20 伊藤さん「しょきってことばつかわなくない？」）。AI がふつうの言い方をしても、ここで特活の言い方に直す。
   足すときは [さがす言い方, 直す言い方] を1行 */
var TOKKATSU_KOTOBA = [
  [/黒板(への|の|に)?書記/g, '黒板記録'],
  [/ノート(への|の|に)?書記/g, 'ノート記録'],
  // 学級会の役割（司会のそば）の「書記」だけ。児童会役員の「書記」（会長・副会長・書記）はそのまま
  [/(司会[^。\n、]{0,6}[、・やと]\s*)書記/g, '$1黒板記録・ノート記録']
];
function _line_ai_seiri(a, mae) {
  a = String(a).replace(/\*\*/g, '').replace(/^#+\s*/gm, '');
  TOKKATSU_KOTOBA.forEach(function (k) { a = a.replace(k[0], k[1]); });
  // 本文の「ひろばのおすすめ」は消す（2026-12-20 カードで送るようにしたので、本文に並べると二重になる）
  var i = a.search(/\n?.*ひろばのおすすめ/);
  if (i >= 0) a = a.slice(0, i);
  return a.trim();
}

/* 出どころを確かめる（2026-12-20 伊藤さん「間違っていることは教えない」。ためし口で、書いていない文にも（解説 p.96）が付いた）
   （解説 p.N）の前の文の、漢字・カタカナの2字の組が、そのページの資料に半分以上あれば残す。足りなければ出どころを外す。
   「資料をもとにお伝えしました」のような まとめの一文も消す（どこまでが資料か分からなくなるため） */
function _line_ai_tashikame(a) {
  var kake = (_chishiki_yomu().kake || []).filter(function (k) { return CHISHIKI_PAGE[k.s]; });
  a = String(a).split('\n').filter(function (g) {
    return !/資料.{0,12}(もと|基|元)に.{0,12}(お伝え|まとめ|お答え)|以上のように示されて/.test(g);
  }).join('\n');
  // 「（指導資料 PDF29枚目、解説 p.71）」→「（指導資料 PDF29枚目）（解説 p.71）」にしてから1つずつ確かめる
  a = a.replace(/（([^（）]+)）/g, function (m, naka) {
    var bs = naka.split(/[、,，]\s*(?=(?:解説|指導資料|文科省の事例|評価の参考資料|答申案|学習指導要領|ひろばの実践|みんなの学び|グッズ))/);
    return bs.length > 1 ? bs.map(function (x) { return '（' + x.trim() + '）'; }).join('') : m;
  });
  var dfOf = {};
  function df(x) {                 // その2字が、解説のいくつのかけらに出てくるか（めずらしい言葉ほど少ない）
    if (!(x in dfOf)) dfOf[x] = kake.filter(function (k) { return k.t.indexOf(x) >= 0; }).length;
    return dfOf[x];
  }
  a = a.replace(/（(解説|指導資料|文科省の事例|評価の参考資料|答申案の概要|答申案)[^）]*）/g, function (m) { return m.replace(/([,，、]\s*)p\.?\s*/g, '$1'); });   // 「p.101, p.93」→「p.101, 93」
  var L = '解説|指導資料|文科省の事例|評価の参考資料|答申案の概要|答申案';
  return a.replace(new RegExp('\\s*（(' + L + ')\\s*(?:p\\.?\\s*)?([0-9０-９,，、\\s\\-－PDF枚目]+)）', 'g'), function (all, na, pp, off, str) {
    // その出どころの前の文（行のはじめか「。」のあとから。ほかの出どころのかっこは外す）で確かめる
    var hajime = Math.max(str.lastIndexOf('。', off - 1), str.lastIndexOf('\n', off - 1)) + 1;
    var bun = str.slice(hajime, off).replace(/（[^）]*）/g, '');
    var tsuke = /PDF/.test(pp) ? '（' + na + '）' : all.trim();   // 紙にページ番号が無い所は「（指導資料）」だけ
    var pages = pp.split(/[,，、\s]+/).filter(Boolean);
    var moto = kake.filter(function (k) {
      if (k.s !== na) return false;
      var kp = String(k.p), ps = kp.split('-');          // 見開き「42-43」は、42 でも 43 でも合う
      return pages.some(function (p) { return p === kp || ps.indexOf(p) >= 0 || p.split(/[-－]/).every(function (q) { return ps.indexOf(q) >= 0; }); });
    }).map(function (k) { return k.t; }).join('');
    if (!moto) return '';
    var kumi = {}, t = bun.replace(/[^一-龥ァ-ヶー]/g, ' ');
    t.split(/\s+/).forEach(function (w) { for (var i = 0; i < w.length - 1; i++) kumi[w.substr(i, 2)] = 1; });
    var ks = Object.keys(kumi);
    if (!ks.length) return '';
    var au = ks.filter(function (k) { return moto.indexOf(k) >= 0; });
    // ① 6割がそのページにある ② その文のめずらしい言葉（12かけら以下）が、そのページに全部ある
    var mezurashii_nai = ks.filter(function (k) { return moto.indexOf(k) < 0 && df(k) <= Math.max(12, Math.round(kake.length * 20 / 1000)); });   // めずらしさの線は資料の量に合わせる
    return (au.length / ks.length >= 0.6 && !mezurashii_nai.length) ? tsuke : '';
  });
}

/* この質問のための資料（前の自分の質問もいっしょに使って選ぶ。「それを低学年向けに」に答えるため） */
function _line_ai_shiryo(t, mae) {
  var maeq = (mae || []).filter(function (x) { return x.r === 'user'; }).slice(-1).map(function (x) { return x.t; }).join(' ');
  var q = _line_iikae(t) + ' ' + maeq;
  var ks = _line_chishiki(q);
  // これからの話（次の学習指導要領・改訂・答申）には、答申（案）の概要1つと本文3つをかならず入れる
  //   （2026-12-20 ためし口：ほかの資料が強く合って、答申（案）が1つも選ばれなかった）
  if (/次の|次期|改訂|答申|変わ|これから|新しい学習指導要領/.test(String(t))) {
    var kake = _chishiki_yomu().kake || [];
    function ue(na, n) {
      return _bm25(kake.filter(function (k) { return k.s === na; }), function (k) { return k.t; }, q + ' 特別活動',
        function (ten) { return ten.slice(0, n).map(function (x) { return x.k; }); });
    }
    var toshin = ue('答申案の概要', 1).concat(ue('答申案', 3));
    ks = toshin.concat(ks.filter(function (k) { return toshin.indexOf(k) < 0; })).slice(0, 9);
  }
  // みんなの学び（全国の先生の知恵）は、国の資料がたくさん強く合っても、合うものを2つまでかならず入れる
  //   （2026-12-20 伊藤さん「学びの知恵をもっとアカウントが返すようにしたいな」。数が少なく、点の高い国の資料に押し出されていた）
  var mn = ks.filter(function (k) { return k.s === 'みんなの学び'; }).length;
  if (mn < 2) {
    var mk = _bm25((_chishiki_yomu().kake || []).filter(function (k) { return k.s === 'みんなの学び' && ks.indexOf(k) < 0; }),
      function (k) { return k.t; }, q, function (ten) {
        var top = ten.length ? ten[0].sc : 0;
        return ten.filter(function (x) { return x.sc >= top * 0.25; }).slice(0, 2 - mn).map(function (x) { return x.k; });
      });
    ks = ks.concat(mk);
  }
  var tq = _line_tashika_erabu(t).map(function (x) { return '【ひろばで確かめた答え】質問：' + x.q + '\n答え：' + x.a; });
  if (!ks.length && !tq.length) return '資料：この質問に合う資料は見つかりませんでした。';
  return '資料（この質問に合いそうな所。答えはここに書いてあることを根拠にする）：\n' + tq.concat(ks.map(_chishiki_mie)).join('\n\n');
}

/* AI への手びき（ひろばの中身の題名つき）。1時間とっておく */
function _line_ai_tebiki() {
  var c = CacheService.getScriptCache(), m = c.get('LINEai_tebiki19');
  if (m) return m;
  var feed = {};
  try { feed = JSON.parse(UrlFetchApp.fetch('https://tokkatsuhiroba.github.io/app-feed.json', { muteHttpExceptions: true }).getContentText()); } catch (e) {}
  var SHU = { jissen: '実践', goods: 'グッズ', news: 'ニュース' };
  var naka = (feed.items || []).filter(function (x) { return SHU[x.shu]; }).slice(0, 40).map(function (x) {
    var u = /^https?:/.test(x.url || '') ? x.url : 'https://tokkatsuhiroba.github.io/' + String(x.url || '');
    return '・' + SHU[x.shu] + '「' + x.title + '」' + (x.desc ? '：' + String(x.desc).slice(0, 60) : '') + '　' + u;
  });
  var nt = (feed.nittei || []).slice(0, 10).map(function (e) { return '・' + (e.day || e.date || '') + '　' + e.title; });
  m = 'あなたは「みんなの特活ひろば」の LINE で答える、小学校の特別活動（学級活動・児童会活動・クラブ活動・学校行事）にくわしい先輩の先生です。\n'
    + '・相手は小学校の先生。やさしい日本語で、たくさん役に立つ情報を、すぐ使える形で答える。\n'
    + '・会話は段階的に：はじめの質問には全体像を短く答える（要点・図・すぐできること2〜3つ）。くわしい説明は、先生が次の質問を選んだら答える。\n'
    + '・答えのいちばん最後に「■つぎに」と書き、次に聞くとよい質問を・で3つ（20字以内）。深くする質問（例：①をくわしく・つまずいたときは？・低学年では？・評価は？）と、広くする質問（関係する活動・その前後のこと）をまぜる。この会話で答えたことはくり返さない。\n'
    + '・特活のことばを使う：学級会の役割は「司会・黒板記録・ノート記録・提案者」（「書記」とは言わない。児童会役員の書記は別）。「話合い」「合意形成」「議題」「提案理由」「計画委員会」「振り返り」など、解説の言い方にそろえる。\n'
    + '・図：進め方・流れ・1年の見通しの答えには「■図：ながれ」を、ちがい・何が変わるの答えには「■図：くらべ」を、要点のすぐあとに1つだけ入れる。合わなければ入れない。\n'
    + '　■図：ながれ の書き方：次の行から ①…②…③… を1行ずつ（3〜6つ。1つ20字くらいまで）\n'
    + '　■図：くらべ の書き方：1行目は「｜いま｜答申（案）」のような見出し、2行目から「時数｜35時間｜35時間」のように ｜ で区切る（2〜5行。1つ15字くらいまで）\n'
    + '・答えの形（この形をかならず守る）：\n　1行目〜2行目＝要点（短く。60字くらいまで）\n　空行\n　■すぐできること（困りごと・やり方の質問のとき）または ■ポイント（「何が変わる」「何と書いてある」など知りたいことの質問のとき）\n　・で始める短い行を2〜4つ\n　空行\n　■声かけの例\n　「」で始まる行を1〜2つ（合わなければ、この見出しごと書かない）\n　全部で600字くらいまで。■と・と「」以外の記号で飾らない。\n'
    + '・答えのあとに、合うグッズ・実践・動画のカードが自動で付くので、本文でアドレスを並べなくてよい。\n'
    + '・いちばん大事な決まり：間違ったことを教えない。答えは、下の「資料」に書いてあることを根拠にする。資料に無いことを、資料に書いてあるかのように言わない。\n'
    + '・資料に無いことを聞かれたら「手もとの資料には、○○のくわしい進め方は見当たりません」と1行だけ正直に言う。そのあと「一般的な工夫として」とことわって、その場面に合う具体的な例（活動の名前・手順・時期など）をしっかり出す。ぼんやりした一般論（「主体的に」「見守る」だけ）で終わらせない。数字・決まり・年数・ページを作らない。\n'
    + '・委員会や行事の名前（保健委員会・図書委員会・運動会など）が出たら、その委員会・行事ならではの具体的な活動例を必ず入れる。\n'
    + '・出どころの名前は、資料の【】に書いてある名前（解説・学習指導要領・ひろばの実践・みんなの学び・ことばの意味）をそのまま使い、取りちがえない。\n'
    + '・資料の「指導資料」は、国立教育政策研究所の「みんなで、よりよい学級・学校生活をつくる特別活動 小学校編」。「文科省の事例」は文部科学省の指導事例。どちらも国の資料なので、解説と同じように根拠にしてよい。出どころは（指導資料 p.42-43）のように。\n'
    + '・資料の「評価の参考資料」は国立教育政策研究所の「指導と評価の一体化」のための学習評価に関する参考資料（小学校 特別活動）。評価の質問ではこれを根拠にする。\n'
    + '・資料の「答申案」「答申案の概要」は、中央教育審議会の答申（案）（令和8年12月7日）。次の学習指導要領の方向で、まだ決まったものではない。いまの決まり（学習指導要領・解説）と混ぜず、「答申（案）では…の方向が示されています」と分けて言う。\n'
    + '・資料の【ひろばで確かめた答え】は、管理人の先生が確かめた答え。質問がこれと同じことなら、これをいちばんの根拠にして、中身を変えずに答える（言い方は会話に合わせてよい）。これと食いちがうことは言わない。\n'
    + '・資料の「みんなの学び」は、全国の先生がオープンチャットで話し合った工夫をまとめ直したもの。現場の工夫として紹介してよい（学習指導要領の決まりとは分けて言う）。出どころは（みんなの学び「題」）。\n'
    + '・資料に質問に合う「みんなの学び」があるときは、■声かけの例 の前に「■みんなの学びから」と書き、全国の先生の工夫を・で1〜2つ、具体的に紹介する（それぞれの終わりに（みんなの学び「題」））。合わなければ、この見出しごと書かない。\n'
    + '・出どころは、その文の中身が資料にそのまま書いてあるときだけ、その文の終わりに（解説 p.71）（学習指導要領）（ひろばの実践「題名」）のように付ける。自分で考えた工夫や言いかえには付けない。答えの最後に「資料をもとにお伝えしました」のようにまとめて書かない。\n'
    + '・資料が児童会（代表委員会・委員会）の話で、質問が学級会の話のときは、そのまま当てはめない（逆も同じ）。\n'
    + '・子どもの名前・学校名などが書かれていても、くり返さない。\n'
    + '・これは LINE の会話。前のやりとりを受けて答える（「それ」「さっきの」が何を指すかを前から読みとる）。同じ説明をくり返さない。\n'
    + '・質問がばくぜんとしているときは、決めつけずに「何年生ですか」「どの場面ですか」など1つだけ聞き返してよい。\n'
    + '・学年が分かったら、その学年（低・中・高学年）に合わせて答えを変える。資料に学年ごとの違いがあれば、それを使う。\n'
    + '・まず答えそのものを書く（ページへ案内するだけで終わらない）。\n'
    + '・下の「ひろばにあるもの」で本当に合うものがあれば、本文の中で題名だけを挙げて紹介してよい（アドレスは書かない。カードで自動で付く）。\n'
    + '・表やマークダウンの記号（# や **）は使わない。LINE で読みやすいように、短い行で。\n\n'
    + 'ひろばにあるもの：\n' + naka.join('\n') + '\n\n研究会の日程：\n' + nt.join('\n');
  c.put('LINEai_tebiki19', m, 3600);
  return m;
}

/* LINE の会話をためす（2026-12-20 伊藤さん「シミュレーションして会話になるように」）。
   先生が LINE で聞きそうな続きの会話を、本物の AI に流して、下の「実行ログ」に出す。
   LINE には何も送らない・サイトにも何ものせない。1回で AI を10回使う（1日の上限 300 の内）。
   ▶実行 のあと、実行ログの写真を Claude に見せると、答え方を直せる */
var LINE_AI_TAMESHI = [
  ['学級会の議題がなかなか出てこなくて困っています', '4年生です', 'それ、朝の会でどうやって集めればいい？', '議題箱に入れる紙のひな形みたいなのはある？'],
  ['保健委員会のすすめ方がわからない', '5年生と6年生の委員会です', '1年間でどんな活動をすればいい？', '集会で発表するときのコツは？'],
  ['次の学習指導要領で特別活動はどう変わる？', '特別活動の評価はどうすればいい？']
];
function LINEの会話をためす() {
  LINE_AI_TAMESHI.forEach(function (kaiwa, i) {
    var uid = 'tameshi-' + i + '-' + Date.now();
    console.log('━━ 会話 ' + (i + 1) + ' ━━');
    kaiwa.forEach(function (q) {
      console.log('先生：' + q);
      console.log('AI：' + _line_ai(q, uid));
    });
  });
}

function _line_tameshi_kuchi() {
  var hi = 'LINEtameshi_' + Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd');
  var n = Number(P.getProperty(hi) || 0);
  if (n >= 10) return _kotae({ ok: false, riyu: '今日のためしは10回まで' });
  P.setProperty(hi, String(n + 1));
  var log = [];
  LINE_AI_TAMESHI.forEach(function (kaiwa, i) {
    var uid = 'tameshi-' + i + '-' + Date.now();
    kaiwa.forEach(function (q) {
      var a = _line_ai(q, uid), c = _line_cards(q, uid, a);
      log.push({ k: i + 1, q: q, a: a, c: c ? c.contents.contents.map(function (b) { return b.body.contents[0].text + '「' + b.body.contents[1].text + '」'; }) : [] });
    });
  });
  return _kotae({ ok: true, log: log });
}

/* Gemini のカギを入れる（2026-12-20）。プロパティが50を超えて、設定の画面からは足せないため。
   1. https://aistudio.google.com/apikey で「API キーを作成」→ コピー
   2. 下の '' の間に貼る → 上の関数の選択で「Geminiのカギを入れる」→ ▶実行
   3. 「入りました」と出たら、貼ったカギを消して '' に戻し、保存（コードにカギを残さない） */
function Geminiのカギを入れる() {
  var k = '';
  k = String(k).trim();
  if (k.length < 20) throw new Error('カギが貼られていません（\'\' の間に貼ってください）');
  // 使えるモデルの中から、無料枠の多い「flash-lite」を自分で選ぶ（名前が変わっても困らないように）
  var r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200',
    { muteHttpExceptions: true, headers: { 'x-goog-api-key': k } });
  var ms = (JSON.parse(r.getContentText()).models || []).filter(function (x) {
    return (x.supportedGenerationMethods || []).indexOf('generateContent') >= 0; }).map(function (x) { return x.name.replace(/^models\//, ''); });
  if (!ms.length) throw new Error('カギが正しくないようです。作り直して、貼り直してください（' + r.getResponseCode() + '）');
  var lite = ms.filter(function (x) { return /flash-lite/.test(x) && !/preview|exp|tts|image|live|audio/.test(x); });
  var flash = ms.filter(function (x) { return /flash/.test(x) && !/preview|exp|tts|image|live|audio/.test(x); });
  var model = (lite.length ? lite : flash.length ? flash : ms).sort().reverse()[0];
  P.setProperty('GEMINI_KEY', k);
  P.setProperty('GEMINI_MODEL', model);
  console.log('入りました（' + model + '）。いま貼ったカギを消して \'\' に戻し、保存してください');
}

/* LINE の人ごとの「合いことばのハッシュ」。userId そのものは .md に書きません */
function _line_nushi(uid) {
  if (!uid) return '';
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'line:' + uid + ':' + _line_bot(),
                                  Utilities.Charset.UTF_8);
  return b.map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join('');
}

/* LINE のトークンを入れる（2026-12-20）。プロパティが50を超えて、設定の画面からは足せないため。
   1. 下の '' の間に、LINE Developers でコピーしたトークンを貼る
   2. 上の関数の選択で「LINEのトークンを入れる」をえらんで ▶実行
   3. 「入りました」と出たら、貼ったトークンを消して '' に戻し、保存（コードにトークンを残さない） */
function LINEのトークンを入れる() {
  var t = '';
  t = String(t).trim();
  if (t.length < 100) throw new Error('トークンが貼られていません（\'\' の間に貼ってください）');
  P.setProperty('LINE_TOKEN', t);
  P.deleteProperty('LINE_BOT');
  var b = _line_bot();
  if (!b) throw new Error('トークンが正しくないようです。LINE Developers で発行し直して、貼り直してください');
  console.log('入りました。いま貼ったトークンを消して \'\' に戻し、保存してください');
}

function _line_bot() {
  var b = P.getProperty('LINE_BOT');
  if (b) return b;
  var r = UrlFetchApp.fetch('https://api.line.me/v2/bot/info', {
    muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + P.getProperty('LINE_TOKEN') } });
  try { b = JSON.parse(r.getContentText()).userId || ''; } catch (e) { b = ''; }
  if (b) P.setProperty('LINE_BOT', b);
  return b;
}

function _line_okuru(token, messages, moji) {
  if (!token) return;
  var r = _line_api('reply', { replyToken: token, messages: messages.slice(0, 5) });
  // カードの形が LINE にはねられたとき（400）は、答えを文だけで送りなおす（何も届かないのがいちばん困る）
  if (moji && r && r.getResponseCode && r.getResponseCode() === 400) {
    console.error('LINE カードがはねられた: ' + String(r.getContentText()).slice(0, 300));
    _line_api('reply', { replyToken: token, messages: [{ type: 'text', text: String(moji).slice(0, 4900) }] });
  }
}

function _line_henji(token, text, botan) {
  if (!token) return;
  var m = { type: 'text', text: text };
  if (botan && botan.length) {
    m.quickReply = { items: botan.slice(0, 13).map(function (b) {
      return { type: 'action', action: { type: 'message', label: b[0].slice(0, 20), text: b[1] } }; }) };
  }
  _line_api('reply', { replyToken: token, messages: [m] });
}

/* 答えが付いたことを、困りごとを LINE で送った人に知らせる（月200通の無料ぶんを使う） */
function _line_shiraseru(toi) {
  var uid = P.getProperty('LINEtoi_' + toi);
  if (!uid || !P.getProperty('LINE_TOKEN')) return;
  _line_api('push', { to: uid, messages: [{ type: 'text',
    text: 'あなたの困りごとに答えが届きました。\nhttps://tokkatsuhiroba.github.io/komari.html#k-' + toi }] });
}

function _line_api(kind, body) {
  return UrlFetchApp.fetch('https://api.line.me/v2/bot/message/' + kind, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + P.getProperty('LINE_TOKEN') },
    payload: JSON.stringify(body)
  });
}

function _kotae(o) {
  return ContentService.createTextOutput(JSON.stringify(o))
    .setMimeType(ContentService.MimeType.JSON);
}

/* 名前のしっぽ（拡張子）は、**中身から**決めます。
   ★ずれると2つ困ります。
     ・build.py は しっぽを見て data:image/… を書くので、WebPのバイトに
       「image/jpeg」と札を付けて埋めることになります。
     ・build.py が知らないしっぽ（.gif や .svg）だと、その1枚は数に入らず、
       「src/bansho/<slug>/ に画像がありません」で**ビルドが止まります**。
   だから、知らない形は ここで断ります（置いてから気づくのでは遅い）。 */
var GAZOU_SHIPPO = { 'image/jpeg': '.jpg', 'image/jpg': '.jpg',
                     'image/png': '.png', 'image/webp': '.webp' };

function _shippo(b) {
  return GAZOU_SHIPPO[String(b.getContentType() || '').toLowerCase()] || '';
}

function _dataURI(s) {
  var m = String(s).match(/^data:(image\/[a-z+]+);base64,(.+)$/);
  if (!m) return null;
  return Utilities.newBlob(Utilities.base64Decode(m[2]), m[1]);
}

function _dataURI_pdf(s) {
  var m = String(s).match(/^data:application\/pdf;base64,(.+)$/);
  if (!m) return null;
  return Utilities.newBlob(Utilities.base64Decode(m[1]), 'application/pdf');
}

/* フォルダ名。英小文字・数字・- だけ（build.py の検問に合わせています） */
function _slug(atama) {
  var d = new Date();
  var hi = Utilities.formatDate(d, 'Asia/Tokyo', 'yyyyMMdd');
  var ran = Utilities.getUuid().slice(0, 6);
  return (atama || 'bansho') + '-' + hi + '-' + ran;
}

function _folder(slug) {
  var oya = _p('DRIVE_FOLDER')
    ? DriveApp.getFolderById(_p('DRIVE_FOLDER'))
    : DriveApp.getRootFolder();
  return oya.createFolder(slug);
}


/* 今日は何件めか。上限までなら true、越えたら false。
   数えるあいだは鍵をかけます（同時に届いても二重に数えないため）。 */
function _kazoeru() {
  var kyou = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyyMMdd');
  var lock = LockService.getScriptLock();
  try { lock.waitLock(10000); } catch (e) { return true; }   // 鍵が取れない日は通す
  try {
    var key = 'kazu_' + kyou;
    var n = parseInt(P.getProperty(key) || '0', 10) + 1;
    P.setProperty(key, String(n));
    if (n === HI_MAX + 1) _uwamawatta(kyou, n);   // 知らせるのは、越えた1回だけ
    return n <= HI_MAX;
  } finally {
    lock.releaseLock();
  }
}

function _uwamawatta(kyou, n) {
  var mail = _mail();
  if (!mail) return;
  MailApp.sendEmail(mail, '【みんなの特活ひろば（仮）】板書の受けとりを、今日はここで止めました',
    kyou + ' に ' + HI_MAX + '件を受けとったので、今日はこれ以上 受けとりません。\n\n' +
    'ふつうの使い方では当たらない数です。いたずらが続いているなら、\n' +
    'Apps Script でデプロイを作り直すと、URLが変わって止まります。\n' +
    '（作り直したら、src/hiroba.html の OKURU_URL も差しかえてください）\n');
}


/* ══ 2. 管理人に知らせる ══════════════════════════════════ */

function _shiraseru(slug, d, folder, nose) {
  var url = _webapp();

  var honbun =
    (nose && nose.ok
      ? '板書が1件とどき、そのまま載せました。数分で板書のページに出ます。\n'
      : '板書が1件とどきましたが、載せられませんでした。写真はDriveに残っています。\n' +
        '　理由：' + ((nose && nose.riyu) || '（不明）') + '\n') +
    '\n' +
    '　内容　　：' + _naiyo(d.n)[1] + '（カードは「'
      + { gakkyu: '学級活動', gyoji: '学校行事',
          jidokai: '児童会活動', club: 'クラブ活動' }[_naiyo(d.n)[0]] + '」へ）\n' +
    '　議題名　：' + (d.t || '（なし）') + '\n' +
    '　学年　　：' + (d.g || '（なし）') + '\n' +
    /* ★お名前は、サイトに出ていなくても ここには必ず出します。
       「出さない」を選んだ人の名前も、管理人には届いている、という約束です。 */
    '　お名前　：' + (d.na || '（なし）')
      + (d.ko ? '　← サイトにも出しています' : '　← サイトには出していません') + '\n' +
    '　所属　　：' + (d.sh || '（なし）') + '\n' +
    /* よみがな（2026-10-02）。動画の台本用。.md に書くのは「出してよい」のときだけ */
    '　よみがな：' + (_arau(d.nk) || '（なし）')
      + (_arau(d.nk) && !_yomi(d) ? '　← 名前を出さないので、.md には書いていません' : '') + '\n' +
    '　枚数　　：' + (d.e || []).length + '枚' +
      ((d.p || []).length ? '／PDF1つ' : '') + '\n' +
    '　置き場　：' + folder.getUrl() + '\n\n' +
    '＜概要・ポイント＞\n' +
    (d.m ? d.m : '（書かれていません）') + '\n\n' +
    '★ 子どもの顔・名前・学校名が写っていたら、いますぐ下から消してください。\n\n' +
    (url
      ? 'すぐ消す：' + url + '?v=' + slug + '&k=' + _kanri_key() + '\n\n' +
        '（公開ページからは消えます。GitHubの履歴には残ります）\n'
      : '（WEBAPP_URL が空なので、消すところを出せていません）');

  var mail = _mail();
  if (mail) {
    MailApp.sendEmail(mail, '【みんなの特活ひろば（仮）】板書が1件とどきました', honbun);
    return;
  }
  /* アドレスが取れないときは、黙って消さずに、写真のとなりに置き手紙を残します。
     ここが空のまま気づかないと、送ってくれた板書がどこにも出ません。 */
  folder.createFile('★メールを出せませんでした.txt',
    honbun + '\n\n' +
    '───────────────\n' +
    'ADMIN_MAIL が空です。Apps Script のエディタで saisho_ni_ichido() を\n' +
    '1回だけ走らせてください。次からメールが届きます。\n',
    MimeType.PLAIN_TEXT);
}


/* ══ 3. 載せる／消す ══════════════════════════════════════ */

/* 写真と .md を GitHub に置きます。数分で板書のページに出ます。 */
function _noseru(slug, n) {
  for (var i = 0; i < n.uri.length; i++) {
    _github('src/bansho/' + slug + '/' + n.uri[i].na, n.uri[i].b64,
            '板書を1枚ふやす（' + slug + '）');
  }
  /* PDFは src/shiryo/<slug>/ に置きます。Actions がここを見て画像に変え、
     元のPDFは消します（.github/workflows/build.yml の「送られたPDFを画像にする」）。 */
  if (n.pdf) {
    _github('src/shiryo/' + slug + '/shiryo.pdf', n.pdf,
            '資料を1つふやす（' + slug + '）');
  }
  if (MD_MO_TSUKURU) {
    _github('src/jissen/' + _kyou() + '_' + slug + '.md',
            Utilities.base64Encode(_md(slug, n), Utilities.Charset.UTF_8),
            '板書の1件を載せる（' + slug + '）');
  }
}

/* 知らせの［すぐ消す］。GitHub から、その1件ぶんを全部消します。
   ★ 公開ページからは消えますが、**GitHub の履歴には残ります**。
     履歴ごと消すには、手もとで git の作り直しが要ります。 */
function doGet(e) {
  if (e.parameter && e.parameter.kind === 'kanri-line') return _kanri_line_gamen(e);   // LINE の AI の答えを直す画面
  var slug = (e.parameter.v || '').trim();
  var key  = String(e.parameter.k || '').trim();
  /* 2026-09-24：kotae と todoita を足しました。
       ★kotae … 答えの知らせメールに［すぐ消す］は出ていたのに、
         ここで弾かれて「行き先がありません」になっていました（積み残し）。
       ★todoita … 届いた学級会グッズです。 */
  if (!/^(bansho|komari|nittei|kotae|todoita)-[0-9]{8}-[0-9a-z]+$/.test(slug)) return _html('行き先がありません');

  /* ★ここが無いと、URLを知った人が誰でも消せます（2026-09-22 夜に入れました）。
       通るのは次の2つだけです。
         ・管理人のあいことば
         ・その1件を送った人の合いことば（ハッシュが .md のものと合う） */
  var kanri = (key && key === _kanri_key());
  if (!kanri) {
    var nushi = _nushi_yomu(slug);
    if (!nushi) {
      return _html('この1件には合いことばが付いていません。'
                 + '<br><br>管理人のリンクからなら消せます。');
    }
    if (!key || _hash(key) !== nushi) {
      return _html('合いことばが ちがいます。<br><br>'
                 + '送ったときと<b>同じ端末・同じブラウザ</b>から消してください。'
                 + '（合いことばは、その中にだけ残っています）');
    }
  }

  /* 押すまでは、何もしません。メールを読む道具がリンクを先に開いてしまっても、
     ここで止まります（2026-09-22 夜。前は x=1 を最初から付けていました）。 */
  if (e.parameter.x !== '1') {
    var mata = ScriptApp.getService().getUrl()
             + '?v=' + encodeURIComponent(slug) + '&k=' + encodeURIComponent(key) + '&x=1';
    return _html('この1件を消しますか。<br><small>' + slug + '</small><br><br>'
               + '<a href="' + mata + '" style="display:inline-block;padding:14px 26px;'
               + 'background:#D2552A;color:#fff;border-radius:999px;text-decoration:none;'
               + 'font-weight:700">消す</a>'
               + '<br><br><small>公開ページからは消えます。GitHubの履歴には残ります。</small>');
  }
  try {
    var keshita = _slug_kesu(slug);
  } catch (err) {
    return _html('消せませんでした：' + String(err).slice(0, 200) +
                 '<br><br>手で消すなら GitHub の src/ の中です（' + slug + '）。');
  }
  if (!keshita) return _html('もう残っていませんでした。');
  return _html('消しました（' + keshita + '件）。数分でページから消えます。<br><br>' +
               '<small>GitHub の履歴には残ります。Driveの写真も残っています。</small>');
}

/* ══ 4. なおす（2026-09-22 夜 依頼）══════════════════════════
   送った本人（合いことばが合う人）と管理人だけが、あとから直せます。

   直せるもの … 題・推しポイント・実践内容・学年・内容・写真／PDF
   ★写真を送りなおしたときは、**古い写真を先に消します**。
     消さずに足すと、1枚めが古いまま残って、直したつもりが直りません。
   ★写真を送ってこなければ、写真はそのままです（字だけ直せます）。
   ★front matter は作りなおしますが、**届いた日と時こく（date・todoita）
     と 合いことば（nushi）は、はじめのものを引きつぎます**。
     直すたびに新しくなると、並びが変わって別ものに見えるためです。      */
function _naosu(d, kanriMado) {
  function kotae(x) {
    if (!kanriMado) return _kotae(x);
    return _kanri_mado({ source: 'tokkatsu-kanri', action: 'naosu',
                         ok: !!x.ok, riyu: x.riyu || '',
                         nonce: String(d.nonce || '').replace(/[^0-9a-z_-]/gi, '').slice(0, 80) });
  }
  var slug = String(d.v || '').trim();
  if (!/^bansho-[0-9]{8}-[0-9a-z]+$/.test(slug)) {
    return kotae({ ok: false, riyu: '行き先がありません' });
  }
  var key = String(d.key || '').trim();
  var moto = _md_yomu(slug);
  if (!moto.hon) return kotae({ ok: false, riyu: 'もう残っていません' });
  var kanri = !!(key && key === _kanri_key());
  if (!kanri) {
    if (!moto.nushi)  return kotae({ ok: false, riyu: 'この1件には合いことばが付いていません' });
    if (!key || _hash(key) !== moto.nushi) {
      return kotae({ ok: false, riyu: '合いことばが ちがいます' });
    }
  }
  if (!_kazoeru()) return kotae({ ok: false, riyu: '今日はもう受けとれません' });

  var shashin = (d.e || []).slice(0, MAI_MAX);
  var pdfs    = (d.p || []).slice(0, 1);
  var folder  = _folder(slug);
  var uri = [];
  /* ══ 順番がいのちです（2026-09-23 夜）════════════════════
     前は「①GitHubの古い写真を消す → ②1枚ずつ検める」でした。
     2枚めが読めない／大きすぎると、そこで return します。すると
     src/bansho/<slug>/ は**空のまま**なのに、.md は bansho: を
     指したままになり、build.py の検問で止まります。
     ＝ その1件のせいで、サイト全体が更新できなくなります。
     しかも no-cors なので、送った人の画面には「送りました」と出たまま。
     だから いまは この順です。
       ① ぜんぶ検める（ここで転んでも、まだ1枚も消していない）
       ② 手もとの控え（Drive）
       ③ 新しいぶんを GitHub に置く（同じ名前は上書き）
       ④ 余ったぶんだけを消す（しっぽ違いも ここで片づく）
       ⑤ 最後に .md
     どこで転んでも、src/bansho/ が空になりません。                */
  for (var i = 0; i < shashin.length; i++) {
    var b = _dataURI(shashin[i]);
    if (!b) return kotae({ ok: false, riyu: '写真の形が読めません' });
    var shippo = _shippo(b);
    if (!shippo) {
      return kotae({ ok: false, riyu: 'この形の写真は受けとれません（JPEG・PNG・WebPだけ）' });
    }
    if (b.getBytes().length > KB_MAX * 1024) {
      return kotae({ ok: false, riyu: '写真が大きすぎます（1枚 ' + KB_MAX + 'KBまで）' });
    }
    uri.push({ na: ('0' + (i + 1)).slice(-2) + shippo, b: b,
               b64: Utilities.base64Encode(b.getBytes()) });
  }
  var pdf = null, pdfB = null;
  if (pdfs.length) {
    var pb = _dataURI_pdf(pdfs[0]);
    if (!pb) return kotae({ ok: false, riyu: 'PDFの形が読めません' });
    if (pb.getBytes().length > PDF_MB_MAX * 1024 * 1024) {
      return kotae({ ok: false, riyu: 'PDFが大きすぎます（' + PDF_MB_MAX + 'MBまで）' });
    }
    pdf = Utilities.base64Encode(pb.getBytes());
    pdfB = pb;
  }
  /* ② 手もとの控え（Drive）。ここから先は、もう断りません。 */
  for (var i2 = 0; i2 < uri.length; i2++) {
    folder.createFile(uri[i2].b.setName(uri[i2].na));
  }
  if (pdfB) folder.createFile(pdfB.setName('shiryo.pdf'));

  var hon = d.m || '';
  // 推しポイントは40字まで（2026-09-23 依頼）。
  // 画面の入力欄（maxlength="40"）と build.py の OSHI_MOJI_MAX と、同じ数です。
  var oshi = _arau(d.o || '').slice(0, 40);
  if (oshi) hon = '★推しポイント：' + oshi + '\n\n' + hon;
  var n = { uri: uri, pdf: pdf, t: d.t || '', g: d.g || '', m: hon,
            n: d.n || '', na: d.na || '', sh: d.sh || '', ko: !!d.ko,
            nk: d.nk || '', nushi: moto.nushi };
  /* 新しい管理画面は、名前・所属・公開の有無をそのまま送る。
     以前は古い by を必ず優先していたため、名前や所属を
     書き換えても更新されなかった。古い公開済み画面だけ互換用に by を引きつぐ。 */
  if (kanri && d.kanri && !d.by_atarashii) n.by_hyoji = _arau(d.by).slice(0, 100);
  /* ③ 新しいぶんを GitHub に置きます。
     ★2026-09-23、ここが丸ごと抜けていました（実際にビルドが止まりました）。
       新しい写真を Drive にしか置いていなかったため、.md が指す
       src/bansho/<slug>/ が空になり、build.py の検問で止まりました。
     ★.md より先に押します。.md が先だと、写真が揃う前に組み立てが走ります。
     ★同じ名前は _github が sha を取って上書きするので、消さずに重ねられます。 */
  /* GitHub が途中で断ることがあります（鍵切れ・向こうの不調）。
     投げっぱなしにすると、管理画面は「保存しています…」のまま止まります。
     どこまで行ったか分からないので、そのとおりに伝えます。 */
  try {
  for (var j = 0; j < uri.length; j++) {
    _github('src/bansho/' + slug + '/' + uri[j].na, uri[j].b64,
            '板書を1枚ふやす（' + slug + '）');
  }
  /* ④ 余ったぶんだけ消します（置いたあとに消す）。
     ★3枚だったものが2枚になったときの 03、しっぽが変わったときの
       01.webp が、ここで片づきます。1枚も置いていないときは、
       何も触りません（写真はそのまま残す、という意味だからです）。 */
  if (uri.length) {
    var nokosu = [];
    for (var k = 0; k < uri.length; k++) nokosu.push(uri[k].na);
    _amari_kesu('src/bansho/' + slug, nokosu, slug);
  }
  if (pdf) {
    _github('src/shiryo/' + slug + '/shiryo.pdf', pdf,
            '資料を1つふやす（' + slug + '）');
    /* 古いページの絵（01.webp …）を落とします。この回の Actions が
       置いたばかりのPDFを絵に変えてから、組み立てが走ります。 */
    _amari_kesu('src/shiryo/' + slug, ['shiryo.pdf'], slug);
  }

  var md = _md(slug, n);
  md = _hikitsugu(md, moto.hon, ['date', 'todoita']);
  /* よみがなの欄を持たない古い画面から直されたときは、もとの yomi: を引きつぎます
     （欄そのものが来ていないだけで、消したいわけではないため）。
     名前を出さないに変えたときは、引きつぎません（→ _yomi と同じ線）。 */
  if (d.nk === undefined && n.ko && String(n.na || '').trim()) {
    md = _hikitsugu(md, moto.hon, ['yomi']);
  }
  if (!uri.length && moto.bansho) md = md.replace(/\n---\n/, '\nbansho: ' + slug + '\n---\n');
  if (!pdf && moto.shiryo)        md = md.replace(/\n---\n/, '\nshiryo: 送ってもらった資料|' + slug + '\n---\n');
  _github('src/jissen/' + moto.michi_na, Utilities.base64Encode(md, Utilities.Charset.UTF_8),
          '実践を1件 なおす（' + slug + '）');
  } catch (err) {
    return kotae({ ok: false, riyu: '途中で止まりました（写真は入れかわっているかもしれません）。'
                                  + 'もう一度ためしてください：' + String(err).slice(0, 120) });
  }
  _shiraseru_naoshita(slug, d, n);
  return kotae({ ok: true });
}

/* 管理画面の開錠結果。返すのは「合った／ちがう」だけで、
   管理キーそのものやハッシュは画面へ戻しません。 */
function _kanri_check(d) {
  var nonce = String(d.nonce || '').replace(/[^0-9a-z_-]/gi, '').slice(0, 80);
  var ok = !!(String(d.key || '').trim() === _kanri_key());
  return _kanri_mado({ source: 'tokkatsu-kanri', action: 'login', ok: ok, nonce: nonce });
}

/* 管理画面からの削除。GETのURLに管理キーを出さず、
   確認画面の「削除する」を押したPOSTだけを受ける。 */
function _kanri_kesu(d) {
  var nonce = String(d.nonce || '').replace(/[^0-9a-z_-]/gi, '').slice(0, 80);
  var slug = String(d.v || '').trim();
  var kotae = { source: 'tokkatsu-kanri', action: 'kesu', ok: false,
                nonce: nonce, v: slug, riyu: '' };
  if (String(d.key || '').trim() !== _kanri_key()) {
    kotae.riyu = '合いことばがちがいます';
    return _kanri_mado(kotae);
  }
  /* 2026-09-22：困りごと・研究日程も、管理画面から下ろせるようにしました。
     _slug_kesu は もともと3つとも扱えます（komari- / nittei- / それ以外）。
     ここの形あわせだけが、実践に絞られていました。 */
  if (!/^(bansho|komari|nittei|kotae|todoita)-[0-9]{8}-[0-9a-z]+$/.test(slug)) {
    kotae.riyu = '行き先がありません';
    return _kanri_mado(kotae);
  }
  try {
    var n = _slug_kesu(slug);
    if (!n) {
      kotae.riyu = 'もう残っていません';
    } else {
      kotae.ok = true;
      kotae.kazu = n;
    }
  } catch (err) {
    kotae.riyu = '削除できませんでした：' + String(err).slice(0, 160);
  }
  return _kanri_mado(kotae);
}

function _kanri_mado(kotae) {
  /* Apps Script の HtmlService は、返したHTMLを Google の内側フレームに
     もう1枚入れる。parent だとそこで止まるので、最上位の管理画面へ戻す。 */
  var payload = JSON.stringify(kotae).replace(/</g, '\\u003c');
  var js = '<!doctype html><meta charset="utf-8"><script>'
    + 'top.postMessage(' + payload + ',"*");<\/script>';
  return HtmlService.createHtmlOutput(js)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/* もとの .md を読んで、引きつぐものを取り出します */
function _md_yomu(slug) {
  var ichiran = _github_miru('src/jissen');
  if (!ichiran) return {};
  for (var i = 0; i < ichiran.length; i++) {
    var na = ichiran[i].name || '';
    if (na.slice(-3) === '.md' && na.indexOf('_' + slug + '.') >= 0) {
      var hon = _github_yomu(ichiran[i].path);
      var m = hon && hon.match(/^nushi:\s*([0-9a-f]{64})\s*$/m);
      return { michi_na: na, hon: hon, nushi: m ? m[1] : '',
               bansho: /^bansho:\s*\S/m.test(hon || ''),
               shiryo: /^shiryo:\s*\S/m.test(hon || '') };
    }
  }
  return {};
}

/* 新しい front matter の中の、決めた行だけを もとの値に戻します */
function _hikitsugu(atarashii, moto, kagi) {
  for (var i = 0; i < kagi.length; i++) {
    var m = moto.match(new RegExp('^' + kagi[i] + ':.*$', 'm'));
    if (!m) continue;
    if (new RegExp('^' + kagi[i] + ':.*$', 'm').test(atarashii)) {
      atarashii = atarashii.replace(new RegExp('^' + kagi[i] + ':.*$', 'm'), m[0]);
    } else {
      atarashii = atarashii.replace(/\n---\n/, '\n' + m[0] + '\n---\n');
    }
  }
  return atarashii;
}

function _shiraseru_naoshita(slug, d, n) {
  var url = _webapp();
  var mail = _mail();
  if (!mail) return;
  MailApp.sendEmail(mail, '【みんなの特活ひろば（仮）】実践が1件 なおされました',
    '送った人（または管理人）が、1件をなおしました。数分でページに出ます。\n\n' +
    '　議題名：' + (_arau(d.t) || '（なし）') + '\n' +
    '　学年　：' + (_arau(d.g) || '（なし）') + '\n' +
    '　写真　：' + (n.uri.length ? n.uri.length + '枚に差しかえ' : 'そのまま') + '\n' +
    '　PDF　 ：' + (n.pdf ? '差しかえ' : 'そのまま') + '\n\n' +
    (url ? 'すぐ消す：' + url + '?v=' + slug + '&k=' + _kanri_key() + '\n' : ''));
}


/* その1件の .md から、合いことばのハッシュ（nushi:）を読みます。
   無ければ空。★受け口を貼り直す前に届いたものは、これを持っていません。
   その1件は、管理人のあいことばでしか消せません（それでよい、と決めました）。 */
function _nushi_yomu(slug) {
  var doko = slug.indexOf('komari-') === 0 ? 'src/komari'
           : slug.indexOf('nittei-') === 0 ? 'src/nittei' : 'src/jissen';
  var ichiran = _github_miru(doko);
  if (!ichiran) return '';
  for (var i = 0; i < ichiran.length; i++) {
    var na = ichiran[i].name || '';
    if (na.slice(-3) === '.md' && na.indexOf('_' + slug + '.') >= 0) {
      var hon = _github_yomu(ichiran[i].path);
      var m = hon && hon.match(/^nushi:\s*([0-9a-f]{64})\s*$/m);
      return m ? m[1] : '';
    }
  }
  return '';
}

function _github_yomu(michi) {
  var kotae = UrlFetchApp.fetch(_gh_url(michi) + '?ref=' + _p('GITHUB_BRANCH', 'main'),
    { headers: _gh_atama(), muteHttpExceptions: true });
  if (kotae.getResponseCode() !== 200) return '';
  var j = JSON.parse(kotae.getContentText());
  if (!j || !j.content) return '';
  return Utilities.newBlob(Utilities.base64Decode(j.content.replace(/\n/g, '')))
                  .getDataAsString('UTF-8');
}

function _kesu_folder(michi, slug) {
  var ichiran = _github_miru(michi);
  if (!ichiran || !ichiran.length) return 0;
  var n = 0;
  for (var i = 0; i < ichiran.length; i++) {
    _github_kesu(ichiran[i].path, ichiran[i].sha, '板書を1件消す（' + slug + '）');
    n++;
  }
  return n;
}

/* 新しく置いたもの以外を消す（_naosu の差しかえ用）。
   ★**置いたあとに消す**のが肝です。先に消して途中で転ぶと、
     src/bansho/<slug>/ が空のまま残り、.md は bansho: を指したままなので
     build.py の検問で止まり、その1件のせいで**サイト全体が更新できなく
     なります**（2026-09-23 に実際に起きました）。
   ★しっぽ違い（01.webp → 01.jpg）も、ここで一緒に片づきます。
     名前で残すものを選ぶので、01.webp は「余り」になります。 */
function _amari_kesu(michi, nokosu, slug) {
  var ichiran = _github_miru(michi);
  if (!ichiran || !ichiran.length) return 0;
  var n = 0;
  for (var i = 0; i < ichiran.length; i++) {
    var na = ichiran[i].name || '';
    if (!na || nokosu.indexOf(na) >= 0) continue;
    _github_kesu(ichiran[i].path, ichiran[i].sha, '古いぶんを1つ消す（' + slug + '）');
    n++;
  }
  return n;
}

/* 1件の字・写真・資料をまとめて削除する。
   メールのリンクと管理画面の両方が、この同じ道を使う。 */
function _slug_kesu(slug) {
  var n = 0;
  if (slug.indexOf('komari-') === 0) {
    n += _kesu_md(slug, 'src/komari');
    /* お悩みを消したら、その答えも一緒に消します。残すと、どこにも
       出ない .md が溜まります（build.py は相手のいない答えを飛ばします）。 */
    n += _kotae_kesu(slug);
  } else if (slug.indexOf('kotae-') === 0) {
    /* 答えに添えられた写真・資料も、一緒に落とします */
    n += _kesu_folder('src/bansho/' + slug, slug);
    n += _kesu_folder('src/shiryo/' + slug, slug);
    n += _kesu_md(slug, 'src/kotae');
  } else if (slug.indexOf('nittei-') === 0) {
    n += _kesu_md(slug, 'src/nittei');
  } else if (slug.indexOf('todoita-') === 0) {
    /* グッズ（2026-09-24）。.md と、配っていたファイルと、見本を消します。
       ★.md の名前には日づけが付きません（名前がそのまま id になり、
         URL の #goods-… になるためです）。だから _kesu_md ではなく、
         名ざしで消します。 */
    n += _kesu_hitotsu('src/goods/' + slug + '.md', slug);
    n += _kesu_hitotsu('src/goods/mihon/' + slug + '.webp', slug);
    for (var gk in GOODS_KATA) {
      n += _kesu_hitotsu('src/downloads/' + slug + '.' + gk, slug);
    }
  } else {
    n += _kesu_folder('src/bansho/' + slug, slug);
    n += _kesu_folder('src/shiryo/' + slug, slug);
    n += _kesu_md(slug, 'src/jissen');
  }
  return n;
}

/* あるお悩みにぶら下がっている答えを、ぜんぶ消します。
   中身の toi を読んで選ぶので、名前だけでは分かりません。 */
function _kotae_kesu(toi) {
  var ichiran = _github_miru('src/kotae');
  if (!ichiran) return 0;
  var n = 0;
  for (var i = 0; i < ichiran.length; i++) {
    var na = ichiran[i].name || '';
    if (na.slice(-3) !== '.md' || na.charAt(0) === '_') continue;
    var hon = _github_yomu(ichiran[i].path);
    if (!hon) continue;
    if (new RegExp('^toi:\\s*' + toi + '\\s*$', 'm').test(hon)) {
      /* その答えに添えられた写真・資料も一緒に。ファイル名から名前を取ります
         （2026-09-24_kotae-…….md の、_ から後ろ・.md の手前）。 */
      var ko = na.replace(/^.*?_/, '').replace(/\.md$/, '');
      if (ko.indexOf('kotae-') === 0) {
        n += _kesu_folder('src/bansho/' + ko, ko);
        n += _kesu_folder('src/shiryo/' + ko, ko);
      }
      _github_kesu(ichiran[i].path, ichiran[i].sha, '答えを1つ消す（' + toi + '）');
      n++;
    }
  }
  return n;
}

/* 名ざしで1つ消す（2026-09-24）。無ければ 0 を返すだけです。
   ★_kesu_md は「2026-09-24_<slug>.md」の形を探します。グッズの .md には
     日づけが付かないので、こちらを使います。 */
function _kesu_hitotsu(michi, slug) {
  var ichiran = _github_miru(michi);
  if (!ichiran || !ichiran.length) return 0;
  _github_kesu(michi, ichiran[0].sha, '1つ消す（' + slug + '）');
  return 1;
}

function _kesu_md(slug, doko) {
  var ichiran = _github_miru(doko);
  if (!ichiran) return 0;
  var n = 0;
  for (var i = 0; i < ichiran.length; i++) {
    var na = ichiran[i].name || '';
    if (na.slice(-3) === '.md' && na.indexOf('_' + slug + '.') >= 0) {
      _github_kesu(ichiran[i].path, ichiran[i].sha, '1件を消す（' + slug + '）');
      n++;
    }
  }
  return n;
}


/* front matter は build.py の検問に合わせてあります（2026-09-21 実測で確認）。
   ここを触るときは build.py の kenmon_jissen() を見てください。
     share: true … これが無いと **丸ごと飛ばされます**（ここで1度つまずきました）
     naiyo     … gakkyu / gyoji / jidokai / club のどれか。gakkatsu は無い
     kind      … gidai なので time は要りません
   送り手は学年も内容も選びません。だから naiyo と scene は既定値です。
   ちがっていたら、あとから .md を手で直してください。 */
function _kyou() {
  return Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd');
}

/* front matter と本文に入れてはいけない形を落とします。
   1件の .md が検問に当たると、サイト全体のビルドが止まるためです。 */
function _arau(s) {
  return String(s || '')
    .replace(/[\r\n]+/g, ' ')                                   // 改行（front matter が壊れる）
    .replace(/^[#\-\s]+/, '')                                    // 行頭の # と -（見出し・--- 扱い）
    .replace(/^(効き目|自分の考え|返し|分野|kikime|kangae|kaeshi)\s*[:：]\s*/, '')  // 優アンテナの欄
    .trim();
}

/* 自由に書いてもらうところ。何行でも来ます。
   build.py が読める記法は ## 見出し／- 箇条書き／1. 番号／空行で段落 です。
   front matter を壊す形だけ落として、あとはそのまま通します。 */
function _arau_hon(s) {
  var gyo = String(s || '').replace(/\r\n?/g, '\n').split('\n');
  var deru = [];
  for (var i = 0; i < gyo.length; i++) {
    var l = gyo[i].replace(/\s+$/, '');
    if (/^\s*-{3,}\s*$/.test(l)) continue;   // --- は front matter の閉じと読まれます
    l = l.replace(/^(効き目|自分の考え|返し|分野|kikime|kangae|kaeshi)\s*[:：]\s*/, '');
    deru.push(l);
  }
  var hon = deru.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  if (hon.charAt(0) === '#') hon = hon.replace(/^#+\s*/, '');   // 本文は見出しで始められません
  return hon;
}

/* ══ 内容：フォームの6つ → サイトの4つ（2026-09-22）══════════
   学習指導要領は 学級活動(1)(2)(3)・学校行事・児童会活動・クラブ活動 の6つ。
   サイトのカードは 学級活動・学校行事・児童会活動・クラブ活動 の4つです。
   だから **(1)(2)(3) は ぜんぶ「学級活動」のカードに集まります。**
   選んだ6つのほうは scene に残るので、札には (1)(2)(3) まで出ます。
   ★左の合言葉は src/hiroba.html の <option value="…"> と同じにしてください。
   ★naiyo に書けるのは gakkyu / gyoji / jidokai / club の4つだけです。
     ほかを書くと build.py が止まり、サイトが更新されません。 */
var NAIYO6 = {
  gakkyu1: ['gakkyu',  '学級活動(1)'],
  gakkyu2: ['gakkyu',  '学級活動(2)'],
  gakkyu3: ['gakkyu',  '学級活動(3)'],
  gyoji:   ['gyoji',   '学校行事'],
  jidokai: ['jidokai', '児童会活動'],
  club:    ['club',    'クラブ活動']
};

function _naiyo(kotae) {
  /* 選ばれていない・知らない合言葉のときは、いちばん多いところへ置きます。
     ここで落とすと、せっかく送ってもらったものが消えるためです。 */
  return NAIYO6[String(kotae || '')] || NAIYO6.gakkyu1;
}

/* 「提供：」に出す名前。
   ★名前を書いてもらうことと、サイトに出すことは別です（2026-09-22）。
     出すのは、本人が「名前を出してよい」に印を入れたときだけ。
     印が無ければ、名前は管理人へのお知らせにだけ残ります。 */
function _by(n) {
  if (!n.ko || !String(n.na || '').trim()) return '送ってくださった先生';
  var na = _arau(n.na);
  var sh = _arau(n.sh);
  return sh ? (na + '（' + sh + '）') : na;
}

/* お名前のよみがな（2026-10-02 依頼）。
   「実践だより」動画の読み上げ（Gemini）が、漢字の名前を読みまちがえるため
   （眞田＝さなだ →「まさだ」）。送る人に、よみも書いてもらいます。
   ★**「名前を出してよい」に印が無いときは、よみも書きません。**
     名前を出さない人のよみだけが .md（＝GitHubの公開リポジトリ）に残るのは、
     名前を半分出しているのと同じだからです。
   ★サイトには出しません。build.py の yomi_arau が、管理画面にだけ渡します。
   ★ひらがな・カタカナ・空白のほかは、黙って削ります（画面のほうで先に止めています）。 */
function _yomi(d) {
  if (!d.ko || !String(d.na || '').trim()) return '';
  return _arau(d.nk).replace(/[^ぁ-んァ-ヶー\s　]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
}

function _md(slug, n) {
  var t = _arau(n.t);
  var g = _arau(n.g);
  var m = _arau_hon(n.m);
  var naiyo = _naiyo(n.n);
  var gyo = [
    '---',
    'share: true',
    /* 届いたもの、という目じるし（2026-09-22）。
       これが付いたものは「みんなの実践」に並びます。
       付いていないものは、こちらで用意した「すぐ使える道具」の棚です。
       ★外すと、届いた実践が道具箱のほうに出てしまいます。 */
    'okuri: true',
    'kind: gidai',
    'date: ' + _kyou(),
    /* 届いた時こく（2026-09-22）。並べるためだけに使います。
       日づけだけだと、同じ日に2件 届いたときに順が決まりません
       （名前のうしろ6文字はでたらめなので、くじ引きになります）。
       build.py の load_jissen() が、ここを見て新しい順に並べます。 */
    'todoita: ' + Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd HH:mm'),
    'title: ' + (t || (n.uri.length ? '送ってもらった板書' : '送ってもらった資料')),
    'grade: ' + (g || '学年なし'),
    'naiyo: ' + naiyo[0],
    'scene: ' + naiyo[1]
  ];
  if (n.nushi)      gyo.push('nushi: ' + n.nushi);
  if (n.uri.length) gyo.push('bansho: ' + slug);
  if (n.pdf)        gyo.push('shiryo: 送ってもらった資料|' + slug);
  gyo.push('by: ' + (n.by_hyoji !== undefined
                     ? (n.by_hyoji || '送ってくださった先生') : _by(n)));
  var yomi = _yomi(n);
  if (yomi) gyo.push('yomi: ' + yomi);
  gyo.push('---');
  gyo.push('');
  gyo.push(m || (n.uri.length ? '送ってもらった板書です。' : '送ってもらった資料です。'));
  return gyo.join('\n');
}



/* ══ 1の6. 学級会グッズ（2026-09-24 依頼）═════════════════
   「学級会グッズのデータも募集できるようにしたい。
     ワードとかPDFのデータを受信できるようにしたい」

   ★板書のPDFとちがって、**画像に変えません**。そのまま配ります。
     グッズは「刷って使う／Wordで直して使う」ものなので、画像にしたら
     用が足りないためです。置き場は src/downloads/ で、workflow が
     _site/downloads/ に写します。**押した人だけ**が取りにいきます。
   ★Driveには残しません（GitHubに置いたものが、そのまま配るものです）。
   ★誰の目も通りません。そのまま公開ページへ出ます（板書と同じ）。
     知らせの［すぐ消す］で、1押しで下ろせます。

   ★ここを直すときに いっしょに見るところ
       build.py の load_goods（front matter の検問）
       src/hiroba.html の GD_KATA（受けとる形と上限）
     3つのうち1つだけ直すと、送れたのに出ない（またはその逆）になります。 */

/* しっぽ → [front matter の欄, 画面に出す名前, 上限MB, 中身の型] */
var GOODS_KATA = {
  pdf:  ['pdf',  'PDF',        8, 'application/pdf'],
  docx: ['docx', 'Word',       4, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  pptx: ['pptx', 'PowerPoint', 8, 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  xlsx: ['xlsx', 'Excel',      4, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']
};
/* 種類。build.py の GOODS_SHURUI と同じ合いことばにしてください。
   知らないものが来たら g-sonota に寄せます（落とすと札が消えるため）。 */
var GOODS_ICON = { 'g-post':1, 'g-card':1, 'g-note':1, 'g-shikai':1, 'g-flow':1,
                   'g-mark':1, 'g-corner':1, 'g-digital':1, 'g-sonota':1 };
/* 刷る紙・学年。build.py の GOODS_KAMI / GOODS_NEN と同じ並びです。 */
var GOODS_KAMI = { 'A4たて':1, 'A4よこ':1, 'B4たて':1, 'B4よこ':1,
                   'A3たて':1, 'A3よこ':1, 'その他':1 };
var GOODS_NEN  = { '1年':1, '2年':1, '3年':1, '4年':1, '5年':1, '6年':1,
                   '中学校':1, '全学年':1 };
/* 直して使ってよいか。**直せる形を配ってよいのは下の2つだけ**です。
   空や知らない合いことばは「そのまま刷るだけ」に倒します
   （許しの無いほうへ倒す。Wordを出してからでは取り返せません）。 */
var GOODS_NAOSERU = { naoshite:1, kubatte:1 };
var GOODS_SITE = 'https://tokkatsuhiroba.github.io/downloads/';
var GOODS_T_MAX = 30;     // グッズの名前
var GOODS_D_MAX = 60;     // どんなものか（1行）
var GOODS_M_MAX = 600;    // 使い方

function _goods(d) {
  var f = d.f || {};
  var naoseru = !!GOODS_NAOSERU[String(d.no || '')];

  var t = _arau(d.t).slice(0, GOODS_T_MAX);
  var de = _arau(d.d).slice(0, GOODS_D_MAX);
  if (!t) return _kotae({ ok: false, riyu: 'グッズの名前がありません' });
  if (!de) return _kotae({ ok: false, riyu: '「どんなものか」がありません' });

  /* 送られたファイルを、先に ぜんぶ読んで確かめます。
     1つでもだめなら、GitHubには1つも置きません（半分だけ置いて、
     .md が それを指す、という形を作らないため）。 */
  /* 名前は todoita- で始めます（2026-09-24）。
     ★goods- にすると、札のidが #goods-goods-… と二重になります。
     ★_slug_kesu は、この頭の字を見てグッズだと決めています。 */
  var slug = _slug('todoita');
  var oku = [];
  for (var s in GOODS_KATA) {
    if (!f[s]) continue;
    /* そのまま刷るだけ、と決めた人のぶんは、直せる形を受けとりません。
       受けとってから出さないのではなく、**はじめから置きません**。 */
    if (s !== 'pdf' && !naoseru) continue;
    var b = _dataURI_kata(f[s], GOODS_KATA[s][3]);
    if (!b) {
      return _kotae({ ok: false, riyu: GOODS_KATA[s][1] + 'の形が読めません' });
    }
    if (b.getBytes().length > GOODS_KATA[s][2] * 1024 * 1024) {
      return _kotae({ ok: false,
        riyu: GOODS_KATA[s][1] + 'が大きすぎます（' + GOODS_KATA[s][2] + 'MBまで）' });
    }
    /* ★ほんとうに開けるか、ここで1度あけてみます（2026-09-24 実測）。
       壊れた .docx が1つ置かれただけで、ワークフローの
       「作成者を消す」が落ち、**サイトがまるごと更新されなくなりました**。
       あちらも止まらないように直しましたが、**読めないものは
       はじめから置かない**のが、いちばん確かです。 */
    if (!_akeru(b, s)) {
      return _kotae({ ok: false, riyu: GOODS_KATA[s][1] + 'が開けません（壊れています）' });
    }
    oku.push({ s: s, na: slug + '.' + s, b64: Utilities.base64Encode(b.getBytes()) });
  }

  /* 資料リンク（u）は受けません（2026-09-24 依頼）。
     グッズは **配るもの自体がデジタル資料**なので、外の置き場へ出す道を
     もう1本つくる意味がありません。実践のほうには残っています。 */
  if (!oku.length) {
    return _kotae({ ok: false, riyu: 'ファイルがありません' });
  }
  if (!_kazoeru()) return _kotae({ ok: false, riyu: '今日はもう受けとれません' });

  var nose = { ok: false, riyu: '' };
  try {
    for (var i = 0; i < oku.length; i++) {
      _github('src/downloads/' + oku[i].na, oku[i].b64,
              'グッズのファイルを1つ置く（' + oku[i].na + '）');
    }
    /* .md は **いちばん最後**です。build.py は .md から辿るので、
       先に .md を置くと、ファイルの着く前のビルドが「404になるリンク」を
       見つけて、その欄を削ってしまいます。 */
    _github('src/goods/' + slug + '.md',
            Utilities.base64Encode(_md_goods(slug, d, t, de, oku, naoseru),
                                   Utilities.Charset.UTF_8),
            'グッズを1点のせる（' + slug + '）');
    nose.ok = true;
  } catch (err) {
    nose.riyu = String(err);
  }

  _shiraseru_goods(slug, d, t, de, oku, naoseru, nose);
  return _kotae({ ok: true, noseta: nose.ok });
}

/* ほんとうに開けるファイルかどうか。
     PDF   … 頭が %PDF- で始まるか
     Office … zip として開けて、[Content_Types].xml が入っているか
   ★ここで見るのは「形が壊れていないか」だけです。中身は見ません。 */
function _akeru(b, shippo) {
  try {
    if (shippo === 'pdf') {
      var atama = b.getBytes().slice(0, 5);
      return String.fromCharCode.apply(null, atama) === '%PDF-';
    }
    var naka = Utilities.unzip(b.setContentType('application/zip'));
    b.setContentType(GOODS_KATA[shippo][3]);      // 型を戻す
    for (var i = 0; i < naka.length; i++) {
      if (naka[i].getName().indexOf('[Content_Types].xml') >= 0) return true;
    }
    return false;
  } catch (err) {
    return false;
  }
}

/* data URI を、決めた型のときだけ受けとります。
   ★型を見ないと、拡張子だけ .docx の何かを置けてしまいます。 */
function _dataURI_kata(s, kata) {
  var m = String(s).match(/^data:([^;,]*);base64,(.+)$/);
  if (!m) return null;
  var kita = String(m[1] || '').toLowerCase();
  /* 端末によっては型が空で来ます（拡張子から決められなかったとき）。
     そのときは、こちらで決めた型として受けます。ちがう型を名のって
     いるときだけ、断ります。 */
  if (kita && kita !== kata && kita !== 'application/octet-stream') return null;
  return Utilities.newBlob(Utilities.base64Decode(m[2]), kata);
}

function _md_goods(slug, d, t, de, oku, naoseru) {
  var gyo = ['---'];
  /* 届いたぶん、という印。**これが無いと道具箱のほうに出ます**
     （build.py の load_goods が、ここだけを見て棚を分けています）。 */
  gyo.push('okurareta: true');
  gyo.push('order: 99');
  gyo.push('date: ' + _kyou());
  gyo.push('title: ' + t);
  gyo.push('desc: ' + de);
  gyo.push('icon: ' + (GOODS_ICON[String(d.sh || '')] ? d.sh : 'g-sonota'));

  var kami = _arau(d.kami);
  if (GOODS_KAMI[kami]) gyo.push('kami: ' + kami);

  var nen = String(d.g || '').split('・').filter(function (x) {
    return GOODS_NEN[x.trim()];
  }).map(function (x) { return x.trim(); });
  if (nen.length) gyo.push('nen: ' + nen.join(','));

  /* 直して使ってよいか。知らない合いことばは sonomama に倒します。 */
  gyo.push('naoshi: ' + (naoseru ? d.no : 'sonomama'));

  /* 提供者。サイトに名前を出すかどうかは、本人が決めています（→ _by）。
     所属は かっこの中に入り、公開ページでは build.py の namae_dake() が
     落とします（管理画面には残ります）。 */
  gyo.push('by: ' + _by({ ko: d.ko, na: d.na, sh: d.s }));
  var yomi = _yomi(d);
  if (yomi) gyo.push('yomi: ' + yomi);

  var ken = _arau(d.ken);
  if (/^.{2,5}[都道府県]$/.test(ken)) {
    gyo.push('ken: ' + ken);
    var shi = _arau(d.shk).slice(0, 20);
    if (shi) gyo.push('shi: ' + shi);
  }

  for (var i = 0; i < oku.length; i++) {
    gyo.push(GOODS_KATA[oku[i].s][0] + ': ' + GOODS_SITE + oku[i].na);
  }
  /* mihon: は書きません。見本（PDFの1ページ目）は、このあと
     .github/workflows/build.yml が作って、ここへ書き足します。
     先に書くと、画像の無いうちに検問へかかります。 */
  gyo.push('---');
  gyo.push('');
  gyo.push(_arau_hon(d.m).slice(0, GOODS_M_MAX));
  return gyo.join('\n');
}

function _shiraseru_goods(slug, d, t, de, oku, naoseru, nose) {
  var url = _webapp();
  var katachi = oku.map(function (o) { return GOODS_KATA[o.s][1]; }).join('・') || '（なし）';
  var kesareta = [];
  for (var s in GOODS_KATA) {
    if (d.f && d.f[s] && s !== 'pdf' && !naoseru) kesareta.push(GOODS_KATA[s][1]);
  }
  var honbun =
    (nose.ok ? 'グッズが1点とどき、そのまま載せました。数分でページに出ます。\n'
             : 'グッズが1点とどきましたが、載せられませんでした。\n' +
               '　理由：' + (nose.riyu || '（不明）') + '\n') +
    '\n' +
    '　名前　：' + t + '\n' +
    '　1行　 ：' + de + '\n' +
    '　種類　：' + (d.sh || '（なし）') + '\n' +
    '　学年　：' + (d.g || '（なし）') + '\n' +
    '　刷る紙：' + (d.kami || '（なし）') + '\n' +
    '　直して：' + (naoseru ? d.no : 'sonomama（直せる形は出しません）') + '\n' +
    '　ファイル：' + katachi + '\n' +
    (kesareta.length
       ? '　　★' + kesareta.join('・') + ' は受けとっていません'
         + '（「そのまま刷って使ってください」が選ばれているため）\n' : '') +
    /* ★お名前は、サイトに出ていなくても ここには必ず出します。 */
    '　お名前：' + (d.na || '（名乗られていません）')
      + (String(d.na || '').trim()
           ? (d.ko ? '　← サイトにも出しています' : '　← サイトには出していません')
           : '') + '\n' +
    '　所属　：' + (d.s || '（なし）') + '\n' +
    '　よみ　：' + (_arau(d.nk) || '（なし）')
      + (_arau(d.nk) && !_yomi(d) ? '　← 名前を出さないので、.md には書いていません' : '') + '\n\n' +
    '＜使い方＞\n' + (_arau_hon(d.m) || '（なし）') + '\n\n' +
    '★ ファイルの中（本文・ヘッダー・フッター）に 学校名や子どもの名前が\n' +
    '　 残っていないか、**かならず開いて**確かめてください。\n' +
    '　 作成者の名前だけは、こちらで機械が消しています。中身は消せません。\n\n' +
    '★ 市販のワークシートが混ざっていないかも、あわせて見てください。\n\n' +
    (url ? 'すぐ消す：' + url + '?v=' + slug + '&k=' + _kanri_key() + '\n\n' +
           '（公開ページとファイルの置き場から消えます。GitHubの履歴には残ります）\n'
         : '（WEBAPP_URL が空なので、消すところを出せていません）');

  var mail = _mail();
  if (mail) MailApp.sendEmail(mail, '【みんなの特活ひろば（仮）】学級会グッズが1点とどきました', honbun);
}


/* ══ 4. GitHub に1つ置く ══════════════════════════════════ */

function _github(michi, b64, riyu) {
  var eda = _p('GITHUB_BRANCH', 'main');
  var url = _gh_url(michi);
  var atama = _gh_atama();

  // 同じ名前がすでにあれば、上書きのために sha が要ります
  var sha = null;
  var ima = UrlFetchApp.fetch(url + '?ref=' + eda,
    { headers: atama, muteHttpExceptions: true });
  if (ima.getResponseCode() === 200) sha = JSON.parse(ima.getContentText()).sha;

  var nakami = { message: riyu, content: b64, branch: eda };
  if (sha) nakami.sha = sha;

  var kotae = UrlFetchApp.fetch(url, {
    method: 'put', headers: atama, contentType: 'application/json',
    payload: JSON.stringify(nakami), muteHttpExceptions: true
  });
  if (kotae.getResponseCode() >= 300) {
    throw new Error('GitHub が断りました：' + kotae.getContentText().slice(0, 200));
  }
}

/* フォルダの中身を見る（無ければ null）。消すときに sha が要ります。 */
function _github_miru(michi) {
  var kotae = UrlFetchApp.fetch(_gh_url(michi) + '?ref=' + _p('GITHUB_BRANCH', 'main'),
    { headers: _gh_atama(), muteHttpExceptions: true });
  if (kotae.getResponseCode() === 404) return null;
  if (kotae.getResponseCode() >= 300) {
    throw new Error('GitHub が断りました：' + kotae.getContentText().slice(0, 200));
  }
  var j = JSON.parse(kotae.getContentText());
  return (j && j.length) ? j : (j && j.path ? [j] : null);
}

function _github_kesu(michi, sha, riyu) {
  var kotae = UrlFetchApp.fetch(_gh_url(michi), {
    method: 'delete', headers: _gh_atama(), contentType: 'application/json',
    payload: JSON.stringify({ message: riyu, sha: sha,
                              branch: _p('GITHUB_BRANCH', 'main') }),
    muteHttpExceptions: true
  });
  if (kotae.getResponseCode() >= 300) {
    throw new Error('GitHub が断りました：' + kotae.getContentText().slice(0, 200));
  }
}

/* ══ 引っこし（2026-09-26）════════════════════════════════
   サイトの置き場所が変わりました。
     もと  yuutennis657-beep/tokkatsu-hiroba
     いま  tokkatsuhiroba/tokkatsuhiroba.github.io
   スクリプトプロパティ GITHUB_REPO が古い名前のままでも、ここで
   **読みかえて、ついでに書き直します**。手で直し忘れても、次に1件
   届いた時点でひとりでにそろいます（板書が止まらないように）。 */
var REPO_MOTO = 'yuutennis657-beep/tokkatsu-hiroba';
var REPO_IMA  = 'tokkatsuhiroba/tokkatsuhiroba.github.io';

function _gh_repo() {
  var r = _p('GITHUB_REPO', REPO_IMA);
  if (r === REPO_MOTO) {
    try { P.setProperty('GITHUB_REPO', REPO_IMA); } catch (e) {}
    r = REPO_IMA;
  }
  return r;
}

/** 手で1回だけ動かすためのもの。エディタで選んで実行すると、
    GITHUB_REPO を新しい名前に直して、いまの値を返します。 */
function hikkoshi_repo_naosu() {
  P.setProperty('GITHUB_REPO', REPO_IMA);
  var ima = P.getProperty('GITHUB_REPO');
  Logger.log('GITHUB_REPO = ' + ima);
  return ima;
}

function _gh_url(michi) {
  return 'https://api.github.com/repos/' + _gh_repo() +
         '/contents/' + encodeURI(michi).replace(/#/g, '%23');
}
function _gh_atama() {
  var token = _p('GITHUB_TOKEN');
  if (!token) throw new Error('GITHUB_TOKEN がありません');
  return { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' };
}

function _html(ji) {
  return HtmlService.createHtmlOutput(
    '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<div style="font:16px/1.9 -apple-system,sans-serif;padding:40px 24px;text-align:center">' +
    ji + '</div>');
}
