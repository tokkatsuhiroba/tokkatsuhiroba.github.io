# LINE の AI に読ませる「特活の知識の束」を作る（2026-12-20）
#
#   管理人「特活の学習をめっちゃさせたい」「間違っていることは教えないものにしたい」
#   → AI を作り変えるのではなく、答えるたびに、この束から質問に合う所だけを読ませる（受け口の _line_chishiki）。
#
#   入れるもの（どれも公開されているもの）
#     ・小学校学習指導要領（平成29年告示）第6章 特別活動 の本文（国のコード表 82V12。デジタル学習指導要領のデータ）
#     ・同 解説 特別活動編（文部科学省 PDF。ページ番号つき）
#     ・ひろばの「ことばの意味」（src/kotoba.md）
#     ・ひろばの実践（src/jissen/*.md の題名・場面・学年・本文。送った先生の名前は入れない）
#     ・文部科学省 公式チャンネルの特別活動の動画（アプリの ui.js の DOUGA）
#     ・みんなの学び（オープンチャットの学びをまとめ直したもの。src/manabi/manabi.json。名前は入っていない）
#
#   使い方
#     Mac（資料の PDF や動画を変えたとき）：python3 app/make-chishiki.py <解説のPDF> <tokkatsu.json> <アプリの ui.js>
#        → 固定の束 src/chishiki/kotei.json と、出来上がり src/downloads/line-chishiki.json を作る。両方コミットする
#     組み立てのたび（ワークフロー）：python3 app/make-chishiki.py --ci
#        → 固定の束＋そのときの ことば・実践・グッズ・みんなの学び で、line-chishiki.json と LINE 用の JPEG を作り直す
#        （2026-12-20 管理人「自動反映したいな」）
import json, re, sys, glob, os

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(R, 'src', 'downloads', 'line-chishiki.json')
KAISETSU_URL = 'https://www.mext.go.jp/content/20221213-mxt_kyoiku02-100002607_014.pdf'
NAGASA = 520   # 1かけらの字数のめやす


def kizamu(text, nagasa=NAGASA):
    """文の切れ目（。）で、nagasa くらいずつに分ける"""
    bun = [b for b in re.split(r'(?<=。)', text) if b.strip()]
    out, ima = [], ''
    for b in bun:
        if ima and len(ima) + len(b) > nagasa:
            out.append(ima); ima = ''
        ima += b
    if ima.strip():
        out.append(ima)
    return out


def kaisetsu(pdf):
    import fitz
    d = fitz.open(pdf)
    kake = []
    for pi, p in enumerate(d):
        gyo = [g.strip() for g in p.get_text().split('\n')]
        gyo = [g for g in gyo if g]
        if not gyo:
            continue
        no = gyo[0] if re.fullmatch(r'\d{1,3}', gyo[0]) else ''
        if no:
            gyo = gyo[1:]
        # ページの横の見出し（短い行が続く所）を、はじめの長い行まで外す
        while gyo and len(gyo[0]) <= 9 and not gyo[0].endswith('。'):
            gyo = gyo[1:]
        t = ''.join(gyo)
        t = re.sub(r'\s+', '', t).replace('，', '、').replace('．', '。')
        if len(t) < 40:
            continue
        for k in kizamu(t):
            kake.append({'s': '解説', 'p': no, 't': k, 'f': 'kaisetsu', 'pg': pi + 1})
    return kake


# 足した公の資料（2026-12-20 管理人「いれろ！」）。PDF は手もと（iPhoneアプリ引継ぎ/LINEのAIの資料/）にだけ置く
#   （名前, ファイル, 元のアドレス, 外すページ（PDFの何枚目・1から））
TOSHIN = os.path.join('中教審20261224_答申', 'benkyo')   # 2026-12-24 の正式な答申（中教審第266号）


def toshin_erabu(i, t):
    # 答申は全教科で405ページあるので、はじめの40ページ（全体の考え方）と、特別活動にかかわるページだけ
    return i < 40 or bool(re.search(r'特別活動|学級活動|児童会|生徒会|クラブ活動|学校行事|特活', t))


SHIRYO_PDF = [
    ('指導資料', 'shidou_shiryo_sho.pdf', 'https://www.pref.hiroshima.lg.jp/uploaded/attachment/546199.pdf', [66], None),   # 66枚目は協力者の名前の一覧
    ('文科省の事例', 'mext_jirei_12.pdf', 'https://www.mext.go.jp/content/220922-mxt-kyoiku01-000025143_12.pdf', [], None),
    ('文科省の事例', 'mext_jirei_14.pdf', 'https://www.mext.go.jp/content/220922-mxt-kyoiku01-000025143_14.pdf', [], None),
    # 2026-12-20 管理人「いれてー！」
    ('評価の参考資料', 'hyoka_sankou_sho_tokkatsu.pdf', 'https://www.nier.go.jp/kaihatsu/pdf/hyouka/r020326_pri_tokubetsuk.pdf', [106, 107], None),   # 106枚目は協力者の名前
    # ★名前「答申案」「答申案の概要」は、受け口（板書を受けとる.gs）が合言葉に使っている。中身は正式な答申。名前を変えるときは受け口と同時に
    ('答申案の概要', os.path.join(TOSHIN, 'gaiyo.pdf'), '中央教育審議会 答申 概要（令和8年12月24日・中教審第266号）', [], None),
    ('答申案', os.path.join(TOSHIN, 'honbun.pdf'), '中央教育審議会「次期学習指導要領等の在り方及びその実現を支える方策等について（答申）」（令和8年12月24日・中教審第266号）', [], toshin_erabu),
]
SHIRYO_OKI = os.path.join(R, 'iPhoneアプリ引継ぎ', 'LINEのAIの資料')


def pdf_kake(path, na, hazusu, erabu=None, fkey=''):
    """公の資料の PDF を、ページ番号つきのかけらにする。見開き（8・9）は「8-9」とする。erabu(何枚目-1, 字) で使うページを選べる"""
    import fitz
    d = fitz.open(path)
    kake = []
    for i, pg in enumerate(d):
        if i + 1 in hazusu:
            continue
        raw = pg.get_text()
        if erabu and not erabu(i, raw):
            continue
        gyo = [g.strip() for g in raw.split('\n') if g.strip()]
        hashi = gyo[:3] + gyo[-3:]           # ページ番号は、ページのいちばん上か下にある（本文の「1」「3」をまちがえて拾わない）
        no = [int(re.sub(r'[・\s]', '', g)) for g in hashi if re.fullmatch(r'・?\s*\d{1,3}\s*・?', g)]
        no = sorted(set(n for n in no if 1 < n < 400))
        if len(no) >= 2 and no[-1] - no[0] == 1:
            p = '%d-%d' % (no[0], no[-1])
        elif no:
            p = str(no[0])
        else:
            p = 'PDF%d枚目' % (i + 1)
        t = ''.join(g for g in gyo if not re.fullmatch(r'・?\s*\d{1,3}\s*・?', g))
        t = re.sub(r'\s+', '', t).replace('，', '、').replace('．', '。')
        if len(t) < 40:
            continue
        for k in kizamu(t):
            x = {'s': na, 'p': p, 't': k, 'pg': i + 1}
            if fkey:
                x['f'] = fkey
            kake.append(x)
    return kake


def shiryo_tasu():
    kake = []
    for na, f, url, hazusu, erabu in SHIRYO_PDF:
        path = os.path.join(R, f) if os.sep in f else os.path.join(SHIRYO_OKI, f)
        if os.path.exists(path):
            kake += pdf_kake(path, na, hazusu, erabu, os.path.splitext(os.path.basename(f))[0] if url.startswith('http') else '')
        else:
            print('⚠ 資料がありません（入れずに作ります）：', path)
    return kake


def honbun(path):
    d = json.load(open(path, encoding='utf-8'))
    na = {s['id']: s['n'] for s in d.get('secs', [])}
    kake = []
    for sid, items in (d.get('now') or {}).items():
        t = ''.join(((i.get('n') or '') + (i.get('h') or '') + (i.get('t') or '')) for i in items)
        for k in kizamu(t):
            kake.append({'s': '学習指導要領', 'p': na.get(sid, sid), 't': k})
    return kake


def yoryo(path):
    """LINE で本文をそのまま出すための、区切りごとの本文（目標・学級活動 …）。AI を通さない"""
    d = json.load(open(path, encoding='utf-8'))
    out = []
    for sec in d.get('secs', []):
        gyo = []
        for i in (d.get('now') or {}).get(sec['id'], []):
            n, h, t = i.get('n') or '', i.get('h') or '', i.get('t') or ''
            sita = '　' * int(i.get('lv') or 0)
            gyo.append(sita + n + ('　' + h if h else '') + ('　' + t if t else ''))
        out.append({'id': sec['id'], 'n': sec['n'], 't': '\n'.join(gyo)})
    return out


def kotoba():
    s = open(os.path.join(R, 'src', 'kotoba.md'), encoding='utf-8').read()
    kake = []
    for blk in re.split(r'\n## ', s)[1:]:
        gyo = blk.strip().split('\n')
        go = gyo[0].strip()
        setsu = ''.join(g.strip() for g in gyo[1:] if g.strip() and not g.startswith('>') and not g.startswith('---'))
        if setsu:
            kake.append({'s': 'ことばの意味', 'p': go, 't': go + '：' + setsu})
    return kake


def jissen():
    kake = []
    for f in sorted(glob.glob(os.path.join(R, 'src', 'jissen', '*.md'))):
        if os.path.basename(f).startswith('_'):      # 書き方の見本（_テンプレート.md）は入れない
            continue
        s = open(f, encoding='utf-8').read()
        m = re.match(r'---\n(.*?)\n---\n(.*)', s, re.S)
        if not m:
            continue
        fm = dict(re.findall(r'^(\w+):\s*(.*)$', m.group(1), re.M))
        if fm.get('share', 'true') == 'false':
            continue
        hon = re.sub(r'[\U0001F000-\U0001FAFF☀-➿]', '', m.group(2)).strip()   # 絵文字は外す
        mae = '実践「%s」（%s・%s）' % (fm.get('title', ''), fm.get('scene', ''), fm.get('grade', ''))
        for k in kizamu(hon, 400):
            kake.append({'s': 'ひろばの実践', 'p': fm.get('title', ''), 't': mae + k})
    return kake


def manabi():
    """みんなの学び（オープンチャットで先生たちが話したことを、内容ごとにまとめ直したもの。src/manabi/manabi.json）
    2026-12-20 管理人「これ使っていいよ」。名前・学校名は manabi.py の検問で入っていない。"""
    p = os.path.join(R, 'src', 'manabi', 'manabi.json')
    if not os.path.exists(p):
        return []
    kake = []
    for x in json.load(open(p, encoding='utf-8')).get('items', []):
        dai = x.get('dai', '')
        t = 'みんなの学び「%s」（%s）%s%s' % (dai, x.get('bunrui', ''), x.get('matome', ''), x.get('kuwashiku', ''))
        if x.get('pointo'):
            t += 'ポイント：' + '／'.join(x['pointo'])
        for k in kizamu(t, 600):
            kake.append({'s': 'みんなの学び', 'p': dai, 't': k})
    return kake


def douga(uijs):
    s = open(uijs, encoding='utf-8').read()
    kake = []
    for v, t, g, n in re.findall(r"\['([\w-]{11})', '([^']+)', '([^']+)', (\d+)\]", s):
        kake.append({'s': '文科省の動画', 'p': t, 't': '文部科学省の動画「%s」（%s・%s分）。アプリの「学ぶ」→「動画」で見られる。' % (t, g, n)})
    return kake


SITE = 'https://tokkatsuhiroba.github.io/'


def jpg(src, out, ue=False):
    """LINE は WebP を出せないので、JPEG の写しを src/downloads/ に平らに作る（ワークフローが cp で写すため平らに）。
    ue=True：たての紙はページの上だけを 4:3 で切る（2026-12-20 司会台本は下半分がさかさまに印刷された折り紙で、
    まん中を出すとさかさまの字が見えた）"""
    from PIL import Image
    if not os.path.exists(src):
        return ''
    dst = os.path.join(R, 'src', 'downloads', out)
    if not os.path.exists(dst) or os.path.getmtime(dst) < max(os.path.getmtime(src), os.path.getmtime(__file__)):
        im = Image.open(src).convert('RGB')
        if ue and im.height > im.width * 0.75:
            im = im.crop((0, 0, im.width, int(im.width * 0.75)))
        if im.width > 1024:
            im = im.resize((1024, round(im.height * 1024 / im.width)), Image.LANCZOS)
        im.save(dst, 'JPEG', quality=80, optimize=True)
    return SITE + 'downloads/' + out


def fm_yomu(f):
    s = open(f, encoding='utf-8').read()
    m = re.match(r'---\n(.*?)\n---\n(.*)', s, re.S)
    if not m:
        return None, ''
    return dict(re.findall(r'^(\w+):\s*(.*)$', m.group(1), re.M)), m.group(2)


# グッズの分け方（LINE の［グッズ・資料］で選ぶ。学級会の流れの順）。決まりはここ1か所（2026-12-20 管理人「カテゴリー分けして選べるように」）
GOODS_BUNRUI = [
    ('議題を集める', ['yoshii-teian-card', 'yoshii-gidai-rei', 'yoshii-teian-riyu-board']),
    ('計画委員会・準備', ['yoshii-keikaku-iinkai', 'yoshii-katsudo-sheet', 'yoshii-katsuyaku-note']),
    ('司会・進行', ['yoshii-daihon-2nen', 'yoshii-daihon-daihyo', 'yoshii-daihon-kanji']),
    ('話合い・まとめ（先生向け）', ['yoshii-mittsu-no-shiten', 'yoshii-shumatsu-jogen']),
]


def goods_bunrui(gid):
    for na, ids in GOODS_BUNRUI:
        if gid in ids:
            return na
    return 'そのほか'


def cards(uijs):
    """相談の答えといっしょに送るカード（グッズ・実践・動画）"""
    out = []
    for f in sorted(glob.glob(os.path.join(R, 'src', 'goods', '*.md'))):
        if os.path.basename(f).startswith('_'):
            continue
        fm, hon = fm_yomu(f)
        if not fm or fm.get('share', 'true') == 'false':
            continue
        gid = os.path.splitext(os.path.basename(f))[0]
        img = jpg(os.path.join(R, 'src', 'goods', 'mihon', (fm.get('mihon') or gid) + '.webp'), 'line-goods-%s.jpg' % gid, ue=True)
        d = fm.get('desc') or fm.get('sub') or ''
        out.append({'k': 'goods', 'id': gid, 'b': goods_bunrui(gid), 't': fm.get('title', ''), 'd': d[:70], 'img': img,
                    'url': SITE + 'manabu.html#goods-' + gid, 'pdf': fm.get('pdf', ''),
                    'kw': ' '.join([fm.get('title', ''), d, fm.get('naiyo', ''), fm.get('nen', ''), hon[:300]])})
    for f in sorted(glob.glob(os.path.join(R, 'src', 'jissen', '*.md'))):
        if os.path.basename(f).startswith('_'):
            continue
        fm, hon = fm_yomu(f)
        if not fm or fm.get('share', 'true') == 'false':
            continue
        slug = fm.get('bansho', '')
        if not slug:          # 板書のページが無い実践は、カードにしない（押した先が無いため）
            continue
        img = jpg(os.path.join(R, 'src', 'bansho', slug, '01.webp'), 'line-jissen-%s.jpg' % slug) if slug else ''
        hon1 = re.sub(r'[\U0001F000-\U0001FAFF\u2600-\u27BF]', '', hon).strip()
        out.append({'k': 'jissen', 'id': slug, 't': fm.get('title', ''), 'd': (fm.get('scene', '') + '・' + fm.get('grade', '')).strip('・'),
                    'img': img, 'url': SITE + 'bansho.html#b-' + slug,
                    'kw': ' '.join([fm.get('title', ''), fm.get('scene', ''), fm.get('grade', ''), hon1[:400]])})
    if uijs:
        out += douga_cards(uijs)
    return out


def douga_cards(uijs):
    out = []
    s = open(uijs, encoding='utf-8').read()
    for v, t, g, n in re.findall(r"\['([\w-]{11})', '([^']+)', '([^']+)', (\d+)\]", s):
        out.append({'k': 'douga', 'id': v, 't': t, 'd': '%s・%s分' % (g, n), 'img': 'https://i.ytimg.com/vi/%s/hqdefault.jpg' % v,
                    'url': 'https://www.youtube.com/watch?v=' + v, 'kw': t + ' ' + g + ' 動画'})
    return out


# 固定の束（変わらない所）。Mac で PDF から作ってコミットする。組み立て（CI）はこれを読むだけ
KOTEI = os.path.join(R, 'src', 'chishiki', 'kotei.json')
MOTO = {'解説': KAISETSU_URL,
        '指導資料': SHIRYO_PDF[0][2] + '（国立教育政策研究所「みんなで、よりよい学級・学校生活をつくる特別活動 小学校編」）',
        '文科省の事例': '文部科学省 特別活動 指導事例（実践編）',
        '評価の参考資料': SHIRYO_PDF[3][2] + '（国立教育政策研究所「指導と評価の一体化」のための学習評価に関する参考資料 小学校 特別活動）',
        '答申案': SHIRYO_PDF[5][2],
        '学習指導要領': '小学校学習指導要領（平成29年告示）第6章 特別活動（学習指導要領コード 82V12・文部科学省）'}


def files():
    f = {'kaisetsu': KAISETSU_URL}
    for na, fn, url, _, _ in SHIRYO_PDF:
        if url.startswith('http'):
            f[os.path.splitext(os.path.basename(fn))[0]] = url
    return f


def kotei_tsukuru(pdf, hon, uijs):
    """Mac で：PDF・学習指導要領のデータ・アプリの動画の表から、固定の束を作る"""
    k = {'yoryo': yoryo(hon), 'kake': honbun(hon) + kaisetsu(pdf) + shiryo_tasu() + douga(uijs), 'douga_cards': douga_cards(uijs)}
    os.makedirs(os.path.dirname(KOTEI), exist_ok=True)
    json.dump(k, open(KOTEI, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(KOTEI, os.path.getsize(KOTEI) // 1024, 'KB')


def matomeru(out_path):
    """固定の束＋そのときの ことば・実践・みんなの学び・グッズ・実践のカード。組み立てのたびに作り直す（PDF は要らない）"""
    k = json.load(open(KOTEI, encoding='utf-8'))
    kake = k['kake'] + kotoba() + jissen() + manabi()
    for i, x in enumerate(kake):
        x['i'] = i
    out = {'v': 5, 'moto': MOTO, 'files': files(), 'yoryo': k['yoryo'], 'goods_bunrui': [na for na, _ in GOODS_BUNRUI],
           'cards': cards(None) + k['douga_cards'], 'kake': kake}
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    json.dump(out, open(out_path, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    kazu = {}
    for x in kake:
        kazu[x['s']] = kazu.get(x['s'], 0) + 1
    print(out_path, os.path.getsize(out_path) // 1024, 'KB', kazu)


def main():
    a = sys.argv[1:]
    if a and a[0] == '--ci':                 # 組み立て（GitHub Actions）：python3 app/make-chishiki.py --ci [出す先]
        matomeru(a[1] if len(a) > 1 else OUT)
        return
    pdf, hon, uijs = a[0:3]                  # Mac：python3 app/make-chishiki.py <解説のPDF> <tokkatsu.json> <アプリの ui.js>
    kotei_tsukuru(pdf, hon, uijs)
    matomeru(OUT)


if __name__ == '__main__':
    main()
