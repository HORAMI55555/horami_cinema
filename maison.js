'use strict';
window.Maison=(()=>{
 const $=q=>document.querySelector(q), en=()=>document.documentElement.lang==='en', t=(j,e)=>en()?e:j, lang=()=>t('ja','en');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const track=path=>window.track?.(path);
 const ticketKey='horami_cinema.tickets.v1', watchKey='horami_cinema.watchlist.v1', newsKey='horami_cinema.premieres.v1';
 const labels={tonight:'TONIGHT’S TICKET',destiny:'DESTINY PASS',premiere:'PREMIERE TICKET',memory:'CINEMA MEMORIES'};
 const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
 const notice=msg=>{
  const el=$('dialog[open] .message')||$('#feedback');
  if(!el){alert(msg);return}
  el.textContent=msg;clearTimeout(notice.timer);notice.timer=setTimeout(()=>el.textContent='',3800);
 };
 const unavailable=()=>notice(t('このブラウザには保存できません。保存設定と空き容量をご確認ください。','Storage unavailable. Check browser settings and space.'));
 function change(fn){
  try{
   const state=JSON.parse(localStorage.getItem(ticketKey))??{version:1,items:[],imported:[]};
   state.imported??=[];state.deleted??=[];
   if(!Array.isArray(state.deleted)||state.version!==1||!Array.isArray(state.items)||!Array.isArray(state.imported))throw Error();
   if(fn(state)===false)return false;
   localStorage.setItem(ticketKey,JSON.stringify(state));cache=null;return true;
  }catch{unavailable();return false}
 }
 let cache,watchedById;
 function list(){
  if(!cache){
   const items=read(ticketKey,{})?.items;
   cache=Array.isArray(items)?items:[];
   watchedById=new Map(cache.filter(x=>x.type==='memory').map(x=>[key(x),x]));
  }
  return cache;
 }
 window.addEventListener('storage',e=>{if(!e.key||e.key===ticketKey)cache=null});
 window.addEventListener('pageshow',e=>{if(e.persisted)cache=null});
 const time=()=>new Date().toISOString();
 const day=(date=new Date(),zone)=>new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
 function issue(type,id,meta={}){
  const source=type==='premiere'?'news':'review';
  return {id:type+'-'+source+'-'+id,type,source,work:id,issued:time(),...meta};
 }
 function save(item){
  const ok=change(state=>{
   if(state.items.some(x=>x.id===item.id))return false;
   if(item.type==='premiere'&&!state.imported.includes(item.work))state.imported.push(item.work);
   state.deleted=state.deleted.filter(id=>id!==item.id);
   state.items.push({...item,saved:time()});
  });
  if(ok)track('ticket_save/'+item.type);
  return ok;
 }
 function premiere(id,region){
  if(save(issue('premiere',id,{region}))){
   track('ticket_issue/premiere');
   const status=document.createElement('span');
   status.setAttribute('role','status');status.className='prem-saved-confirm';
   status.textContent=t('MY TICKETS に追加しました','Added to My Tickets');
   (document.querySelector('dialog[open]')||document.body).append(status);
   setTimeout(()=>status.remove(),2300);
  }
 }
 // Saved premieres predating the album have no known original save timestamp.
 function migrate(news){
  const old=read(newsKey,[]),state=read(ticketKey,{});
  const pending=news.filter(n=>Array.isArray(old)&&old.includes(n.id)&&!state.imported?.includes(n.id));
  if(pending.length)change(s=>{
   for(const n of pending){
    const x=issue('premiere',n.id,{imported:true});
    if(!s.items.some(y=>y.id===x.id))s.items.push({...x,saved:time()});
    s.imported.push(n.id);
   }
  });
 }
 const records=new Map(), sources={review:new Map(),news:new Map()};
 const addData=(rows,news=[])=>{cache=null;for(const m of rows)sources.review.set(m.id,m);for(const n of news)sources.news.set(n.id,n)};
 const movie=x=>sources[x.source]?.get(x.work);
 const key=x=>x.source==='news'&&movie(x)?.reviewId?'review-'+movie(x).reviewId:x.source+'-'+x.work;
 const memory=x=>{list();return watchedById.get(key(x))};
 const name=x=>{const m=movie(x);return m?t(m.jp||m.titleJa,m.en||m.titleEn):x.work};
 function watched(x,date){
  const existing=memory(x);
  const ok=change(s=>{
   if(existing){
    s.items=s.items.filter(i=>i.id!==existing.id);
    if(!date)s.deleted.push(existing.id);
   }
   if(date)s.deleted=s.deleted.filter(id=>id!=='memory-'+x.source+'-'+x.work);
   if(date)s.items.push({...issue('memory',x.work),source:x.source,id:'memory-'+x.source+'-'+x.work,
    issued:existing?.issued||time(),saved:existing?.saved||time(),watched:date,via:existing?.via||x.type});
  });
  if(ok){track('ticket_watched/'+(date?'add':'remove'));if(date&&!existing)track('ticket_issue/memory')}
  return ok;
 }
 const zone={JP:'Asia/Tokyo',US:'America/New_York',GB:'Europe/London',KR:'Asia/Seoul',AU:'Australia/Sydney',CA:'America/Toronto',FR:'Europe/Paris',DE:'Europe/Berlin',IN:'Asia/Kolkata',TW:'Asia/Taipei',IT:'Europe/Rome',ES:'Europe/Madrid'};
 function release(x){
  const m=movie(x),a=m?.releases||[];
  const r=a.find(v=>x.region==='abroad'?v.region!=='JP':v.region===x.region)||a.find(v=>v.region==='JP')||a[0];
  if(!r)return {date:m?.year?String(m.year):'',text:'',line:''};
  const valid=r.date&&!['postponed','reported'].includes(r.status)&&r.region!=='ZZ';
  const d=valid&&r.precision==='day'?(Date.parse(r.date)-Date.parse(day(new Date(),zone[r.region]||'UTC')))/86400000:null;
  const text=(r.region==='ZZ'?t('地域未定','Region TBA'):r.region)+' · '+(r.type==='streaming'?t('配信','Streaming'):t('劇場','Cinema'))+' · '+(valid?r.date:'TBA');
  const line=d===null?(r.status==='postponed'?t('延期','Postponed'):t('公開日未定','Date TBA')):d<0?t('公開日経過','Release date passed'):d===0?t('本日公開予定','Due today'):t('あと'+d+'日',d+'d to go');
  return {date:valid?r.date:'',text,line};
 }
 function serial(x){
  let h=17;for(const ch of x.id+x.issued)h=(Math.imul(h,31)+ch.charCodeAt(0))>>>0;
  return 'HC '+h.toString(16).toUpperCase().padStart(8,'0');
 }
 // Optional per-work art direction. Never infer permission from inline display.
 function artwork(x){
  const m=movie(x),a=m?.ticketArt||{};
  const source=[a.backdrop,a.still].find(v=>v?.inlineBasis&&v.url);
  const url=source?.url||m?.posterUrl||m?.imageUrl;
  const position=Math.min(100,Math.max(0,Number(a.focusY??35)||0));
  const printable=a.exportAllowed===true&&a.exportBasis?.trim()&&a.exportUrl&&
    /^(?:https:\/\/|(?:\.\/)?(?:assets|posters)\/)/.test(a.exportUrl);
  return {url,position,wide:!!source,print:printable?a.exportUrl:null};
 }
 function info(x){
  const r=release(x);
  return {art:artwork(x),title:name(x),type:labels[x.type],serial:serial(x),date:day(new Date(x.issued)),watched:memory(x)?.watched,
   kicker:({tonight:'TONIGHT’S ADMISSION',destiny:x.first?'YOUR CRYSTAL MATCH':'THE CRYSTAL ORACLE',premiere:'CRYSTAL PREMIERE',memory:'WATCHED'})[x.type],
   line:x.type==='memory'?t('鑑賞日 ','Watched ')+x.watched:x.type==='premiere'?r.text+' · '+r.line:x.reason?.[lang()]||movie(x)?.year||'',
   sign:({tonight:"Tonight’s destiny.",destiny:"Especially for you.",premiere:'The Next Obsession.',memory:'A story to keep.'})[x.type]};
 }
 function ticket(x){
  records.set(x.id,x);
  const m=movie(x),o=info(x);
  const {url,wide,position}=o.art;
  const thumb=m?.imageType==='trailer'&&!wide&&m.trailerUrl;
  const photo=url?`<img loading="lazy" decoding="async" alt="" src="${esc(url)}">`:'';
  return `<article class="pass cinema ${x.type} ${x.first?'crown':''}" style="--focus:${position}%">
  <div class="scene ${wide||thumb?'wide':''}"><span>✧</span>${photo}
   ${thumb?`<a href="${esc(thumb)}" target="_blank" rel="noopener" aria-label="YouTube">${photo}<small>▶ YouTube</small></a>`:photo}</div>
  <div class="foil" aria-hidden="true"></div>
  <div class="pass-inner">
  <div class="imprint"><img width="18" height="20" alt="" src="assets/horami-brand-ghost.svg"> HORAMI CINEMA <small>${o.serial}</small></div>
  <div class="face">
  <div class="inscription"><div class="kicker">${o.kicker}</div><h3>${esc(o.title)}</h3>
  <p>${esc(o.line)}</p><i>${o.sign}</i></div></div>
  <div class="issue">${t('発行','ISSUED')}　${o.date} <b>${x.type==='tonight'?'CRYSTAL ATELIER':x.type==='destiny'?'THE CRYSTAL ORACLE':'CRYSTAL MAISON'}</b></div>
  </div>
  <div class="stub"><span>${x.type==='tonight'?'ADMIT ONE':'✦'}</span><strong>${o.type}</strong><div></div></div>
  ${o.watched?'<em class="stamp">WATCHED</em>':''}
  </article>`;
 }
 const disclaimer=()=>t('記念用チケットです。入場・予約・割引にはご利用いただけません。','Souvenir only. No admission, reservation or discount. No cash value.');
 const savedReview=id=>{const ids=read(watchKey,[]);return Array.isArray(ids)&&ids.includes(id)};
 function watchLabel(id){return savedReview(id)?t('✓ 観たいリスト','✓ On watchlist'):t('＋ 観たいリスト','＋ Watchlist')}
 const action=(what,label)=>`<button data-do="${what}">${label}</button>`;
 function details(x,album=false){
  const m=movie(x),review=x.source==='news'?sources.review.get(m?.reviewId):m;
  const on=list().some(y=>y.id===x.id);
  const dest=review?'reviews/'+encodeURIComponent(review.id)+t('','-en')+'.html':'';
  const route=({tonight:'gacha-review',destiny:'quiz-review'})[x.type];
  const tracking=album||!route?'ticket_review':route;
  return `<div class="detail" data-ticket="${esc(x.id)}">
   ${ticket(x)}
   <p class="note">${disclaimer()}</p>
   ${x.source==='news'&&m?.releases.length>1?m.releases.map(r=>{const a=release({...x,region:r.region});return '<p>'+esc(a.text+' · '+a.line)+'</p>'}).join(''):''}
   ${review?`<h3 class="film">${esc(t(review.jp,review.en))} <small>${review.year} · ${review.format==='film'?t('映画','Film'):t('シリーズ','Series')}</small></h3>
   <p class="scores">★ ${t('おすすめ度','Rating')} ${review.rating??'—'}　·　${review.rating_category==='horror'?t('ホラー度 ','Scare ')+(review.scare??'—'):t('ストーリー度 ','Story ')+(review.story??'—')}</p>
   <p class="hook">${esc(t(review.hook,review.hookEn))}</p>`:''}
   <div class="actions">
   ${!album?`<button class="solid" data-do="save" ${on?'disabled':''}>${on?t('保存済み','Collected'):t('チケットを保存','Collect ticket')}</button>`:''}
   ${review?`<a data-track="${tracking}/${review.id}" href="${dest}">${t('レビューを読む','Read review')} ↗</a><button data-do="watch" data-work="${review.id}" aria-pressed="${savedReview(review.id)}">${watchLabel(review.id)}</button>`:''}
   ${x.source==='news'?`<a data-track="ticket_premiere/${x.work}" href="coming-soon.html?lang=${lang()}&work=${encodeURIComponent(x.work)}">${t('新作情報','Release details')} ↗</a>`:''}
   </div>
   ${review?HoramiVod.render(review,Maison.discovery[review.id]):''}
   <div class="actions exports">${action('png',t('画像を保存','Save PNG'))}${action('story',t('ストーリーズ画像','Story PNG'))}${action('share',t('シェア','Share'))}</div>
   ${album?'':`<a href="tickets.html?lang=${lang()}" class="album-link" data-track="ticket_album/result">MY TICKETS</a>`}
   </div>`;
 }
 function localize(){
  document.querySelectorAll('[data-ja]').forEach(n=>n.textContent=n.dataset[lang()]);
  $('#language').textContent=t('EN','JP');
  $('#language').setAttribute('aria-label',t('Switch to English','日本語に切り替える'));
  document.querySelectorAll('.brand,#cinema-menu a,.album-link').forEach(a=>{
   if(a.origin!==location.origin)return;
   const url=new URL(a.href);url.searchParams.set('lang',lang());a.href=url;
  });
 }
 function download(blob,file){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
 }
 document.addEventListener('error',e=>{
  const img=e.target;
  if(img instanceof HTMLImageElement&&img.closest('.scene')&&!img.dataset.cdnId&&!img.src.includes('assets.fanart.tv')){img.hidden=true;if(img.parentElement.tagName==='A')img.parentElement.hidden=true}
 },true);
 document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-do]');if(!b)return;
  const x=records.get(b.closest('[data-ticket]').dataset.ticket),a=b.dataset.do;
  if(a==='save'){
   if(save(x)||list().some(y=>y.id===x.id)){b.disabled=true;b.textContent=t('保存済み','Collected')}
  }else if(a==='watch'){
   try{
    const id=b.dataset.work,ids=new Set(JSON.parse(localStorage.getItem(watchKey)||'[]'));
    ids.has(id)?ids.delete(id):ids.add(id);
    localStorage.setItem(watchKey,JSON.stringify([...ids]));
    b.textContent=watchLabel(id);b.setAttribute('aria-pressed',ids.has(id));track((ids.has(id)?'watchlist_save/':'watchlist_remove/')+'ticket/'+id);
   }catch{unavailable()}
  }else{
   b.disabled=true;
   try{
    const blob=await renderPass(info(x),a!=='png',en());
    if(a==='share'){
     track('ticket_share/'+x.type);
     if(x.type==='tonight'||x.type==='destiny')track((x.type==='tonight'?'gacha':'quiz')+'-share/story');
     const file=typeof File==='function'?new File([blob],'HORAMI-story.png',{type:'image/png'}):null;
     await showStoryImage({file,ready:Promise.resolve(blob)},en(),'ticket-'+x.type);
    }else{
     download(blob,'HORAMI-'+x.type+'-'+a+'.png');track('ticket_image/'+a+'/'+x.type);
    }
   }catch{notice(t('画像を保存できませんでした。','Unable to save this image.'))}finally{b.disabled=false}
  }
 });
 const json=async path=>{const r=await fetch('data/'+path+'.json',{cache:'no-cache'});if(!r.ok)throw Error();return r.json()};
 async function load(includeNews=false){
  const [rows,d,news]=await Promise.all([json('reviews'),json('discovery').catch(()=>({})),includeNews?json('news'):[]]);
  Maison.discovery=d;addData(rows,news.filter(n=>n.published));if(includeNews)migrate(news.filter(n=>n.published));return rows;
 }
 function backup(){
  const s=read(ticketKey,{});
  return {version:1,items:list(),imported:s.imported||[],deleted:s.deleted||[]};
 }
 return {backup,$,lang,t,esc,notice,track,issue,save,premiere,load,discovery:{},list,change,name,movie,memory,watched,release,day,ticket,details,labels,disclaimer,localize,download,sources};
})();
