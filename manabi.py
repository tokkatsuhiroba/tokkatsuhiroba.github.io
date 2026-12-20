# -*- coding: utf-8 -*-
"""みんなの学び（2026-12-20）

オープンチャットのトークから取り出した学び（src/manabi/manabi.json）を、
ページ src/yomu/manabi.html にする。帯の部品は src/shirabe/buhin/ を使う。

  python3 manabi.py            … src/yomu/manabi.html を書く
  python3 manabi.py --mihon 先 … 見本（帯の行き先は本番のHP）を 先 に書く

決まり：先生の名前・学校名は入れない（検問で止める）。言葉はまとめ直したもの。
"""
import io, json, os, re, sys
ROOT = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(ROOT, 'src', 'manabi')
B = os.path.join(ROOT, 'src', 'shirabe', 'buhin')
KEYS = {'bunrui', 'katachi', 'dai', 'toi', 'matome', 'kuwashiku', 'pointo', 'zu', 'hi', 'dare', 'sagasu'}


def kenmon(items):
    ng = []
    p = os.path.join(ROOT, 'src', '_ngword.txt')
    if os.path.exists(p):
        ng = [w.strip() for w in io.open(p, encoding='utf-8') if w.strip() and not w.startswith('#')]
    for i, x in enumerate(items):
        if set(x) - KEYS:
            raise SystemExit('✕ %d件目に知らない欄 %s' % (i + 1, set(x) - KEYS))
        s = json.dumps(x, ensure_ascii=False)
        if re.search(r'https?://|@[A-Za-z0-9]|\d{2,4}-\d{2,4}-\d{3,4}', s):
            raise SystemExit('✕ %d件目に URL・メール・電話のようなものがあります：%s' % (i + 1, x['dai']))
        for w in ng:
            if w in s:
                raise SystemExit('✕ %d件目に出してはいけない語があります：%s' % (i + 1, x['dai']))


def main():
    a = sys.argv[1:]
    mihon = '--mihon' in a
    items = json.load(io.open(os.path.join(D, 'manabi.json'), encoding='utf-8'))['items']
    kenmon(items)
    obi = io.open(os.path.join(B, 'obi_sprite.html'), encoding='utf-8').read() + io.open(os.path.join(B, 'obi.html'), encoding='utf-8').read()
    obi = obi.replace(' obi-ima"', '"').replace(' aria-current="page"', '')
    obi = re.sub(r'href="#([a-z]+)"', r'href="\1.html#\1"', obi)
    if mihon:
        obi = re.sub(r'href="([a-z]+\.html[^"]*)"', r'href="https://tokkatsuhiroba.github.io/\1"', obi)
    setsu = 'オープンチャット「みんなの特活ひろば（仮）」で先生たちが教えあったことを、内容ごとに整理しました（%d件）。' % len(items)
    t = io.open(os.path.join(D, 'hinagata.html'), encoding='utf-8').read()
    t = (t.replace('<!--OBI-->', obi)
          .replace('/*OBI_CSS*/', io.open(os.path.join(B, 'obi.css'), encoding='utf-8').read())
          .replace('/*SETSU*/', setsu)
          .replace('<!--MIHON-->', '<p class="ms-mihon">見本です。まだ公開していません。</p>' if mihon else '')
          .replace('/*MANABI*/[]', json.dumps(items, ensure_ascii=False)))
    saki = a[a.index('--mihon') + 1] if mihon else os.path.join(ROOT, 'src', 'yomu', 'manabi.html')
    io.open(saki, 'w', encoding='utf-8', newline='\n').write(t)
    print('  みんなの学び … %d件を %s に' % (len(items), os.path.relpath(saki, ROOT)))


if __name__ == '__main__':
    main()
