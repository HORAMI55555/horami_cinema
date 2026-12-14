'use strict';
const pageSize = 24;
let movies=[],lang=((new URLSearchParams(location.search).get('lang') || document.documentElement.lang)==='en'?'en':'ja'),category='all',limit=pageSize,selected=null,discovery={},lastFocus=null;
const $=s=>document.querySelector(s),t=(ja,en)=>lang==='ja'?ja:en;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const watchKey = 'horami_cinema.watchlist.v1';
function readWatchlist() {
  try {
    const ids = JSON.parse(localStorage.getItem(watchKey) || '[]');
    return new Set(Array.isArray(ids) ? ids.filter(id => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}
let watchlist = readWatchlist();
let watchOnly = false;
let catalogConfig, catalogThemes = [], activeDrop, previousHeading;
let discoveryOrder = [];
let discoveryFirstCount = 0;
const restoredHome = performance.getEntriesByType('navigation')[0]?.type === 'back_forward'
  ? history.state?.randomDiscoveryHome : null;

const isHorror = movie => movie.rating_category === 'horror';

function initializeDiscovery(reviews, posterQuality) {
  const remaining = new Map();
  for (const movie of reviews) {
    if (!remaining.has(movie.id)) remaining.set(movie.id, movie);
  }

  // If the quality file is unavailable, leave the starter batch empty.
  const eligible = movie => posterQuality !== null && (!Object.hasOwn(posterQuality, movie.id) || window.HoramiPosters?.released(movie.id));
  const clean = [...remaining.values()].filter(eligible);
  discoveryFirstCount = Math.min(pageSize, clean.length);

  const restored = [];
  for (const id of restoredHome?.ids ?? []) {
    if (remaining.has(id)) {
      restored.push(remaining.get(id));
      remaining.delete(id);
    }
  }

  const shuffled = [...remaining.values()];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const order = restored.concat(shuffled);
  const starter = order.slice(0, discoveryFirstCount);
  const horrorCount = Math.min(discoveryFirstCount, clean.filter(isHorror).length);
  if (restored.length >= discoveryFirstCount && starter.every(eligible) &&
      starter.filter(isHorror).length === horrorCount) {
    discoveryOrder = order;
    return;
  }

  const priority = order.filter(movie => eligible(movie) && isHorror(movie)).slice(0, pageSize);
  if (priority.length < discoveryFirstCount) {
    priority.push(...order.filter(movie => eligible(movie) && !isHorror(movie))
      .slice(0, discoveryFirstCount - priority.length));
  }
  const priorityIds = new Set(priority.map(movie => movie.id));
  discoveryOrder = priority.concat(order.filter(movie => !priorityIds.has(movie.id)));
}

function isDiscoveryBrowse() {
  return !activeDrop && !norm($('#search').value) && !watchOnly &&
    category === 'all' && $('#sort').value === 'browse' &&
    !$('#mood-filter').value && !$('#scare-filter').value && !Number($('#rating-filter').value);
}

window.addEventListener('pagehide', () => {
  const state = {...history.state};
  if (discoveryOrder.length && isDiscoveryBrowse()) {
    state.randomDiscoveryHome = {
      ids: discoveryOrder.map(movie => movie.id),
      limit,
      scrollY: window.scrollY
    };
  } else if (state.randomDiscoveryHome) {
    delete state.randomDiscoveryHome;
  } else {
    return;
  }
  history.replaceState(state, '');
});
const viewedDrops = new Set();
function renderDropHeading() {
  if (!activeDrop) return;
  const key = activeDrop.id+'/'+lang;
  if (previousHeading === key) return;
  previousHeading = key;
  const theme = activeDrop, heading = $('#drop-heading');
  heading.hidden = false;
  heading.innerHTML = `<img src="${esc(theme.image)}" width="${theme.imageWidth}" height="${theme.imageHeight}" alt=""><div><small>${esc(theme.label)}</small><h2>${esc(t(theme.titleJa,theme.titleEn))}</h2><p>${esc(t(theme.introJa,theme.introEn))}</p><span>${theme.ids.size}${t('作品',' titles')}</span> · <a href="index.html?lang=${lang}#collection">${t('全作品へ戻る','All films')}</a></div>`;
  if (!viewedDrops.has(key)) {window.track?.('drop_view/'+key);viewedDrops.add(key);}
}

function paintWatchButton() {
  const button = $('#watch-save');
  if (!button || !selected) return;
  const saved = watchlist.has(selected.id);
  button.setAttribute('aria-pressed', String(saved));
  button.textContent = saved ? t('✓ 観たいリストに追加済み','✓ On my watchlist') : t('＋ 観たいリストに追加','＋ Add to my watchlist');
}

const detailFilters = {'scare-filter':'','rating-filter':'0','mood-filter':'',sort:'browse'};
function syncFilterPanel(){
  const count=Object.entries(detailFilters).filter(([id,initial])=>$('#'+id).value!==initial).length;
  $('#filters-toggle').setAttribute('aria-label',t('詳細フィルター','Detailed filters')+' ('+count+')');
  $('#filter-num').textContent=count||'';
  $('#reset-filters').disabled=!count;
  $('.foot-home').href='index.html?lang='+lang;
  $('.foot-features').href='features.html?lang='+lang;
}
$('#filters-toggle').onclick=()=>{
  const panel=$('#fine-filters');
  panel.hidden=!panel.hidden;
  $('#filters-toggle').setAttribute('aria-expanded',String(!panel.hidden));
};
$('#reset-filters').onclick=()=>{
  for(const [id,initial] of Object.entries(detailFilters)) $('#'+id).value=initial;
  limit=pageSize;renderCards();$('#filters-toggle').focus();
};
function paintWatchFilter() {
  const button = $('#watch-filter');
  button.setAttribute('aria-pressed', String(watchOnly));
  button.textContent = (watchOnly ? '✓ ' : '') + t('観たいリスト','My watchlist') + ' (' + watchlist.size + ')';
}

function toggleSaved(id,place,notice) {

    if (watchlist.has(id)) watchlist.delete(id);
    else watchlist.add(id);
    try {
      localStorage.setItem(watchKey, JSON.stringify([...watchlist]));
      if(activeDrop && watchlist.has(id)) window.track?.("drop_watchlist_save/"+activeDrop.id+"/"+id);
      window.track?.((watchlist.has(id) ? "watchlist_save/" : "watchlist_remove/") + place + "/" + id);
    } catch {
      notice.textContent = t('このタブを開いている間だけ保存できます。','Saved for this tab only.');
    }
}
$('#watch-filter').onclick = () => {
  watchOnly = !watchOnly;
  limit = pageSize;
  renderCards();
};

window.addEventListener('storage', event => {
  if (event.key === watchKey || event.key === null) {
    watchlist = readWatchlist();
    paintWatchButton();
    renderCards();
  }
});
function norm(text) {
  return text.normalize('NFKC').toLowerCase()
    .replace(/[ァ-ヶ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60))
    .replace(/[\s’'‘／/・·‐‑–—-]/g, '');
}
const safeUrl=u=>/^(https:\/\/|\.?\/?posters\/)/.test(u||'')?u:'';
const stars=n=>n===null||n===undefined?'—':`<span class="rating-stars"><span class="star-track" aria-hidden="true">☆☆☆☆☆<span style="width:${n/5*100}%">★★★★★</span></span><small>${n}/5</small></span>`;
function syncHomeMetadata(language) {
 const alternate = document.querySelector('link[hreflang="' + language + '"][data-title]');
 if (!alternate) return;
 document.title = alternate.dataset.title;
 for (const node of document.querySelectorAll('meta[property="og:title"], meta[name="twitter:title"]')) node.content = alternate.dataset.title;
 for (const node of document.querySelectorAll('meta[name="description"], meta[property="og:description"], meta[name="twitter:description"]')) node.content = alternate.dataset.description;
 document.querySelector('link[rel="canonical"]').href = alternate.href;
 document.querySelector('meta[property="og:url"]').content = alternate.href;
 document.querySelector('meta[property="og:locale"]').content = language === 'en' ? 'en_US' : 'ja_JP';
 document.querySelector('meta[property="og:locale:alternate"]').content = language === 'en' ? 'ja_JP' : 'en_US';
}
function render(){
 syncHomeMetadata(lang);
 const address=new URL(location.href); address.searchParams.set('lang',lang); history.replaceState(history.state,'',address);
 for(const a of document.querySelectorAll('[data-world-ja]')) a.href=a.dataset[lang==='ja'?'worldJa':'worldEn'];
 $('.home-pick').href='gacha.html?lang='+lang;
 $('#search').setAttribute('aria-label',t('作品名・俳優名で検索','Search titles or cast')); $('#sort').setAttribute('aria-label',t('並べ替え','Sort'));
document.querySelectorAll("[data-ja]").forEach(e=>e.textContent=e.dataset[lang]);document.documentElement.lang=lang;document.querySelector('.trapped-link').href=lang==='en'?'trapped-films-en.html':'trapped-films.html';document.querySelector('.quiz-link').href='quiz.html?lang='+lang;document.querySelector('.news-link').href='coming-soon.html?lang='+lang;document.querySelector('.gacha-link').href='gacha.html?lang='+lang;$('#language').textContent=t('EN','JP');$('#headline').textContent=t('観終わっても、まだ考えちゃう。','A little fear. A lasting feeling.');$('#intro').textContent=t('ホラーが好きすぎる私の、本音レビュー。怖さも、余韻も。次に観たい一本をここで。','Horror obsessed. Always honest. Discover your next watch.');$('#collection-title').textContent=t('次に観るなら、どれ？','Find your next watch.');$('#total').textContent=movies.length+t('件の本音レビュー',' honest reviews');$('#search').placeholder=t('作品名・俳優名で検索','Search titles or cast');const sort=$('#sort').value||'browse';const opts=[['browse','ランダムに発見','Discover'],['date','投稿順','Journal order'],['rating','おすすめ度が高い順','Most recommended'],['year','公開年が新しい順','Newest release'],...(category==='horror'?[]:[
 ['story-high','ストーリー度が高い順','Story: high to low'],
 ['story-low','ストーリー度が低い順','Story: low to high']
]),...(category==='films'?[]:[['scare-high','ホラー度が高い順','Scare: high to low'],['scare-low','ホラー度が低い順','Scare: low to high']])];$('#sort').innerHTML=opts.map(([v,j,e])=>`<option value="${v}">${t(j,e)}</option>`).join('');$('#sort').value=opts.some(x=>x[0]===sort)?sort:'rating';$('#categories').innerHTML=[['all','すべて','All titles'],['horror','ホラー・スリラー','Horror & thriller'],['films','ホラー以外','Beyond horror'],['series','シリーズ','Series']].map(([v,j,e])=>`<button aria-pressed="${category===v}" data-category="${v}" class="${category===v?'chosen':''}">${t(j,e)}</button>`).join('');renderCards();if(selected)open(selected)}
const ghosts=n=>`<span class="ghost-rating" aria-label="${n} / 5">${Array.from({length:5},(_,i)=>`<span class="ghost-unit"><img src="assets/ghost.svg" alt=""><span style="width:${Math.max(0,Math.min(1,n-i))*100}%"><img src="assets/ghost.svg" alt=""></span></span>`).join('')}<small>${n}/5</small></span>`;
function matchExtra(m){const scare=$('#scare-filter').value,rating=Number($('#rating-filter').value),tag=$('#mood-filter').value;return (!rating||(m.rating??-1)>=rating)&&(!scare||(isHorror(m)&&(scare==='low'?m.scare<=2:scare==='mid'?m.scare>2&&m.scare<4:m.scare>=4)))&&(!tag||(discovery[m.id]?.tags||[]).includes(tag));}
function vod(m){const d=discovery[m.id]||{},fresh=d.checkedAt&&(Date.now()-Date.parse(d.checkedAt)<30*86400000);return `<section class="vod-section ${window.vodPilot(m.id)?'vod-crystal-section':''}"><h3 class="vod-heading">${t('どこで観られる？','Where to watch')}</h3><p class="fine">${t('日本の配信情報','Availability in Japan')}${d.checkedAt?' · '+t('確認日 ','Checked ')+esc(d.checkedAt):''}</p><div class="vod-links">${fresh?(d.services||[]).map(v=>window.renderVodService(v,m.id)).join(''):''}</div>${window.vodAvailabilityNote(d)?`<p class="vod-availability-note">${esc(window.vodAvailabilityNote(d))}</p>`:''}<div class="vod-search-row"><a class="vod-search" data-track="vod-search/${esc(m.id)}" href="https://www.justwatch.com/jp/検索?q=${encodeURIComponent(m.jp)}" target="_blank" rel="noopener">${t('最新の配信先を調べる','Check current availability')} ↗</a></div></section>`;}
function renderCards(){
 renderDropHeading();
 if(movies.length){
   const address=new URL(location.href);
   for(const [name,value] of [['category',category==='all'?'':category],['theme',$('#mood-filter').value],['scare',$('#scare-filter').value],['rating',Number($('#rating-filter').value)?$('#rating-filter').value:'']]){
     if(value)address.searchParams.set(name,value);else address.searchParams.delete(name);
   }
   if(address.href!==location.href)history.replaceState(history.state,'',address);
 }
 syncFilterPanel();paintWatchFilter();$('#error').textContent='';document.querySelectorAll('[data-mood]').forEach(b=>{b.classList.toggle('chosen',b.dataset.mood===$('#mood-filter').value);b.setAttribute('aria-pressed',String(b.dataset.mood===$('#mood-filter').value))});const sort=$('#sort').value,q=norm($('#search').value);const browse = isDiscoveryBrowse();
let list = browse ? discoveryOrder : movies.filter(m=>(!activeDrop || activeDrop.ids.has(m.id))&&(!watchOnly||watchlist.has(m.id))&&matchExtra(m)&&(!q||norm(m.jp+' '+m.en+' '+(m.cast||'')+' '+(m.castEn||'')).includes(q))&&(category==='all'||(category==='horror'&&isHorror(m))||(category==='films'&&!isHorror(m))||(category==='series'&&m.format==='series'))&&(!sort.startsWith('scare-')||isHorror(m))&&(!sort.startsWith('story-')||m.rating_category==='non_horror'));if (!browse) list.sort((a,b)=>sort==='rating'?(b.rating??-1)-(a.rating??-1):sort==='year'?(b.year??0)-(a.year??0)||a.en.localeCompare(b.en):sort==='story-high'?b.story-a.story:sort==='story-low'?a.story-b.story:sort==='scare-high'?b.scare-a.scare:sort==='scare-low'?a.scare-b.scare:(b.postedAt??0)-(a.postedAt??0));$('#empty-results p').textContent = watchOnly && !watchlist.size
  ? t('作品を開いて「観たいリストに追加」を押すと、ここに並びます。','Open a title and add it to your watchlist to see it here.')
  : t('条件に合う作品が見つかりませんでした。','No titles match your search and filters.');
$('#empty-results').hidden = !movies.length || list.length > 0;$('#total').textContent=list.length===movies.length ? movies.length+t('件のレビュー',' reviews') : list.length+t('作品 ／ ',' of ')+movies.length+t('件',' titles');
const visibleLimit = browse ? discoveryFirstCount + (limit - pageSize) : limit;
$('#count').textContent=list.length+t('作品',' titles');$('#cards').innerHTML=list.slice(0,visibleLimit).map(m=>`<article><button type="button" class="bookmark" data-save-card="${esc(m.id)}" aria-pressed="${watchlist.has(m.id)}" aria-label="${esc(t(m.jp,m.en)+t('の観たいリスト登録を切り替える',': toggle watchlist'))}"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4z"/></svg></button><button class="cover ${esc(m.style)}" data-id="${esc(m.id)}" aria-label="${esc(t(m.jp,m.en))}">${safeUrl(m.posterUrl)?`<img class="poster-image" ${window.HoramiPosters?.attr(m.id,false)||`src="${esc(safeUrl(m.posterUrl))}" width="${(window.posterDimensions?.(m.id)||[1,1])[0]}" height="${(window.posterDimensions?.(m.id)||[1,1])[1]}"`} loading="lazy" alt="${esc(t(m.jp,m.en))}" referrerpolicy="no-referrer">`:`<strong>${esc(t(m.jp,m.en))}</strong>`}</button><div class="film-caption">
<button class="film-name" data-id="${esc(m.id)}">${esc(t(m.jp,m.en))}</button>
<div class="film-meta">${m.year||t('公開年未確認','Year unconfirmed')} · ${m.format==='series'?t('シリーズ','Series'):isHorror(m)?t('ホラー・スリラー','Horror & thriller'):t('映画','Film')}</div>
<div class="film-scores"><span><span class="sr-only">${t('おすすめ度','Recommended')}</span><b aria-hidden="true">★</b> ${m.rating==null?'—':m.rating.toFixed(1)}</span>
${!isHorror(m)?`<span><span class="sr-only">${t('ストーリー度','Story')}</span><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M10 5Q6 2 1 4v12q5-2 9 1 4-3 9-1V4q-5-2-9 1v12"/></svg> ${m.story.toFixed(1)}</span>`:`<span><span class="sr-only">${t('ホラー度','Scare')}</span><img src="assets/ghost.svg" alt=""> ${m.scare.toFixed(1)}</span>`}</div></div></article>`).join('');window.decorateCinema?.(list.slice(0,visibleLimit), browse);$('#more').hidden=list.length<=visibleLimit;$('#more').textContent=t('もっと見る','Show more');}
function open(m){const changed=selected?.id!==m.id;if(!selected)lastFocus=document.activeElement;selected=m;const part=(j,e,ja,en)=>{const v=t(ja,en);return v?`<h3>${t(j,e)}</h3><p class="review-text">${esc(v)}</p>`:''};if(changed){window.track?.('review/'+m.id+'/'+lang+'/'+category);window.track?.('review_view/modal/'+m.id+'/'+lang);}$('#dialog').innerHTML=`<div class="overlay"><section class="modal" role="dialog" aria-modal="true" aria-label="${esc(t(m.jp,m.en))}"><button class="close" aria-label="${t('閉じる','Close')}">×</button><div class="modal-banner jewel-display"><span class="jewel-caption" aria-hidden="true">THE HORAMI COLLECTION</span><div class="jewel-poster-frame"><img ${window.HoramiPosters?.attr(m.id,true)||`src="${esc(safeUrl(m.posterUrl))}"`} referrerpolicy="no-referrer" alt="${esc(t(m.jp,m.en))}"></div><span class="jewel-base" aria-hidden="true"></span><span class="jewel-glint glint-left" aria-hidden="true">✧</span><span class="jewel-glint glint-right" aria-hidden="true">✦</span></div><span class="eyebrow">${m.format==='series'?'SERIES':'FILM'} ${m.year||''}</span><h2><a href="reviews/${encodeURIComponent(m.id)}${t('','-en')}.html" data-track="review-page/${esc(m.id)}">${esc(t(m.jp,m.en))} <small aria-hidden="true">↗</small></a></h2><div class="modal-ratings"><span><b>${t('おすすめ度','Recommended')}</b>${stars(m.rating)}</span>${isHorror(m)?`<span><b>${t('ホラー度','Scare')}</b>${ghosts(m.scare)}</span>`:`<span><b>${t('ストーリー度','Story')}</b>${stars(m.story)}</span>`}</div><button type="button" class="secondary" id="watch-save"></button><span role="status" id="watch-notice"></span><p class="modal-hook">${esc(t(m.hook,m.hookEn))}</p>${part('あらすじ','Synopsis',m.synopsis,m.synopsisEn)}${part('ホラみちゃんの本音','My thoughts',m.review,m.reviewEn||'English translation has not been added to this archived review yet.')}${window.relatedEdition?.(m.id)||''}${vod(m)}${part('主な出演者','Cast',m.cast,m.castEn)}${part('知るともっと面白い、豆知識。','A little movie trivia.',m.trivia,m.triviaEn)}${/^https:\/\//.test(m.sourceUrl||'')?`<p><a href="${esc(m.sourceUrl)}" target="_blank" rel="noreferrer">${t('出典','Source')} ↗</a></p>`:''}${/^https:\/\/www\.instagram\.com\/p\//.test(m.instagramUrl||'')?`<a class="primary" href="${esc(m.instagramUrl)}" target="_blank" rel="noreferrer">${t('Instagramで投稿を見る','Open Instagram post')} ↗</a>`:''}<p class="fine">${t('この映画、どう感じた？ 没入型ホラーリールと新着レビューは','What stayed with you? Find immersive horror reels and fresh reviews on')} <a href="https://www.instagram.com/dontlookback25/" target="_blank" rel="noopener">Instagram ↗</a></p></section></div>`;paintWatchButton();document.body.classList.add('dialog-open');$('#dialog .close').focus();}
function close(){if(!selected)return;const id=selected.id;selected=null;$('#dialog').innerHTML='';document.body.classList.remove('dialog-open');(lastFocus?.isConnected ? lastFocus : (id && document.querySelector('[data-id="'+CSS.escape(id)+'"]')) || $('#watch-filter')).focus()}
$('#language').onclick=()=>{lang=lang==='ja'?'en':'ja';render()};$('#clear-search').onclick = () => {
  watchOnly = false;
  $('#search').value = '';
  $('#scare-filter').value = '';
  $('#rating-filter').value = '0';
  $('#mood-filter').value = '';
  $('#sort').value = 'browse';
  category = 'all';
  limit = pageSize;
  render();
  $('#search').focus();
};
$('#search').oninput=()=>{limit=pageSize;renderCards()};$('#sort').onchange=()=>{limit=pageSize;renderCards();window.track?.('sort/'+$('#sort').value)};$('#more').onclick=()=>{limit+=pageSize;renderCards()};$('#categories').onclick=e=>{if(e.target.dataset.category){if(category===e.target.dataset.category)return;category=e.target.dataset.category;window.track?.('category/'+category);limit=pageSize;render()}};$('#cards').onclick=e=>{const save=e.target.closest('[data-save-card]');
 if(save){const id=save.dataset.saveCard;toggleSaved(id,'card',$('#card-notice'));renderCards();(document.querySelector('[data-save-card="'+CSS.escape(id)+'"]')||$('#watch-filter')).focus({preventScroll:true});return}
 const b=e.target.closest('[data-id]');if(b){if(activeDrop)window.track?.('drop_movie_click/'+activeDrop.id+'/'+b.dataset.id);window.track?.('movie_card/'+b.dataset.id+'/'+lang);open(movies.find(x=>x.id===b.dataset.id))}};$('#dialog').onclick=e=>{
  if (selected && e.target.closest('#watch-save')) {
    toggleSaved(selected.id,'modal',$('#watch-notice'));
    paintWatchButton();
    renderCards();
    return;
  }
if(e.target.classList.contains('overlay')||e.target.closest('.close'))close()};document.addEventListener('keydown',e=>{if(e.key==='Escape')close();if(e.key==='Tab'&&selected){const nodes=[...$('#dialog').querySelectorAll('button,a[href]')],first=nodes[0],last=nodes.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});Promise.all([fetch('data/discovery.json').then(r=>r.json()).catch(()=>({})),fetch('data/reviews.json?v=quality407').then(r=>{if(!r.ok)throw Error();return r.json()}),
fetch('data/poster-quality.json', {cache: 'no-cache'}).then(r => {
  if (!r.ok) throw Error();
  return r.json();
}).then(data => data && typeof data === 'object' && !Array.isArray(data) ? data : null).catch(() => null)
]).then(async ([meta,d,posterQuality])=>{
 const [config,editorial] = await Promise.all([DropCatalog.ready, DropCatalog.json('cinema-drop-tags').catch(()=>({}))]);
 discovery=meta;movies=d;catalogConfig=config;
 await window.HoramiPosters?.ready;
 initializeDiscovery(movies, posterQuality);
 if(config){catalogThemes=DropCatalog.classify(config.themes,d,meta,editorial);
 activeDrop=catalogThemes.find(theme=>theme.id===new URLSearchParams(location.search).get('drop'));}
const filters=new URLSearchParams(location.search);
if(filters.get("sort")==="date")$("#sort").value="date";
if(['all','films','horror','series'].includes(filters.get('category')))category=filters.get('category');
for(const [param,id] of [['theme','mood-filter'],['scare','scare-filter'],['rating','rating-filter']]){
 const el=$('#'+id),v=filters.get(param);if([...el.options].some(o=>o.value===v))el.value=v;
}
const restoreBrowse = restoredHome && isDiscoveryBrowse();
if (restoreBrowse) limit = restoredHome.limit;
render();
if (restoreBrowse) requestAnimationFrame(() => window.scrollTo({top: restoredHome.scrollY, behavior: 'instant'}));
const requested=new URLSearchParams(location.search).get('review');if(requested){const found=movies.find(m=>m.id===requested);if(found)open(found)}}).catch(()=>$('#error').textContent=t('レビューを読み込めませんでした。再読み込みしてください。','Could not load reviews. Please reload.'));render();


for(const id of ['scare-filter','rating-filter','mood-filter'])$('#'+id).onchange=()=>{limit=pageSize;renderCards();window.track?.('filter/'+id+'/'+encodeURIComponent($('#'+id).value||'all'))};
