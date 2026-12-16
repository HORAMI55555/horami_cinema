// One ledger. The three v1 keys are read only when creating it, never written.
if(!window.CinemaStore)window.CinemaStore=(()=>{
 const storageKey='horami_cinema.tickets.v2',prefix='horami_cinema.';
 // Also read by scripts/build.py to emit permanent compatibility pages.
 const reviewAliases={
  "ig-17884609732637681": "ig-18594718972050636",
  "ig-17926084729913365": "ig-18105924134091645",
  "ig-18485136025010083": "ig-18094115363601459",
  "ig-18040296700269220": "ig-18469897498106583",
  "ig-18055419137488560": "ig-18123804109656339",
  "ig-17972758384330479": "ig-18051508132820471",
  "ig-17897968589619764": "ig-18155264872333506",
  "ig-17887882387614175": "ig-17912422550467111",
  "ig-17868084704128937": "ig-18278897899011708",
  "ig-17943403219371671": "ig-17899563746048674"
};
 const alias=id=>Object.hasOwn(reviewAliases,id)?reviewAliases[id]:id;
 const deletedKey=id=>id.replace(/^\w+-(review|news)-/,'$1:').replace(/^review:(.+)$/,(_,v)=>'review:'+alias(v));
 const idOK=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,160}$/.test(id);
 const now=()=>new Date().toISOString();
 const dayOK=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&new Date(s).toISOString().slice(0,10)===s;
 const iso=s=>s==null?null:typeof s==='string'&&/^\d{4}-\d\d-\d\dT/.test(s)&&Number.isFinite(Date.parse(s))?new Date(s).toISOString():invalid();
 function invalid(){throw Error('Invalid ticket data')}
 const unique=a=>[...new Set(a)];
 const blank=()=>({version:2,items:[],deleted:[],imported:[],links:{}});
 const read=(key,d)=>JSON.parse(localStorage.getItem(key))??d;
 const origins=['home','modal','page','collection','rank','tonight','destiny','premiere','memory','watchlist','drop'];
 let state=blank(),ready=false;
 function identity(s,work,source){
  if(!idOK(work))invalid();
  const linked=source==='news'&&s.links[work];
  return source==='news'&&!idOK(linked)?'news:'+work:'review:'+alias(linked||work);
 }
 function normalize(s,x){
  if(!['review','news'].includes(x.source)||!idOK(x.work))invalid();
  const id=identity(s,x.work,x.source),[source,work]=id.split(':');
  const routes=unique(x.routes||[x.via||x.type,x.type]).filter(v=>origins.includes(v));
  if(!routes.length)invalid();
  const reason=x.reason;
  if(reason&&![reason.ja,reason.en].every(z=>typeof z==='string'&&z.length<600))invalid();
  if(x.watched&&!dayOK(x.watched))invalid();
  return {id,work,source,routes,newsId:x.source==='news'?x.work:idOK(x.newsId)?x.newsId:null,
   issued:iso(x.issued),saved:iso(x.saved),watched:x.watched||null,first:!!x.first,
   region:typeof x.region==='string'?x.region:'',reason:reason||null};
 }
 function merge(s,x){
  const row=normalize(s,x),a=s.items.find(y=>y.id===row.id);
  if(!a){s.items.push(row);return row}
  a.routes=unique([...a.routes,...row.routes]);
  for(const k of ['issued','saved'])a[k]=[a[k],row[k]].filter(Boolean).sort()[0]||null;
  if(row.watched&&(!a.watched||a.watched<row.watched))a.watched=row.watched;
  for(const k of ['region','reason','newsId','first'])a[k]||=row[k];
  return a;
 }
 function parse(data,legacy=false){
  if(![1,2].includes(data.version)||!Array.isArray(data.items))invalid();
  const s=blank();
  for(const k of ['deleted','imported']){
   const arr=data[k]??[];
   if(!Array.isArray(arr)||!arr.every(v=>typeof v==='string'&&v.length<240))invalid();
   s[k]=unique(arr);
  }
  if(data.version===2){
   // External backups cannot introduce ID equivalences.
   s.links={...state.links};
   if(legacy)for(const [k,v] of Object.entries(data.links||{}))if(idOK(k)&&idOK(v))s.links[k]=alias(v);
  }
  s.deleted=unique(s.deleted.map(deletedKey).map(id=>id.startsWith('news:')&&idOK(s.links[id.slice(5)])?identity(s,id.slice(5),'news'):id));
  for(const x of data.items){
   if(data.version===1&&!['memory','tonight','premiere','destiny'].includes(x.type))invalid();
   const item=merge(s,x.imported?{...x,saved:null,issued:null}:x);
   if(item.newsId)s.imported.push(item.newsId);
  }
  s.imported=unique(s.imported);
  const active=new Set(s.items.map(x=>x.id));s.deleted=s.deleted.filter(id=>!active.has(id));
  return s;
 }
 function bootstrap(){
  const old=read(prefix+'tickets.v1',{version:1,items:[]}),s=parse(old);
  // Removing a legacy stamp alone did not remove an independent watchlist save.
  const removed=new Set((old.deleted||[]).filter(v=>!v.startsWith('memory-')).map(deletedKey));
  for(const [key,source,type] of [['watchlist','review','watchlist'],['premieres','news','premiere']]){
   const ids=read(prefix+key+'.v1',[]);
   if(!Array.isArray(ids))invalid();
   for(const work of ids){
    if(!idOK(work))invalid();
    if(source==='news'&&s.imported.includes(work)&&!s.items.some(x=>x.newsId===work)){
     s.deleted.push(identity(s,work,source));continue;
    }
    if(removed.has(identity(s,work,source))&&s.deleted.includes(identity(s,work,source)))continue;
    s.deleted=s.deleted.filter(v=>v!==identity(s,work,source));
    merge(s,{source,work,type});
    if(source==='news')s.imported.push(work);
   }
  }
  s.imported=unique(s.imported);s.deleted=unique(s.deleted);
  localStorage.setItem(storageKey,JSON.stringify(s));return s;
 }
 function refresh(){
  try{
   const d=read(storageKey,null);
   state=d?parse(d,true):bootstrap();ready=true;
   if(d&&JSON.stringify(d)!==JSON.stringify(state))localStorage.setItem(storageKey,JSON.stringify(state));
  }
  catch{ready=false}
 }
 function announce(){dispatchEvent(new Event('cinema-change'))}
 function write(fn){
  refresh();
  if(!ready)return false;
  try{
   const next=JSON.parse(JSON.stringify(state));
   fn(next);localStorage.setItem(storageKey,JSON.stringify(next));state=next;
  }catch{return false}
  announce();return true;
 }
 function link(news){
  const mapped=news.filter(n=>idOK(n.reviewId)&&idOK(n.id)&&state.links[n.id]!==alias(n.reviewId));
  if(!mapped.length)return;
  return write(s=>{
   for(const n of mapped){
    s.links[n.id]=alias(n.reviewId);
    const old=s.items.find(x=>x.id==='news:'+n.id);
    if(old){s.items.splice(s.items.indexOf(old),1);merge(s,old)}
    s.deleted=s.deleted.map(id=>id==='news:'+n.id?'review:'+alias(n.reviewId):id);
   }
  });
 }
 function get(work,source='review'){return state.items.find(x=>x.id===identity(state,work,source))}
 function save(work,route,meta={},source='review'){
  refresh();if(!ready)return false;
  const before=get(work,source);
  if(before?.routes.includes(route)&&!meta.reason&&!meta.watched)return true;
  const ok=write(s=>{
   const date=now(),id=identity(s,work,source);
   const old=s.items.find(i=>i.id===id);
   const x=merge(s,{...meta,source,work,routes:[route],saved:old?old.saved:date,issued:old?old.issued:meta.issued||date});
   if(meta.watched)x.watched=meta.watched;
   s.deleted=s.deleted.filter(k=>k!==id);
  });
  if(ok&&!before)window.track?.('ticket_save/'+route);
  return ok;
 }
 function watch(x,date){
  if(date&&!dayOK(date))return false;
  const ok=write(s=>{s.items.find(y=>y.id===x.id).watched=date||null});
  if(ok)window.track?.('ticket_watched/'+(date?'add':'remove'));
  return ok;
 }
 function remove(x){
  return write(s=>{s.items=s.items.filter(y=>y.id!==x.id);s.deleted=unique([...s.deleted,x.id])});
 }
 function restore(data,confirmRestore=false){
  const copy=parse(data);
  return write(s=>{
   for(const x of copy.items){
    if(s.deleted.includes(x.id)&&!confirmRestore)continue;
    merge(s,x);
    s.deleted=s.deleted.filter(k=>k!==x.id);
   }
   s.imported=unique([...s.imported,...copy.imported]);
   // Only discard date-less automatic imports when a restored backup says
   // they were deleted. Never erase newer intentional saves on this device.
   s.items=s.items.filter(x=>x.saved||x.watched||x.reason||x.routes.some(v=>!['watchlist','premiere'].includes(v))||!copy.deleted.includes(x.id));
   s.deleted=unique([...s.deleted,...copy.deleted]).filter(id=>!s.items.some(x=>x.id===id));
  });
 }
 refresh();
 addEventListener('storage',e=>{if(!e.key||e.key===storageKey){refresh();announce()}});
 addEventListener('pageshow',e=>{if(e.persisted){refresh();announce()}});
 const label=x=>document.documentElement.lang==='en'?(x?.watched?'Watched':x?'Saved':'Save ticket'):(x?.watched?'鑑賞済み':x?'保存済み':'チケットを保存');
 const error=()=>alert(document.documentElement.lang==='en'?'Storage unavailable. Check browser settings or space.':'保存できません。ブラウザの設定と空き容量をご確認ください。');
 // UI actions share the same ledger and never toggle viewing state on save.
 const tr=(ja,en)=>document.documentElement.lang==='en'?en:ja;
 const today=()=>new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const root=new URL('.',document.currentScript.src);
 let toast,timer;
 function clearNote(){clearTimeout(timer);toast?.remove()}
 function firstSave(){
  try{
   const key='horami_cinema.deviceHint.v1';
   if(localStorage.getItem(key))return '';
   localStorage.setItem(key,'1');
   return tr(' · このブラウザのみ保存（端末間同期なし）',' · This browser only, no device sync');
  }catch{return ''}
 }
 function notify(message,undo,destination=false){
  clearNote();
  toast=document.createElement('div');toast.className='ticket-notice';
  toast.setAttribute('role','status');
  const host=document.querySelector('dialog[open]')||document.querySelector('#dialog .modal')||document.body;
  host.append(toast);
  toast.textContent=message;
  if(destination){
   const next=destination==='next';
   const view=document.createElement('a');
   view.href=new URL('tickets.html?lang='+tr('ja','en')+(next?'':'#memories'),root);
   view.textContent=next?tr('NEXTで見る','View NEXT'):tr('MEMORIESで見る','View MEMORIES');
   toast.append(view);
  }
  if(undo){
   const button=document.createElement('button');
   button.type='button';button.textContent=tr('取り消す','Undo');
   button.onclick=()=>{clearNote();undo()};
   toast.append(button);
  }
  const dismiss=()=>{clearTimeout(timer);timer=setTimeout(clearNote,undo?9000:3200)};
  toast.onfocusin=toast.onmouseenter=()=>clearTimeout(timer);
  toast.onfocusout=toast.onmouseleave=dismiss;
  dismiss();
 }
 addEventListener('cinema-change',clearNote);
 addEventListener('pagehide',clearNote);
 function mark(work,source='review',route='memory',onUndo){
  refresh();
  const prev=get(work,source);
  if(prev?.watched)return manage(prev);
  const date=today();
  if(!(prev?watch(prev,date):save(work,route,{watched:date},source)))return error();
  if(!prev){window.track?.('ticket_issue/memory');window.track?.('ticket_watched/add')}
  const saved=get(work,source);
  notify(tr('鑑賞済みにしました','Marked watched')+(!prev?firstSave():''),()=>{
   refresh();
   const current=get(work,source);
   if(JSON.stringify(current)!==JSON.stringify(saved))return notify(tr('記録が変更されています','Record already changed'));
   if(!(prev?watch(current,null):remove(current)))return error();
   if(onUndo)onUndo();
   notify(tr('取り消しました','Undone'));
  },true);
 }
 function manage(x){
  if(!x)return;
  clearNote();
  const sheet=document.createElement('dialog');sheet.className='ticket-sheet';
  const heading=document.createElement('h2');
  heading.textContent=x.watched?'MEMORIES':'NEXT';
  sheet.setAttribute('aria-label',heading.textContent);
  const status=document.createElement('p');
  status.textContent=x.watched?tr('鑑賞済み · ','Watched · ')+x.watched:tr('チケットを保存済みです','Ticket saved');
  const link=document.createElement('a');
  link.href=new URL('tickets.html?lang='+tr('ja','en')+(x.watched?'#memories':''),root);
  link.textContent=tr('チケット一覧へ','My tickets')+' ↗';
  sheet.append(heading,status,link);
  function close(){sheet.close()}
  function button(text,action){
   const b=document.createElement('button');b.type='button';b.textContent=text;
   b.onclick=()=>{close();action?.()};sheet.append(b);
  }
  if(!x.watched)button(tr('鑑賞済みにする','Mark watched'),()=>mark(x.work,x.source));
  button(x.watched?tr('鑑賞記録ごと削除','Delete ticket and viewing record'):tr('保存を解除','Remove ticket'),()=>{
   if(x.watched&&!confirm(tr('鑑賞記録も削除しますか？','Delete viewing record too?')))return;
   if(!remove(x))return error();
   window.track?.('watchlist_remove/ticket/'+x.work);
   notify(tr('チケットを削除しました','Ticket removed'),()=>{
    refresh();
    if(get(x.work,x.source))return;
    if(!restore({version:2,items:[x]},true))return error();
    notify(tr('チケットを戻しました','Ticket restored'));
   });
  });
  button(tr('閉じる','Close'));
  sheet.onclose=()=>{removeEventListener('cinema-change',close);sheet.remove()};
  addEventListener('cinema-change',close);
  document.body.append(sheet);sheet.showModal();
 }
 function collect(work,route,meta={},source='review'){
  refresh();
  const prior=get(work,source);
  if(!save(work,route,meta,source)){error();return false}
  if(prior)manage(get(work,source));
  else notify(tr('NEXT に保存しました','Saved to NEXT')+firstSave(),null,'next');
  return true;
 }
 function paintMarks(){
  for(const b of document.querySelectorAll('[data-mark]')){
   b.hidden=!!get(b.dataset.mark)?.watched;
   b.textContent=tr('鑑賞済みにする','Mark watched');
  }
 }
 addEventListener('cinema-change',paintMarks);
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-mark]');
  if(b){const menu=b.closest('.review-more');mark(b.dataset.mark,'review',b.closest('.review-page')?'page':'modal');if(menu){menu.open=false;menu.querySelector('summary').focus({preventScroll:true});}}
 });
 return {alias,hasHistory:id=>Object.values(reviewAliases).includes(id),collect,mark,notify,paintMarks,get,save,watch,remove,restore,link,label,error,all:()=>state.items,backup:()=>state,available:()=>ready,seen:id=>!!get(id)?.watched};
})();

// Static articles load this module relative to collection-save.js.
(()=>{
 const base=new URL('.',document.currentScript.src),S=CinemaStore;
 const menu=document.querySelector('#cinema-menu'),nav=document.querySelector('.review-index,.trapped-edition nav');
 const icon='<svg aria-hidden="true" width="25" height="25" viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round"><g transform="rotate(-20 13 13)"><path d="M2 6h22v4a3 3 0 0 0 0 6v4H2v-4a3 3 0 0 0 0-6z"/><path stroke-dasharray="2 1.5" d="M17 6v14"/><path d="m10 10 1 2 2 1-2 1-1 2-1-2-2-1 2-1Z"/></g></svg>';
 const link=nav?.querySelector('.ticket-entry')||document.createElement('a');
 link.className='ticket-entry';link.dataset.track='ticket_album/'+(location.pathname.split('/').pop().split('.')[0]||'home');link.innerHTML=icon;
 if(menu)menu.after(link);else if(!link.isConnected)nav?.append(link);
 if(nav&&!document.querySelector('link[href*="unified.css"]')){
  const style=document.createElement('link');style.rel='stylesheet';style.href=new URL('unified.css?v=cm30a1',base);document.head.append(style);
 }
 const first=document.querySelector('.review-page h2');
 if(first&&/^(あらすじ|Synopsis)$/.test(first.textContent)){
  const review=first.nextElementSibling?.nextElementSibling;
  if(review?.matches('h2')&&/^(ホラみちゃんの本音|My thoughts)$/.test(review.textContent)&&review.nextElementSibling?.matches('p'))first.before(review,review.nextElementSibling);
 }
 const hero=document.querySelector('.review-page .jewel-display');
 if(hero){
  const img=hero.querySelector('img');
  hero.className='film-hero';hero.replaceChildren(img);
  if(img.src.startsWith('https://horami55555.github.io/horami_cinema/posters/'))img.src=new URL('posters/'+img.src.split('/').pop(),base);
  const save=document.querySelector('[data-save]');
  if(save)document.querySelector('.review-page .modal-ratings')?.after(save);
 }
 function illuminate(img){
  if(img.parentElement?.classList.contains('film-hero'))img.parentElement.style.setProperty('--still','url('+JSON.stringify(img.currentSrc||img.src)+')');
 }
 document.addEventListener('load',e=>{if(e.target instanceof HTMLImageElement)illuminate(e.target)},true);
 document.addEventListener('error',e=>{
  const img=e.target;
  if(!img.matches?.('.film-hero img,.cover .poster-image,.related-art img')||img.dataset.cdnId||img.src.startsWith('https://assets.fanart.tv/'))return;
  if(img.closest('.related-art')){img.remove();return;}
  const title=document.createElement('strong');
  title.className='unavailable-art';title.textContent=img.alt;
  img.replaceWith(title);
 },true);
 document.addEventListener('click',async e=>{
  const button=e.target.closest('[data-share-review]');
  if(!button)return;
  const url=document.querySelector('#dialog [data-review-link]')?.href||document.querySelector('.read-full')?.href||document.querySelector('link[rel=canonical]').href;
  try{
   await navigator.clipboard.writeText(url);
   S.notify(document.documentElement.lang==='en'?'Link copied':'URLをコピーしました');
  }catch{
   const input=button.parentElement.querySelector('input[aria-label=URL]')||document.createElement('input');
   input.readOnly=true;input.value=url;input.setAttribute('aria-label','URL');
   button.after(input);input.select();
  }
 });
 document.querySelectorAll('.film-hero img').forEach(illuminate);
 document.querySelectorAll('a.rank[data-review]').forEach(a=>{
  const row=document.createElement('div'),b=document.createElement('button');
  row.className='ticket-rank';b.dataset.save=a.dataset.review;a.before(row);row.append(a,b);
 });
 const buttons=document.querySelectorAll('.ticket-rank [data-save],.review-page [data-save],.trapped-edition [data-save]');
 function paint(){
  S.paintMarks();
  const related=document.querySelector('.review-page .related-films');
  if(related){
   for(const a of related.querySelectorAll('[data-similar]'))a.hidden=S.seen(a.dataset.similar);
   related.hidden=![...related.querySelectorAll('[data-similar]')].some(card=>!card.hidden);
  }
  const en=document.documentElement.lang==='en';
  link.title=en?'My Cinema Tickets':'マイチケット';
  link.setAttribute('aria-label',link.title);
  if(location.pathname.endsWith('/tickets.html'))link.setAttribute('aria-current','page');
  link.href=new URL('tickets.html?lang='+(en?'en':'ja'),base);
  nav?.querySelectorAll('a[href*="gacha.html"]').forEach(a=>a.textContent=en?'Cinema Draw':'シネマガチャ');
  for(const b of buttons){
   const x=S.get(b.dataset.save);b.hidden=false;b.setAttribute('aria-pressed',!!x);b.title=S.label(x);
   if(b.closest('.ticket-rank')){b.innerHTML=x?'✓':icon;b.setAttribute('aria-label',b.title)}
   else if(b.closest('.related-card')){b.setAttribute('aria-label',b.title+' · '+b.closest('.related-card').querySelector('.related-title').textContent);}
   else {b.textContent=S.label(x);b.dataset.watched=String(!!x?.watched);}
  }
 }
 for(const b of buttons)b.onclick=()=>{
  const id=b.dataset.save,place=b.closest('.review-page')?'page':b.closest('.ticket-rank')?'rank':'collection';
  const before=S.get(id);
  if(!S.collect(id,place))return;
  if(!before)window.track?.('watchlist_save/'+place+'/'+id);
 };
 paint();addEventListener('cinema-change',paint);
 new MutationObserver(paint).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();
