from html import escape
import json
from trapped import COLLECTIONS

def build_features(root, rows, base):
    template = (root/'index.html').read_text()
    header = template[template.index('<header'):template.index('</header>')+9]
    def dual(ja,en):
        return f'<span data-ja="{escape(ja,quote=True)}" data-en="{escape(en,quote=True)}">{escape(ja)}</span>'
    films = [r for r in rows if r['format']=='film' and r['rating_category']=='horror' and r.get('rating') is not None]
    def ranks(key):
        pool = films if key!='story' else [r for r in rows if r['format']=='film' and r['rating_category']=='non_horror' and r.get('story') is not None]
        scores = sorted(pool,key=lambda r:(-r[key],-(r['postedAt'] or 0),r['id']))[:5]
        cards=[]
        for row in scores:
            rank=1+sum(m[key]>row[key] for m in scores)
            cards.append(f'<a class="rank" data-review="{row["id"]}" href="reviews/{row["id"]}.html"><img loading="lazy" src="{escape(row["posterUrl"])}" alt=""><strong>{rank}</strong>{dual(row["jp"],row["en"])}<small><span class="rank-rating"> {row["rating"]:g}/5</span><span class="rank-{key if key=="story" else "scare"}"> {row["story" if key=="story" else "scare"]:g}/5</span></small></a>')
        return ''.join(cards)
    by_id = {r['id']: r for r in rows}
    editions = []
    for slug,titles,intros,picks in COLLECTIONS:
        cover = "assets/haunted-home-weekly.webp" if slug == "haunted-homes" else "posters/open-water-2003.jpg" if slug == "trapped-films" else by_id[picks[0][0]]["posterUrl"]
        editions.append(dict(slug=slug,title=titles,intro=intros,cover=cover))
    payload = json.dumps(editions,ensure_ascii=False).replace('<',r'\u003c')
    archive = ''.join(f'<a class="weekly-film" data-edition="{slug}" href="{slug}.html"><img loading="lazy" alt="" src="{escape("assets/haunted-home-weekly.webp" if slug=="haunted-homes" else by_id[picks[0][0]]["posterUrl"])}">{dual(*titles)} ↗</a>' for slug,titles,intros,picks in COLLECTIONS)
    page = f'''<!doctype html><html lang="ja"><head><meta charset="utf-8"><link rel="icon" href="assets/favicon.ico?v=63fb4b993e" sizes="16x16 32x32 48x48"><link rel="icon" type="image/png" sizes="192x192" href="assets/favicon-192.png?v=63fb4b993e"><link rel="icon" type="image/png" sizes="32x32" href="assets/favicon-32.png?v=63fb4b993e"><link rel="apple-touch-icon" sizes="180x180" href="assets/apple-touch-icon.png?v=63fb4b993e"><meta name="theme-color" content="#d9f5f4"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>特集・ランキング | HORAMI CINEMA</title><meta name="description" content="テーマ別映画特集とホラみのおすすめ度・怖さランキング。"><meta property="og:image" content="{base}assets/og-cover-v22.png"><link rel="canonical" href="{base}features.html"><link rel="stylesheet" href="styles.css?v=micro1"><link rel="stylesheet" href="cinema-nav.css?v=cm30b"><link rel="stylesheet" href="features.css?v=cm30b"><script defer src="analytics.js?v=19"></script><script defer src="drop-catalog.js?v=micro1"></script><script defer src="features.js?v=cm30b"></script><script defer src="poster-cdn.js?v=cm20"></script><script defer src="cinema-nav.js?v=cm30a"></script><script async data-goatcounter="https://horami-cinema.goatcounter.com/count" src="//gc.zgo.at/count.js"></script><link rel="stylesheet" href="journal-theme.css?v=micro1"><link rel="stylesheet" href="unified.css?v=cm30b"><script defer src="ticket-store.js?v=cm30b"></script></head><body class="features-page"><div class="page-scenery" aria-hidden="true"></div>{header}<main class="features"><h1>{dual('特集・ランキング','Features & rankings')}</h1><a class="feature-story" id="story" href="trapped-films.html"><div>{dual('今週の特集','This week’s feature')}<h2>{dual('逃げ場のない映画６選','Six films with no way out')}</h2>{dual('海、密室、地上600メートル。どこなら耐えられる？','Open water, a sealed pod, or a tower. Where would you last longest?')} <small id="feature-action">特集を読む ↗</small></div><img src="posters/open-water-2003.jpg" alt=""></a><section id="edits" class="drop-directory" hidden><div class="directory-heading"><h2>Cinema Drops</h2><button type="button" id="directory-toggle" aria-controls="directory-links" aria-expanded="false"></button></div><nav id="directory-links" aria-label="Cinema Drops"></nav></section><section id="weekly-picks" class="rankings" hidden></section><script type="application/json" id="editions">{payload}</script><div class="rank-switch"><button data-list="horror" aria-pressed="true">{dual('ホラー・スリラー','Horror & thriller')}</button><button data-list="story" aria-pressed="false">{dual('非ホラー · ストーリー度','Beyond horror · Story')}</button></div><p>{dual('映画のみ各5本。同点は同順位で、最近の投稿から掲載。','Five films per list. Ties share a rank, with recent posts shown first.')}</p><div class="rankings" id="horror"><section class="rating-list"><h2>{dual('ホラみのおすすめ順','Horami’s highest rated')}</h2>{ranks('rating')}</section><section class="scare-list"><h2>{dual('ホラー度が高い順','Highest scare scores')}</h2>{ranks('scare')}</section></div><div class="rankings" id="story-ranks" hidden><section><h2>{dual('ストーリー度が高い順','Highest story scores')}</h2>{ranks('story')}</section></div><section><h2>{dual("特集を読む" ,"Browse features")}</h2>{archive}</section></main></body></html>'''
    (root/'features.html').write_text(page)
    return base+'features.html'
