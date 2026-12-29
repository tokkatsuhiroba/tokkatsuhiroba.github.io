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
 '実践を送る': ('Share yours', 'أرسل تجربتك'), '何で困っていますか？': ('What do you need help with?', 'بمَ تحتاج إلى مساعدة؟'),
 '学級会': ('Class', 'الصف'), '委員会': ('Committee', 'اللجان'), 'クラブ': ('Club', 'النوادي'), '縦割り': ('Mixed-age', 'مختلط'),
 'はじめる': ('Start', 'البداية'), '議題': ('Topics', 'المواضيع'), '司会・計画': ('Planning', 'التخطيط'), '話合い': ('Discussion', 'النقاش'), '振り返り': ('Reflection', 'التأمل'), 'みんなで': ('Together', 'معًا'),
 '時間がない': ('No time', 'ضيق الوقت'), '代表委員会': ('Council', 'المجلس'), '先生だのみ': ('Teacher-led', 'اتكال'), '全校に広げる': ('Whole school', 'كل المدرسة'), '始める時期': ('When to start', 'موعد البدء'),
 '立ち上げ': ('Set up', 'التأسيس'), '選び方': ('Choosing', 'الاختيار'), '顧問': ('Advisers', 'المشرفون'), '回数': ('How often', 'عدد المرات'),
 'やらされ感': ('Motivation', 'الدافعية'), '班の組み方': ('Groups', 'المجموعات'), '計画': ('Planning', 'التخطيط'), '集会': ('Assembly', 'التجمع'), 'ほかのこと': ('Other', 'أمر آخر'),
 '最新情報': ('Latest', 'الأحدث'), 'ぜんぶ見る': ('See all', 'عرض الكل'), '次の研究会': ('Next meeting', 'اللقاء القادم'),
 '新しく届いたもの': ('Just arrived', 'وصل حديثًا'), 'ニュース': ('News', 'أخبار')}


def ji(t):
    y = YAKU.get(t)
    return '<span data-en="%s" data-ar="%s">%s</span>' % (esc(y[0]), esc(y[1]), esc(t)) if y else '<span>%s</span>' % esc(t)


TAB = (('gakkyu', 'komari', 'お悩み'), ('dogu', 'dogu', '道具'), ('jissen', 'bansho', '実践'), ('manabu', 'monka', '資料'))
IMA = {'manabu.html': 'dogu', 'bansho.html': 'jissen', 'okuru.html': 'jissen', 'komari.html': 'gakkyu', 'shiru.html': 'manabu', 'news.html': 'manabu', 'atsumaru.html': 'manabu', 'manabi.html': 'gakkyu'}


def ico(k, B):
    k = 'keikaku' if k == 'keikaku2' else k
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
UGOKANAI = ':root{--f-hon:"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans CJK JP","Noto Sans JP","BIZ UDPGothic",system-ui,sans-serif}.z5{position:static;border-top:0;border-bottom:2px solid var(--ink)}.z5 *{box-sizing:border-box}@media (max-width:719px){body{padding-bottom:0}.z5-l{padding-bottom:4px}}'


def obi5(html, B, f, ugokanai=False):
    """ほかのページの帯（8つ）を、ホームと同じ4つにする。行き先はホームの中のその入口。"""
    mae = '<nav class="obi"' in html      # 無ければ、もう新しい帯が入っているページ（みんなの学び・しらべ）。中身だけ入れかえる
    i = html.index('<nav class="obi"' if mae else '<nav class="z5"'); j = html.index('</nav>', i) + 6
    nav = '<nav class="z5" aria-label="ページ"><div class="z5-l">%s</div></nav>' % ''.join(
        '<a href="index.html%s"%s>%s%s</a>' % ('' if k == 'gakkyu' else '#v=' + k, ' aria-current="true"' if IMA.get(f, 'manabu' if ugokanai else '') == k else '', ico(s, B), ji(n)) for k, s, n in TAB)
    html = html[:i] + nav + html[j:]
    if not mae:
        return html
    return html.replace('</head>', '<style>' + io.open(os.path.join(K, 'obi5.css'), encoding='utf-8').read() + (UGOKANAI if ugokanai else '') + '</style></head>', 1)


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
        dogu.append({'id': k, 't': g['title'], 'g': BUN.get(k.replace('yoshii-', ''), 'そのほか'), 's': nen(g['nen']), 'd': g['desc'],
                     'e': [e(mi, 'g-' + k)] if os.path.exists(mi) else [], 'h': 'manabu.html#goods-' + k})
    BA = {'学級活動(1)': '学級会', '児童会活動': '児童会', 'クラブ活動': 'クラブ'}
    ji_l = []
    for j in sorted(jissen, key=lambda j: j['todoita'], reverse=True):
        g = BA.get(j['scene'], j['scene']); b = j.get('bansho'); d = os.path.join(B.BANSHO, b or '-')
        es = sorted(f for f in os.listdir(d) if f.endswith('.webp')) if os.path.isdir(d) else []
        ji_l.append({'id': j['slug'], 't': j['title'], 'g': g, 's': g + '・' + nen(j['grade'].split('・')), 'o': j.get('oshi') or None,
                     'd': '\n'.join(x for x in (j['lead'], j['rest']) if x), 'e': [e(os.path.join(d, f), 'b-%s-%s' % (j['slug'], f[:-5])) for f in es],
                     'h': 'bansho.html#b-' + j['slug'] if es else 'bansho.html'})
    soudan = []
    for m in sorted(komari, key=lambda m: str(m['d']), reverse=True):
        ko = []
        for n, x in enumerate(kotae.get(m['slug'], [])):
            f = os.path.join(B.BANSHO, x.get('bansho') or '-', '01.webp')
            ko.append({'d': x['hon'], 'e': e(f, 'k-%s-%d' % (m['slug'], n)) if os.path.exists(f) else None})
        soudan.append({'id': m['slug'], 't': m['title'], 's': '答えがあります' if ko else '答えを待っています', 'd': m['hon'], 'k': ko, 'h': 'komari.html#k-' + m['slug']})
    aru_d = {r['id']: r for r in dogu}; aru_s = {r['id']: r for r in soudan}

    # ── 困りごと ──
    def saki(q, shu, x):
        z = None
        if shu == '学び':
            x, z = x if isinstance(x, tuple) else (x, None)
            if x not in ban: return None
            m = M[ban[x]]
            return {'t': q, 'q': m['toi'], 'd': [m['matome']], 'm': ban[x], 'z': z or m['zu'], 's': 'くわしく', 'h': '#v=manabu/%d' % ban[x], 'kw': m['dai'] + m['toi'] + m['matome']}
        if shu == '道具':
            r = aru_d.get(x)
            return r and r['e'] and {'t': q, 'd': [r['d']], 'e': r['e'][0], 'alt': r['t'] + 'の見本', 's': 'ダウンロードへ', 'h': '#v=dogu/' + x, 'kw': r['t'] + r['d']}
        x, z = x; r = aru_s.get(x)
        if not r or not r['k']: return None
        o = {'t': q, 'q': r['d'], 'd': [a['d'] for a in r['k']], 's': 'お悩みのページを見る', 'h': '#v=soudan/' + x, 'kw': ''}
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
    tsuka = {r.get('m') for g in b.values() for r in g['l']}; tsuka_d = {r['h'] for g in b.values() for r in g['l']}
    G = lambda t: 4 * bool(re.search('学級会|議題|司会|話合い|計画委員', t))
    saga = [{'t': m['dai'], 'k': m['toi'] + m['bunrui'] + m['matome'], 'h': '#v=manabu/%d' % i} for i, m in enumerate(M) if i not in tsuka]
    saga += [{'t': j['t'], 'k': j['s'], 'h': '#v=jissen/' + j['id']} for j in ji_l]
    saga += [{'t': g['t'], 'k': g['d'], 'h': '#v=dogu/' + g['id']} for g in dogu if '#v=dogu/' + g['id'] not in tsuka_d]
    for r in saga: r['g'] = G(r['t'] + r['k'])
    D = {'b': b, 'ba': ba, 'saga': saga, 'kiku': '#v=soudan/'}

    # ── 資料（中の名前は manabu のまま。みんなの学びは、お悩みから開く） ──
    bun = ['学級会・話し合い']
    for m in M:
        if m['bunrui'] not in bun: bun.append(m['bunrui'])
    manabi = [{'t': m['dai'], 'b': m['bunrui'], 'm': m['matome'], 'k': m['kuwashiku'], 'hi': m['hi'], 'sa': (m.get('sagasu') or {}).get('kotoba'), 'p': m['pointo'], 'q': m['toi'],
               'z': m['zu'] if (m.get('zu') or {}).get('kata') in ('nagare', 'kurabe', 'eda', 'wa') else None} for m in M]
    hi = lambda d: '%d/%d' % (d.month, d.day)
    hon = lambda n: '\n\n'.join(x for x in (n.get('summary'), n.get('body')) if x)
    lists = {
     'news': {'t': 'ニュース', 'l': [{'hi': hi(n['d']), 't': n.get('home') or n['title'], 'id': 'n-' + n['_file'][:-3], 'd': hon(n), 's': n['source'], 'u': n['url'],
               'f': [list(x) for x in B.news_shiryo(n)]} for n in kiji]},
     'kenkyu': {'t': '研究会', 'l': [{'hi': hi(k['d']), 't': k['ja'], 's': k['basho'], 'h': 'atsumaru.html#ima'} for k in ken]
                + [{'t': '各地の研究会をさがす', 's': '日本地図から', 'h': 'atsumaru.html#kai'}]},
     'monka': {'t': '文科省資料', 'l': [{'t': t, 's': s, 'h': h} for t, s, h in (
       ('答申を図解と原文で読む', '特別活動の章・特活の歩みも', 'toshin-an.html'),
       ('ほかの教科の答申', '11の教科', 'toshin-an-kyouka.html'),
       ('文科省の資料', '学習指導要領・解説など', 'shiru.html#monka')) if os.path.exists(os.path.join(B.YOMU, h)) or h.startswith('shiru')]}}
    manabu = [{'i': 'kai', 't': '特活しらべ', 's': '全国の先生の声', 'iro': '#EAF5FA', 'h': 'shirabe.html'}, {'i': 'hajime', 't': '特活とは', 's': 'はじめて学ぶ人に', 'iro': '#EDF5EC', 'h': 'shiru.html#about'}, {'id': 'monka', 'i': 'monka', 't': '文科省資料', 's': '答申・学習指導要領', 'iro': '#EDF5EC'},
     {'id': 'news', 'i': 'news', 't': 'ニュース', 's': '特活のいま', 'iro': '#F7E3D9'}, {'id': 'kenkyu', 'i': 'nittei', 't': '研究会', 's': '日程と各地の会', 'iro': '#FBF2D8'}]
    manabu.sort(key=lambda r: ('文科省資料', 'ニュース', '研究会', '特活しらべ', '特活とは').index(r['t']))
    chip = lambda l, jun: ['すべて'] + [x for x in jun if any(r['g'] == x for r in l)] + sorted({r['g'] for r in l} - set(jun))
    line = B.LINKS['LINE_OC']
    Z = {'hana': hana, 'dogu': dogu, 'jissen': ji_l, 'soudan': soudan, 'manabi': manabi, 'bun': bun, 'manabu': manabu, 'list': lists, 'kiku': 'komari.html#kiku', 'line': line,
         'chip': {'dogu': chip(dogu, ['議題', '司会・計画', '話合い・振り返り']), 'jissen': chip(ji_l, ['学級会', '学級活動(2)', '学級活動(3)', '児童会', 'クラブ', '学校行事'])},
         'ico': {k: ico(k) for k in {r['i'] for r in manabu} | {'komari', 'hanashi', 'bansho'}}}

    # ── 差しかえ ──
    i = html.index('<header class="hero"'); f = html.index('<footer class="foot"')
    ue = '''<header class="zt" id="ue"><div class="zt-uchi"><div class="ue-migi"></div><h1 class="zt-h"><button type="button" class="zt-na" id="zt-na">みんなの特活ひろば<small>（仮）</small></button></h1><div class="zt-dai" id="zt-dai"></div>
<nav class="zt-tab" aria-label="ページ">%s</nav><a class="zt-okuru" href="okuru.html#okuru">%s</a></div></header>''' % (
     ''.join('<button type="button" data-t="%s">%s%s</button>' % (k, ico(s), ji(n)) for k, s, n in TAB), ji('実践を送る'))
    # 最新情報（開いてすぐ見える大きな枠。PC は3件・スマホは2件。困りごとを押すと、ここが答えに変わる）
    #   古くなった話は、ニュースの .md に machiuke: false と書くと、ここにだけ出ない
    sn = [r for r, n in zip(lists['news']['l'], kiji) if n.get('machiuke') != 'false'][:3]
    sin = '<div class="zn-ue">%s<h2>%s</h2><a href="#v=manabu/news">%s</a></div>%s' % (ico('news'), ji('最新情報'), ji('ぜんぶ見る'), ''.join(
        '<a class="zn-a" href="#v=manabu/%s"><time>%s</time><b>%s</b></a>' % (n['id'], n['hi'], esc(n['t'])) for n in sn))
    iri = '''<section class="ir"><div class="ir-uchi"><div class="ir-app" id="ir-app" data-s="ie"><div class="ir-hida"><p class="ir-toi">%s</p><div class="ir-ba" id="ir-ba" role="group" aria-label="活動をえらぶ">%s</div><div class="ir-6" id="ir-6">%s</div>
<form class="ir-s" id="ir-s" role="search"><label for="ir-si">特活のことをさがす</label><input id="ir-si" type="search" autocomplete="off" enterkeyhint="search" placeholder="ことばでさがす"></form></div>
<div class="ir-p" id="ir-p"><div class="ir-e" id="ir-e">%s</div></div></div></div></section>''' % (ji('何で困っていますか？'),
     ''.join('<button type="button" aria-pressed="%s">%s</button>' % ('false' if n else 'true', ji(na)) for n, (na, _) in enumerate(BAMEN)),
     ''.join('<button type="button" data-k="%s" data-b="%d"%s aria-pressed="false" style="background:%s">%s%s</button>' % (k, n, ' hidden' if n else '', b[k]['iro'], ico(k), ji(b[k]['na'])) for n, ks in enumerate(ba) for k in ks)
     + '<a class="ir-hoka" id="ir-hoka" hidden href="#v=soudan/">%s%s</a>' % (ico('komari'), ji('ほかのこと')), sin)
    shin = [('soudan/' + soudan[0]['id'], soudan[0]['t'], '相談')] if soudan else []
    shin += [('jissen/' + ji_l[0]['id'], ji_l[0]['t'], '実践')] if ji_l else []
    shin += [('manabu/kenkyu', ken[0]['ja'], '次の研究会')] if ken else []
    sh = '<div class="zv"><div class="zv-ue"><h2>%s</h2></div><div class="zv-l zv-l--3">%s</div></div>' % (ji('新しく届いたもの'), ''.join(
        '<a class="zv-g" href="#v=%s"><span>%s<small>%s</small></span></a>' % (v, esc(t), ji(s)) for v, t, s in shin))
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
