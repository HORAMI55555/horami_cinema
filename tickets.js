'use strict';
(()=>{
const M=Maison,{$,t,esc,lang,track,notice}=M,params=new URLSearchParams(location.search);
document.documentElement.lang=params.get('lang')==='en'?'en':'ja';
const drawer=$('#drawer'),box=$('#inside');
let tab='all',rows=[],current;
const btn=(id,str)=>`<button id="${id}">${str}</button>`;
const options=(s,values)=>{const sel=$(s),v=sel.value;sel.replaceChildren(...values.map(([id,text])=>new Option(text,id)));if(v)sel.value=v};
function labels(){
 M.localize();
 $('#tabs').innerHTML=Object.entries({all:'ALL',...M.labels}).map(([id,text])=>`<button data-tab="${id}">${text}</button>`).join('');
 $('#query').placeholder=t('作品名で検索','Search by title');
 $('#query').setAttribute('aria-label',$('#query').placeholder);
 $('#sort').setAttribute('aria-label',t('並び順','Sort'));
 $('#seen').setAttribute('aria-label',t('鑑賞状態','Viewing status'));
 $('#close').setAttribute('aria-label',t('閉じる','Close'));
 options('#sort',[['saved',t('保存が新しい順','Recently saved')],['date',t('公開が新しい順','Latest release')],['early',t('公開が早い順','Earliest release')]]);
 options('#seen',[['all',t('すべて','Any status')],['yes',t('鑑賞済み','Watched')],['no',t('未鑑賞','Not watched')]]);
 $('#backup').textContent=t('バックアップ','Back up JSON');$('#restore').textContent=t('復元','Restore');
 $('#add').textContent=t('＋ 鑑賞記録','＋ Log a film');
 $('#device').textContent=t('このブラウザだけに保存されます。端末間の移行にはバックアップをご利用ください。','Stored in this browser only. Use a backup to move your tickets to another device.');
}
function render(){
 const all=M.list(),dates=new Map(all.map(x=>[x,M.release(x).date])),q=$('#query').value.trim().normalize('NFKC').toLowerCase(),sort=$('#sort').value;
 const found=all.filter(x=>{
  const m=M.movie(x),v=$('#seen').value;
  return (tab==='all'||x.type===tab)&&(v==='all'||!!M.memory(x)===(v==='yes'))&&[m?.jp,m?.en,m?.titleJa,m?.titleEn].some(a=>String(a||'').normalize('NFKC').toLowerCase().includes(q));
 }).sort((a,b)=>{
  const x=dates.get(a),y=dates.get(b);
  return sort==='saved'?b.saved.localeCompare(a.saved):!x||!y?Number(!x)-Number(!y):x.localeCompare(y)*(sort==='date'?-1:1);
 });
 document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',tab===b.dataset.tab));
 $('#counted').textContent=found.length+' / '+all.length+t(' 枚',' tickets');
 $('#album').innerHTML=found.length?found.map(x=>`<section>${M.ticket(x)}<button class="inspect" data-id="${esc(x.id)}">${t('チケット詳細','Ticket details')}　↗</button></section>`).join('')+`<p class="note">${M.disclaimer()}</p>`:`
 <div class="unused"><div class="pass"><div class="pass-inner"><div class="maker">HORAMI CINEMA</div><h2>${all.length?t('該当するチケットはありません','No matches'):t('最初の一枚を、あなたに。','Your first story awaits.')}</h2><i>Collect the stories that stay with you.</i></div><div class="stub"><span>✦</span><strong>ADMIT ONE</strong><div></div></div></div>
 <p class="note">${M.disclaimer()}</p>
 <div class="actions">${[['gacha',t('映画ガチャ','Atelier')],['quiz',t('映画診断','Oracle')],['coming-soon','Premiere'],['index',t('レビュー一覧','Reviews')]].map(([s,text])=>`<a data-track="ticket_go/${s}" href="${s}.html?lang=${lang()}">${text} ↗</a>`).join('')}</div></div>`;
}
function open(){
 box.insertAdjacentHTML('beforeend','<p role="status" class="message"></p>');
 if(!drawer.open)drawer.showModal();drawer.scrollTop=0;
}
function detail(x){
 if(!x)return;
 current=x;
 const past=M.memory(x);
 box.innerHTML=M.details(x,true)+`<p class="note">${x.imported?t('取り込み日','Imported'):t('保存日','Saved')} · ${M.day(new Date(x.saved))}</p>
 <div class="actions"><label>${t('鑑賞日','Watched on')} <input type="date" id="day" max="${M.day()}" value="${past?.watched||M.day()}"></label>
 ${btn('stamp',past?t('日付を更新','Update date'):t('鑑賞済みにする','Mark watched'))}
 ${past&&x.type!=='memory'?btn('undo',t('鑑賞記録を解除','Remove watched status')):''}
 ${btn('discard',x.type==='memory'?t('鑑賞記録を削除','Delete memory'):t('チケットを削除','Delete ticket'))}</div>`;
 open();
 $('#stamp').onclick=()=>{
  const date=$('#day');if(!date.value||!date.reportValidity())return;
  if(M.watched(x,date.value)){render();detail(M.list().find(y=>y.id===x.id));notice(t('鑑賞日を保存しました','Viewing date saved'))}
 };
 if($('#undo'))$('#undo').onclick=()=>{if(M.watched(x,null)){render();detail(x)}};
 $('#discard').onclick=()=>{
  if(confirm(t('このチケットを削除しますか？','Delete this ticket?'))&&M.change(s=>{s.deleted.push(x.id);s.items=s.items.filter(y=>y.id!==x.id)})){drawer.close();render()}
 };
}
$('#add').onclick=()=>{
 box.innerHTML=`<h2>Cinema Memories</h2><div class="log-form"><label>${t('作品を探す','Find a review')}<input id="find" type="search"></label><select id="works" size="6" aria-label="Titles"></select><label>${t('鑑賞日','Watched on')}<input required type="date" id="logdate" max="${M.day()}" value="${M.day()}"></label>${btn('log',t('鑑賞日を保存','Save viewing date'))}</div>`;
 const choices=()=>{const query=$('#find').value.toLowerCase();options('#works',rows.filter(m=>(m.jp+' '+m.en).toLowerCase().includes(query)).map(m=>[m.id,t(m.jp,m.en)+' · '+m.year]));$('#works').selectedIndex=0};
 $('#find').oninput=choices;choices();open();$('#find').focus();
 $('#log').onclick=()=>{
  const id=$('#works').value,date=$('#logdate');
  if(id&&date.reportValidity()&&M.watched(M.issue('memory',id),date.value)){drawer.close();render()}
 };
};
$('#backup').onclick=()=>M.download(new Blob([JSON.stringify(M.backup(),null,2)],{type:'application/json'}),'HORAMI-Tickets-'+M.day()+'.json');
$('#restore').onclick=()=>$('#file').click();
$('#file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;e.target.value='';
 try{
  if(f.size>6000000)throw Error();
  const data=JSON.parse(await f.text());
  if(data.version!==1||!Array.isArray(data.items))throw Error();
  const incoming=data.items.map(x=>{
   if(!Object.hasOwn(M.labels,x.type)||!['review','news'].includes(x.source)||!M.movie(x)||x.id!==x.type+'-'+x.source+'-'+x.work||
    (x.type!=='memory'&&(x.type==='premiere')!==(x.source==='news'))||
    ![x.saved,x.issued].every(s=>typeof s==='string'&&new Date(s).toISOString()===s))throw Error();
   if(x.type==='memory'&&(!/^\d{4}-\d\d-\d\d$/.test(x.watched)||new Date(x.watched).toISOString().slice(0,10)!==x.watched))throw Error();
   if(x.reason&&![x.reason.ja,x.reason.en].every(v=>typeof v==='string'&&v.length<500))throw Error();
   return x;
  });
  const imported=data.imported??[],deleted=data.deleted??[];
  for(const ids of [imported,deleted])if(!Array.isArray(ids)||ids.some(id=>typeof id!=='string'||id.length>256))throw Error();
  let added=0;
  if(M.change(s=>{
   // Restore migration history even if the destination opened the album first.
   s.items=s.items.filter(x=>!(x.imported&&(deleted.includes(x.id)||incoming.some(y=>y.id===x.id&&y.saved<x.saved))));
   s.imported=[...new Set([...s.imported,...imported])];
   const ids=new Set(s.items.map(x=>x.id));
   s.deleted=[...new Set([...s.deleted,...deleted])].filter(id=>!ids.has(id));
   for(const x of incoming)if(!ids.has(x.id)&&!deleted.includes(x.id)&&!(x.type==='premiere'&&s.deleted.includes(x.id))){
    s.deleted=s.deleted.filter(id=>id!==x.id);
    s.items.push(x);ids.add(x.id);added++;
    if(x.type==='premiere'&&!s.imported.includes(x.work))s.imported.push(x.work);
   }
  })){render();notice(t(added+'枚を追加しました。既存の記録は保持しました。',added+' added. Existing tickets preserved.'))}
 }catch{notice(t('復元できません。形式と作品IDをご確認ください。','Invalid backup format or unknown title.'))}
};
$('#tabs').onclick=e=>{if(e.target.dataset.tab){tab=e.target.dataset.tab;render()}};
$('#query').oninput=render;$('#seen').onchange=$('#sort').onchange=render;
$('#album').onclick=e=>{if(e.target.dataset.id){detail(M.list().find(x=>x.id===e.target.dataset.id));track('ticket_detail/'+current.type)}};
$('#language').onclick=()=>{
 document.documentElement.lang=t('en','ja');params.set('lang',lang());history.replaceState(null,'','?'+params);labels();render();
};
window.addEventListener('storage',()=>{drawer.close();render()});
labels();track('ticket_collection/'+lang());
M.load(true).then(data=>{rows=data;render()}).catch(()=>notice(t('作品を読み込めませんでした。再読み込みしてください。','Could not load titles. Please reload.')));
})();
