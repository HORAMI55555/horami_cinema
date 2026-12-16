'use strict';
(()=>{
const $=q=>document.querySelector(q);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const get=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
const save=(key,val)=>{try{localStorage.setItem(key,JSON.stringify(val));return true}catch{return false}};
const viewKey='horami_cinema.premieres.v1.view';
const params=new URLSearchParams(location.search);
let opener,lane='horror';
const group=n=>['horror','thriller'].includes(n.genre)?n.genre:'beyond';
let en=params.get('lang')==='en',rows=[],spot=0,calendar=get(viewKey,'grid')==='calendar',selected='',dialogItem;
const S=CinemaStore,t=(ja,english)=>en?english:ja;if(params.get('saved')==='1')return location.replace('tickets.html?lang='+t('ja','en'));
const title=n=>t(n.titleJa,n.titleEn);
const track=(name,value)=>window.track?.('premiere/'+name+'/'+value+'/'+(en?'en':'ja'));
const zones={JP:'Asia/Tokyo',US:'America/New_York',GB:'Europe/London',KR:'Asia/Seoul',CA:'America/Toronto',AU:'Australia/Sydney',FR:'Europe/Paris',DE:'Europe/Berlin',IN:'Asia/Kolkata',TW:'Asia/Taipei',IT:'Europe/Rome',ES:'Europe/Madrid'};
const formats=new Map();
function today(region){
 const zone=zones[region]||'UTC';
 if(!formats.has(zone))formats.set(zone,new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}));
 return formats.get(zone).format(new Date());
}
const monthNow=()=>today('JP').slice(0,7);
let cursor=monthNow();
const timed=r=>r.region!=='ZZ' && r.precision==='day' && !!r.date && !['postponed','reported'].includes(r.status);
const days=r=>timed(r)?(Date.parse(r.date)-Date.parse(today(r.region)))/86400000:null;
const past=r=>timed(r)&&(days(r)<0||r.status==='released'&&days(r)<=0);
function countdown(r){
 const d=days(r);
 if(r.status==='postponed')return t('公開延期','Postponed');
 if(r.status==='reported')return t('報道段階・公式確認待ち','Reported · awaiting confirmation');
 if(r.region==='ZZ'&&r.date)return t('対象地域を確認中','Region to be confirmed');
 if(d===null)return t('公開日未定','Date TBA');
 if(d<0)return t('公開日経過','Release date passed');
 if(!d)return r.status==='released'?t('本日公開','Released today'):t('本日公開予定','Due today');
 return t('あと '+d+' 日',d===1?'1 day to go':d+' days to go');
}
const reg=r=>r.region==='ZZ'?t('地域未定','Region TBA'):new Intl.DisplayNames([t('ja','en')],{type:'region'}).of(r.region);
const mode=r=>r.type==='streaming'?t('配信','Streaming'):t('劇場','Cinema');
function date(r){
 if(!r.date||r.status==='postponed')return t('日程未定','TBA');
 return en?new Intl.DateTimeFormat('en-GB',{year:'numeric',month:r.date.length>=7?'short':undefined,day:r.date.length===10?'numeric':undefined,timeZone:'UTC'}).format(new Date(r.date)):r.date.replaceAll('-','.');
}
function stamp(r){
 const state=r.status==='reported'?t('報道','Reported'):r.status==='postponed'?t('延期','Delayed'):past(r)?(r.status==='released'?t('公開済み','Released'):t('予定日経過','Date passed')):timed(r)?t('日程確定','Dated'):t('日程未定','TBA');
 return '<span class="territory" data-region="'+(r.region==='JP'?'jp':'other')+'">'+esc(reg(r))+'</span> '+esc(date(r)+' · '+mode(r))+' <small>'+state+'</small>';
}
const pickers=['year','month','region','genre','kind','sort'];
const value=id=>$('#'+id).value;
const pad=n=>String(n).padStart(2,'0');
function options(id,values){
 const el=$('#'+id),last=el.value;
 el.replaceChildren(...values.map(([v,j,e])=>new Option(t(j,e),v)));
 el.setAttribute('aria-label',el.options[0].text);
 if(values.some(([v])=>v===last))el.value=last;
}
function years(){
 return [...new Set([today('JP').slice(0,4),cursor.slice(0,4),...rows.flatMap(n=>n.releases.map(r=>r.date?.slice(0,4)).filter(Boolean))])].sort();
}
function labels(){

 document.documentElement.lang=en?'en':'ja';
 document.title=t('新作映画・ドラマ公開カレンダー','New Films & Series Calendar')+' | CRYSTAL PREMIERE · HORAMI CINEMA';
 document.querySelectorAll('[data-ja]').forEach(e=>e.textContent=e.dataset[en?'en':'ja']);
 $('#language').textContent=t('EN','JP');
 $('#language').setAttribute('aria-label',t('Switch to English','日本語に切り替え'));
 $('.gacha-link').href='gacha.html?lang='+document.documentElement.lang;
 $('.news-link').href='coming-soon.html?lang='+document.documentElement.lang;
 $('#back').href=$('.brand').href=t('index.html','index-en.html');
 $('#back').textContent=t('← レビュー一覧へ','← All reviews');
 $('#query').placeholder=t('作品名で検索','Search titles');
 $('#query').setAttribute('aria-label',$('#query').placeholder);
 $('#exit').ariaLabel=t('閉じる','Close');
 options('year',[['','すべての年','All years'],...years().map(y=>[y,y+'年',y])]);
 options('month',[['','全月','All months'],...Array.from({length:12},(_,i)=>[pad(i+1),i+1+'月','Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[i]])]);
 options('region',[['','全地域','All regions'],['JP','日本公開','Japan'],['abroad','海外公開','Outside Japan']]);
 options('genre',[['','映画・シリーズ','All titles'],['film','映画','Films'],['series','ドラマ・シリーズ','Series']]);
 options('kind',[['','劇場・配信','All formats'],['cinema','劇場公開','Cinema'],['streaming','配信作品','Streaming']]);
 options('sort',[['asc','公開日が早い順','Earliest first'],['desc','公開日が遅い順','Latest first']]);
 $('#gallery').textContent=t('ギャラリー','Gallery');
 $('#calendar').textContent=t('カレンダー','Calendar');
 $('#reset').textContent=t('リセット','Reset');
 $('#notice').textContent=t('日付は各地域の発表に基づきます。公開日経過後の上映・配信状況は各公式サイトでご確認ください。','Dates are local to each region. A past date does not guarantee current availability.');
}
const palettes=['#101930,#47667f,#b3e8ec','#1c1032,#834968,#ffd5bc','#101329,#473669,#dec6fe','#0b2833,#137479,#c3f6da','#342643,#bf7370,#ffe6ac','#0e1930,#324388,#d4dcff'];
function illustration(n){
 const hash=Array.from(n.id).reduce((a,c)=>(31*a+c.charCodeAt(0))>>>0,0);
 const [dark,mid,pale]=palettes[hash%6].split(',');
 const id='pr'+hash+'-'+(++artNumber);
 const x=68+hash%110,y=82+(hash>>4&31);
 const rays=Array.from({length:12},(_,i)=>'<path d="M'+x+' '+y+' L'+(i*32-60)+' 330"/>').join('');
 const stars=Array.from({length:31},(_,i)=>'<circle cx="'+((hash+i*71)%240)+'" cy="'+((hash+i*i*17)%161)+'" r="'+(i%4?.55:1.2)+'"/>').join('');
 const shape=[
 '<path d="M0 221L58 96 106 163 147 78 240 215Z"/>',
 '<path d="M48 213V100a72 72 0 1 1 144 0v113h-12V100a60 60 0 0 0-120 0v113Z"/>',
 '<path d="M0 104L50 137 100 220 188 111 240 88V240H0Z"/>',
 '<path d="M118 20L161 115 120 192 79 115Z M79 115H161L118 20V192"/>'
 ][hash%4];
 return `<span class="original" aria-hidden="true"><svg viewBox="0 0 240 342"><defs><radialGradient id="${id}" cx="${x/240}" cy=".34" r=".69"><stop stop-color="${pale}"/><stop offset=".41" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></radialGradient></defs>
 <rect width="240" height="342" fill="url(#${id})"/><g fill="#fff">${stars}<circle cx="${x}" cy="${y}" r="${17+hash%26}" opacity=".8"/></g>
 <g fill="${dark}" fill-opacity=".68" stroke="${pale}" stroke-width=".6">${shape}</g>
 <path fill="${dark}" d="M0 177L44 168 98 180 143 166 213 174 240 161V342H0Z"/>
 <g stroke="${pale}" opacity=".23" stroke-width=".65">${rays}</g>
 <rect x="9" y="9" width="222" height="324" fill="none" stroke="#fff" stroke-opacity=".42"/>
 </svg><span>${esc(n.titleEn)}</span><small>✦　HORAMI　✦</small></span>`;
}
let artNumber=0;
function art(n){
 const thumb=n.imageType==='trailer';
 const image='<img loading="lazy" referrerpolicy="strict-origin-when-cross-origin" src="'+esc(n.imageUrl)+'" alt="'+esc(title(n))+'">';
 if(thumb&&n.trailerUrl.startsWith('https://'))return `<span class="art frame">${illustration(n)}<a class="clip" href="${esc(n.trailerUrl)}" target="_blank" rel="noopener noreferrer" data-track="premiere/trailer/${esc(n.id)}/${en?'en':'ja'}" aria-label="${esc(title(n))} · YouTube">${image}<small>▶ YouTube · ${t('予告編','Trailer')}</small></a></span>`;
 return `<span class="art">${n.imageUrl?image:illustration(n)}</span>`;
}
function cover(n){
 const label=esc(title(n));
 const alt=illustrationLabel(n);
 return (n.imageType==='trailer'?art(n):`<button class="open" data-open="${esc(n.id)}" aria-label="${label}">${art(n)}</button>`)+alt;
}
function illustrationLabel(n){
 const labels={poster:t('公式ポスター','Official poster'),teaser:t('ティーザー','Teaser'),keyArt:t('キービジュアル','Key art'),legacy:t('掲載画像','Archive image'),editorial:t('編集部の表紙','Editorial cover')};
 const label=n.imageUrl?labels[n.imageType]:t('HORAMI オリジナル表紙','HORAMI original cover');
 return label?'<small class="credit">'+label+'</small>':'';
}
document.addEventListener('error',e=>{
 if(!e.target.matches?.('.art img'))return;
 const n=rows.find(w=>w.id===e.target.closest('[data-work]').dataset.work);
 const box=e.target.closest('.art');
 const parent=box.closest('.cover,.tile');
 parent?.querySelector('.credit')?.remove();
 box.classList.remove('frame');
 box.innerHTML=illustration(n);
 (box.closest('.open')||box).insertAdjacentHTML('afterend',illustrationLabel({...n,imageUrl:''}));
},true);
function bookmark(n,icon=false){
 const x=S.get(n.id,'news'),has=!!x,label=S.label(x);
 return `<button class="pin${icon?' mini':''}" data-save="${esc(n.id)}" aria-label="${esc(title(n)+' · '+label)}" aria-pressed="${has}"><svg height="17" width="15" viewBox="0 0 16 20" aria-hidden="true"><path d="M2 2H14V18L8 14 2 18Z" fill="${has?'currentColor':'none'}" stroke="currentColor" stroke-width="1.6"/></svg>${icon?'':label}</button>`;
}
function link(url,label,action,id){
 return /^https:\/\//.test(url)?`<a target="_blank" rel="noopener noreferrer" data-track="premiere/${action}/${esc(id)}/${en?'en':'ja'}" href="${esc(url)}">${label} ↗</a>`:'';
}
function feature(n,r,full=false){
 const more=full&&n.sourceUrl&&!n.releases.some(e=>e.sourceUrl===n.sourceUrl)?link(n.sourceUrl,t('作品サイト','Title page'),'source',n.id):'';
 const review=n.reviewId?`<a href="reviews/${encodeURIComponent(S.alias(n.reviewId))}${en?'-en':''}.html">${t('レビュー','Review')} ↗</a>`:'';
 return `<article data-work="${esc(n.id)}" class="jewel"><div class="cover">${full?art(n)+illustrationLabel(n):cover(n)}</div>
 <div class="copy"><div class="over">${full?t('作品情報','Release details'):'✧　Crystal Spotlight'}</div>
 <h2 ${full?'id="work-title"':''}>${full?esc(title(n)):`<button class="open open-title" data-open="${esc(n.id)}">${esc(title(n))} ↗</button>`}</h2>
 ${(full?n.releases:[r]).map(e=>`<div class="info">${stamp(e)} <b>${countdown(e)}</b> ${full&&e.checkedAt?'<small>'+t('確認 ','Checked ')+esc(e.checkedAt)+'</small>':''} ${full?link(e.sourceUrl,e.status==='reported'?t('報道','Report'):t('公式情報','Official site'),'source',n.id):''}</div>`).join('')}
 <p>${esc(t(n.bodyJa,n.bodyEn))}</p>
 <div class="act">${bookmark(n)}${link(n.trailerUrl,t('予告編','Trailer'),'trailer',n.id)}${full?'':link(r.sourceUrl,r.status==='reported'?t('報道','Report'):t('公式情報','Official site'),'source',n.id)}${more}${review}</div>
 ${full&&!n.releases.every(r=>r.checkedAt)?'<small>'+t('情報確認日 ','Checked ')+esc(n.updatedAt)+'</small>':''}</div></article>`;
}
function showSpot(items){
 const picks=items.slice().sort((a,b)=>Number(b.n.featured)-Number(a.n.featured)).slice(0,3);
 const n=picks[spot%picks.length];
 $('#spot').hidden=!n;
 if(!n){$('#spot').replaceChildren();return;}
 $('#spot').innerHTML=feature(n.n,n.events[0])+(picks.length>1?'<div class="dots">'+picks.map((w,i)=>`<button data-dot="${i}" aria-pressed="${w===n}" aria-label="${esc(title(w.n))}">0${i+1}</button>`).join('')+'</div>':'');
}
function grid(list){
 return '<div class="shelf">'+list.map(({n,events})=>`<article class="tile" data-work="${esc(n.id)}">${cover(n)}<button class="open caption" data-open="${esc(n.id)}">
 <strong>${esc(title(n))}</strong>${events.map(r=>`<span class="when">${stamp(r)}</span>${timed(r)&&!past(r)?'<span class="clock">'+countdown(r)+'</span>':''}`).join('')}</button>${bookmark(n,true)}</article>`).join('')+'</div>';
}
function cal(list){
 const [y,m]=cursor.split('-').map(Number);
 const dates=new Map();
 for(const item of list)for(const r of item.events)if(timed(r)&&r.date.startsWith(cursor)){
  if(!dates.has(r.date))dates.set(r.date,new Set());
  dates.get(r.date).add(item.n);
 }
 const cells=Array.from({length:new Date(Date.UTC(y,m,0)).getUTCDate()},(_,i)=>{
  const d=cursor+'-'+pad(i+1),works=[...(dates.get(d)||[])];
  return `<button data-day="${d}" ${works.length?'':'disabled'} aria-pressed="${d===selected}" aria-label="${esc(d+' '+works.map(title).join(', '))}">${i+1}${works.length?'<small>✦ '+works.length+'</small>':''}</button>`;
 }).join('');
 return `<div class="month"><div class="topline"><button data-step="-1" aria-label="${t('前月','Previous month')}">←</button><b>${cursor.replace('-',' / ')}</b><button data-step="1" aria-label="${t('翌月','Next month')}">→</button></div><div class="days">${t('日 月 火 水 木 金 土','Su Mo Tu We Th Fr Sa').split(' ').map(day=>'<span>'+day+'</span>').join('')}${'<i></i>'.repeat(new Date(Date.UTC(y,m-1,1)).getUTCDay())}${cells}</div></div>`;
}
function render(){
 const genre=value('genre'),region=value('region'),year=value('year'),month=value('month'),kind=value('kind');
 const q=value('query').normalize('NFKC').trim().toLowerCase();
 const filtered=[];
 for(const n of rows){
  if(group(n)!==lane)continue;
  if(q&&!(n.titleJa+' '+n.titleEn).normalize('NFKC').toLowerCase().includes(q))continue;
  if(genre&&genre!==n.format)continue;
  const events=n.releases.filter(r=>(!region||(region==='JP'?r.region==='JP':!['JP','ZZ'].includes(r.region)))&&(!kind||kind===r.type)&&
    (!timed(r)||(!year||r.date.startsWith(year))&&(!month||r.date.slice(5,7)===month)));
  if(events.length)filtered.push({n,events});
 }
 const subset=pred=>filtered.map(({n,events})=>({n,events:events.filter(pred).sort((a,b)=>(a.date||'z').localeCompare(b.date||'z'))})).filter(x=>x.events.length).sort((a,b)=>(value('sort')==='desc'?-1:1)*(a.events[0].date||'z').localeCompare(b.events[0].date||'z'));
 const section=(heading,items)=>items.length?'<h2>'+heading+'</h2>'+grid(items):'';
 const active=calendar?subset(r=>timed(r)&&(selected?r.date===selected:r.date.startsWith(cursor))):subset(r=>timed(r)&&!past(r));
 const pending=subset(r=>!timed(r)),recent=calendar?[]:subset(r=>past(r)&&days(r)>=-30),older=calendar?[]:subset(r=>past(r)&&days(r)<-30);
 const seen=new Map();
 for(const section of [active,recent,older,pending]){
  for(let i=0;i<section.length;){
   const item=section[i],existing=seen.get(item.n.id);
   if(existing){existing.events.push(...item.events);section.splice(i,1)}
   else{seen.set(item.n.id,item);i++}
  }
 }
 showSpot(active.filter(x=>!past(x.events[0])));
 document.querySelectorAll('[data-lane]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.lane===lane));
 $('#season').textContent=(calendar?cursor.slice(0,4):year)||[...new Set(rows.flatMap(n=>n.releases.map(r=>r.date?.slice(0,4)).filter(Boolean)))].sort().join(' · ');

 $('#gallery').setAttribute('aria-pressed',!calendar);
 $('#calendar').setAttribute('aria-pressed',calendar);
 $('#extra').textContent=t('詳細','Filters')+(genre||kind||value('sort')==='desc'?' •':'')+($('#fine').hidden?' ＋':' −');
 const count=calendar?new Set([...active,...pending].map(x=>x.n.id)).size:filtered.length;
 $('#total').textContent=t(count+'作品',count+(count===1?' title':' titles'));
 $('#listing').innerHTML=(pending.length?'<a class="pending-link" href="#unconfirmed">'+t('続報待ち','Pending dates')+' · '+pending.length+' ↓</a>':'')+(calendar?cal(filtered):'')+section(calendar?selected||cursor:'Release Gallery',active)+
 (!filtered.length||calendar&&!active.length&&!pending.length?'<p class="no-match">'+t('該当する公開予定はありません。','No matching releases.')+'</p>':'')+
 (pending.length?'<div id="unconfirmed"></div>':'')+section(t('続報待ち · 全期間','To be confirmed · All dates'),pending)+
 (calendar?'':section('Just Released',recent)+(older.length?'<details '+(q||year||month?'open':'')+'><summary>'+t('公開済みアーカイブ','Release archive')+' ('+older.length+')</summary>'+grid(older)+'</details>':''));
}
function refresh(){
 labels();render();
}
function focusAgain(selector){$(selector)?.focus({preventScroll:true})}
function redrawSaved(){
 const scroll=$('#details').scrollTop;
 render();
 if($('#details').open){
  $('#detail-body').innerHTML=feature(dialogItem,null,true);
  $('#details').scrollTop=scroll;
 }
}
function synchronizeMonth(){
 if(!calendar)return;
 cursor=(value('year')||cursor.slice(0,4))+'-'+(value('month')||cursor.slice(5));
}
$('#language').onclick=()=>{
 en=!en;
 const url=new URL(location.href);url.searchParams.set('lang',en?'en':'ja');
 history.replaceState(history.state,'',url);refresh();
 if($('#details').open)redrawSaved();
};
$('#query').oninput=()=>{selected='';render()};
for(const id of pickers)$('#'+id).onchange=()=>{
 selected='';
 if(id==='year'&&calendar&&!value('month')&&value('year'))cursor=value('year')+'-'+(value('year')===today('JP').slice(0,4)?monthNow().slice(5):'01');
 if(['year','month'].includes(id))synchronizeMonth();
 spot=0;track(id,value(id)||'all');render();
};
$('#prem').addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 const d=b.dataset;
 if(d.lane){lane=d.lane;selected='';spot=0;track('category',lane);render();return}
 if(d.save){
  const before=S.get(d.save,'news');
  if(!S.collect(d.save,'premiere',{region:value('region')},'news'))return;
  if(!before){track('save',d.save);window.track?.('ticket_issue/premiere')}
  const from=b.closest('dialog')?'#details':b.closest('#spot')?'#spot':'#listing';
  const pin=$(from+' [data-save="'+CSS.escape(d.save)+'"]');
  (pin||$('.ticket-entry')).focus({preventScroll:true});return;
 }
 if(d.open){
  opener=b;
  dialogItem=rows.find(n=>n.id===d.open);
  $('#detail-body').innerHTML=feature(dialogItem,null,true);
  setWork(d.open);$('#details').showModal();$('#details').scrollTop=0;track('open',d.open);return;
 }
 if(d.dot!==undefined){spot=+d.dot;render();focusAgain('[data-dot="'+spot+'"]');track('spot',spot+1);return}
 if(d.step){
  const [y,m]=cursor.split('-').map(Number);
  cursor=new Date(Date.UTC(y,m-1+Number(d.step),1)).toISOString().slice(0,7);
  labels();$('#year').value=cursor.slice(0,4);$('#month').value=cursor.slice(5);
  track('month',cursor);selected='';
 }else if(d.day){selected=selected===d.day?'':d.day}
 else switch(b.id){
  case 'exit':$('#details').close();return;
  case 'extra':$('#fine').hidden=!$('#fine').hidden;b.setAttribute('aria-expanded',!$('#fine').hidden);break;
  case 'calendar':case 'gallery':
   calendar=b.id==='calendar';selected='';
   if(calendar&&value('year')&&!value('month')&&value('year')!==cursor.slice(0,4))cursor=value('year')+'-01';
   synchronizeMonth();
   save(viewKey,b.id);track('view',b.id);break;
  case 'reset':lane='horror';spot=0;calendar=false;save(viewKey,'gallery');
   pickers.forEach(id=>$('#'+id).selectedIndex=0);
   $('#query').value='';selected='';cursor=monthNow();break;
  default:return;
 }
 render();
 if(d.step)focusAgain('[data-step="'+d.step+'"]');
 if(d.day)focusAgain('[data-day="'+d.day+'"]');
});
function setWork(id){
 const u=new URL(location.href);
 if(id)u.searchParams.set('work',id);else u.searchParams.delete('work');
 history.replaceState(history.state,'',u);
}
$('#details').addEventListener('close',()=>{
 setWork(null);
 if(!opener||opener.isConnected)return;
 const selector='[data-open="'+CSS.escape(dialogItem.id)+'"]';
 const target=$('#listing '+selector)||$('#spot '+selector)||$('.ticket-entry');
 target.focus({preventScroll:true});
});
addEventListener('cinema-change',()=>{if(rows.length)redrawSaved()});
let stampDays='',lastMonth=monthNow();
function tick(){
 const now=[...new Set(rows.flatMap(n=>n.releases.map(r=>r.region)))].map(today).join();
 if(now!==stampDays){if(calendar&&!value('year')&&!value('month')&&cursor===lastMonth&&lastMonth!==monthNow()){cursor=monthNow();selected=''}lastMonth=monthNow();stampDays=now;refresh();if($('#details').open)redrawSaved()}
}
fetch('data/news.json',{cache:'no-cache'}).then(r=>r.json()).then(data=>{
 rows=data.filter(n=>n.published).map(adaptNews);S.link(rows);
 tick();
 const linked=rows.find(n=>n.id===params.get('work'));
 if(linked){
  lane=group(linked);render();
  dialogItem=linked;opener=$('.ticket-entry');
  $('#detail-body').innerHTML=feature(dialogItem,null,true);
  $('#details').showModal();
 }
 setInterval(tick,60000);
}).catch(()=>{$('#notice').textContent=t('新作情報を読み込めませんでした。再読み込みしてください。','Please reload to try again.')});
})();
