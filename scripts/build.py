"""Build static bilingual review pages from the current editable JSON."""
import json,html,shutil,re
from pathlib import Path
from urllib.parse import quote,urljoin
ROOT=Path(__file__).resolve().parents[1]
BASE='https://horami55555.github.io/horami_cinema/'
rows=json.loads((ROOT/'data/reviews.json').read_text())
out=ROOT/'reviews';out.mkdir(exist_ok=True)
esc=lambda x:html.escape(str(x or ''),quote=True)
urls=[BASE,BASE+'index-en.html',BASE+'contact.html',BASE+'contact-en.html',BASE+'quiz.html',BASE+'gacha.html',BASE+'coming-soon.html',BASE+'reviews/index.html']
from trapped import COLLECTIONS, PICKS, build_collection
collection_ids = {pick[0] for pick in PICKS}
from features import build_features
urls.append(build_features(ROOT, rows, BASE))
urls.extend(build_collection(ROOT, rows, BASE))
links=[]
for m in rows:
 assert re.fullmatch(r'[A-Za-z0-9_-]+',m['id']), 'Unsafe review ID'
 for en in [False,True]:
  lang='en' if en else 'ja';title=m['en' if en else 'jp'];suffix='-en' if en else '';name=m['id']+suffix+'.html';url=BASE+'reviews/'+name;urls.append(url)
  text=lambda key:m.get(key+('En' if en else ''),'') or ''
  description=(text('synopsis') or text('review') or title)[:155]
  image=urljoin(BASE,m.get('posterUrl') or 'assets/crystal-ribbons.png')
  parts=''
  for key,ja,eng in [('review','ホラみちゃんの本音','My thoughts'),('synopsis','あらすじ','Synopsis'),('cast','出演者','Cast'),('trivia','豆知識','Trivia')]:
   if text(key):parts+=f'<h2>{eng if en else ja}</h2><p class="review-text">{esc(text(key))}</p>'
  if en and not text('review'):parts+='<p>English review coming soon.</p>'
  rating=m.get('rating');scare=m.get('scare')
  stars=''
  if rating is not None:stars=f'<span class="rating-row"><b>{'Recommended' if en else 'おすすめ度'}</b><span class="rating-stars"><span class="star-track">☆☆☆☆☆<span style="width:{rating/5*100}%">★★★★★</span></span><small>{rating}/5</small></span></span>'
  ghosts=''
  if m['rating_category']=='non_horror':
   story=m['story']
   label='Story' if en else 'ストーリー度'
   ghosts=f'<span class="rating-row"><b>{label}</b><span class="rating-stars"><span class="star-track">☆☆☆☆☆<span style="width:{story/5*100}%">★★★★★</span></span><small>{story}/5</small></span></span>'
  elif scare is not None:
   icons=''.join(f'<span class="ghost-unit"><img src="../assets/ghost.svg" alt=""><span style="width:{max(0,min(1,scare-i))*100}%"><img src="../assets/ghost.svg" alt=""></span></span>' for i in range(5))
   ghosts=f'<span class="rating-row"><b>{"Scare" if en else "ホラー度"}</b><span class="ghost-rating">{icons}<small>{scare}/5</small></span></span>'
  collection_link = ''.join(f'<p><a href="../{slug}{suffix}.html">{esc(titles[int(en)])} →</a></p>' for slug,titles,_,picks in COLLECTIONS if any(pick[0]==m['id'] for pick in picks))
  other=m['id']+('' if en else '-en')+'.html'
  structured={'@context':'https://schema.org','@type':'Review','author':{'@type':'Person','name':'ホラみちゃん'},'itemReviewed':{'@type':'TVSeries' if m.get('format')=='series' else 'Movie','name':title},'inLanguage':lang,'reviewBody':text('review'),'url':url}
  if rating is not None:structured['reviewRating']={'@type':'Rating','ratingValue':rating,'bestRating':5,'worstRating':0}
  source=f'<p><a href="{esc(m.get("sourceUrl"))}" rel="noopener" target="_blank">{"Source" if en else "出典"} ↗</a></p>' if (m.get('sourceUrl') or '').startswith('https://') else ''
  insta=f'<a data-track="instagram" href="{esc(m.get("instagramUrl"))}" target="_blank" rel="noopener">Instagram ↗</a>' if (m.get('instagramUrl') or '').startswith('https://www.instagram.com/') else ''
  page=f'''<!doctype html><html lang="{lang}"><head><meta charset="utf-8"><link rel="icon" href="../assets/favicon.ico?v=63fb4b993e" sizes="16x16 32x32 48x48"><link rel="icon" type="image/png" sizes="192x192" href="../assets/favicon-192.png?v=63fb4b993e"><link rel="icon" type="image/png" sizes="32x32" href="../assets/favicon-32.png?v=63fb4b993e"><link rel="apple-touch-icon" sizes="180x180" href="../assets/apple-touch-icon.png?v=63fb4b993e"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>{esc(title)} | HORAMI CINEMA</title><meta name="description" content="{esc(description)}"><link rel="canonical" href="{url}"><link rel="alternate" hreflang="ja" href="{BASE}reviews/{m['id']}.html"><link rel="alternate" hreflang="en" href="{BASE}reviews/{m['id']}-en.html"><meta property="og:title" content="{esc(title)} | HORAMI CINEMA"><meta property="og:description" content="{esc(description)}"><meta property="og:image" content="{esc(image)}"><meta property="og:url" content="{url}"><meta property="og:type" content="article"><meta name="twitter:card" content="summary_large_image"><link rel="stylesheet" href="../styles.css?v=news14"><script type="application/ld+json">{json.dumps(structured,ensure_ascii=False).replace('<','\\u003c')}</script><script defer src="../poster-cdn.js?v=cm20"></script><script src="../collection-save.js?v=cm20" defer></script><script src="../analytics.js?v=19" defer></script><script src="../vod-ui.js?v=watch407" defer></script><script src="../review-vod.js?v=watch407" defer></script><script data-goatcounter="https://horami-cinema.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script><link rel="stylesheet" href="../rating-vod-polish.css?v=watch407"><link rel="stylesheet" href="../journal-theme.css?v=13"><link rel="stylesheet" href="../unified.css?v=20"><script defer src="../ticket-store.js?v=20"></script></head><body><div class="page-scenery" aria-hidden="true"></div><main class="review-page"><nav class="review-index"><a href="../index.html?lang={lang}"><img class="signature-ghost" src="../assets/horami-brand-ghost.svg" alt=""> HORAMI CINEMA</a><a href="../gacha.html?lang={lang}">{"Cinema Draw" if en else "シネマガチャ"}</a><a href="../coming-soon.html?lang={lang}">{"New Releases" if en else "新作映画"}</a></nav><div class="film-hero"><img src="{esc('../'+m['posterUrl'].removeprefix('./') if m.get('posterUrl','').startswith(('./posters/','posters/')) else image)}" alt="{esc(title)}"></div><h1>{esc(title)}</h1><p>{esc(m.get('year'))}</p><div class="modal-ratings">{stars}{ghosts}</div><button type="button" data-save="{m['id']}" hidden></button><p>{esc(text('hook'))}</p>{parts}{source}<h2>{'Where to watch · Japan' if en else 'どこで観られる？ · 日本'}</h2><div class="vod-links" data-title="{esc(m['jp'])}" data-year="{esc(m['year'])}" data-format="{m['format']}" data-vod-id="{m['id']}"></div><a class="vod-search" data-track="vod-search/{m['id']}" href="https://www.google.com/search?hl=ja&amp;gl=jp&amp;q={quote(m['jp']+' '+str(m['year'] or '')+' 日本 配信')}" target="_blank" rel="noopener">{'Check current availability' if en else '最新の配信先を確認する'} ↗</a><p>{insta}</p><p class="fine">{'What stayed with you? Find immersive horror reels and fresh reviews on' if en else 'この映画、どう感じた？ 没入型ホラーリールと新着レビューは'} <a href="https://www.instagram.com/dontlookback25/" target="_blank" rel="noopener">Instagram ↗</a></p>{collection_link}<a href="../index.html?lang={lang}">{'Explore more reviews' if en else 'ほかのレビューを探す'} →</a></main></body></html>'''
  (out/name).write_text(page)
 links.append(f'<a href="{m["id"]}.html">{esc(m["jp"])}</a> <a href="{m["id"]}-en.html">English</a>')
(out/'index.html').write_text('<!doctype html><html lang="ja"><meta charset="utf-8"><link rel="icon" href="../assets/favicon.ico?v=63fb4b993e" sizes="16x16 32x32 48x48"><link rel="icon" type="image/png" sizes="192x192" href="../assets/favicon-192.png?v=63fb4b993e"><link rel="icon" type="image/png" sizes="32x32" href="../assets/favicon-32.png?v=63fb4b993e"><link rel="apple-touch-icon" sizes="180x180" href="../assets/apple-touch-icon.png?v=63fb4b993e"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>全作品 | HORAMI CINEMA</title><link rel="canonical" href="https://horami55555.github.io/horami_cinema/reviews/index.html"><meta name="description" content="HORAMI CINEMAの映画レビューを全作品一覧から探せます。各作品の日本語・英語レビューはこちら。"><link rel="stylesheet" href="../styles.css?v=news14"><script data-goatcounter="https://horami-cinema.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script><link rel="stylesheet" href="../journal-theme.css?v=13"><body><div class="page-scenery" aria-hidden="true"></div><main class="review-page"><a href="../index.html"><img class="signature-ghost" src="../assets/horami-brand-ghost.svg" alt=""> HORAMI CINEMA</a><a href="../tickets.html">My Tickets</a><h1>全作品 / All reviews</h1><a href="../contact.html">お問い合わせ</a> · <a href="../contact-en.html">Contact</a>'+''.join('<p>'+x+'</p>' for x in links)+'</main></html>')
# Preserve historic Lucy URLs, including on rebuilds.
for suffix,label in [('', 'LUCY／ルーシーのレビューへ'),('-en','Read the Lucy review')]:
 target=BASE+'reviews/ig-18594718972050636'+suffix+'.html'
 (out/('ig-17884609732637681'+suffix+'.html')).write_text(f'<!doctype html><html lang="{ "en" if suffix else "ja" }"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lucy · HORAMI CINEMA</title><link rel="canonical" href="{target}"><meta http-equiv="refresh" content="0;url={target}"><a href="{target}">{label}</a></html>')
(ROOT/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join('<url><loc>'+esc(u)+'</loc></url>' for u in urls)+'</urlset>')
site=ROOT/'_site'
if site.exists():shutil.rmtree(site)
site.mkdir()
for pattern in ['*.html','*.css','*.js','sitemap.xml']:
 for f in ROOT.glob(pattern):shutil.copy2(f,site/f.name)
for folder in ['assets','data','posters','reviews']:
 if (ROOT/folder).exists():shutil.copytree(ROOT/folder,site/folder)
print(f'Built {len(rows)} reviews / {len(rows)*2} bilingual pages')
