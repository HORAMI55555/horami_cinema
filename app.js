'use strict';
const pageSize = 24;
let movies=[],lang=((new URLSearchParams(location.search).get('lang') || document.documentElement.lang)==='en'?'en':'ja'),category='all',limit=pageSize,selected=null,discovery={},lastFocus=null;
const $=s=>document.querySelector(s),t=(ja,en)=>lang==='ja'?ja:en;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const S=window.CinemaStore;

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
  for (const id of (restoredHome?.ids ?? []).map(S.alias)) {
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
  return !activeDrop && !norm($('#search').value) &&
    category === 'all' && $('#sort').value === 'browse' &&
    !$('#format-filter').value && !$('#provider-filter').value && !$('#access-filter').value && !$('#mood-filter').value && !$('#scare-filter').value && !Number($('#rating-filter').value);
}

window.addEventListener('pagehide', () => {
  const state = {...history.state};
  state.searchView={query:$('#search').value,sort:$('#sort').value,limit,y:scrollY};
  if (discoveryOrder.length) {
    state.randomDiscoveryHome = {
      ids: discoveryOrder.map(movie => movie.id),
      limit,
      scrollY: window.scrollY
    };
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
  heading.innerHTML = `<img src="${esc(theme.image)}" width="${theme.imageWidth}" height="${theme.imageHeight}" alt=""><div><small>${esc(theme.label)}</small><h2>${esc(t(theme.titleJa,theme.titleEn))}</h2><p>${esc(t(theme.introJa,theme.introEn))}</p><span>${theme.ids.size}${t('作品',' titles')}</span> · <a href="index.html?lang=${lang}#collection">${t('全作品へ戻る','All films')}</a> · <a href="features.html?lang=${lang}#edits">${t('特集一覧','All edits')}</a></div>`;
  if (!viewedDrops.has(key)) {window.track?.('drop_view/'+key);viewedDrops.add(key);}
}

function paintWatchButton(){
 const b=$('#watch-save');if(!b||!selected)return;
 S.paintMarks();const x=S.get(selected.id);b.textContent=S.label(x);b.setAttribute('aria-pressed',!!x);b.dataset.watched=String(!!x?.watched);
 const related=$('#dialog .related-films');
 if(related){
  for(const card of related.querySelectorAll('[data-similar]')){
   const id=card.dataset.similar, saved=S.get(id), button=card.querySelector('[data-save-related]');
   card.hidden=S.seen(id);button.setAttribute('aria-pressed',String(!!saved));button.setAttribute('aria-label',S.label(saved)+' · '+card.querySelector('.related-title').textContent);button.title=S.label(saved);
  }
  related.hidden=![...related.querySelectorAll('[data-similar]')].some(card=>!card.hidden);
 }
}

const detailFilters = {'format-filter':'','provider-filter':'','access-filter':'','scare-filter':'','rating-filter':'0','mood-filter':'',sort:'browse'};
function syncFilterPanel(){
  const count=Object.entries(detailFilters).filter(([id,initial])=>$('#'+id).value!==initial).length;
  $('#filters-toggle').setAttribute('aria-label',t('詳細フィルター','Detailed filters')+' ('+count+')');
  $('#filter-num').textContent=count||'';
  $('#reset-filters').disabled=!count;
  $('.foot-home').href='index.html?lang='+lang;
  $('.foot-features').href='features.html?lang='+lang;
}
const panel=$('#fine-filters');
const values=()=>Object.fromEntries(Object.keys(detailFilters).map(id=>[id,$('#'+id).value]));
let snapshot;
function setFilters(map){
 for(const [id,v] of Object.entries(map))$('#'+id).value=v;
}
$('#filters-toggle').onclick=()=>{
 snapshot={filters:values(),limit};
 panel.showModal();
 panel.scrollTop=0;
 $('#filters-toggle').setAttribute('aria-expanded','true');
};
function dismissFilters(){
 setFilters(snapshot.filters);limit=snapshot.limit;renderCards();panel.close();
}
panel.oncancel=e=>{e.preventDefault();dismissFilters()};
panel.onclose=()=>$('#filters-toggle').setAttribute('aria-expanded','false');
$('#cancel-filter').onclick=dismissFilters;
panel.onclick=e=>{
 if(e.target!==panel)return;
 const r=panel.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismissFilters();
};
$('#apply-filter').onclick=()=>panel.close();
$('#reset-filters').onclick=()=>{setFilters(detailFilters);limit=pageSize;renderCards()};
$('#tonight-sort').onclick=()=>{
 $('#sort').value=$('#sort').value==='rating'?'browse':'rating';
 $('#sort').onchange();
};
function filterSummary(n){
 $('#tonight-sort').setAttribute('aria-pressed',$('#sort').value==='rating');
 $('#apply-filter').textContent=t(n+'作品を表示','Show '+n+' titles');
 const chips=$('#active-filters');chips.replaceChildren();
 for(const [id,v] of Object.entries(values())){
  if(v===detailFilters[id])continue;
  const field=$('#'+id),chip=document.createElement('button');
  chip.textContent=field.selectedOptions[0].textContent+' ×';
  chip.setAttribute('aria-label',t('解除 ','Remove ')+chip.textContent);
  chip.onclick=()=>{field.value=detailFilters[id];field.onchange();$('#filters-toggle').focus()};
  chips.append(chip);
 }
}
function bookmarkState(b){
 const row=S.get(b.dataset.saveCard);
 b.dataset.watched=String(!!row?.watched);
 b.title=S.label(row);
}
function toggleSaved(id,place){
 const before=S.get(id), route=place==='card'?(activeDrop?'drop':'home'):'modal';
 if(!S.collect(id,route))return;
 if(!before){
  if(activeDrop)window.track?.('drop_watchlist_save/'+activeDrop.id+'/'+id);
  window.track?.('watchlist_save/'+place+'/'+id);
 }

}
addEventListener('cinema-change',()=>{
 paintWatchButton();
 document.querySelectorAll('[data-save-card]').forEach(b=>{bookmarkState(b);const x=S.get(b.dataset.saveCard);b.setAttribute('aria-pressed',!!x);b.title=S.label(x);b.setAttribute('aria-label',b.parentNode.querySelector('.film-name').textContent+' · '+b.title)});
});

function norm(text) {
  return text.normalize('NFKC').toLowerCase()
    .replace(/[ァ-ヶ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60))
    .replace(/[\s\p{P}]/gu, '');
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
 $('.policy a').href=t('contact.html','contact-en.html');
 $('#search').setAttribute('aria-label',t('作品名・俳優名・公開年で検索','Search titles, cast or year')); $('#sort').setAttribute('aria-label',t('並べ替え','Sort'));
document.querySelectorAll("[data-ja]").forEach(e=>e.textContent=e.dataset[lang]);document.documentElement.lang=lang;document.querySelector('.trapped-link').href=lang==='en'?'trapped-films-en.html':'trapped-films.html';document.querySelector('.quiz-link').href='quiz.html?lang='+lang;document.querySelector('.news-link').href='coming-soon.html?lang='+lang;document.querySelector('.gacha-link').href='gacha.html?lang='+lang;$('#language').textContent=t('EN','JP');$('#headline').textContent=t('観終わっても、まだ考えちゃう。','A little fear. A lasting feeling.');$('#intro').textContent=t('ホラーが好きすぎる私の、本音レビュー。怖さも、余韻も。次に観たい一本をここで。','Horror obsessed. Always honest. Discover your next watch.');$('#collection-title').textContent=t('次に観るなら、どれ？','Find your next watch.');$('#total').textContent=movies.length+t('件の本音レビュー',' honest reviews');$('#search').placeholder=t('作品名・俳優名・公開年で検索','Search titles, cast or year');const sort=$('#sort').value||'browse';const opts=[['browse','ランダムに発見','Discover'],['date','投稿順','Journal order'],['rating','おすすめ度が高い順','Most recommended'],['year','公開年が新しい順','Newest release'],...(category==='horror'?[]:[
 ['story-high','ストーリー度が高い順','Story: high to low'],
 ['story-low','ストーリー度が低い順','Story: low to high']
]),...(category==='films'?[]:[['scare-high','ホラー度が高い順','Scare: high to low'],['scare-low','ホラー度が低い順','Scare: low to high']])];$('#sort').innerHTML=opts.map(([v,j,e])=>`<option value="${v}">${t(j,e)}</option>`).join('');$('#sort').value=opts.some(x=>x[0]===sort)?sort:'rating';$('#categories').innerHTML=[['all','すべて','All titles'],['horror','ホラー・スリラー','Horror & thriller'],['films','ホラー以外','Beyond horror'],['series','シリーズ','Series']].map(([v,j,e])=>`<button aria-pressed="${category===v}" data-category="${v}" class="${category===v?'chosen':''}">${t(j,e)}</button>`).join('');renderCards();if(selected)open(selected)}
const ghosts=n=>`<span class="ghost-rating" aria-label="${n} / 5">${Array.from({length:5},(_,i)=>`<span class="ghost-unit"><img src="assets/ghost.svg" alt=""><span style="width:${Math.max(0,Math.min(1,n-i))*100}%"><img src="assets/ghost.svg" alt=""></span></span>`).join('')}<small>${n}/5</small></span>`;
function matchExtra(m){
  if($('#format-filter').value && m.format!==$('#format-filter').value)return false;
  if(!HoramiVod.matches(discovery[m.id],$('#provider-filter').value,$('#access-filter').value)) return false;
  const scare=$('#scare-filter').value,rating=Number($('#rating-filter').value),tag=$('#mood-filter').value;return (!rating||(m.rating??-1)>=rating)&&(!scare||(isHorror(m)&&(scare==='low'?m.scare<=2:scare==='mid'?m.scare>2&&m.scare<4:m.scare>=4)))&&(!tag||(discovery[m.id]?.tags||[]).includes(tag));}
function vod(m){return HoramiVod.render(m,discovery[m.id]);}
const searchIndex=new WeakMap();
function matchesSearch(m,q){
 if(!searchIndex.has(m))searchIndex.set(m,norm([m.jp,m.en,m.year,...(m.searchAliases||[]),m.cast,m.castEn].join(' ')));
 const haystack=searchIndex.get(m);
 return haystack.includes(q)||$('#search').value.trim().split(/\s+/).every(word=>haystack.includes(norm(word)));
}
function renderCards(){
 renderDropHeading();
 if(movies.length){
   const address=new URL(location.href);
   for(const [name,value] of [['sort',$('#sort').value==='browse'?'':$('#sort').value],['category',category==='all'?'':category],['format',$('#format-filter').value],['provider',$('#provider-filter').value],['access',$('#access-filter').value],['theme',$('#mood-filter').value],['scare',$('#scare-filter').value],['rating',Number($('#rating-filter').value)?$('#rating-filter').value:'']]){
     if(value)address.searchParams.set(name,value);else address.searchParams.delete(name);
   }
   if(address.href!==location.href)history.replaceState(history.state,'',address);
 }
 syncFilterPanel();$('#error').textContent='';document.querySelectorAll('[data-mood]').forEach(b=>{b.classList.toggle('chosen',b.dataset.mood===$('#mood-filter').value);b.setAttribute('aria-pressed',String(b.dataset.mood===$('#mood-filter').value))});const sort=$('#sort').value,q=norm($('#search').value);const browse = isDiscoveryBrowse();
let list = browse ? discoveryOrder : movies.filter(m=>(!activeDrop || activeDrop.ids.has(m.id))&&matchExtra(m)&&(!q||matchesSearch(m,q))&&(category==='all'||(category==='horror'&&isHorror(m))||(category==='films'&&!isHorror(m))||(category==='series'&&m.format==='series'))&&(!sort.startsWith('scare-')||isHorror(m))&&(!sort.startsWith('story-')||m.rating_category==='non_horror'));if (!browse) list.sort((a,b)=>sort==='rating'?(b.rating??-1)-(a.rating??-1):sort==='year'?(b.year??0)-(a.year??0)||a.en.localeCompare(b.en):sort==='story-high'?b.story-a.story:sort==='story-low'?a.story-b.story:sort==='scare-high'?b.scare-a.scare:sort==='scare-low'?a.scare-b.scare:(b.postedAt??0)-(a.postedAt??0));$('#empty-results p').textContent = t('条件に合う作品が見つかりませんでした。','No titles match your search and filters.');
$('#empty-results').hidden = !movies.length || list.length > 0;$('#total').textContent=list.length===movies.length ? movies.length+t('件のレビュー',' reviews') : list.length+t('作品 ／ ',' of ')+movies.length+t('件',' titles');
filterSummary(list.length);
const visibleLimit = browse ? discoveryFirstCount + (limit - pageSize) : limit;
$('#count').textContent=list.length+t('作品',' titles');if(!movies.length)return;$('#cards').innerHTML=list.slice(0,visibleLimit).map(m=>`<article><button type="button" class="bookmark" data-save-card="${esc(m.id)}" aria-pressed="${!!S.get(m.id)}" aria-label="${esc(t(m.jp,m.en)+' · '+S.label(S.get(m.id)))}"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4z"/></svg></button><button class="cover ${esc(m.style)}" data-id="${esc(m.id)}" aria-label="${esc(t(m.jp,m.en))}">${safeUrl(m.posterUrl)?`<img class="poster-image" ${window.HoramiPosters?.attr(m.id,false)||`src="${esc(safeUrl(m.posterUrl))}" width="${(window.posterDimensions?.(m.id)||[1,1])[0]}" height="${(window.posterDimensions?.(m.id)||[1,1])[1]}"`} loading="lazy" alt="${esc(t(m.jp,m.en))}" referrerpolicy="no-referrer">`:`<strong>${esc(t(m.jp,m.en))}</strong>`}</button><div class="film-caption">
<span class="film-name" data-id="${esc(m.id)}">${esc(t(m.jp,m.en))}</span>
<div class="film-meta">${m.year||t('公開年未確認','Year unconfirmed')} · ${m.format==='series'?t('シリーズ','Series'):isHorror(m)?t('ホラー・スリラー','Horror & thriller'):t('映画','Film')}</div>
<div class="film-scores"><span><span class="sr-only">${t('おすすめ度','Recommended')}</span><b aria-hidden="true">★</b> ${m.rating==null?'—':m.rating.toFixed(1)}</span>
${!isHorror(m)?`<span><span class="sr-only">${t('ストーリー度','Story')}</span><svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M10 5Q6 2 1 4v12q5-2 9 1 4-3 9-1V4q-5-2-9 1v12"/></svg> ${m.story.toFixed(1)}</span>`:`<span><span class="sr-only">${t('ホラー度','Scare')}</span><img src="assets/ghost.svg" alt=""> ${m.scare.toFixed(1)}</span>`}</div></div></article>`).join('');document.querySelectorAll('[data-save-card]').forEach(bookmarkState);window.decorateCinema?.(list.slice(0,visibleLimit), browse);$('#more').hidden=list.length<=visibleLimit;$('#more').textContent=t('もっと見る','Show more');}
const relatedStack=[];
let modalOrigin=null;
const bookmarkIcon='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg>';
const shareIcon='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3m-4 4 4-4 4 4M7 10H5v11h14V10h-2"/></svg>';
const bookIcon='<svg viewBox="0 0 20 20" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M10 5Q6 2 1 4v12q5-2 9 1 4-3 9-1V4q-5-2-9 1v12"/></svg>';
function compactScore(label,value,icon){
 return `<span class="compact-score"><span class="score-value">${icon}<strong>${value==null?'—':Number(value).toFixed(1)}</strong></span><b>${label}</b></span>`;
}
function relatedFilms(m){
 const tags=[...new Set(discovery[m.id]?.tags||[])];
 const seen=new Set([S.alias(m.id)]);
 const picks=movies.filter(x=>{const id=S.alias(x.id);if(seen.has(id)||S.seen(id))return false;seen.add(id);return true;}).map(x=>[x,tags.filter(k=>discovery[x.id]?.tags?.includes(k))])
  .filter(([,common])=>common.length).sort((a,b)=>b[1].length-a[1].length).slice(0,3);
 if(!picks.length)return '';
 return `<section class="related-films"><header class="related-heading">${lang==='ja'?'<span>YOU MAY ALSO LOVE</span>':''}<h3>${t('この作品が好きなら','You may also love')}</h3></header><div class="related-grid">${picks.map(([x,[tag]])=>{
  const title=esc(t(x.jp,x.en)),id=esc(x.id),url='reviews/'+encodeURIComponent(x.id)+t('','-en')+'.html';
  const image=window.HoramiPosters?.attr(x.id,false)||(safeUrl(x.posterUrl)?'src="'+esc(safeUrl(x.posterUrl))+'"':'');
  const reason=[...$('#mood-filter').options].find(o=>o.value===tag)?.textContent;
  return `<article class="related-card" data-similar="${id}"><a data-related-open="${id}" href="${url}"><span class="related-art"><span class="related-placeholder" aria-hidden="true">${title}</span>${image?'<img '+image+' loading="lazy" referrerpolicy="no-referrer" alt="">':''}</span><span class="related-title">${title}</span><span class="related-meta">${esc(x.year||'')}${reason?' · '+esc(reason):''}</span></a><button type="button" class="related-save glass-icon" data-save-related="${id}">${bookmarkIcon}</button></article>`;
 }).join('')}</div></section>`;
}
const hiddenPeers=new Set();
function open(m){const changed=selected?.id!==m.id;if(!selected){lastFocus=document.activeElement;modalOrigin={id:m.id,y:scrollY};}selected=m;const part=(j,e,ja,en)=>{const v=t(ja,en);return v?`<h3>${t(j,e)}</h3><p class="review-text">${esc(v)}</p>`:''};if(changed){window.track?.('review/'+m.id+'/'+lang+'/'+category);window.track?.('review_view/modal/'+m.id+'/'+lang);}$('#dialog').innerHTML=`<div class="overlay"><section class="modal" role="dialog" aria-modal="true" aria-label="${esc(t(m.jp,m.en))}"><div class="modal-topbar">${relatedStack.length?'<button type="button" class="related-back" aria-label="'+t('前の作品へ戻る','Previous film')+'">← '+t('前の作品','Previous film')+'</button>':''}<button class="close glass-icon" aria-label="${t('閉じる','Close')}">×</button></div><div class="film-hero"><img ${window.HoramiPosters?.attr(m.id,true)||`src="${esc(safeUrl(m.posterUrl))}"`} referrerpolicy="no-referrer" alt="${esc(t(m.jp,m.en))}"></div><span class="eyebrow">${m.format==='series'?t('シリーズ','SERIES'):t('映画','FILM')} · ${m.year||''}</span><h2><a data-review-link href="reviews/${encodeURIComponent(m.id)}${t('','-en')}.html" data-track="review-page/${esc(m.id)}">${esc(t(m.jp,m.en))} <small aria-hidden="true">↗</small></a></h2><small class="credit-score">${t("HORAMIの評価","HORAMI ratings")}</small><div class="modal-ratings compact-ratings">${compactScore(t('おすすめ度','Recommended'),m.rating,'<span class="score-star" aria-hidden="true">★</span>')}${isHorror(m)?compactScore(t('ホラー度','Scare'),m.scare,'<img src="assets/ghost.svg" alt="">'):compactScore(t('ストーリー度','Story'),m.story,bookIcon)}</div><div class="review-actions"><button type="button" class="secondary glass-primary" id="watch-save"></button><button class="glass-icon" type="button" data-share-review aria-label="${t('共有：URLをコピー','Share: copy link')}" title="${t('URLをコピー','Copy link')}">${shareIcon}</button><details class="review-more"><summary class="glass-icon" aria-label="${t('その他の操作','More actions')}">···</summary><div class="review-menu"><button type="button" data-mark="${esc(m.id)}"></button><button type="button" id="switch-review">${t('Englishで読む','日本語で読む')}</button></div></details></div><p class="modal-hook">${esc(t(m.hook,m.hookEn))}</p>${part('ホラみちゃんの本音','My thoughts',m.review,m.reviewEn||'English translation has not been added to this archived review yet.')}${window.relatedEdition?.(m.id)||''}<div id="earlier"></div>${part('あらすじ','Synopsis',m.synopsis,m.synopsisEn)}${part('主な出演者','Cast',m.cast,m.castEn)}${part('知るともっと面白い、豆知識。','A little movie trivia.',m.trivia,m.triviaEn)}${vod(m)}${relatedFilms(m)}${/^https:\/\//.test(m.sourceUrl||'')?`<p><a href="${esc(m.sourceUrl)}" target="_blank" rel="noreferrer">${t('出典','Source')} ↗</a></p>`:''}${/^https:\/\/www\.instagram\.com\/p\//.test(m.instagramUrl||'')?`<a class="primary" href="${esc(m.instagramUrl)}" target="_blank" rel="noreferrer">${t('Instagramで投稿を見る','Open Instagram post')} ↗</a>`:''}<p class="fine">${t('この映画、どう感じた？ 没入型ホラーリールと新着レビューは','What stayed with you? Find immersive horror reels and fresh reviews on')} <a href="https://www.instagram.com/dontlookback25/" target="_blank" rel="noopener">Instagram ↗</a></p></section></div>`;if(S.hasHistory(m.id)){
 const earlier=$('#earlier');
 fetch($('#dialog [data-review-link]').href).then(r=>r.ok?r.text():'').then(html=>{
  if(!earlier.isConnected)return;
  const template=document.createElement('template');template.innerHTML=html;
  for(const original of template.content.querySelectorAll('.past-review'))earlier.append(original);
 }).catch(()=>{});
}
$('#switch-review').onclick=()=>{
 const y=$('#dialog .modal').scrollTop;
 lang=t('en','ja');render();
 const modal=$('#dialog .modal');modal.querySelector('.review-more').open=true;modal.scrollTop=y;$('#switch-review').focus({preventScroll:true});
};
for(const el of document.body.children)if(el!==$('#dialog')&&!el.inert&&!el.matches('script,style,dialog,.ticket-notice')){hiddenPeers.add(el);el.inert=true}
paintWatchButton();document.body.classList.add('dialog-open');$('#dialog .close').focus();}
function close(){if(!selected)return;const id=modalOrigin?.id||selected.id,y=modalOrigin?.y;selected=null;modalOrigin=null;relatedStack.length=0;for(const el of hiddenPeers)el.inert=false;hiddenPeers.clear();$('#dialog').innerHTML='';document.body.classList.remove('dialog-open');(lastFocus?.isConnected ? lastFocus : (id && document.querySelector('[data-id="'+CSS.escape(id)+'"]')) || $('#search')).focus({preventScroll:true});if(y!=null&&Math.abs(scrollY-y)>2)window.scrollTo({top:y,behavior:'instant'})}
$('#language').onclick=()=>{lang=lang==='ja'?'en':'ja';render()};$('#clear-search').onclick = () => {

  $('#search').value = '';
  $('#format-filter').value='';
  $('#scare-filter').value = '';
  $('#rating-filter').value = '0';
  $('#mood-filter').value = '';
  $('#provider-filter').value = '';
  $('#access-filter').value = '';
  $('#sort').value = 'browse';
  category = 'all';
  limit = pageSize;
  render();
  $('#search').focus();
};
$('#search').oninput=()=>{limit=pageSize;renderCards()};$('#sort').onchange=()=>{limit=pageSize;renderCards();window.track?.('sort/'+$('#sort').value)};$('#more').onclick=()=>{limit+=pageSize;renderCards()};$('#categories').onclick=e=>{if(e.target.dataset.category){if(category===e.target.dataset.category)return;category=e.target.dataset.category;window.track?.('category/'+category);limit=pageSize;render()}};$('#cards').onclick=e=>{const save=e.target.closest('[data-save-card]');
 if(save){const id=save.dataset.saveCard;toggleSaved(id,'card');(document.querySelector('[data-save-card="'+CSS.escape(id)+'"]')||$('#search')).focus({preventScroll:true});return}
 const b=e.target.closest('[data-id]');if(b){if(activeDrop)window.track?.('drop_movie_click/'+activeDrop.id+'/'+b.dataset.id);window.track?.('movie_card/'+b.dataset.id+'/'+lang);open(movies.find(x=>x.id===b.dataset.id))}};$('#dialog').onclick=e=>{
  const save=e.target.closest('[data-save-related]');
  if(save){toggleSaved(save.dataset.saveRelated,'modal');paintWatchButton();return}
  const link=e.target.closest('[data-related-open]');
  if(link && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button===0){
    const movie=movies.find(x=>x.id===link.dataset.relatedOpen);
    if(movie){e.preventDefault();relatedStack.push({movie:selected,scroll:$('#dialog .modal').scrollTop,focus:movie.id});open(movie);$('#dialog .modal').scrollTop=0;return}
  }
  if(e.target.closest('.related-back')){
    const prev=relatedStack.pop();
    if(prev){open(prev.movie);const modal=$('#dialog .modal');modal.scrollTop=prev.scroll;modal.querySelector('[data-related-open="'+CSS.escape(prev.focus)+'"]')?.focus({preventScroll:true});}
    return;
  }
  if(selected&&!e.target.closest('.review-more')){const menu=$('#dialog .review-more');if(menu)menu.open=false;}
  if (selected && e.target.closest('#watch-save')) {
    toggleSaved(selected.id,'modal');
    paintWatchButton();
    return;
  }
if(e.target.classList.contains('overlay')||e.target.closest('.close'))close()};document.addEventListener('keydown',e=>{if(document.querySelector('dialog[open]'))return;if(e.key==='Escape'){const menu=$('#dialog .review-more[open]');if(menu){menu.open=false;menu.querySelector('summary').focus();return}close();}if(e.key==='Tab'&&selected){const nodes=[...$('#dialog').querySelectorAll('button,a[href],summary')].filter(el=>el.getClientRects().length&&!el.closest('[hidden]')&&(!el.closest('details:not([open])')||el.matches('summary'))),first=nodes[0],last=nodes.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});Promise.all([fetch('data/discovery.json',{cache:'no-cache'}).then(r=>r.json()).catch(()=>({})),fetch('data/reviews.json?v=cm21',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error();return r.json()}),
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
if([...$('#sort').options].some(o=>o.value===filters.get('sort')))$('#sort').value=filters.get('sort');
if(['all','films','horror','series'].includes(filters.get('category')))category=filters.get('category');
for(const [param,id] of [['format','format-filter'],['provider','provider-filter'],['access','access-filter'],['theme','mood-filter'],['scare','scare-filter'],['rating','rating-filter']]){
 const el=$('#'+id),v=filters.get(param);if([...el.options].some(o=>o.value===v))el.value=v;
}
const restoreBrowse = restoredHome && isDiscoveryBrowse();
const previous=restoredHome&&history.state?.searchView;
if(previous){
 $('#search').value=previous.query;
 if([...$('#sort').options].some(o=>o.value===previous.sort))$('#sort').value=previous.sort;
 limit=previous.limit;
}else if(restoreBrowse)limit=restoredHome.limit;
render();
if(previous||restoreBrowse)requestAnimationFrame(()=>requestAnimationFrame(()=>window.scrollTo({top:previous?.y??restoredHome.scrollY,behavior:'instant'})));
const requested=S.alias(new URLSearchParams(location.search).get('review'));if(requested){const found=movies.find(m=>m.id===requested);if(found)open(found)}}).catch(()=>{$('#cards').replaceChildren();$('#error').textContent=t('レビューを読み込めませんでした。再読み込みしてください。','Could not load reviews. Please reload.')});render();

for(const id of ['format-filter','scare-filter','rating-filter','mood-filter','provider-filter','access-filter'])$('#'+id).onchange=()=>{limit=pageSize;renderCards();window.track?.('filter/'+id+'/'+encodeURIComponent($('#'+id).value||'all'))};
