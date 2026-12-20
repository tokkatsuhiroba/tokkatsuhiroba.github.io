# -*- coding: utf-8 -*-
"""みんなの特活しらべ（2026-12-13）

グループで取ったアンケート（Google フォーム）の答えを読み、**数のまとめだけ**を
src/shirabe/<id>.json の kekka に書き、ページ（src/yomu/shirabe.html）と
LINE に貼ったときの絵（src/ogp/ogp-shirabe-MMDD.png）を作ります。

  python3 shirabe.py                 … 答えを読んで、まとめて、ページと絵を作る
  python3 shirabe.py --csv club-kaisu=答え.csv   … 手もとの CSV で試す
  python3 shirabe.py --kaku          … 答えは読まず、今のまとめからページと絵だけ作る

決まり
  ・生の答え（1行ずつ）は、どこにも残しません。残すのは数だけです。
  ・都道府県ごとの数は出しません（学校が分かるため）。地方でまとめ、
    2校までの地方は「1〜2校」と出します。
  ・"kokai": true のしらべだけをページに出します。1つも無ければ、
    ページと絵を消します（サイトの「押した先」は出しません）。
  ・答えの表の場所（CSV の URL）は Actions の Secret
    「SHIRABE_CSV_<ID>」（例：SHIRABE_CSV_CLUB_KAISU）に入れます。
    リポジトリには書きません。
  ・読めなかったときは、前のまとめのままにします（空の返事で数を消さない）。
"""
import csv, datetime, glob, io, json, os, re, shutil, subprocess, sys, tempfile, urllib.request

ROOT = os.path.dirname(os.path.abspath(__file__))
DIR = os.path.join(ROOT, 'src', 'shirabe')
YOMU = os.path.join(ROOT, 'src', 'yomu', 'shirabe.html')
OGP = os.path.join(ROOT, 'src', 'ogp')

CHIHO = [
    ('北海道・東北', '北海道 青森 岩手 宮城 秋田 山形 福島'),
    ('関東', '茨城 栃木 群馬 埼玉 千葉 東京 神奈川'),
    ('中部', '新潟 富山 石川 福井 山梨 長野 岐阜 静岡 愛知'),
    ('近畿', '三重 滋賀 京都 大阪 兵庫 奈良 和歌山'),
    ('中国・四国', '鳥取 島根 岡山 広島 山口 徳島 香川 愛媛 高知'),
    ('九州・沖縄', '福岡 佐賀 長崎 熊本 大分 宮崎 鹿児島 沖縄'),
]
KEN = [(k, c) for c, ks in CHIHO for k in ks.split()]
# 県の名前を書かずに市だけ書く人がいる（政令市など）
SHI = [(s, k) for k, ss in [('北海道', '札幌'), ('宮城', '仙台'), ('埼玉', 'さいたま 川口 川越'), ('千葉', '船橋 柏 松戸'),
       ('神奈川', '横浜 川崎 相模原 横須賀'), ('静岡', '浜松'), ('愛知', '名古屋 豊田 岡崎'), ('大阪', '堺 東大阪'),
       ('兵庫', '神戸 姫路 尼崎 西宮'), ('福岡', '北九州'), ('東京', '八王子 町田 世田谷 練馬 江東 港区')]
       for s in ss.split()]


def kyou():
    return (datetime.datetime.utcnow() + datetime.timedelta(hours=9)).date().isoformat()


def ken_yomu(s):
    """「東京都」「東京」「東京都江東区」などから都道府県を1つ。読めなければ None。"""
    s = (s or '').strip()
    for k, c in KEN:
        if s.startswith(k):
            return k, c
    for shi, k in SHI:          # 「横浜市」のように市だけで書いた答え
        if s.startswith(shi):
            return k, dict(KEN)[k]
    for k, c in KEN:            # 「江東区（東京）」のような書き方
        if k in s:
            return k, c
    return None


def kazu_yomu(s):
    s = (s or '').translate(str.maketrans('０１２３４５６７８９', '0123456789'))
    m = re.search(r'\d+', s)
    return int(m.group()) if m else None


def retsu_sagasu(atama, kotoba):
    for i, a in enumerate(atama):
        if kotoba in a:
            return i
    raise SystemExit('✕ 答えの表に「%s」をふくむ列がありません（列：%s）' % (kotoba, ' / '.join(atama)))


def matomeru(s, text):
    rows = list(csv.reader(io.StringIO(text)))
    if not rows:
        return None
    atama, rows = rows[0], [r for r in rows[1:] if any(x.strip() for x in r)]
    ik = retsu_sagasu(atama, s['retsu']['ken'])
    iz = retsu_sagasu(atama, s['retsu']['kazu'])
    kubun = [[na, 0] for na, _, _ in s['kubun']]
    chiho = dict((c, 0) for c, _ in CHIHO)
    kens, yomenai, wakaranai = {}, 0, 0
    for r in rows:
        r += [''] * (max(ik, iz) + 1 - len(r))
        n = kazu_yomu(r[iz])
        if n is None:
            yomenai += 1
            continue
        for j, (_, lo, hi) in enumerate(s['kubun']):
            if lo <= n <= hi:
                kubun[j][1] += 1
                break
        kc = ken_yomu(r[ik])
        if kc:
            kens[kc[0]] = kens.get(kc[0], 0) + 1
            chiho[kc[1]] += 1
        else:
            wakaranai += 1
    kaito = sum(b[1] for b in kubun)
    def hyo(n):
        return '0校' if n == 0 else ('1〜2校' if n <= 2 else '%d校' % n)
    ch = [[c, hyo(chiho[c])] for c, _ in CHIHO]
    if wakaranai:
        ch.append(['都道府県が分からない', hyo(wakaranai)])
    def haba(n):
        return '1〜2校' if n <= 2 else ('3〜9校' if n <= 9 else '10校〜')
    # 地図に出すのは「はば」だけ（何校か・何回かは出さない）
    kenbetsu = dict((k, haba(n)) for k, n in kens.items())
    return {'hi': kyou(), 'kaito': kaito, 'ken': len(kens), 'kubun': kubun,
            'chiho': ch, 'kenbetsu': kenbetsu, 'yomenai': yomenai}


def csv_tori(s, tegaki):
    if s['id'] in tegaki:
        return io.open(tegaki[s['id']], encoding='utf-8-sig').read()
    url = os.environ.get('SHIRABE_CSV_' + s['id'].upper().replace('-', '_'), '').strip()
    if not url:
        return None
    with urllib.request.urlopen(url, timeout=30) as r:
        return r.read().decode('utf-8-sig')


def yomikomu():
    out = []
    for p in sorted(glob.glob(os.path.join(DIR, '*.json'))):
        out.append((p, json.load(io.open(p, encoding='utf-8'))))
    return out


def chrome():
    for c in [os.environ.get('CHROME', ''),
              '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
              shutil.which('google-chrome') or '', shutil.which('chromium') or '',
              shutil.which('chromium-browser') or '']:
        if c and os.path.exists(c):
            return c
    raise SystemExit('✕ Chrome が見つかりません（LINE の絵を作れません）')


E_T = """<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><style>
body{margin:0;width:1200px;height:630px;background:#FCFBF7;font-family:"Hiragino Maru Gothic ProN","Zen Maru Gothic","Noto Sans CJK JP",sans-serif;color:#1C1C1A;box-sizing:border-box;padding:44px 64px;position:relative}
h1{font-size:50px;margin:0 0 4px}p{font-size:28px;color:#63625C;margin:0 0 26px}
.g{display:grid;grid-template-columns:200px 1fr 230px;gap:14px 20px;align-items:center;font-size:30px}
.b{height:44px;background:#3A6EA5;border-radius:0 8px 8px 0;min-width:4px}.t{background:#1F5C3F}.n{font-weight:700}
.f{position:absolute;left:64px;bottom:30px;font-size:24px;color:#63625C}
</style></head><body><h1>{dai}</h1><p>答えた学校 {kaito}校・{hi} 朝の集計</p><div class="g">{gyo}</div>
<div class="f">みんなの特活しらべ｜みんなの特活ひろば（仮）</div></body></html>"""


def hi_ja(s):
    y, m, d = s.split('-')
    return '%d月%d日' % (int(m), int(d))


def e_tsukuru(s, saki):
    k = s['kekka']
    mx = max([b[1] for b in k['kubun']] + [0])
    gyo = ''.join('<span>%s</span><div><div class="b%s" style="width:%s%%"></div></div><span class="n">%d校%s</span>'
                  % (na, ' t' if n == mx and mx else '', (n * 100.0 / mx) if mx else 0, n,
                     '（最多）' if n == mx and mx else '')
                  for na, n in k['kubun'])
    h = E_T.replace('{dai}', s['dai']).replace('{kaito}', str(k['kaito'])).replace('{hi}', hi_ja(k['hi'])).replace('{gyo}', gyo)
    d = tempfile.mkdtemp()
    f = os.path.join(d, 'e.html')
    io.open(f, 'w', encoding='utf-8').write(h)
    subprocess.run([chrome(), '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-sandbox',
                    '--window-size=1200,630', '--screenshot=' + saki, 'file://' + f],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if not os.path.exists(saki) or os.path.getsize(saki) < 5000:
        raise SystemExit('✕ LINE の絵がうまく作れませんでした（%s）' % saki)


def kesu_ogp(nokosu=None):
    for p in glob.glob(os.path.join(OGP, 'ogp-shirabe-*.png')):
        if os.path.basename(p) != nokosu:
            os.remove(p)


def kaku(shirabe, yomu=YOMU, ogp=OGP, mihon=False):
    deru = [s for _, s in shirabe if (s.get('kokai') or mihon) and s.get('kekka')]
    if not deru:
        if os.path.exists(yomu):
            os.remove(yomu)
        kesu_ogp()
        print('  しらべ　… 公開するものはありません（ページは出しません）')
        return
    e = 'ogp-shirabe-%s.png' % deru[0]['kekka']['hi'].replace('-', '')[4:]
    os.makedirs(ogp, exist_ok=True)
    if not mihon:
        kesu_ogp(e)
    if not os.path.exists(os.path.join(ogp, e)):
        e_tsukuru(deru[0], os.path.join(ogp, e))
    b = os.path.join(DIR, 'buhin')
    obi = io.open(os.path.join(b, 'obi_sprite.html'), encoding='utf-8').read() + io.open(os.path.join(b, 'obi.html'), encoding='utf-8').read()
    obi = obi.replace(' obi-ima"', '"').replace(' aria-current="page"', '')
    obi = re.sub(r'href="#([a-z]+)"', r'href="\1.html#\1"', obi)
    if mihon:
        obi = re.sub(r'href="([a-z]+\.html[^"]*)"', r'href="https://tokkatsuhiroba.github.io/\1"', obi)
    k0 = deru[0]['kekka']
    dai = 'みんなの%sしらべ｜みんなの特活ひろば（仮）' % deru[0].get('mijika', deru[0]['dai'])
    setsu = 'グループで取ったアンケートを、数でまとめました（%s 朝の集計・答えた学校 %d校）' % (hi_ja(k0['hi']), k0['kaito'])
    t = io.open(os.path.join(DIR, 'hinagata.html'), encoding='utf-8').read()
    t = (t.replace('<!--OBI-->', obi)
          .replace('/*OBI_CSS*/', io.open(os.path.join(b, 'obi.css'), encoding='utf-8').read())
          .replace('/*DAI*/', dai.replace('"', '&quot;')).replace('/*SETSU*/', setsu.replace('"', '&quot;'))
          .replace('/*E*/', e)
          .replace('<!--MIHON-->', '<p class="ms-mihon">見本です。数はすべて、にせの数です。</p>' if mihon else '')
          .replace('/*SHIRABE*/[]', json.dumps([dict((x, s[x]) for x in ('id', 'dai', 'mijika', 'toi', 'shimekiri', 'tani', 'toshin', 'yarikata', 'yarikata_saki', 'kekka') if x in s) for s in deru], ensure_ascii=False)))
    if mihon:
        t = t.replace('https://tokkatsuhiroba.github.io//*E*/', e).replace('https://tokkatsuhiroba.github.io/' + e, e)
    io.open(yomu, 'w', encoding='utf-8', newline='\n').write(t)
    print('  しらべ　… %d件をページに（%s）・LINE の絵 %s' % (len(deru), os.path.relpath(yomu, ROOT), e))


def main():
    a = sys.argv[1:]
    tegaki = {}
    if '--csv' in a:
        for x in a[a.index('--csv') + 1:]:
            if x.startswith('--'):
                break
            i, p = x.split('=', 1)
            tegaki[i] = p
    shirabe = yomikomu()
    if '--kaku' not in a:
        for p, s in shirabe:
            if not (s.get('kokai') or s['id'] in tegaki):
                continue
            try:
                text = csv_tori(s, tegaki)
            except Exception as e:
                print('  ⚠ %s の答えを読めませんでした（前のまとめのまま）：%s' % (s['id'], e))
                continue
            if text is None:
                print('  ⚠ %s の答えの場所（SHIRABE_CSV_%s）がありません（前のまとめのまま）'
                      % (s['id'], s['id'].upper().replace('-', '_')))
                continue
            k = matomeru(s, text)
            mae = s.get('kekka') or {}
            if not k or (k['kaito'] == 0 and mae.get('kaito')):
                print('  ⚠ %s の答えが0件でした。前のまとめ（%s校）のままにします' % (s['id'], mae.get('kaito')))
                continue
            s['kekka'] = k
            io.open(p, 'w', encoding='utf-8', newline='\n').write(json.dumps(s, ensure_ascii=False, indent=2) + '\n')
            print('  しらべ　… %s：%d校・%d都道府県（読めない答え %d件）' % (s['id'], k['kaito'], k['ken'], k['yomenai']))
    kaku(shirabe)


if __name__ == '__main__':
    main()
