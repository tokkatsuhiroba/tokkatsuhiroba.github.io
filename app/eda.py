#!/usr/bin/env python3
"""絵を2つの形にする（2027-01-02）。サイト（kata_a.py）とアプリ（make-www.mjs）の両方が使う。

  python3 eda.py <サイトのリポジトリ> <ページの置き場> <小さい絵の置き場>

  ・wakeru   … 実践のページに埋めこまれた写真を a/s/ の1枚ずつに分ける（見る1つぶんだけ読む。速さのため）
  ・chirashi … 研究会のチラシから、ホーム用の小さい絵と、押したときの大きい絵（-dai）を作る（切らない）
"""
import base64, glob, hashlib, json, os, re, shutil, sys

WAKERU = ('bansho.html',)
IMG = re.compile(r'(<img\b[^>]*?\bsrc=")data:image/(webp|png|jpeg);base64,([A-Za-z0-9+/=]+)(")')


def wakeru(oki):
    n = 0
    for f in WAKERU:
        p = os.path.join(oki, f)
        if not os.path.exists(p):
            continue
        d = os.path.join(oki, 'a', 's')
        os.makedirs(d, exist_ok=True)

        def kae(m):
            nonlocal n
            b = base64.b64decode(m[3])
            na = hashlib.sha1(b).hexdigest()[:16] + '.' + m[2].replace('jpeg', 'jpg')
            with open(os.path.join(d, na), 'wb') as o:
                o.write(b)
            n += 1
            return m[1] + 'a/s/' + na + m[4]
        t = IMG.sub(kae, open(p, encoding='utf-8').read())
        open(p, 'w', encoding='utf-8').write(t)
    return n


def jissen_ok(site):
    """{実践の番号: 写真}。shashin-ok.json にあって、中身が確かめたときと同じ物だけ"""
    o = {}
    ok = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shashin-ok.json'), encoding='utf-8'))
    for k, v in ok.items():
        f = os.path.join(site, 'src/bansho', k, v[0]) if k != '_' else ''
        if os.path.exists(f) and hashlib.sha1(open(f, 'rb').read()).hexdigest()[:16] == v[1]:
            o[k] = f
    return o


def moto_no_e(site):
    """{小さい絵の名前: 元の絵}。make-feed.py の 'e' と同じ名前"""
    o = {'chirashi-' + os.path.basename(f)[:-5]: f for f in glob.glob(os.path.join(site, 'src/iriguchi/poster/*.webp'))}
    for f in glob.glob(os.path.join(site, 'src/downloads/annai-*-zen-1.webp')):
        o['chirashi-' + os.path.basename(f)[:-len('-zen-1.webp')]] = f
    return o


def chirashi(site, oki):
    try:
        from PIL import Image
    except ImportError:
        print('⚠ Pillow が無いので、チラシの小さい絵は前に作った分だけ使います')
        return 0
    os.makedirs(oki, exist_ok=True)
    for k, f in jissen_ok(site).items():   # 実践の写真：切らずに小さくする
        im = Image.open(f).convert('RGB')
        im.thumbnail((336, 336), Image.LANCZOS)
        im.save(os.path.join(oki, 'j-' + k + '.webp'), quality=78, method=6)
    koko = os.path.dirname(os.path.abspath(__file__))
    for f in glob.glob(os.path.join(site, 'src/monka/*.webp')):   # 公式の資料の表紙（サイトの「特活とは」と同じ絵）
        shutil.copy(f, os.path.join(oki, 's-' + os.path.basename(f)))
    for f in glob.glob(os.path.join(koko, 'hyoshi/*.webp')):   # 答申の図解（PDF）の1ページ目
        shutil.copy(f, oki)
    l = moto_no_e(site)
    for na, f in l.items():
        im = Image.open(f).convert('RGB')
        dai = im.copy(); dai.thumbnail((1200, 1700), Image.LANCZOS); dai.save(os.path.join(oki, na + '-dai.webp'), quality=80, method=6)   # 押したときの大きいチラシ
        im.thumbnail((168, 400), Image.LANCZOS)
        im.save(os.path.join(oki, na + '.webp'), quality=82, method=6)
    return len(l)


if __name__ == '__main__':
    print('実践の写真 %d枚を分けた・チラシの小さい絵 %d枚' % (wakeru(sys.argv[2]), chirashi(sys.argv[1], sys.argv[3])))
