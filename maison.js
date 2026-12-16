'use strict';
window.Maison=(()=>{
 const $=q=>document.querySelector(q), en=()=>document.documentElement.lang==='en', t=(j,e)=>en()?e:j, lang=()=>t('ja','en');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const track=path=>window.track?.(path);
 const S=CinemaStore;
 const list=()=>S.all().map(x=>({...x,type:x.watched?'memory':x.source==='news'?'premiere':x.routes.includes('destiny')?'destiny':x.routes.includes('tonight')?'tonight':'next'}));
 const notice=msg=>{
  const el=$('dialog[open] .message')||$('#feedback');
  if(!el){alert(msg);return}
  el.textContent=msg;clearTimeout(notice.timer);notice.timer=setTimeout(()=>el.textContent='',3800);
 };
 const unavailable=()=>notice(t('このブラウザには保存できません。保存設定と空き容量をご確認ください。','Storage unavailable. Check browser settings and space.'));
 const time=()=>new Date().toISOString();
 const day=(date=new Date(),zone)=>new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
 function issue(type,id,meta={}){
  const source=type==='premiere'?'news':'review';
  return {id:type+'-'+source+'-'+id,type,source,work:id,issued:time(),...meta};
 }
 const records=new Map(), sources={review:new Map(),news:new Map()};
 const addData=(rows,news=[])=>{for(const m of rows)sources.review.set(m.id,m);for(const n of news)sources.news.set(n.id,n)};
 const movie=x=>sources[x.source]?.get(x.work);
 const name=x=>{const m=movie(x);return m?t(m.jp||m.titleJa,m.en||m.titleEn):x.work};
 const zone={JP:'Asia/Tokyo',US:'America/New_York',GB:'Europe/London',KR:'Asia/Seoul',AU:'Australia/Sydney',CA:'America/Toronto',FR:'Europe/Paris',DE:'Europe/Berlin',IN:'Asia/Kolkata',TW:'Asia/Taipei',IT:'Europe/Rome',ES:'Europe/Madrid'};
 function release(x){
  const m=sources.news.get(x.newsId)||movie(x),a=m?.releases||[];
  const r=a.find(v=>x.region==='abroad'?v.region!=='JP':v.region===x.region)||a.find(v=>v.region==='JP')||a[0];
  if(!r)return {date:m?.year?String(m.year):'',text:'',line:''};
  const valid=r.date&&!['postponed','reported'].includes(r.status)&&r.region!=='ZZ';
  const d=valid&&r.precision==='day'?(Date.parse(r.date)-Date.parse(day(new Date(),zone[r.region]||'UTC')))/86400000:null;
  const text=(r.region==='ZZ'?t('地域未定','Region TBA'):r.region)+' · '+(r.type==='streaming'?t('配信','Streaming'):t('劇場','Cinema'))+' · '+(valid?r.date:'TBA');
  const line=d===null?(r.status==='postponed'?t('延期','Postponed'):t('公開日未定','Date TBA')):d<0?t('公開日経過','Release date passed'):d===0?t('本日公開予定','Due today'):t('あと'+d+'日',d+'d to go');
  return {passed:d!==null&&d<0,date:valid?r.date:'',text,line};
 }
 function serial(x){
  let h=17;for(const ch of (x.source==='news'&&movie(x)?.reviewId?'review:'+S.alias(movie(x).reviewId):x.source+':'+S.alias(x.work)))h=(Math.imul(h,31)+ch.charCodeAt(0))>>>0;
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
  const stored=S.get(x.work,x.source),watched=stored?.watched;
  const r=release(x),issued=stored?stored.issued:x.issued;
  return {art:artwork(x),title:name(x),type:watched?'MEMORIES':'NEXT',serial:serial(stored||x),date:issued?day(new Date(issued)):'—',watched,
   kicker:watched?'CINEMA MEMORIES':({tonight:'CINEMA DRAW',destiny:x.first?'YOUR CRYSTAL MATCH':'THE CRYSTAL ORACLE',premiere:'CRYSTAL PREMIERE'})[x.type]||'CRYSTAL MAISON',
   line:watched?t('鑑賞日 ','Watched ')+watched:r.text?r.text+' · '+r.line:x.reason?.[lang()]||movie(x)?.year||'',
   sign:watched?'A story to keep.':'Every film, a little memory.'};
 }
 function ticket(x){
  records.set(x.id,x);
  const m=movie(x),o=info(x);
  const {url,wide,position}=o.art;
  const thumb=m?.imageType==='trailer'&&!wide&&m.trailerUrl;
  const photo=url?`<img class="ticket-photo" loading="lazy" decoding="async" alt="" src="${esc(url)}">`:'';
  return `<article class="pass cinema ${x.type} ${x.first?'crown':''}" style="--focus:${position}%">
  <div class="scene ${wide||thumb?'wide':''}"><span>✧</span>
   ${thumb?`<a href="${esc(thumb)}" target="_blank" rel="noopener" aria-label="YouTube">${photo}<small>▶ YouTube</small></a>`:photo}</div>
  <div class="foil" aria-hidden="true"></div>
  <div class="pass-inner">
  <div class="imprint"><img width="18" height="20" alt="" src="assets/horami-brand-ghost.svg"> HORAMI CINEMA <small>${o.serial}</small></div>
  <div class="face">
  <div class="inscription"><div class="kicker">${o.kicker}</div><h3>${esc(o.title)}</h3>
  <p>${esc(o.line)}</p><i>${o.sign}</i></div></div>
  ${o.watched?'<em class="stamp">WATCHED</em>':''}<div class="issue">${t('発行','ISSUED')}　${o.date} <b>${x.type==='tonight'?'CRYSTAL ATELIER':x.type==='destiny'?'THE CRYSTAL ORACLE':'CRYSTAL MAISON'}</b></div>
  </div>
  <div class="stub"><span>✦</span><strong>${o.type}</strong><div></div></div>
  </article>`;
 }
 const disclaimer=()=>t('記念用チケットです。入場・予約・割引にはご利用いただけません。','Souvenir only. No admission, reservation or discount. No cash value.');
 const action=(what,label)=>`<button data-do="${what}">${label}</button>`;
 function showReleaseYear(x){return !!(S.get(x.work,x.source)?.watched||x.reason||release(x).text)}
 function details(x,album=false){
  const m=movie(x),review=x.source==='news'?sources.review.get(S.alias(m?.reviewId)):m;
  const on=S.get(x.work,x.source);
  const dest=review?'reviews/'+encodeURIComponent(review.id)+t('','-en')+'.html':'';
  const route=({tonight:'gacha-review',destiny:'quiz-review'})[x.type];
  const oLine=String(info(x).line);
  const tracking=album||!route?'ticket_review':route;
  return `<div class="detail" data-ticket="${esc(x.id)}">
   ${ticket(x)}
   <p class="note">${disclaimer()}</p>
   ${x.source==='news'&&m?.releases.length>1?m.releases.map(r=>{const a=release({...x,region:r.region});return '<p>'+esc(a.text+' · '+a.line)+'</p>'}).join(''):''}
   ${review?`<p class="film"><small>${[showReleaseYear(x)&&!oLine.includes(String(review.year))?review.year:'',!album&&x.reason&&!on?.watched?'':review.format==='film'?t('映画','Film'):t('シリーズ','Series')].filter(Boolean).join(' · ')}</small></p>
   <p class="scores">★ ${t('おすすめ度','Rating')} ${review.rating??'—'}　·　${review.rating_category==='horror'?t('ホラー度 ','Scare ')+(review.scare??'—'):t('ストーリー度 ','Story ')+(review.story??'—')}</p>
   ${album||x.type==='tonight'?'<p class="hook">'+esc(t(review.hook,review.hookEn))+'</p>':''}`:''}
   <div class="actions">
   ${!album?`<button class="solid" data-do="save" aria-pressed="${!!on}" data-watched="${!!on?.watched}">${S.label(on)}</button>`:''}
   ${review?`<a data-track="${tracking}/${review.id}" href="${dest}">${t('作品詳細を見る','Film details')} ↗</a>`:''}
   ${x.source==='news'||x.newsId?`<a data-track="ticket_premiere/${x.work}" href="coming-soon.html?lang=${lang()}&work=${encodeURIComponent(x.newsId||x.work)}">${t('新作情報','Release details')} ↗</a>`:''}
   </div>
   ${review?`<details class="extras"><summary>${t('どこで観られる？','Where to watch')}</summary>${HoramiVod.render(review,Maison.discovery[review.id])}</details>`:''}
   <details class="extras"><summary>${t('画像保存・シェア','Images & sharing')}</summary>
   <div class="actions exports">${action('png',t('画像を保存','Save PNG'))}${action('story',t('ストーリーズ画像','Story PNG'))}${action('share',t('シェア','Share'))}${!album&&x.first&&x.type==='destiny'?action('result',t('診断結果のリンクをコピー','Copy results link')):''}</div></details>
   </div>`;
 }
 addEventListener('cinema-change',()=>{
  for(const b of document.querySelectorAll('[data-do="save"]')){
   const x=records.get(b.closest('[data-ticket]').dataset.ticket);
   if(x){const on=S.get(x.work,x.source);b.textContent=S.label(on);b.setAttribute("aria-pressed",String(!!on));b.dataset.watched=String(!!on?.watched);}
  }
 });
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
 // Keep the entire credited image visible. Diffuse its light behind the text.
 document.addEventListener('load',e=>{
  const img=e.target;
  if(!img.matches?.('.ticket-photo'))return;
  const scene=img.closest('.scene');
  if(!scene)return;
  scene.style.setProperty('--wash','url('+JSON.stringify(img.currentSrc)+')');
  scene.classList.toggle('portrait',!scene.classList.contains('wide'));
 },true);
 document.addEventListener('error',e=>{
  const img=e.target;
  if(img instanceof HTMLImageElement&&img.closest('.scene')&&!img.dataset.cdnId&&!img.src.includes('assets.fanart.tv')){img.hidden=true;if(img.parentElement.tagName==='A')img.parentElement.hidden=true}
 },true);
 document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-do]');if(!b)return;
  const x=records.get(b.closest('[data-ticket]').dataset.ticket),a=b.dataset.do;
  if(a==='result'){
   const u=new URL('quiz.html',location.href);
   const current=new URLSearchParams(location.search);
   for(const k of ['lang','mode','picks'])if(current.has(k))u.searchParams.set(k,current.get(k));
   try{await navigator.clipboard.writeText(u.href);S.notify(t('リンクをコピーしました','Results link copied'));track('quiz-share/link')}
   catch{prompt(t('診断結果のリンク','Results link'),u.href)}
   return;
  }
  if(a==='save'){
   S.collect(x.work,x.type,x,x.source);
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
  Maison.discovery=d;addData(rows,news.filter(n=>n.published));if(includeNews)S.link(news.filter(n=>n.published));return rows;
 }
 return {$,lang,t,esc,notice,track,issue,load,discovery:{},list,name,movie,release,day,ticket,details,disclaimer,localize,download,sources};
})();
