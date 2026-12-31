# -*- coding: utf-8 -*-
"""新しいホーム（2026-12-28）。build.py が組んだホームの「頭の絵〜足もとの手前」を、
   困りごとから入る形（お悩み／道具／実践／資料）に差しかえる。
   ・困りごとと LINEの話のつなぎ方は nayami.py（足すのはここだけ）。
   ・中身は build.py が検問を通したものだけを受けとる。ここで src を読み直さない（みんなの学びだけ manabi.json）。
   ・届いた物が消えたり増えたりしても止めない：行き先の無い困りごとは、とばして知らせる。
   ・絵はページに埋めこまず 公開用/e/ に置く（build.yml が写す）。"""
import io, json, os, re, shutil, sys
K = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, K)
from nayami import BAMEN, HANASHI
esc = lambda t: t.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;')
YAKU = {  # 決まった言葉の訳（英語, アラビア語）。先生から届いた文と、LINEの話は日本語のまま
 'お悩み': ('Help', 'مساعدة'), '道具': ('Tools', 'أدوات'), '実践': ('Practices', 'تجارب'), '相談': ('Ask', 'استشارة'), '資料': ('Library', 'مراجع'),
 '実践を送る': ('Share yours', 'أرسل تجربتك'), '知りたいこと': ('Topics', 'المواضيع'),
 '学級会': ('Class', 'الصف'), '児童会': ('Council', 'المجلس'), '学校行事': ('Events', 'الفعاليات'), 'クラブ': ('Club', 'النوادي'), '縦割り': ('Mixed-age', 'مختلط'),
 'はじめる': ('Start', 'البداية'), '議題': ('Topics', 'المواضيع'), '司会・計画': ('Planning', 'التخطيط'), '話合い': ('Discussion', 'النقاش'), '振り返り': ('Reflection', 'التأمل'), 'みんなで': ('Together', 'معًا'),
 '運動会': ('Sports day', 'يوم رياضي'), '遠足・宿泊': ('Trips', 'الرحلات'), '音楽・合唱': ('Music', 'الموسيقى'),
 '時間がない': ('No time', 'ضيق الوقت'), '代表委員会': ('Council', 'المجلس'), '先生だのみ': ('Teacher-led', 'اتكال'), '全校に広げる': ('Whole school', 'كل المدرسة'), '始める時期': ('When to start', 'موعد البدء'),
 '立ち上げ': ('Set up', 'التأسيس'), '選び方': ('Choosing', 'الاختيار'), '顧問': ('Advisers', 'المشرفون'), '回数': ('How often', 'عدد المرات'),
 'やらされ感': ('Motivation', 'الدافعية'), '班の組み方': ('Groups', 'المجموعات'), '計画': ('Planning', 'التخطيط'), '集会': ('Assembly', 'التجمع'), 'ほかのこと': ('Other', 'أمر آخر'),
 '最新情報': ('Latest', 'الأحدث'), 'ぜんぶ見る': ('See all', 'عرض الكل'), '次の研究会': ('Next meeting', 'اللقاء القادم'),
 '答申': ('Report', 'التقرير'),
 '新しく届いたもの': ('Just arrived', 'وصل حديثًا'), 'ニュース': ('News', 'أخبار')}


def ji(t):
    y = YAKU.get(t)
    return '<span data-en="%s" data-ar="%s">%s</span>' % (esc(y[0]), esc(y[1]), esc(t)) if y else '<span>%s</span>' % esc(t)


TAB = (('gakkyu', 'komari', 'お悩み'), ('dogu', 'dogu', '道具'), ('jissen', 'bansho', '実践'), ('manabu', 'monka', '資料'))
GEN = 'toshin-genbun.html'      # いちばん左のタブ「答申」の行き先（別のページ）
KYARA = (('k-komari', 'gakkatsu-listen', '-10 0 116 88'), ('k-dogu', 'club-tools', '-10 0 116 88'), ('k-jissen', 'jidokai-share', '-10 0 116 88'), ('k-shiryo', 'gyoji-news', '-10 0 116 88'),
         ('k-0', 'gakkatsu-think', '-10 0 116 88'), ('k-1', 'jidokai-speak', '-10 0 116 88'), ('k-2', 'club-try', '-10 0 116 88'), ('k-3', 'gyoji-cheer', '-10 0 116 88'),
         ('f-0', 'gakkatsu-welcome', '16 -2 64 64'), ('f-1', 'jidokai-welcome', '9 -7 78 78'), ('f-2', 'club-welcome', '16 -2 64 64'), ('f-3', 'gyoji-welcome', '14 -2 66 66'), ('k-4', 'tatewari-welcome', '-12 -6 150 114'), ('f-4', 'tatewari-kao', '0 0 64 64'))
KAO = {'gakkyu': 'komari', 'dogu': 'dogu', 'jissen': 'jissen', 'manabu': 'shiryo'}
IMA = {'manabu.html': 'dogu', 'bansho.html': 'jissen', 'okuru.html': 'jissen', 'komari.html': 'gakkyu', 'shiru.html': 'manabu', 'news.html': 'manabu', 'atsumaru.html': 'manabu', 'manabi.html': 'gakkyu'}


def ico(k, B):
    k = {'keikaku2': 'keikaku', 'gyojifuri': 'furikaeri'}.get(k, k)
    for f in (os.path.join(K, 'icons', k + '.svg'), os.path.join(B.SRC, 'ill', 'mark', k + '.svg')):
        if os.path.exists(f):
            s = re.sub(r'<\?xml.*?\?>|<title>.*?</title>', '', io.open(f, encoding='utf-8').read(), flags=re.S)
            return s.replace('<svg ', '<svg aria-hidden="true" ', 1).strip()
    raise ValueError('アイコンがありません ' + k)


def ashi(html):
    """足もとを、LINE・リンクをコピー・言葉・管理者だけにする（2026-12-29 依頼「情報を厳選して1、2行に」）。"""
    if '<footer class="foot"' not in html:
        return html
    i = html.index('<footer class="foot"'); j = html.index('</footer>', i); f = html[i:j]
    a, b = f.find('<div class="foot-rei">'), f.find('<div class="foot-botan">')
    if not 0 < a < b:
        print('::warning::足もとの形が変わったので、前のまま出します'); return html
    f = f[:a] + f[b:]
    f = re.sub(r'<canvas class="foot-qr".*?</canvas>|<p class="foot-shokai-yo".*?</p>|<span class="btn-ya">.*?</span>', '', f, flags=re.S)
    return (html[:i] + f + html[j:]).replace('</head>', '<style>' + io.open(os.path.join(K, 'ashi.css'), encoding='utf-8').read() + '</style></head>', 1)


# 答申のページは、下から原文が出るので、ボタンは上に置いたまま動かさない
UGOKANAI = ':root{--f-hon:"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans CJK JP","Noto Sans JP","BIZ UDPGothic",system-ui,sans-serif}.z5{position:static;border-top:0;border-bottom:2px solid var(--ink)}.z5 *{box-sizing:border-box}@media (max-width:719px){body{padding-bottom:0}.z5-l{padding-bottom:4px}.z5 .z5-l{padding-right:58px!important}}'


KYOYU = '<button type="button" class="ks" aria-label="このページを共有"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M7.5 7.5 12 3l4.5 4.5M7 11H5v10h14V11h-2"/></svg><span>共有</span></button>'


def chiisai(html, js=True):
    """スマホの字・ボタンを小さくし、長いカードを題だけにする（2026-12-29 依頼「画面数もスクロールも減らす」）。最後に当てる。"""
    rd = lambda f: io.open(os.path.join(K, f), encoding='utf-8').read()
    html = html.replace('</head>', '<style>' + rd('chiisai.css') + rd('pc.css') + '</style></head>', 1)
    # 右上の共有ボタン（2026-12-30 依頼「常時、1ボタンで右上に」）
    html = html.replace('</head>', '<style>' + rd('kyoyu.css') + '</style></head>', 1)
    a, z = html.rsplit('</body>', 1)
    html = a + KYOYU + '<script>' + rd('kyoyu.js') + '</script></body>' + z
    if js:
        a, z = html.rsplit('</body>', 1); html = a + '<script>' + rd('chiisai.js') + '</script></body>' + z
    return html


def genbun_e(html, f):
    """答申のページの上に「原文を引く」欄を置く（PDF へのボタンの代わり。原文は toshin-genbun.html）。PDF のボタンは題の横へ。"""
    if not f.startswith('toshin-an'):
        return html
    k = {'toshin-an.html': 'tokkatsu', 'toshin-an-kyouka.html': 'zenbu'}.get(f, f[10:-5])
    hiku = ('<form class="gh" role="search" onsubmit="location.href=\'toshin-genbun.html#k=%s&q=\'+encodeURIComponent(this.q.value.trim());return false">'
            '<input name="q" type="search" enterkeyhint="search" autocomplete="off" placeholder="原文をことばで引く" aria-label="原文をことばで引く"><button>引く</button></form>') % k
    if f == 'toshin-an-kyouka.html':
        html = html.replace('<ol class="kb-list">', hiku + '<ol class="kb-list"><li><a class="kb-ka" href="toshin-an.html"><b>特別活動</b><span>確かな民主主義の担い手を育む基盤に</span></a></li>', 1)
        return re.sub(r'<p class="kb-tokkatsu">.*?</p>', '', html, flags=re.S)
    html = html.replace('答申を原文で読む', '答申を図解で読む').replace('<a class="bk-back" href="news.html">← ニュースへ</a>', '<a class="bk-back" href="index.html#v=manabu">← 資料へ</a>')
    pdf = re.search(r'<a class="bk-pdf".*?</a>', html, re.S)
    if pdf:
        html = html.replace(pdf.group(0), '', 1)
    html, n = re.subn(r'<p class="bk-genbun">.*?</p>', lambda m: (pdf.group(0) if pdf else '') + hiku, html, count=1, flags=re.S)
    if n != 1:
        raise RuntimeError('%s に「原文を引く」欄を入れられませんでした' % f)
    return html


# ホームのいちばん上から、答申の原文をすぐ引く（2026-12-31 依頼「答申を勉強したい人の道具にも」）。欄を押した時に、先に原文の字を取っておく
HIKU = ('<div class="hk"><p><b>答申を調べる</b><span>ことばを入れると、原文が出ます</span></p><form class="gh ir-hiku" role="search" onsubmit="location.href=\'toshin-genbun.html#k=tokkatsu&q=\'+encodeURIComponent(this.q.value.trim());return false">'
        '<input name="q" type="search" enterkeyhint="search" autocomplete="off" placeholder="ことばを入れる" aria-label="答申の原文をことばで引く" onfocus="this.onfocus=null;fetch(\'downloads/toshin-genbun.json\').catch(function(){})">'
        '<button>引く</button></form><p class="hk-r"><i>例</i>' + ''.join('<a href="%s#k=tokkatsu&amp;q=%s">%s</a>' % (GEN, w, w) for w in ('合意形成', '話合い', '学校行事')) + '</p>'
        # 前に引いたことばがあれば、例の代わりに出す（この端末の中だけ）
        '<script>(function(){try{var L=JSON.parse(localStorage.getItem("tk-hiita")||"[]"),r=document.querySelector(".hk-r");if(!L.length)return;r.textContent="";var i=document.createElement("i");i.textContent="前に引いた";r.appendChild(i);L.slice(0,3).forEach(function(w){var a=document.createElement("a");a.textContent=w;a.href="%s#k=tokkatsu&q="+encodeURIComponent(w);r.appendChild(a)})}catch(e){}})()</script></div>' % GEN)
# 出典は、ここ1か所にまとめる（2026-12-30 依頼「出典はどこかにまとめて」）
SHUTTEN = '''<section class="sd" id="shutten"><style>.sd{max-width:1080px;margin:0 auto;padding:20px 16px 28px}.sd h2{margin:0 0 6px;font:900 18px/1.4 var(--f-maru)}.sd p{margin:0;font-size:15px;line-height:1.8}</style>
<h2>このサイトの出典</h2><p>答申の原文：中央教育審議会 答申（令和8年12月24日）本文（文部科学省）。紙面を画面に合わせて切り分け、引いたことばに色を付けています。</p></section>
'''


def obi5(html, B, f, ugokanai=False):
    """ほかのページの帯（8つ）を、ホームと同じ4つにする。行き先はホームの中のその入口。"""
    mae = '<nav class="obi"' in html      # 無ければ、もう新しい帯が入っているページ（みんなの学び・しらべ）。中身だけ入れかえる
    i = html.index('<nav class="obi"' if mae else '<nav class="z5"'); j = html.index('</nav>', i) + 6
    ima = IMA.get(f, ('toshin' if f.startswith('toshin') else 'manabu') if ugokanai else '')
    nav = '<nav class="z5" aria-label="ページ"><div class="z5-l">%s</div></nav>' % ''.join(
        '<a href="%s"%s>%s%s</a>' % (GEN if k == 'toshin' else 'index.html' if k == 'gakkyu' else 'index.html#v=' + k, ' aria-current="true"' if ima == k else '', ico(s, B), ji(n)) for k, s, n in (('toshin', 'toshin', '答申'),) + TAB)
    html = html[:i] + nav + html[j:]
    html = html.replace('</head>', '<style>:root{--kyara:url(e/k-%s.svg)}</style></head>' % KAO[IMA.get(f, 'manabu')], 1)
    if f == 'shiru.html':     # 節の名前を全部ならべた長い題を、短くする
        html = re.sub(r'(<h1 class="ko-h")[^>]*>.*?</h1>', r'\1 data-en="About Tokkatsu" data-ar="ما هي الأنشطة الخاصة">特活とは</h1>', html, count=1, flags=re.S)
        html = html.replace('<footer class="foot"', SHUTTEN + '<footer class="foot"', 1)
    html = genbun_e(html, f)
    if not mae:
        # ほかのページと同じ所に「もどる」を置く
        if re.search(r'<h1 class="ms-title">|<div class="ut-ue"><h1>', html):
            html = re.sub(r'(<h1 class="ms-title">|<div class="ut-ue"><h1>)', r'\1<a class="pc-mo" href="index.html#v=manabu" aria-label="資料へもどる"></a>', html, count=1)
        return chiisai(html, False)
    return chiisai(html.replace('</head>', '<style>' + io.open(os.path.join(K, 'obi5.css'), encoding='utf-8').read() + (UGOKANAI if ugokanai else '') + '</style></head>', 1), not ugokanai)


def tsukuru(html, B, goods, jissen, komari, kotae, kiji, ken):
    rd = lambda f: io.open(os.path.join(K, f), encoding='utf-8').read()
    M = json.load(io.open(os.path.join(B.SRC, 'manabi', 'manabi.json'), encoding='utf-8'))['items']
    ban = {m['dai']: i for i, m in enumerate(M)}
    OKI = os.path.join(B.ROOT, '公開用', 'e')
    shutil.rmtree(OKI, ignore_errors=True); os.makedirs(OKI)
    try:
        from PIL import Image
    except ImportError:
        Image = None

    # 4人のキャラクター（胸から上）。k-＝上の帯とお悩みの横・f-＝活動のボタンの顔
    for na, moto, mado in KYARA:
        s = io.open(os.path.join(B.SRC, 'ill', 'approved', 'characters', moto + '.svg'), encoding='utf-8').read()
        io.open(os.path.join(OKI, na + '.svg'), 'w', encoding='utf-8').write(re.sub(r'viewBox="[^"]*"', 'viewBox="%s"' % mado, s, count=1))

    def e(f, na):
        saki = os.path.join(OKI, na + '.webp')
        if Image is None:
            shutil.copy(f, saki)
        else:
            im = Image.open(f).convert('RGB'); im.thumbnail((900, 900)); im.save(saki, 'WEBP', quality=76, method=4)
        return 'e/%s.webp' % na

    ico = lambda k: globals()['ico'](k, B)

    # ── 道具・実践・相談 ──
    BUN = {'teian-card': '議題', 'teian-riyu-board': '議題', 'gidai-rei': '議題', 'daihon-2nen': '司会・計画', 'daihon-daihyo': '司会・計画',
           'daihon-kanji': '司会・計画', 'keikaku-iinkai': '司会・計画', 'katsudo-sheet': '話合い・振り返り', 'katsuyaku-note': '話合い・振り返り',
           'shumatsu-jogen': '話合い・振り返り', 'mittsu-no-shiten': '話合い・振り返り'}
    nen = lambda l: '%s〜%s' % (l[0], l[-1]) if len(l) > 1 else (l[0] if l else 'どの学年でも')
    dogu = []
    for k, g in sorted(goods.items(), key=lambda x: (x[1]['okurareta'], int(x[1].get('order') or 999))):
        mi = os.path.join(B.GOODS_MIHON, '%s.webp' % (g.get('mihon') or k))
        dogu.append({'id': k, 't': g['title'], 'g': BUN.get(k.replace('yoshii-', ''), 'そのほか'), 's': nen(g['nen']).replace('年〜', '〜') if g['nen'] else '', 'd': g['desc'],
                     'e': [e(mi, 'g-' + k)] if os.path.exists(mi) else [], 'h': 'manabu.html#goods-' + k,
                     'f': [[na, u, g['title'] + os.path.splitext(u)[1]] for _, na, u in g.get('file', ())]})
    BA = {'学級活動(1)': '学級会', '児童会活動': '児童会', 'クラブ活動': 'クラブ'}
    ji_l = []
    for j in sorted(jissen, key=lambda j: j['todoita'], reverse=True):
        g = BA.get(j['scene'], j['scene']); b = j.get('bansho'); d = os.path.join(B.BANSHO, b or '-')
        es = sorted(f for f in os.listdir(d) if f.endswith('.webp')) if os.path.isdir(d) else []
        ji_l.append({'id': j['slug'], 't': j['title'], 'g': g, 's': g + '・' + nen(j['grade'].split('・')), 'o': j.get('oshi') or None,
                     'd': '\n'.join(x for x in (j['lead'], j['rest']) if x), 'e': [e(os.path.join(d, f), 'b-%s-%s' % (j['slug'], f[:-5])) for f in es],
                     'h': 'bansho.html#b-' + j['slug'] if es else 'bansho.html',
                     'l': [[m, v] for m, k, v in j.get('shiryo_list', []) if k == 'soto']})
    soudan = []
    for m in sorted(komari, key=lambda m: str(m['d']), reverse=True):
        ko = []
        for n, x in enumerate(kotae.get(m['slug'], [])):
            f = os.path.join(B.BANSHO, x.get('bansho') or '-', '01.webp')
            ko.append({'d': x['hon'], 'e': e(f, 'k-%s-%d' % (m['slug'], n)) if os.path.exists(f) else None})
        soudan.append({'id': m['slug'], 't': m['title'], 's': '答えあり' if ko else '', 'd': m['hon'], 'k': ko, 'h': 'komari.html#k-' + m['slug']})
    aru_d = {r['id']: r for r in dogu}; aru_s = {r['id']: r for r in soudan}

    # ── 困りごと ──
    def saki(q, shu, x):
        z = None
        if shu == '学び':
            x, z = x if isinstance(x, tuple) else (x, None)
            if x not in ban: return None
            m = M[ban[x]]
            return {'t': q, 'q': m['toi'], 'd': [m['matome']], 'm': ban[x], 'z': z or m['zu'], 's': 'くわしく', 'h': '#v=manabu/%d' % ban[x]}
        if shu == '道具':
            r = aru_d.get(x)
            return r and r['e'] and {'t': q, 'd': [r['d']], 'e': r['e'][0], 'alt': r['t'] + 'の見本', 'f': r['f'], 's': '道具を見る', 'h': '#v=dogu/' + x}
        x, z = x; r = aru_s.get(x)
        if not r or not r['k']: return None
        o = {'t': q, 'q': r['d'], 'd': [a['d'] for a in r['k']], 's': 'お悩みのページを見る', 'h': '#v=soudan/' + x}
        if isinstance(z, dict): o['z'] = z
        else:
            g = [a['e'] for a in r['k'] if a['e']]
            if not g: return None
            o.update(e=g[0], alt=z)
        return o
    b, ba = {}, []
    for na, l in BAMEN:
        ks = []
        for k, t, iro, qs in l:
            r = [saki(*q) for q in qs]
            for q, x in zip(qs, r):
                if not x: print('  ⚠ 困りごと「%s」は、答えのもとが無いので出しません' % q[0])
            r = [x for x in r if x]
            if r: b[k] = {'na': t, 'iro': iro, 'l': r}; ks.append(k)
        ba.append(ks)
    hana = {k: [ban[d] for d in l if d in ban] for k, l in HANASHI.items() if k in b}
    D = {'b': b, 'ba': ba}

    # ── 資料（中の名前は manabu のまま。みんなの学びは、お悩みから開く） ──
    bun = ['学級会・話し合い']
    for m in M:
        if m['bunrui'] not in bun: bun.append(m['bunrui'])
    manabi = [{'t': m['dai'], 'b': m['bunrui'], 'm': m['matome'], 'k': m['kuwashiku'], 'hi': m['hi'], 'sa': (m.get('sagasu') or {}).get('kotoba'), 'p': m['pointo'], 'q': m['toi'],
               'z': m['zu'] if (m.get('zu') or {}).get('kata') in ('nagare', 'kurabe', 'eda', 'wa') else None} for m in M]
    hi = lambda d: '%d/%d' % (d.month, d.day)
    hon = lambda n: '\n\n'.join(x for x in (n.get('summary'), n.get('body')) if x)
    L = B.LINKS
    def poster(k):
        f = os.path.join(K, 'poster', '%s.webp' % (k.get('poster') or '-'))
        if not os.path.exists(f): return ''
        shutil.copy(f, os.path.join(OKI, 'poster-%s.webp' % k['poster'])); return 'e/poster-%s.webp' % k['poster']
    # 申込みの締切だけの行は、会の日の行に「1/8まで」と付けて1つにまとめる（別の会に見えていた。2026-12-30）
    aru = {k['ja'] for k in ken if k['shurui'] == '当日'}
    shime = {k['ja']: hi(k['d']) for k in ken if k['shurui'] != '当日' and k['ja'] in aru}
    kai = [(n, k) for n, k in enumerate(ken) if k['shurui'] == '当日' or k['ja'] not in aru]
    lists = {
     'news': {'t': 'ニュース', 'l': [{'hi': hi(n['d']), 't': n.get('home') or n['title'], 'id': 'n-' + n['_file'][:-3], 'd': hon(n), 's': n['source'], 'u': n['url'],
               'f': [list(x) for x in B.news_shiryo(n)]} for n in kiji]},
     'kenkyu': {'t': '研究会', 'l': [{'hi': hi(k['d']), 't': k['ja'], 's': k['basho'], 'id': 'k-%d' % n, 'd': k.get('naka') or '', 'b': k.get('venue') or k['basho'], 'm': k.get('moushikomi') or '', 'u': k.get('url') or '', 'c': 'atsumaru.html#ken-%d' % n, 'z': shime.get(k['ja'], ''), 'o': k.get('form') or '', 'p': poster(k)} for n, k in kai]
                + [{'t': '各地の研究会をさがす', 's': '日本地図から', 'h': 'atsumaru.html#kai'}]},
     # 公式の資料は、ここから1回で開く。bo＝[ボタンの字, 読み上げの字, 行き先]。URLは build.py の LINKS 1か所
     'monka': {'t': '文科省資料', 'l': [
       {'t': '緑本（指導資料）', 's': '学級会の進め方', 'bo': [['小', '小学校', L['MONKA_MIDORI_SHO']], ['中・高', '中学校・高校', L['MONKA_MIDORI_CHUKO']]]},
       {'t': '評価資料', 's': '評価規準と事例', 'bo': [['小', '小学校', L['MONKA_HYOKA_SHO']], ['中', '中学校', L['MONKA_HYOKA_CHU']], ['高', '高校', L['MONKA_HYOKA_KO']]]},
       {'t': '学習指導要領解説', 's': '目標と内容', 'bo': [['小', '小学校', L['MONKA_KAISETSU_SHO']], ['中', '中学校', L['MONKA_KAISETSU_CHU']], ['高', '高校', L['MONKA_KAISETSU_KO']]]},
       {'t': '映像資料 学級活動', 's': '学級会を動画で', 'h': L['MONKA_EIZO_GAKKATSU']},
       {'t': '映像資料 児童会・クラブ', 's': '委員会やクラブを動画で', 'h': L['MONKA_EIZO_CLUB']},
       {'t': '道徳アーカイブ', 's': '授業の動画と指導案', 'h': L['MONKA_DOTOKU']}]
       + [{'t': t, 's': s, 'h': h} for t, s, h in (
       ('答申の原文を引く', 'ことばでさがす', 'toshin-genbun.html'),
       ('答申の特別活動', '図解', 'toshin-an.html'),
       ('答申のほかの教科', '11の教科', 'toshin-an-kyouka.html')) if os.path.exists(os.path.join(B.YOMU, h))]}}
    manabu = [{'i': 'kai', 't': '特活しらべ', 's': '全国の先生の声', 'h': 'shirabe.html'}, {'i': 'hajime', 't': '特活とは', 's': 'はじめての人に', 'h': 'shiru.html#about'}]
    if os.path.exists(os.path.join(B.YOMU, 'uta.html')):     # 曲が集まってページができた日から出す（uta.py）
        manabu.append({'i': 'minna', 't': '卒業式の歌', 's': '曲をさがす・書く', 'h': 'uta.html'})
    chip = lambda l, jun: ['すべて'] + [x for x in jun if any(r['g'] == x for r in l)] + sorted({r['g'] for r in l} - set(jun))
    line = B.LINKS['LINE_OC']
    Z = {'hana': hana, 'dogu': dogu, 'jissen': ji_l, 'soudan': soudan, 'manabi': manabi, 'bun': bun, 'manabu': manabu, 'list': lists, 'kiku': 'komari.html#kiku', 'line': line,
         'chip': {'dogu': chip(dogu, ['議題', '司会・計画', '話合い・振り返り']), 'jissen': chip(ji_l, ['学級会', '学級活動(2)', '学級活動(3)', '児童会', 'クラブ', '学校行事'])},
         'ico': {k: ico(k) for k in {r['i'] for r in manabu} | {'komari', 'hanashi', 'bansho', 'monka', 'news', 'nittei'}}}

    # ── 差しかえ ──
    i = html.index('<header class="hero"'); f = html.index('<footer class="foot"')
    ue = '''<header class="zt" id="ue"><div class="zt-uchi"><h1 class="zt-h"><button type="button" class="zt-na" id="zt-na">みんなの特活ひろば<small>（仮）</small></button></h1><div class="zt-dai" id="zt-dai"></div>
<nav class="zt-tab" aria-label="ページ"><a href="toshin-genbun.html">%s</a>%s</nav><a class="zt-okuru" href="okuru.html#okuru">%s</a></div></header>''' % (
     ico('toshin') + ji('答申'), ''.join('<button type="button" data-t="%s">%s%s</button>' % (k, ico(s), ji(n)) for k, s, n in TAB), ji('実践を送る'))
    # 最新情報（開いてすぐ見える大きな枠。PC は3件・スマホは2件。困りごとを押すと、ここが答えに変わる）
    #   古くなった話は、ニュースの .md に machiuke: false と書くと、ここにだけ出ない
    sn = [r for r, n in zip(lists['news']['l'], kiji) if n.get('machiuke') != 'false'][:3]
    sin = '<div class="zn-ue">%s<h2>%s</h2><a href="#v=manabu/news">%s</a></div>%s' % (ico('news'), ji('最新情報'), ji('ぜんぶ見る'), ''.join(
        '<a class="zn-a" href="#v=manabu/%s"><time>%s</time><b>%s</b></a>' % (n['id'], n['hi'], esc(n['t'])) for n in sn))
    # 申込みの締切が近い会（14日前から締切の日まで）。ポスターがあれば大きく貼る。過ぎたら、ひとりでに前の形にもどる
    chika = [(n, k, x) for n, k in kai for x in ken if x['shurui'] != '当日' and x['ja'] == k['ja'] and 0 <= x['nokori'] <= 14 and (k.get('form') or k.get('url'))]
    if chika and poster(chika[0][1]):
        n, k, x = chika[0]
        shita = ''         # 最新情報は、上の流れる帯で見せる（同じことを2か所に出さない）
        youbi = lambda d: '月火水木金土日'[d.weekday()]
        # チラシの上に「いつ・何があるか」と申込み（2026-12-31 依頼）
        sin = '<div class="zp-g"><b><span>%d月%d日（%s）</span><i>に</i>%s<span>があります</span></b><p>申込みは <em>%s</em></p><a class="zp-m" href="%s" target="_blank" rel="noopener noreferrer">申し込む</a><small>チラシはこちら</small></div><a class="zp-e" href="#v=manabu/k-%d"><img src="%s" width="1240" height="1754" alt="%s のチラシ。押すと全体が見られます"></a>' % (
            k['d'].month, k['d'].day, youbi(k['d']), ' '.join('<span>%s</span>' % esc(w) for w in k['ja'].split()), '%s（%s）まで' % (hi(x['d']), youbi(x['d'])) if x['nokori'] else '今日まで', esc(k.get('form') or k['url']), n, poster(k), esc(k['seishiki']))
    else:
        shita = ''
    # 出て消える最新情報（2行・1つずつ。2026-12-31 依頼）。新しいニュース3つと、近い研究会3つ
    na = [('#v=manabu/' + n['id'], n['hi'] + '　' + n['s'], n['t']) for n in sn] + [('#v=manabu/k-%d' % n, hi(k['d']) + '　研究会' + ('・申込みは%sまで' % shime[k['ja']] if k['ja'] in shime else '・' + k['basho']), k['ja']) for n, k in kai[:3]]
    nagare = '<div class="nt" id="nt"><b class="nt-na">最新</b><div class="nt-mado">%s</div><button type="button" class="nt-to" aria-label="最新情報を止める"></button></div>' % ''.join(
        '<a href="%s"%s><span>%s</span><b>%s</b></a>' % (u, '' if m else ' class="nt-ima"', esc(h), esc(t)) for m, (u, h, t) in enumerate(na))
    iri = '''<section class="ir">%s<div class="ir-uchi"><div class="ir-app" id="ir-app" data-s="ie" data-er="0" data-ba="0"><div class="ir-hida">%s<p class="ir-toi">%s</p><div class="ir-ba" id="ir-ba" role="group" aria-label="活動をえらぶ">%s</div><div class="ir-6" id="ir-6">%s</div>%s</div>
<div class="ir-p" id="ir-p"><div class="ir-e" id="ir-e">%s</div></div></div></div></section>''' % (nagare, HIKU, ji('知りたいこと'),
     ''.join('<button type="button" aria-pressed="%s"><img src="e/f-%d.svg" alt="">%s</button>' % ('false', n, ji(na)) for n, (na, _) in enumerate(BAMEN)),
     ''.join('<button type="button" data-k="%s" data-b="%d"%s aria-pressed="false" style="background:%s">%s%s</button>' % (k, n, ' hidden' if n else '', b[k]['iro'], ico(k), ji(b[k]['na'])) for n, ks in enumerate(ba) for k in ks)
     + '<a class="ir-hoka" id="ir-hoka" hidden href="#v=soudan/">%s%s</a>' % (ico('komari'), ji('ほかのこと')), shita, sin)
    shin = [('soudan/' + soudan[0]['id'], soudan[0]['t'], '相談')] if soudan else []
    shin += [('jissen/' + ji_l[0]['id'], ji_l[0]['t'], '実践')] if ji_l else []
    shin += [('manabu/k-%d' % kai[0][0], kai[0][1]['ja'], '次の研究会')] if kai else []
    sh = '<div class="zv"><div class="zv-ue"><h2>%s</h2></div><div class="zv-l zv-l--3">%s</div></div>' % (ji('新しく届いたもの'), ''.join(
        '<a class="zv-g" href="#v=%s"><span><span class="zg">%s</span><small>%s</small></span></a>' % (v, esc(t), ji(s)) for v, t, s in shin))
    # 動かない端末と検索のために、行き先だけを字で置く
    nos = '<noscript><ul>%s</ul></noscript>' % ''.join('<li><a href="%s">%s</a></li>' % x for x in (
        ('manabu.html', '明日から使えるグッズ'), ('bansho.html', 'みんなの実践'), ('komari.html', 'お悩みBOX'), ('manabi.html', 'みんなの学び'),
        ('shirabe.html', '特活しらべ'), ('shiru.html', '特活とは'), ('news.html', 'ニュース'), ('atsumaru.html', '研究会')))
    js = lambda d: json.dumps(d, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/').replace('<!--', '<\\u0021--')
    t = html[:i] + ue + '<div id="zg">' + iri + '<div class="zv-shin"><section class="zv zh" id="zh" aria-live="polite"></section>' + sh + '</div></div><main class="zv" id="zv" hidden></main>' + nos + '\n' + html[f:]
    t = re.sub(r'(<a class="skip" href=")#[^"]*', r'\1#ir-app', t, count=1)
    t = t.replace('</head>', '<style>' + rd('iri.css') + rd('zen.css') + '</style></head>', 1)
    a, z = t.rsplit('</body>', 1)
    return a + '<script>' + rd('iri.js').replace('__DATA__', js(D)) + '</script><script>' + rd('zen.js').replace('__ZEN__', js(Z)) + '</script></body>' + z
