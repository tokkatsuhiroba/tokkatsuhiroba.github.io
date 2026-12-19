#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
新しく増えたものを、アプリに通知する（Firebase Cloud Messaging）

    python3 tsuchi.py <今回の feed.json> [--tameshi]

  ・サイトの build.yml から、組み立てのあとに呼ぶ
  ・いま公開されている app-feed.json と見くらべ、増えたものだけ送る
  ・送り先は「話題（topic）」。アプリの設定でオンにした人にだけ届く
      jissen / komari / goods / news  … みんなへ
      toi-<合いことばのハッシュ24字>   … 困りごとを書いた本人へ「答えが届きました」
  ・Secret「FIREBASE_SA」（サービスアカウントのJSON）が無ければ、何もしない
  ・--tameshi … 送らずに、送る中身だけ表示する
"""
import json, os, sys, urllib.request

SITE = 'https://tokkatsuhiroba.github.io/'
MAX = 6   # 1回に送る通知の上限（たくさん届いた日に鳴りすぎないように）

MIDASHI = {
    'jissen': ('新しい実践が届きました', '新しい実践が{n}件届きました'),
    'komari': ('新しい困りごとが届きました', '新しい困りごとが{n}件届きました'),
    'goods':  ('学級会グッズが増えました', '学級会グッズが{n}点増えました'),
    'news':   ('特活のニュース', '特活のニュースが{n}件'),
}


def mae_no_feed():
    try:
        with urllib.request.urlopen(SITE + 'app-feed.json', timeout=20) as r:
            return json.load(r)
    except Exception as e:
        print(f'  前の app-feed.json を読めません（{e}）。初回とみなして、通知は送りません。')
        return None


def tsukuru(ima, mae):
    mae_ids = {(i['shu'], i['id']) for i in mae.get('items', [])}
    shinki = [i for i in ima.get('items', []) if (i['shu'], i['id']) not in mae_ids]
    out = []
    for shu, (h1, hn) in MIDASHI.items():
        xs = [i for i in shinki if i['shu'] == shu]
        if not xs:
            continue
        if len(xs) == 1:
            out.append({'topic': shu, 'title': h1, 'body': xs[0]['title'], 'url': xs[0]['url']})
        else:
            out.append({'topic': shu, 'title': hn.format(n=len(xs)),
                        'body': '、'.join(x['title'] for x in xs[:3]) + ('…' if len(xs) > 3 else ''),
                        'url': xs[0]['url'].split('#')[0]})
    for i in shinki:
        if i['shu'] == 'kotae' and i.get('toi_nushi'):
            out.append({'topic': 'toi-' + i['toi_nushi'], 'title': 'あなたの困りごとに答えが届きました',
                        'body': i.get('desc', ''), 'url': i['url']})
    return out[:MAX]


def token(sa):
    from google.oauth2 import service_account
    import google.auth.transport.requests
    c = service_account.Credentials.from_service_account_info(
        sa, scopes=['https://www.googleapis.com/auth/firebase.messaging'])
    c.refresh(google.auth.transport.requests.Request())
    return c.token


def okuru(sa, msgs):
    tok = token(sa)
    url = f"https://fcm.googleapis.com/v1/projects/{sa['project_id']}/messages:send"
    for m in msgs:
        body = {'message': {
            'topic': m['topic'],
            'notification': {'title': m['title'], 'body': m['body'][:120]},
            'data': {'url': m['url']},
            'apns': {'payload': {'aps': {'sound': 'default'}}},
        }}
        req = urllib.request.Request(url, data=json.dumps(body).encode(), method='POST',
                                     headers={'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json'})
        try:
            with urllib.request.urlopen(req, timeout=20) as r:
                print(f"  ✓ {m['topic']}：{m['title']}")
        except Exception as e:
            print(f"  ✕ {m['topic']}：{e}")   # 1件失敗しても、公開は止めない


def main():
    ima = json.load(open(sys.argv[1], encoding='utf-8'))
    tameshi = '--tameshi' in sys.argv
    mae = mae_no_feed()
    if mae is None:
        return
    msgs = tsukuru(ima, mae)
    if not msgs:
        print('  通知：増えたものはありません')
        return
    if tameshi:
        for m in msgs:
            print('  （送らない）', m)
        return
    sa = os.environ.get('FIREBASE_SA', '').strip()
    if not sa:
        print('  通知：Secret FIREBASE_SA が無いので送りません')
        return
    okuru(json.loads(sa), msgs)


if __name__ == '__main__':
    main()
