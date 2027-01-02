#!/usr/bin/env python3
"""サイトを「A」の形（ホーム・学ぶ・お悩み）にする。build.py のあとに1回走らせる。

    python3 kata_a.py            … 公開用/ を書きかえる（何度走らせても同じ。元は build.py がいつでも作り直す）

  ・見た目と動きの部品は、iPhone アプリと同じ元（kata-a/ の中。アプリの tools/site-a/utsusu.py が写す）
  ・元のホームは annai.html（前のホーム）に残す。古い index.html#〇〇 のリンクはそちらへ送る
  ・差しこんだ所は <!--KA--> 〜 <!--/KA--> で囲む（アプリが取りこむとき、ここだけ外す）
"""
import json, os, re, shutil, subprocess, sys
H = os.path.dirname(os.path.abspath(__file__)); K = os.path.join(H, 'kata-a'); O = os.path.join(H, '公開用')
yomu = lambda p: open(p, encoding='utf-8').read()
def kaku(p, t):
    os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'w', encoding='utf-8').write(t)
MICHI = [('/app/hiroba.html', '/ichiran.html'), ('/app/nittei.html', '/nittei.html'), ('/app/douga.html', '/douga.html'), ('/site/', '/'), ('/app/', 'a/')]
def michi(t):
    for a, b in MICHI: t = t.replace(a, b)
    return t

if '<!--KA-->' in yomu(os.path.join(O, 'index.html')): sys.exit('✕ もう「A」の形です。先に python3 build.py を走らせてください。')
A = os.path.join(O, 'a'); shutil.rmtree(A, ignore_errors=True); os.makedirs(A)
for d in ('e', 't'): shutil.copytree(os.path.join(K, d), os.path.join(A, d))
for f in ('hiroba-app.js', 'icons.js', 'ui.js', 'home.js', 'hiroba.js', 'nittei.js', 'douga.js', 'owari.js'): kaku(os.path.join(A, f), michi(yomu(os.path.join(K, f))))
kaku(os.path.join(A, 'app.css'), yomu(os.path.join(K, 'app.css')) + '\n' + yomu(os.path.join(K, 'pc.css')))
kaku(os.path.join(A, 'home.css'), yomu(os.path.join(K, 'home.css')))
subprocess.run([sys.executable, os.path.join(H, 'app', 'make-feed.py'), H, os.path.join(A, 'feed.json')], check=True)
kaku(os.path.join(A, 'feed.js'), 'window.HIROBA_FEED_BUNDLE=' + yomu(os.path.join(A, 'feed.json')).strip() + ';\n'); os.remove(os.path.join(A, 'feed.json'))

sys.path.insert(0, os.path.join(H, 'app')); import eda
print('実践の写真 %d枚を分けた・チラシの小さい絵 %d枚' % (eda.wakeru(O), eda.chirashi(H, os.path.join(A, 't'))))

import hashlib
BAN = hashlib.sha1(b''.join(open(os.path.join(A, f), 'rb').read() for f in sorted(os.listdir(A)) if f.endswith(('.js', '.css')))).hexdigest()[:8]   # 中身が変わったら、古い控えを使わせない
v = lambda f: f'a/{f}?{BAN}'
WEB = '<script>window.HIROBA_WEB=1;if(/(ichiran|komari)/.test(location.pathname))document.documentElement.classList.add("ka-tabu")</script>'
TAG = ('<!--KA--><link rel="stylesheet" href="%s">%s<script src="%s"></script><script src="%s"></script><script src="%s"></script><script src="%s" blocking="render" defer></script><!--/KA-->'
       % (v('app.css'), WEB, v('feed.js'), v('icons.js'), v('hiroba-app.js'), v('owari.js')))
HEAD = re.compile(r'<head[^>]*>', re.I)

moto = yomu(os.path.join(O, 'index.html'))
# 元のホーム → annai.html（検索には新しいホームを出すので、本物の住所は新しいホームのまま）
kaku(os.path.join(O, 'annai.html'), moto.replace('<meta name="robots" content="index, follow">', '<meta name="robots" content="noindex, follow">', 1))
n = 0
for f in sorted(os.listdir(O)):
    if not f.endswith('.html') or f in ('index.html', 'app-douga.html'): continue   # app-douga は動画の枠の中だけのページ。帯やタブを付けると、動画がかくれる
    p = os.path.join(O, f); t = yomu(p)
    if not re.match(r'(toshin|uta)', f): t = re.sub(r'<link[^>]+fonts\.googleapis\.com/css[^>]*>', '', t)   # アプリと同じ決まり（図解と歌だけ残す）
    kaku(p, HEAD.sub(lambda m: m[0] + TAG, t, count=1)); n += 1

def gamen(f):   # アプリの画面を、サイトの1ページにする
    t = michi(yomu(os.path.join(K, f)))
    t = re.sub(r'\s*<script src="a/build\.js"></script>', '', t).replace('<script src="a/icons.js">', WEB + '<script src="a/icons.js">', 1)
    t = re.sub(r'(?:src|href)="a/([\w-]+\.(?:js|css))"', lambda m: m[0].split('"')[0] + '"' + v(m[1]) + '"', t)
    return re.sub(r'href="/([\w-]+\.html)', r'href="\1', t)
ICON = ''.join(re.findall(r'<link rel="(?:icon|apple-touch-icon)[^>]*>', moto))
for f, s in (('hiroba.html', 'ichiran.html'), ('nittei.html', 'nittei.html'), ('douga.html', 'douga.html')):
    t = re.sub(r'<title>(.*?)</title>', r'<title>\1｜みんなの特活ひろば</title>' + ICON, gamen(f), count=1)
    kaku(os.path.join(O, s), HEAD.sub(lambda m: m[0] + '<!--KA--><!--/KA-->', t, count=1))

# 新しいホーム：検索・LINE に出る情報（題・説明・絵・確認の札）は、元のホームのものをそのまま
atama = re.sub(r'<!--.*?-->', '', moto[moto.index('<title>'):moto.index('</head>')], flags=re.S)
atama = ''.join(re.findall(r'<title>.*?</title>|<meta [^>]*>|<link rel="(?:canonical|icon|apple-touch-icon)[^>]*>|<script type="application/ld\+json">.*?</script>', atama, re.S))
line = re.search(r'https://line\.me/ti/g2/[^"]+', moto)[0]
t = gamen('index.html')
t = re.sub(r'<title>.*?</title>', lambda m: atama, t, count=1)
t = HEAD.sub(lambda m: m[0] + '<!--KA--><script>if(location.hash.length>1&&!/^#jiki/.test(location.hash))location.replace("annai.html"+location.hash)</script><!--/KA-->', t, count=1)
t = re.sub(r'<a class="a-settei".*?</a>', '', t, count=1).replace('<h1 class="ha-bar-dai">特活ひろば</h1>', '<h1 class="ha-bar-dai">みんなの特活ひろば</h1>').replace('<body class="ha-shin">', '<body class="ha-shin st-home">')
t = re.sub(r'<div class="hj" id="hj".*?(?=<script src="a/home)', '', t, count=1, flags=re.S)
t = t.replace('</main>', f'<nav class="ka-sonota" aria-label="そのほか"><a href="{line}" target="_blank" rel="noopener noreferrer">LINEオープンチャット</a><a href="shiru.html">特活とは</a><a href="annai.html">前のホーム</a></nav></main>', 1)
assert 'st-home' in t and 'id="hj"' not in t and 'google-site-verification' in t and 'og:image' in t
kaku(os.path.join(O, 'index.html'), t)
m = os.path.join(O, 'sitemap.xml'); print(f'「A」の形にしました … {n}ページ＋ホーム・学ぶ・研究会・動画。版 {BAN}')
