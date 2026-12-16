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
from trapped import site_header, COLLECTIONS, PICKS, build_collection
collection_ids = {pick[0] for pick in PICKS}
from features import build_features
urls.append(build_features(ROOT, rows, BASE))
urls.extend(build_collection(ROOT, rows, BASE))
# The same explicit aliases drive browser storage, shared URLs and static redirects.
store=(ROOT/'ticket-store.js').read_text()
aliases=json.loads(re.search(r'const reviewAliases=(\{.*?\});',store,re.S)[1])
history=json.loads((ROOT/'data/review-history.json').read_text())
ids={r['id'] for r in rows}
assert len(ids)==len(rows) and not ids.intersection(aliases)
assert set(aliases.values())<=ids and all(re.fullmatch('[a-zA-Z0-9_-]+',i) for i in aliases)
from datetime import datetime,timezone,timedelta
def past(m,en):
 notes=[]
 for original in history.get(m['id'],[]):
  if original['id']==m['id']:continue
  key='reviewEn' if en else 'review'
  date=datetime.fromtimestamp(original['postedAt'],tz=timezone(timedelta(hours=9))).date().isoformat() if original.get('postedAt') else ''
  source=original.get('sourceUrl','')
  link=f'<a href="{esc(source)}" target="_blank" rel="noopener">{"Film information" if en else "作品情報の出典"} ↗</a>' if source.startswith('https://') else ''
  notes.append(f'<details class="past-review"><summary>{"Earlier review" if en else "過去のレビュー"}　{date}</summary><p class="review-text">{esc(original[key])}</p><small>{esc(original["id"])} · {link}</small></details>')
 return ''.join(notes)
discovery=json.loads((ROOT/'data/discovery.json').read_text())
themes={x['id']:x for x in json.loads((ROOT/'data/themes.json').read_text())}
bookmark_icon='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg>'
share_icon='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3m-4 4 4-4 4 4M7 10H5v11h14V10h-2"/></svg>'
book_icon='<svg viewBox="0 0 20 20" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M10 5Q6 2 1 4v12q5-2 9 1 4-3 9-1V4q-5-2-9 1v12"/></svg>'
def compact_score(label,value,icon):
 number='—' if value is None else f'{value:.1f}'
 return f'<span class="compact-score"><span class="score-value">{icon}<strong>{number}</strong></span><b>{label}</b></span>'
def related(m,en):
 tags=list(dict.fromkeys(discovery.get(m["id"],{}).get("tags",[])))
 picks=[]
 for row in rows:
  shared=[tag for tag in tags if tag in discovery.get(row["id"],{}).get("tags",[])]
  if shared and row["id"]!=m["id"]:
   picks.append((row,shared))
 if not picks:return ""
 picks.sort(key=lambda pair:-len(pair[1]))
 heading="You may also love" if en else "この作品が好きなら"
 items=[]
 for row,shared in picks[:3]:
  title=esc(row["en" if en else "jp"])
  image=row.get('posterUrl','')
  src='../'+image.removeprefix('./') if image.startswith(('./posters/','posters/')) else image if image.startswith('https://') else ''
  art=f'<img loading="lazy" referrerpolicy="no-referrer" src="{esc(src)}" alt="">' if src else ''
  reason=themes.get(shared[0],{}).get("en" if en else "ja","")
  meta=esc(row.get("year"))+(' · '+esc(reason) if reason else '')
  label="Save ticket" if en else "チケットを保存"
  items.append(f'<article class="related-card" data-similar="{row["id"]}"><a href="{row["id"]}{"-en" if en else ""}.html"><span class="related-art"><span class="related-placeholder" aria-hidden="true">{title}</span>{art}</span><span class="related-title">{title}</span><span class="related-meta">{meta}</span></a><button type="button" class="related-save glass-icon" data-save="{row["id"]}" aria-label="{label} · {title}">{bookmark_icon}</button></article>')
 eyebrow='' if en else '<span>YOU MAY ALSO LOVE</span>'
 return f'<section class="related-films"><header class="related-heading">{eyebrow}<h2>{heading}</h2></header><div class="related-grid">{"".join(items)}</div></section>'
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
   if key=='review':parts+=past(m,en)
  if en and not text('review'):parts+='<p>English review coming soon.</p>'
  rating=m.get('rating');scare=m.get('scare')
  stars=compact_score('Recommended' if en else 'おすすめ度',rating,'<span class="score-star" aria-hidden="true">★</span>')
  ghosts=compact_score('Story' if en else 'ストーリー度',m.get('story'),book_icon) if m['rating_category']=='non_horror' else compact_score('Scare' if en else 'ホラー度',scare,'<img src="../assets/ghost.svg" alt="">')
  collection_link = ''.join(f'<p><a href="../{slug}{suffix}.html">{esc(titles[int(en)])} →</a></p>' for slug,titles,_,picks in COLLECTIONS if any(pick[0]==m['id'] for pick in picks))
  other=m['id']+('' if en else '-en')+'.html'
  structured={'@context':'https://schema.org','@type':'Review','author':{'@type':'Person','name':'ホラみちゃん'},'itemReviewed':{'@type':'TVSeries' if m.get('format')=='series' else 'Movie','name':title},'inLanguage':lang,'reviewBody':text('review'),'url':url}
  if rating is not None:structured['reviewRating']={'@type':'Rating','ratingValue':rating,'bestRating':5,'worstRating':0}
  source=f'<p><a href="{esc(m.get("sourceUrl"))}" rel="noopener" target="_blank">{"Source" if en else "出典"} ↗</a></p>' if (m.get('sourceUrl') or '').startswith('https://') else ''
  insta=f'<a data-track="instagram" href="{esc(m.get("instagramUrl"))}" target="_blank" rel="noopener">Instagram ↗</a>' if (m.get('instagramUrl') or '').startswith('https://www.instagram.com/') else ''
  page=f'''<!doctype html><html lang="{lang}"><head><meta charset="utf-8"><link rel="icon" href="../assets/favicon.ico?v=63fb4b993e" sizes="16x16 32x32 48x48"><link rel="icon" type="image/png" sizes="192x192" href="../assets/favicon-192.png?v=63fb4b993e"><link rel="icon" type="image/png" sizes="32x32" href="../assets/favicon-32.png?v=63fb4b993e"><link rel="apple-touch-icon" sizes="180x180" href="../assets/apple-touch-icon.png?v=63fb4b993e"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>{esc(title)} | HORAMI CINEMA</title><meta name="description" content="{esc(description)}"><link rel="canonical" href="{url}"><link rel="alternate" hreflang="ja" href="{BASE}reviews/{m['id']}.html"><link rel="alternate" hreflang="en" href="{BASE}reviews/{m['id']}-en.html"><meta property="og:title" content="{esc(title)} | HORAMI CINEMA"><meta property="og:description" content="{esc(description)}"><meta property="og:image" content="{esc(image)}"><meta property="og:url" content="{url}"><meta property="og:type" content="article"><meta name="twitter:card" content="summary_large_image"><link rel="stylesheet" href="../styles.css?v=news14"><script type="application/ld+json">{json.dumps(structured,ensure_ascii=False).replace('<','\\u003c')}</script><script defer src="../poster-cdn.js?v=cm20"></script><script src="../collection-save.js?v=cm30a1" defer></script><script src="../analytics.js?v=19" defer></script><script src="../vod-ui.js?v=watch407" defer></script><script src="../review-vod.js?v=watch407" defer></script><script data-goatcounter="https://horami-cinema.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script><link rel="stylesheet" href="../rating-vod-polish.css?v=watch407"><link rel="stylesheet" href="../journal-theme.css?v=13"><link rel="stylesheet" href="../unified.css?v=cm30a1"><script defer src="../ticket-store.js?v=cm30a1"></script><link rel="stylesheet" href="../cinema-nav.css?v=cm30a"><script defer src="../cinema-nav.js?v=cm30a"></script></head><body><div class="page-scenery" aria-hidden="true"></div>{site_header(ROOT,lang,other,"../")}<main class="review-page"><div class="film-hero"><img src="{esc('../'+m['posterUrl'].removeprefix('./') if m.get('posterUrl','').startswith(('./posters/','posters/')) else image)}" alt="{esc(title)}"></div><h1>{esc(title)}</h1><p class="byline">{esc(m.get('year'))} · {("Series" if en else "シリーズ") if m["format"]=="series" else ("Film" if en else "映画")} · {"HORAMI ratings" if en else "HORAMIの評価"}</p><div class="modal-ratings compact-ratings">{stars}{ghosts}</div><div class="review-actions"><button class="glass-primary" type="button" data-save="{m['id']}">{"Save ticket" if en else "チケットを保存"}</button><button class="glass-icon" type="button" data-share-review aria-label="{"Share: copy link" if en else "共有：URLをコピー"}" title="{"Copy link" if en else "URLをコピー"}">{share_icon}</button><details class="review-more"><summary class="glass-icon" aria-label="{"More actions" if en else "その他の操作"}">···</summary><div class="review-menu"><button type="button" data-mark="{m['id']}">{"Mark watched" if en else "鑑賞済みにする"}</button><a href="{other}">{"日本語で読む" if en else "Englishで読む"}</a></div></details></div><p>{esc(text('hook'))}</p>{parts}<h2 id="watch" tabindex="-1">{'Where to watch · Japan' if en else 'どこで観られる？ · 日本'}</h2><div class="vod-links" data-title="{esc(m['jp'])}" data-year="{esc(m['year'])}" data-format="{m['format']}" data-vod-id="{m['id']}"></div><a class="vod-search" data-track="vod-search/{m['id']}" href="https://www.google.com/search?hl=ja&amp;gl=jp&amp;q={quote(m['jp']+' '+str(m['year'] or '')+' 日本 配信')}" target="_blank" rel="noopener">{'Check current availability' if en else '最新の配信先を確認する'} ↗</a>{related(m,en)}{source}<p>{insta}</p><p class="fine">{'What stayed with you? Find immersive horror reels and fresh reviews on' if en else 'この映画、どう感じた？ 没入型ホラーリールと新着レビューは'} <a href="https://www.instagram.com/dontlookback25/" target="_blank" rel="noopener">Instagram ↗</a></p>{collection_link}<a href="../index.html?lang={lang}">{'Explore more reviews' if en else 'ほかのレビューを探す'} →</a></main></body></html>'''
  (out/name).write_text(page)
 links.append(f'<a href="{m["id"]}.html">{esc(m["jp"])}</a> <a href="{m["id"]}-en.html">English</a>')
(out/'index.html').write_text('<!doctype html><html lang="ja"><meta charset="utf-8"><link rel="icon" href="../assets/favicon.ico?v=63fb4b993e" sizes="16x16 32x32 48x48"><link rel="icon" type="image/png" sizes="192x192" href="../assets/favicon-192.png?v=63fb4b993e"><link rel="icon" type="image/png" sizes="32x32" href="../assets/favicon-32.png?v=63fb4b993e"><link rel="apple-touch-icon" sizes="180x180" href="../assets/apple-touch-icon.png?v=63fb4b993e"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>全作品 | HORAMI CINEMA</title><link rel="canonical" href="https://horami55555.github.io/horami_cinema/reviews/index.html"><meta name="description" content="HORAMI CINEMAの映画レビューを全作品一覧から探せます。各作品の日本語・英語レビューはこちら。"><link rel="stylesheet" href="../styles.css?v=news14"><script data-goatcounter="https://horami-cinema.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script><link rel="stylesheet" href="../journal-theme.css?v=13"><body><div class="page-scenery" aria-hidden="true"></div><main class="review-page"><a href="../index.html"><img class="signature-ghost" src="../assets/horami-brand-ghost.svg" alt=""> HORAMI CINEMA</a><a href="../tickets.html">My Tickets</a><h1>全作品 / All reviews</h1><a href="../contact.html">お問い合わせ</a> · <a href="../contact-en.html">Contact</a>'+''.join('<p>'+x+'</p>' for x in links)+'</main></html>')
# Keep public URLs, excluding aliases and the device-only album from the sitemap.
for retired,representative in aliases.items():
 for lang,suffix,label in [('ja','','代表レビューへ'),('en','-en','Read the review')]:
  path=representative+suffix+'.html'
  target=BASE+'reviews/'+path
  (out/(retired+suffix+'.html')).write_text(f'<!doctype html><html lang="{lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{label} · HORAMI CINEMA</title><link rel="canonical" href="{target}"><meta http-equiv="refresh" content="0;url={path}"><a href="{path}">{label}</a></html>')
(ROOT/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join('<url><loc>'+esc(u)+'</loc></url>' for u in urls)+'</urlset>')
site=ROOT/'_site'
if site.exists():shutil.rmtree(site)
site.mkdir()
for pattern in ['*.html','*.css','*.js','sitemap.xml']:
 for f in ROOT.glob(pattern):shutil.copy2(f,site/f.name)
for folder in ['assets','data','posters','reviews']:
 if (ROOT/folder).exists():shutil.copytree(ROOT/folder,site/folder)
print(f'Built {len(rows)} reviews / {len(rows)*2} bilingual pages')
