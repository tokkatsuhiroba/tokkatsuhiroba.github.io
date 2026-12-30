#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""答申の本文（文部科学省のPDF）を、言葉で引ける形（src/downloads/toshin-genbun.json）にする。
   python3 src/genbun/tsukuru.py <honbun.pdf>      要るもの：PyMuPDF。答申が変わったときだけ動かす。
   字は原文のまま（行の折り返しだけをつなぐ）。p は紙に印刷されたページ番号。"""
import fitz, json, os, re, sys
D = fitz.open(sys.argv[1])
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'downloads')
# 章の名前（短く）・PDFの何枚目から・教科のページの名前
SHO = [('tokkatsu', '特別活動', 349), ('hajime', '第1部 これからの方向', 1), ('sousoku', '総則', 96), ('youji', '幼児教育', 107), ('tokushi', '特別支援教育', 119),
       ('tsushin', '高校の通信制', 130), ('kokugo', '国語', 131), ('shakai', '社会', 148), ('sansu', '算数・数学', 167), ('rika', '理科', 185), ('risu', '理数', 199),
       ('seikatsu', '生活', 204), ('geijutsu', '音楽・図画工作など', 216), ('katei', '家庭', 227), ('joho', '情報・技術', 239), ('taiiku', '体育・保健', 268),
       ('gaikokugo', '外国語', 280), ('sangyo', '産業教育', 291), ('doutoku', '道徳', 305), ('sougou', '総合', 323), ('futoko', '不登校', 370), ('tokusai', '特異な才能', 390)]
jun = sorted(range(len(SHO)), key=lambda i: SHO[i][2])
def sho(n):
    r = jun[0]
    for i in jun:
        if SHO[i][2] <= n: r = i
    return r
MARU = re.compile(r'^[⚫●•・◼■➢✓\uf000-\uf0ff]\s*$')
ATAMA = re.compile(r'^(（[※0-9０-９ア-ン一二三四五六七八九十]|\([0-9０-９]|＜|<|【|※|[①-⑳➀-➉]|[０-９0-9]{1,2}[．.]|[●■◼・○◯▶➢✓⇒→])')
P, mae = [], ''
HB = {}          # 字ごとの幅（字の大きさ＝1）。言葉に重ねる色を、字にぴったり合わせるため
hako = lambda g, n: [round(g['x0']), round(g['y0']), round(g['x1']), round(g['y1']), n]     # 紙面の中の場所（言葉に色を付けるため）
def dan(pg, G):
    """2段組みなら、左の段・右の段の四角 [x0,y0,x1,y1] を2つ。図などが まん中をまたぐページは None（1枚で見せる）。"""
    E = [d['rect'] for d in pg.get_drawings() if d['rect'].height > 3 or d['rect'].width > 60] + [fitz.Rect(i['bbox']) for i in pg.get_image_info()]
    E = [r for r in E if r.width < 740 and r.width > 1]
    # まん中をまたぐ大きな見出し（紙の上のはし）だけは、別の帯にして先に見せる
    M = [g for g in G if g['y1'] < 60 and g['x0'] < 390 and g['x1'] > 402]; U = max([g['y1'] for g in M] or [0]); G = [g for g in G if g['y0'] >= U - 2 or not M]; E = [r for r in E if r.y1 > U + 2]
    O = [[min(195, round(min(g['x0'] for g in M)) - 8), max(0, round(min(g['y0'] for g in M)) - 4), max(585, round(max(g['x1'] for g in M)) + 8), round(U) + 4]] if M else []
    for x in sorted(range(378, 416), key=lambda v: abs(v - 396)):
        if any(g['x0'] < x - 1 and g['x1'] > x + 1 for g in G) or any(r.x0 < x - 4 and r.x1 > x + 4 for r in E): continue
        C = []
        for a, b in ((0, x), (x, 780)):
            q = [(g['x0'], g['y0'], g['x1'], g['y1']) for g in G if a <= g['x0'] < b] + [tuple(r) for r in E if a - 4 <= r.x0 < b and r.y1 < 520]
            if len(q) < 4: return None
            C.append([max(a, round(min(v[0] for v in q)) - 8), max(0, round(min(v[1] for v in q)) - 8), min(b, round(max(v[2] for v in q)) + 8), min(540, round(max(v[3] for v in q)) + 8)])
        return O + C
for n, pg in enumerate(D, 1):
    G = []
    for b in pg.get_text('rawdict')['blocks']:
        for l in b.get('lines', []):
            ji = [(c, s) for s in l['spans'] for c in s['chars']]
            for c, s in ji: HB.setdefault(c['c'], []).append((c['bbox'][2] - c['bbox'][0]) / s['size'])
            t = ''.join(c['c'] for c, _ in ji); t = re.sub(r'[\u3000 \t]+', ' ', t).strip()
            if not t: continue
            x0, y0, x1, y1 = l['bbox']; s = max(l['spans'], key=lambda s: len(s['chars']))
            miru = [c['bbox'] for c, _ in ji if c['c'].strip()]; x0, x1 = miru[0][0], miru[-1][2]
            if y0 > 500 and x0 > 700 and re.match(r'^\d+$', t): continue          # ページ番号
            if y1 < 24 and s['size'] < 15 and len(t) < 14 and 'Bold' not in s['font']: continue   # 上の教科名
            G.append(dict(t=t, x0=x0, y0=y0, x1=x1, y1=y1, y=(y0 + y1) / 2, z=s['size'], b='Bold' in s['font'], c=0 if x0 < 392 else 1))
    w = dan(pg, G)
    maru = [g for g in G if MARU.match(g['t'])]; G = [g for g in G if not MARU.match(g['t'])]
    for g in G: g['m'] = any(m['c'] == g['c'] and abs(m['y'] - g['y']) < 7 and 0 < g['x0'] - m['x0'] < 40 for m in maru)
    for g in G: g['n'] = g['z'] < 10.3
    G.sort(key=lambda g: (g['c'], g['n'], round(g['y'] / 4), g['x0']))
    haba = {c: max([g['x1'] for g in G if g['c'] == c and g['x1'] < (400 if c == 0 else 800)] or [0]) for c in (0, 1)}
    R, q = [], None
    for g in G:
        k = 'n' if g['n'] else 'h' if g['b'] and g['z'] > 11.5 else 'b' if g['m'] else 'p'
        tsuzuki = (q and q['c'] == g['c'] and q['n'] == g['n'] and q['b'] == g['b'] and abs(q['z'] - g['z']) < 1 and 0 < g['y'] - q['y'] < g['z'] * 1.75
                   and q['x1'] > haba[g['c']] - 3.2 * g['z'] and not g['m'] and not ATAMA.match(g['t']))
        if tsuzuki:
            a = R[-1][1]; sp = ' ' if re.search(r'[A-Za-z,.]$', a) and re.match(r'[A-Za-z]', g['t']) else ''
            R[-1][1] = a + sp + g['t']; R[-1][2].append(hako(g, len(sp + g['t'])))
        else: R.append([k, g['t'], [hako(g, len(g['t']))]])
        q = g
    dai = next((re.sub(r'\s', '', t) for k, t, _ in R if k == 'h' and len(t) > 3), '')
    if dai: mae = dai
    P.append({'p': n - 1, 'c': sho(n), 't': (dai or mae)[:60], 'd': R, **({'w': w} if w else {})})
e = {}
for f in os.listdir(OUT):
    m = re.match(r'toshin-an-(?:[a-z]+-)?honbun-p(\d+)\.webp$', f)
    if m: e[int(m.group(1)) - 1] = f
# 紙面の絵：教科の図解で使っている絵があればそれを、無ければ作る（16色・字がつぶれない形）
import io
from PIL import Image
for x in P:
    if x['p'] not in e:
        f = 'toshin-genbun-p%d.webp' % (x['p'] + 1)
        if not os.path.exists(os.path.join(OUT, f)):
            px = D[x['p']].get_pixmap(matrix=fitz.Matrix(2, 2)); im = Image.frombytes('RGB', (px.width, px.height), px.samples)
            im.quantize(16, dither=0).convert('RGB').save(os.path.join(OUT, f), 'WEBP', lossless=True, method=6)
        e[x['p']] = f
    x['e'] = e[x['p']]
hb = {k: round(sorted(v)[len(v) // 2], 2) for k, v in HB.items()}; hb = {k: v for k, v in hb.items() if abs(v - 1) > .03}
json.dump({'hb': hb, 'sho': [[a, b, c - 1] for a, b, c in SHO], 'p': P}, open(os.path.join(OUT, 'toshin-genbun.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(P), 'ページ', sum(len(t) for x in P for _, t, _h in x['d']), '字', len(e), '枚の絵')
