#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
アプリが読む「お知らせの表」(feed.json) を作る。

    python3 tools/make-feed.py <サイトのリポジトリ> <書き出し先.json>

  ・サイトの src/ の .md（ニュース・実践・グッズ・困りごと・答え）と、
    src/app.js の研究会の日程（EVENTS）を読む
  ・「いつ使うか」の月は、.md の tsuki: 欄 → なければ tools/jiki-an.json
  ・サイトの build.yml からも同じものを呼べるように、標準ライブラリだけで書く
"""
import hashlib, json, os, re, sys, glob, datetime

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = 'https://tokkatsuhiroba.github.io/'


def fm(path):
    t = open(path, encoding='utf-8').read()
    m = re.match(r'^---\n(.*?)\n---\n?(.*)$', t, re.S)
    if not m:
        return {}, t
    d = {}
    for line in m.group(1).splitlines():
        if ':' in line and not line.startswith(' '):
            k, v = line.split(':', 1)
            d[k.strip()] = v.strip()
    return d, m.group(2)


def tsuki(d, an, key):
    if d.get('tsuki'):
        return [int(x) for x in re.findall(r'\d+', d['tsuki']) if 1 <= int(x) <= 12]
    return an.get(key, [])


def hon1(body, n=80):
    s = re.sub(r'^★[^\n]*\n?', '', body, flags=re.M)
    s = re.sub(r'\s+', ' ', s).strip()
    return s[:n] + ('…' if len(s) > n else '')


def chirashi(src, moto, na):
    """チラシの絵があるものだけ、小さい絵の名前を付ける（絵は eda.py が作る）"""
    return {'e': 'chirashi-' + na} if na and os.path.exists(os.path.join(src, moto)) else {}


def files(src, d):
    return sorted(f for f in glob.glob(os.path.join(src, d, '*.md'))
                  if not os.path.basename(f).startswith('_'))


def main(site, out):
    src = os.path.join(site, 'src')
    sys.path.insert(0, HERE)
    import eda
    shashin = eda.jissen_ok(site)   # 名前や顔が無いと確かめた写真だけ
    an = json.load(open(os.path.join(HERE, 'jiki-an.json'), encoding='utf-8'))
    items = []

    for f in files(src, 'news'):
        d, b = fm(f)
        if d.get('share') == 'false':
            continue
        items.append({'shu': 'news', 'id': os.path.basename(f)[:-3], 'date': d.get('date', ''),
                      'title': d.get('home') or d.get('title', ''), 'desc': d.get('source', ''),
                      'url': 'news.html#n-' + os.path.basename(f)[:-3], 'tsuki': tsuki(d, {}, ''),
                      **chirashi(src, 'downloads/%s-zen-1.webp' % d.get('annai1', '-'), d.get('annai1', ''))})

    for f in files(src, 'jissen'):
        d, b = fm(f)
        if d.get('share') == 'false' or not d.get('bansho'):
            continue
        items.append({'shu': 'jissen', 'id': d['bansho'], 'date': d.get('date', ''),
                      'title': d.get('title', ''), 'desc': hon1(b), 'nen': d.get('grade', ''),
                      'scene': d.get('scene', ''), 'url': 'bansho.html#b-' + d['bansho'],
                      'tsuki': tsuki(d, an.get('jissen', {}), d['bansho']),
                      **({'e': 'j-' + d['bansho']} if d['bansho'] in shashin else {})})

    for f in files(src, 'goods'):
        d, b = fm(f)
        gid = os.path.basename(f)[:-3]
        items.append({'shu': 'goods', 'id': gid, 'date': d.get('date', ''),
                      'title': d.get('title', ''), 'desc': d.get('desc', ''), 'nen': d.get('nen', ''),
                      'url': 'manabu.html#goods-' + gid,
                      'tsuki': tsuki(d, an.get('goods', {}), gid)})

    komari_nushi = {}
    for f in files(src, 'komari'):
        d, b = fm(f)
        kid = os.path.basename(f)[:-3].split('_', 1)[-1]
        komari_nushi[kid] = d.get('nushi', '')
        items.append({'shu': 'komari', 'id': kid, 'date': d.get('date', ''),
                      'title': d.get('title', '') or '困りごと', 'desc': hon1(b), 'nen': d.get('grade', ''),
                      'url': 'komari.html#k-' + kid, 'tsuki': []})

    for f in files(src, 'kotae'):
        d, b = fm(f)
        aid = os.path.basename(f)[:-3].split('_', 1)[-1]
        toi = d.get('toi', '')
        items.append({'shu': 'kotae', 'id': aid, 'date': d.get('date', ''), 'toi': toi,
                      # 答えが付いた困りごとの送り主（合いことばのハッシュ）。
                      # 送り主のiPhoneにだけ「答えが届きました」を送るのに使う
                      'toi_nushi': komari_nushi.get(toi, '')[:24],
                      'title': '答えが届きました', 'desc': hon1(b),
                      'url': 'komari.html#k-' + toi, 'tsuki': []})

    # 研究会の日程（src/app.js の EVENTS と、送られた src/nittei/*.md）
    nittei = []
    try:
        js = open(os.path.join(src, 'app.js'), encoding='utf-8').read()
        m = re.search(r'var EVENTS = \[(.*?)\n  \];', js, re.S)
        for blk in re.split(r'\n\s*\n', m.group(1) if m else ''):
            na = re.search(r"\bja:'([^']*)'", blk)
            days = re.search(r"days:\[([^\]]*)\]", blk)
            url = re.search(r"\burl:'([^']*)'", blk)
            shime = re.search(r"\bdeadline:'(\d{4}-\d\d-\d\d)'", blk)   # 申込みの締切（ホームに出す）
            po = re.search(r"\bposter:'([\w-]+)'", blk)
            if na and days:
                ds = re.findall(r"'(\d{4}-\d\d-\d\d)'", days.group(1))
                if ds:
                    nittei.append({'title': na.group(1), 'day': ds[0], 'day2': ds[-1], 'url': url.group(1) if url else '', **({'shime': shime.group(1)} if shime else {}),
                                   **(chirashi(src, 'iriguchi/poster/%s.webp' % po[1], po[1]) if po else {})})
    except OSError:
        pass
    for f in files(src, 'nittei'):
        d, b = fm(f)
        day = d.get('h1') or d.get('day') or d.get('date')
        if day and d.get('na'):
            nittei.append({'title': d['na'], 'day': day[:10], 'url': d.get('url', '')})

    # みんなの学び（オープンチャットで教えあったことのまとめ）。お知らせの対象にしないよう、items とは別の表にする
    manabi, mp = [], os.path.join(src, 'manabi/manabi.json')
    BA = {'学級会・話し合い': 'gakkyu', '児童会・委員会': 'jido', 'クラブ活動': 'club', '学校行事': 'gyoji'}
    if os.path.exists(mp):
        for x in sorted(json.load(open(mp, encoding='utf-8'))['items'], key=lambda x: x.get('hi', ''), reverse=True):
            i = hashlib.sha1(x['dai'].encode()).hexdigest()[:10]
            manabi.append({'shu': 'manabi', 'id': i, 'title': x['dai'], 'desc': hon1(x.get('toi') or x['matome'], 60), 'nen': x['bunrui'],
                           'k': BA.get(x['bunrui'], ''), 'url': 'manabi.html#m-' + i, **({'qa': 1} if x.get('toi') else {})})

    items.sort(key=lambda x: x.get('date', ''), reverse=True)
    feed = {
        'v': 1,
        'tsukutta': datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).isoformat(timespec='minutes'),
        'site': SITE,
        'tema': an.get('tema', {}),
        'items': items,
        'manabi': manabi,
        'nittei': sorted(nittei, key=lambda x: x['day']),
    }
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    json.dump(feed, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f'feed.json … {len(items)}件・日程{len(nittei)}件 → {out}')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
