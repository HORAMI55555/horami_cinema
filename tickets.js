'use strict';
(()=>{
const M=Maison,{$,t,esc,lang,track,notice}=M,params=new URLSearchParams(location.search);
document.documentElement.lang=params.get('lang')==='en'?'en':'ja';
const drawer=$('#drawer'),box=$('#inside');
const S=CinemaStore;
let ready=false;
let tab=location.hash==='#memories'?'mem':'next',rows=[];
const btn=(id,str)=>`<button id="${id}">${str}</button>`;
const routes=()=>({home:'Home',modal:t('作品詳細','Movie details'),page:t('レビュー','Review'),collection:t('特集','Features'),rank:t('ランキング','Rankings'),drop:'Cinema Drops',tonight:t('シネマガチャ','Cinema Draw'),destiny:t('映画診断','Movie quiz'),premiere:'Premiere',memory:t('鑑賞記録','Viewing log'),watchlist:t('旧リスト','Legacy list')});
function options(id,values){
 const sel=$(id),v=sel.value;sel.replaceChildren(...values.map(([key,text])=>new Option(text,key)));
 if(v&&values.some(([k])=>k===v))sel.value=v;
 sel.setAttribute('aria-label',values[0]?.[1]||'Titles');
}
function labels(){
 M.localize();
 $('#clear-criteria').textContent=t('条件をリセット','Reset filters');
 $('#query').placeholder=t('作品名で検索','Search by title');$('#query').setAttribute('aria-label',$('#query').placeholder);
 $('#refine').textContent=t('絞り込み','Filters');
 $('#add').textContent=t('＋ 鑑賞を記録','＋ Log a film');
 $('#close').setAttribute('aria-label',t('閉じる','Close'));
 $('#device').textContent=t('このブラウザだけに保存されます。端末を変える前にバックアップしてください。復元時は既存の記録と統合し、削除した作品は除きます。','Stored in this browser only. Back up before moving devices. Restores merge records and skip deleted titles.');
 $('#backup').textContent=t('バックアップ','Back up');$('#restore').textContent=t('復元','Restore');
 options('#genre',[['',t('全ジャンル','Any genre')],['horror',t('ホラー','Horror')],['non_horror',t('ホラー以外','Beyond horror')]]);
 options('#format',[['',t('すべての形式','Any format')],['film',t('映画','Film')],['series',t('シリーズ','Series')]]);
 options('#release',[['',t('すべての公開状況','Any release')],['soon',t('公開予定のみ','Upcoming only')]]);
 options('#route',[['',t('すべての出会い','Any origin')],...Object.entries(routes())]);
 options('#sort',[['saved',t('保存日順','Recently saved')],['release',t('公開日順','Release date')],['watched',t('鑑賞日順','Last watched')]]);
}
function selectTab(value){
 tab=value;
 history.replaceState(null,'',location.pathname+location.search+(tab==='mem'?'#memories':''));
 render();
}
function render(){
 const all=M.list(),mem=tab==='mem',q=$('#query').value.trim().normalize('NFKC').toLowerCase();
 $('#tabs').innerHTML=[['next','NEXT',t('これから観る映画','Your next films.')],['mem','MEMORIES',t('鑑賞の記録',"Films you've experienced.")]].map(([v,label,sub])=>
  `<button data-tab="${v}" aria-pressed="${tab===v}">${label} <sup>${all.filter(x=>!!x.watched===(v==='mem')).length}</sup><small>${sub}</small></button>`).join('');
 $('#verse').textContent=mem?t('観終わっても、心に残る物語たち。','Stories that stay with you.'):t('まだ出会っていない、物語たち。','Stories waiting to find you.');
 if(!ready||!S.available()){
  $('#album').textContent=!ready?t('チケットを読み込み中…','Loading tickets…'):t('保存データを読み込めません。ブラウザの設定をご確認ください。','Storage unavailable. Check browser settings.');
  return;
 }
 const sort=$('#sort').value,dates=new Map();
 const applied=['genre','format','release','route'].filter(id=>$('#'+id).value).length;
 $('#refine').textContent=t('絞り込み','Filters')+(applied?' ('+applied+')':'');
 const hasRows=all.some(x=>!!x.watched===mem);
 const empty=hasRows?t('条件に合うチケットはありません','No matching tickets'):!all.length?t('最初の一枚を、あなたに。','Your first story awaits.'):mem?t('鑑賞の記録はまだありません','No viewing records yet'):t('すべて鑑賞済みです','You’ve watched them all');
 const found=all.filter(x=>{
  const m=M.movie(x),r=M.release(x);
  dates.set(x,sort==='release'?r.date:x[sort]);
  const genre=m?.rating_category||(m?.genre==='horror'?'horror':'non_horror');
  return !!x.watched===mem&&(!$('#genre').value||genre===$('#genre').value)&&(!$('#format').value||m?.format===$('#format').value)&&
   (!$('#release').value||(x.newsId&&!r.passed))&&(!$('#route').value||x.routes.includes($('#route').value))&&
   [m?.jp,m?.en,m?.titleJa,m?.titleEn,...(m?.searchAliases||[]),x.work].some(a=>String(a||'').normalize('NFKC').toLowerCase().includes(q));
 }).sort((a,b)=>(dates.get(b)||'').localeCompare(dates.get(a)||''));
 $('#counted').textContent=found.length+t(' 枚',found.length===1?' ticket':' tickets');
 $('#album').innerHTML=found.length?found.map(x=>`<section>${M.ticket(x)}<div class="row-controls"><button class="inspect" data-id="${esc(x.id)}">${t('詳細','Details')} ↗</button>
 <button data-edit="${esc(x.id)}">${mem?t('鑑賞日を変更','Edit date'):t('鑑賞済みにする','Mark watched')}</button></div></section>`).join('')+`<p class="note">${M.disclaimer()}</p>`:`
 <div class="unused"><div class="pass"><div class="pass-inner"><div class="maker">HORAMI CINEMA</div><h2>${empty}</h2><i>Collect the stories that stay with you.</i></div><div class="stub"><span>✦</span><strong>ADMIT ONE</strong><div></div></div></div>
 <p class="note">${M.disclaimer()}</p>
 <div class="actions">${hasRows?btn('clear-album',t('検索・条件を解除','Clear search & filters')):all.length?btn('other-tab',mem?t('NEXTを見る','View NEXT'):t('MEMORIESで見る','View MEMORIES')):''}${[['gacha',t('シネマガチャ','Cinema Draw')],['quiz',t('映画診断','Oracle')],['coming-soon','Premiere'],['index',t('レビュー一覧','Reviews')]].map(([s,text])=>`<a data-track="ticket_go/${s}" href="${s}.html?lang=${lang()}">${text} ↗</a>`).join('')}</div></div>`;
}
$('#album').addEventListener('click',e=>{
 if(e.target.id==='other-tab')selectTab(tab==='mem'?'next':'mem');
 if(e.target.id==='clear-album'){
  for(const id of ['query','format','genre','release','route'])$('#'+id).value='';
  render();$('#query').focus();
 }
});
function open(){
 box.insertAdjacentHTML('beforeend','<p role="status" class="message"></p>');
 if(!drawer.open)drawer.showModal();drawer.scrollTop=0;
}
function detail(x,edit=false){
 if(!x)return;
 box.innerHTML=M.details(x,true)+`<p class="note">${t('保存日','Saved')} · ${x.saved?M.day(new Date(x.saved)):'—'} · ${x.routes.map(k=>routes()[k]).join(' / ')}</p>
 ${x.reason&&(x.watched||M.release(x).text)?'<p>'+esc(x.reason[lang()])+'</p>':''}
 <div class="actions"><label>${t('鑑賞日','Watched on')} <input required type="date" id="day" max="${M.day()}" value="${x.watched||M.day()}"></label>
 ${btn('stamp',x.watched?t('日付を更新','Update date'):t('鑑賞済みにする','Mark watched'))}
 ${x.watched?btn('undo',t('NEXTに戻す','Return to NEXT')):''}
 ${btn('discard',t('チケットを削除','Delete ticket'))}</div>`;
 open();
 if(edit)$('#day').focus();
 function move(d){
  if(!S.watch(x,d))return S.error();
  drawer.close();selectTab(d?'mem':'next');
  S.notify(d?t('鑑賞日を保存しました','Viewing date saved'):t('NEXT に戻しました','Returned to NEXT'),()=>{
   const current=S.get(x.work,x.source);
   if(!current||current.watched!==d)return S.notify(t('記録が変更されています','Record already changed'));
   if(!S.watch(current,x.watched))return S.error();
   selectTab(x.watched?'mem':'next');S.notify(t('取り消しました','Undone'));
  });
 }
 $('#stamp').onclick=()=>{if($('#day').reportValidity())move($('#day').value)};
 if($('#undo'))$('#undo').onclick=()=>move(null);
 $('#discard').onclick=()=>{
  if(confirm(t('このチケットを削除しますか？','Delete this ticket?'))){
   if(S.remove(x)){drawer.close();S.notify(t('削除しました','Ticket removed'),()=>{
     if(S.get(x.work,x.source))return;
     if(!S.restore({version:2,items:[x]},true))return S.error();
     S.notify(t('チケットを戻しました','Ticket restored'));
   })}else S.error();
  }
 };
}
$('#add').onclick=()=>{
 box.innerHTML=`<h2>Cinema Memories</h2><div class="log-form"><label>${t('作品を探す','Find a review')}<input id="find" type="search"></label><select id="works" size="6" aria-label="Titles"></select><label>${t('鑑賞日','Watched on')}<input required type="date" id="logdate" max="${M.day()}" value="${M.day()}"></label>${btn('log',t('鑑賞日を保存','Save viewing date'))}</div>`;
 const choices=()=>{const query=$('#find').value.toLowerCase();options('#works',rows.filter(m=>(m.jp+' '+m.en+' '+(m.searchAliases||[]).join(' ')).toLowerCase().includes(query)).map(m=>[m.id,t(m.jp,m.en)+' · '+m.year]));$('#works').selectedIndex=0};
 $('#find').oninput=choices;choices();open();$('#find').focus();
 $('#log').onclick=()=>{
  const id=$('#works').value,date=$('#logdate');
  if(!id||!date.reportValidity())return;
  const x=S.get(id);
  if(!(x?S.watch(x,date.value):S.save(id,'memory',{watched:date.value})))return S.error();
  if(!x){track('ticket_issue/memory');track('ticket_watched/add')}
  drawer.close();selectTab('mem');S.notify(t('鑑賞を記録しました','Viewing logged'));
 };
};
$('#backup').onclick=()=>S.available()?M.download(new Blob([JSON.stringify(S.backup(),null,2)],{type:'application/json'}),'HORAMI-Tickets-'+M.day()+'.json'):S.error();
$('#restore').onclick=()=>$('#file').click();
$('#file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;e.target.value='';
 try{
  if(f.size>6000000)throw Error();
  if(!S.restore(JSON.parse(await f.text())))return S.error();
  notice(t('バックアップを統合しました。','Backup merged.'));
 }catch{notice(t('バックアップを読み込めません。','Invalid backup.'))}
};
const clear=document.createElement('button');
clear.id='clear-criteria';
$('#criteria').append(clear);
clear.onclick=()=>{
 for(const id of ['genre','format','release','route','query'])$('#'+id).value='';
 $('#sort').value='saved';render();
};
$('#refine').onclick=()=>{const el=$('#criteria');el.hidden=!el.hidden;$('#refine').setAttribute('aria-expanded',!el.hidden)};
$('#tabs').onclick=e=>{const id=e.target.closest('[data-tab]')?.dataset.tab;if(id){selectTab(id);$('[data-tab="'+id+'"]').focus()}};
$('#query').oninput=render;$('#criteria').onchange=render;
$('#album').onclick=e=>{const d=e.target.closest('button')?.dataset;if(d){const x=M.list().find(x=>x.id===(d.id||d.edit));if(!x)return;
 if(d.edit&&!x.watched){
  S.mark(x.work,x.source,'memory',()=>selectTab('next'));
  return;
 }
 detail(x,d.edit);track('ticket_detail/'+x.type)}};
$('#language').onclick=()=>{
 document.documentElement.lang=t('en','ja');params.set('lang',lang());history.replaceState(null,'','?'+params+(tab==='mem'?'#memories':''));labels();render();
};
addEventListener('cinema-change',()=>{if(drawer.open)drawer.close();render()});
document.addEventListener('click',event=>{
 const link=event.target.closest('.ticket-notice a');
 if(!link||link.hash!=='#memories'||event.metaKey||event.ctrlKey)return;
 event.preventDefault();
 clear.onclick();selectTab('mem');$('[data-tab=mem]').focus();
});
addEventListener('hashchange',()=>{tab=location.hash==='#memories'?'mem':'next';render()});
labels();render();track('ticket_collection/'+lang());
M.load(true).then(data=>{rows=data;ready=true;render();if(!S.available())notice(t('端末の保存データを読み込めません。','Storage unavailable.'))}).catch(()=>{$('#album').textContent=t('作品を読み込めませんでした。再読み込みしてください。','Could not load titles. Please reload.')});
})();
