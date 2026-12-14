'use strict';
let meta={},reviews=[],drafts={};const $=s=>document.querySelector(s),key='horami-discovery-v1';
const tags={"psychological": "心理スリラー", "mystery": "ミステリー", "survival": "サバイバル", "supernatural": "心霊・超常現象", "crime": "犯罪・サイコ", "romance": "恋愛", "comedy": "コメディ", "scifi": "SF", "creature": "巨大生物・モンスター", "disaster": "災害・パニック", "slasher": "スラッシャー", "possession": "悪魔・悪魔祓い", "vampire": "吸血鬼", "zombie": "感染・ゾンビ", "doll": "人形ホラー", "village": "村・閉鎖社会", "body": "ボディホラー", "trapped": "密室・脱出", "teen": "ティーン", "documentary": "ドキュメンタリー", "truecrime": "実録犯罪", "heartwarming": "心温まる", "darkcomedy": "ブラックコメディ", "drama": "ヒューマンドラマ", "fantasy": "ファンタジー", "music": "音楽・ミュージカル", "action": "アクション", "adventure": "冒険"};
function due(record){
  const {expired,status}=HoramiVod.state(record);
  return expired.length>0 || status==='stale';
}
function draw(){
  const m=meta[$('#title').value]||{};
  $('#date').value=m.checkedAt||'';
  $('#date').max=HoramiVod.today();
  $('#empty').value=m.availabilityStatus==='unavailable'?'unavailable':'pending';
  $('#lookup').value=m.lookupUrl||'';
  $('#services').value=(m.services||[]).map(s=>[s.name,s.url,s.accessJa||'',s.accessEn||'',s.checkedAt||''].join(' | ')).join('\n');
  $('#tags').replaceChildren();
  for(const [id,name] of Object.entries(tags)){
    const label=document.createElement('label'),input=document.createElement('input');
    input.type='checkbox';
    input.value=id;
    input.checked=(m.tags||[]).includes(id);
    label.append(input,document.createTextNode(name));
    $('#tags').append(label);
  }
}
function list(preferred=$('#title').value){
  const filter=$('#scope').value;
  const titles=reviews.filter(m=>!filter || (filter==='due'?due(meta[m.id]):HoramiVod.state(meta[m.id]).status===filter));
  $('#title').replaceChildren(...titles.map(m=>new Option([m.jp,m.en,m.year,m.id].join(' / '),m.id)));
  if(titles.some(m=>m.id===preferred)) $('#title').value=preferred;
  $('#count').textContent=titles.length+'件';
  $('#form').hidden=!titles.length;
  draw();
}
function save(){
  const id=$('#title').value;
  if(!id)return;
  const old=meta[id]||{};
  const day=$('#date').value;
  const valid=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d)&&d<=HoramiVod.today();
  if(day&&!valid(day))throw Error('確認日を確認してください');
  const services=$('#services').value.split('\n').filter(line=>line.trim()).map(line=>{
    const [name,url,accessJa='',accessEn='',date='']=line.split('|').map(s=>s.trim());
    if(!name||!url?.startsWith('https://')||!valid(date||day))throw Error('作品URL・確認日を確認してください');
    const previous=(old.services||[]).find(s=>s.name===name&&s.url===url)||{};
    const service={...previous,name,url,accessJa,accessEn};
    if(date)service.checkedAt=date;
    else delete service.checkedAt;
    if(previous.accessJa!==accessJa)delete service.accessTypes;
    return service;
  });
  const status=services.length?'verified':$('#empty').value;
  if(status==='unavailable'&&!day)throw Error('調査日を入力してください');
  const lookupUrl=$('#lookup').value.trim();
  if(lookupUrl&&!/^https:\/\/(www\.justwatch\.com\/jp\/|filmarks\.com\/(movies|dramas)\/)/.test(lookupUrl))throw Error('JustWatch日本版またはFilmarksの作品ページを入力してください');
  const updated={...old,region:'JP',checkedAt:day||null,availabilityStatus:status,services,
    tags:[...new Set([...(old.tags||[]).filter(t=>!(t in tags)),...[...$('#tags input:checked')].map(i=>i.value)])]};
  if(lookupUrl)updated.lookupUrl=lookupUrl;
  else delete updated.lookupUrl;
  meta[id]=updated;
  drafts[id]=updated;
  localStorage.setItem(key,JSON.stringify(drafts));
  $('#status').textContent='下書き保存済み（未公開）';
}
function download(data,name){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  a.download=name;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
$('#due').onclick=()=>download(reviews.filter(m=>due(meta[m.id])).map(({id,jp,year})=>({
  id,jp,year,checkedAt:meta[id].checkedAt,services:HoramiVod.state(meta[id]).expired
})),'vod-recheck.json');
$('#form').onsubmit=e=>{e.preventDefault();try{save();list()}catch(error){$('#status').textContent=error.message}};
$('#title').onchange=draw;
$('#scope').onchange=()=>list();
$('#export').onclick=()=>{try{save();download(meta,'discovery.json')}catch(error){$('#status').textContent=error.message}};
for(const selector of ['#import','#new-reviews']){
  $(selector).onchange=async e=>{
    try{
      const data=JSON.parse(await e.target.files[0].text());
      if(selector==='#new-reviews'){
        if(!Array.isArray(data)||data.some(m=>!m.id||!m.jp))throw Error('reviews.jsonを確認してください');
        reviews=data;
      }else{
        if(!data||typeof data!=='object'||Array.isArray(data))throw Error('discovery.jsonを確認してください');
        if(confirm('配信データを読み込んだ内容に置き換えますか？'))meta=data;
      }
      $('#scope').value='';list();
    }catch(error){$('#status').textContent=error.message}
  };
}
Promise.all(['discovery','reviews'].map(name=>fetch('data/'+name+'.json',{cache:'no-cache'}).then(r=>r.json()))).then(([data,movies])=>{
  meta=data;reviews=movies;
  const draft=localStorage.getItem(key);
  if(draft&&confirm('保存した下書きを復元しますか？ 公開データより確認日が古い作品は除きます。')){
    for(const [id,row] of Object.entries(JSON.parse(draft))){
      if((row.checkedAt||'')<(data[id]?.checkedAt||''))continue;
      drafts[id]=row;
      meta[id]=row;
    }
  }
  list(new URLSearchParams(location.search).get('id'));
}).catch(()=>$('#status').textContent='読み込みに失敗しました。再読み込みしてください。');
