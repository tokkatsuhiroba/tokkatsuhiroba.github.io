# -*- coding: utf-8 -*-
"""卒業式の歌（2026-12-30・見本。まだ公開していない）

「みんなでつくる 卒業式の歌 曲集」（Google フォーム）の答えを読み、同じ曲を1つにまとめて
src/uta/uta.json に書き、ページ src/yomu/uta.html にする。資料の入口は、このページが有るときだけ出る。

  python3 uta.py                … 答えを読んで（Actions の Secret「UTA_CSV」）ページを作る
  python3 uta.py --csv 答え.csv … 手もとの CSV で試す
  python3 uta.py --kaku         … 答えは読まず、今の uta.json からページだけ作る
  python3 uta.py --mihon        … にせのデータ（mihon.csv）でページを作る。★できたページはコミットしない

決まり
  ・残すのは 曲名・作曲者・校種と歌った人 だけ。送った時こくも残さない。歌詞は集めない・載せない。
  ・学校名・先生や子どもの名前・URL のようなものが入った曲は載せない（件数だけ知らせる。中身はログに出さない）。
    載せたいときは、回答の表のその欄を直す。載せたくない曲は、表に「載せない」の列を足して何か書く。
  ・読めなかったとき・0件のときは、前の一覧のままにする。
"""
import csv, io, json, os, re, sys, unicodedata, urllib.request
ROOT = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(ROOT, 'src', 'uta')
B = os.path.join(ROOT, 'src', 'shirabe', 'buhin')
DATA = os.path.join(D, 'uta.json')
YOMU = os.path.join(ROOT, 'src', 'yomu', 'uta.html')
DARE = ['小・卒業生', '小・在校生', '中・卒業生', '中・在校生', '高・卒業生', '高・在校生']
DAME = re.compile(r'https?:|www\.|[@＠]|\d{2,4}-\d{2,4}-\d{3,4}|[小中高]学校|高校|[市区町村都道府県]立')
DAME_HITO = re.compile(r'先生|教諭|校長|学校|年生|\d年|\d組|児童|生徒|保護者|担任')


def seiri(s):
    return re.sub(r'\s+', ' ', s or '').strip()


def kagi(s):
    # 「旅立ちの日に…」は「旅立ちの日に」と別の曲なので、点々は消さずに1つの字にそろえる
    s = re.sub(r'[.・･]{2,}', '…', unicodedata.normalize('NFKC', s))
    return re.sub(r'[\s・･、,。.!?~〜ー\-「」『』"\'（）()]', '', s).lower()


def naosu(k, s, hyo):
    """調べて分かった作曲者と曲名に直す（naoshi.json）。「不明」か、moto に書いた名前のときだけ。"""
    for x in hyo:
        if kagi(k) in map(kagi, x['k']) and (s == '不明' or kagi(s) in map(kagi, x['moto'] + [x['ni'][1]])):
            return x['ni']
    return k, s


def ngword():
    p = os.path.join(ROOT, 'src', '_ngword.txt')
    return [w.strip() for w in io.open(p, encoding='utf-8') if w.strip() and not w.startswith('#')] if os.path.exists(p) else []


def matomeru(text):
    """答えの CSV → [{'k': 曲名, 's': 作曲者, 'd': [歌った人]}]（新しく届いた曲が上）と、載せなかった件数。"""
    rows = list(csv.reader(io.StringIO(text)))
    if not rows:
        return [], 0
    retsu, yame = {}, None
    for i, a in enumerate(rows[0]):
        m = re.search(r'(曲名|作曲者|歌唱者).*?(\d+)曲目', unicodedata.normalize('NFKC', a))
        if m:
            retsu.setdefault(int(m.group(2)), {})[m.group(1)] = i
        elif '載せない' in a:
            yame = i
    if not retsu or any(len(r) != 3 for r in retsu.values()):
        raise ValueError('答えの表の列が、フォームの形とちがいます')
    ng, kyoku, tometa = ngword(), [], 0
    hyo = json.load(io.open(os.path.join(D, 'naoshi.json'), encoding='utf-8'))
    for r in rows[1:]:
        r = r + [''] * (len(rows[0]) - len(r))
        if yame is not None and r[yame].strip():
            continue
        for n in sorted(retsu):
            k, s, d = (seiri(r[retsu[n][x]]) for x in ('曲名', '作曲者', '歌唱者'))
            if not k:
                continue
            s = '不明' if not s or re.match(r'^(作曲者)?(不明|わからない|分からない|\?|？|-|なし)$', s) else s
            if d not in DARE or len(k) > 40 or len(s) > 30 or DAME.search(k + '\n' + s) or DAME_HITO.search(s) or any(w in k + '\n' + s for w in ng):
                tometa += 1
                continue
            kyoku.append((*naosu(k, s, hyo), d))
    # 同じ曲をまとめる。作曲者が「不明」の曲は、同じ名前の曲が1つだけ有れば、そこに入れる
    mono = {}
    for k, s, d in kyoku:
        if s != '不明':
            mono.setdefault(kagi(k), set()).add(kagi(s))
    out = {}
    for k, s, d in kyoku:
        aru = mono.get(kagi(k), set())
        key = (kagi(k), next(iter(aru)) if s == '不明' and len(aru) == 1 else kagi(s))
        o = out.setdefault(key, {'k': k, 's': s, 'd': []})
        if o['s'] == '不明':
            o['s'] = s
        if d not in o['d']:
            o['d'].append(d)
    l = list(out.values())[::-1]
    for o in l:
        o['d'].sort(key=DARE.index)
    return l, tometa


def kaku(l, mihon=False):
    if not l:
        print('  卒業式の歌　… まだ曲が無いので、ページは出しません')
        return
    rd = lambda *p: io.open(os.path.join(*p), encoding='utf-8').read()
    t = (rd(D, 'hinagata.html').replace('<!--OBI-->', rd(B, 'obi.html')).replace('/*OBI_CSS*/', rd(B, 'obi.css'))
         .replace('<!--MIHON-->', '<p class="ut-mihon">見本です。曲名も作曲者も、にせのデータです。</p>' if mihon else '')
         .replace('/*UTA*/[]', json.dumps(l, ensure_ascii=False).replace('</', '<\\/')))
    io.open(YOMU, 'w', encoding='utf-8', newline='\n').write(t)
    print('  卒業式の歌　… %d曲をページに' % len(l))


def main():
    a = sys.argv[1:]
    if '--mihon' in a:
        return kaku(matomeru(io.open(os.path.join(D, 'mihon.csv'), encoding='utf-8').read())[0], True)
    mae = json.load(io.open(DATA, encoding='utf-8')) if os.path.exists(DATA) else []
    if '--kaku' not in a:
        try:
            if '--csv' in a:
                text = io.open(a[a.index('--csv') + 1], encoding='utf-8-sig').read()
            else:
                url = os.environ.get('UTA_CSV', '').strip()
                if not url:
                    raise ValueError('答えの場所（UTA_CSV）がありません')
                with urllib.request.urlopen(url, timeout=30) as r:
                    text = r.read().decode('utf-8-sig')
            l, tometa = matomeru(text)
            if tometa:
                print('  ⚠ 名前や学校名のようなものが入った曲など %d件は、載せていません（回答の表を見てください）' % tometa)
            if l:
                mae = l
                io.open(DATA, 'w', encoding='utf-8', newline='\n').write(json.dumps(l, ensure_ascii=False, indent=1) + '\n')
            else:
                print('  ⚠ 答えが0件でした。前の一覧のままにします')
        except Exception as e:
            # URL が出ないよう、種類だけを知らせる
            print('  ⚠ 答えを読めませんでした（前の一覧のまま）：%s' % (e if isinstance(e, ValueError) and 'http' not in str(e) else type(e).__name__))
    kaku(mae)


if __name__ == '__main__':
    main()
