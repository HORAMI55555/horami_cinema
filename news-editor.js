'use strict';
const $=s=>document.querySelector(s),form=$('#news-fields'),storeKey='horami-news-drafts-v1';
let rows=[],id='';
const names=['imageType','titleJa','titleEn','category','updatedAt','releaseJa','releaseEn','bodyJa','bodyEn','sourceUrl','imageUrl','genre','reviewId','imageSource','imageBasis','trailerUrl','featured','published'];
function message(s){$('#status').textContent=s}
const regions={JP:'日本',US:'米国',GB:'英国',KR:'韓国',CA:'カナダ',AU:'オーストラリア',FR:'フランス',DE:'ドイツ',IN:'インド',TW:'台湾',IT:'イタリア',ES:'スペイン',ZZ:'地域未定'};
function addRegion(r={}){
 const group=document.createElement('fieldset');
 for(const [field,text,options] of [
  ['region','地域',regions],['type','形式',{cinema:'劇場公開',streaming:'配信'}],
  ['status','発表状況',{announced:'公式発表',postponed:'延期',released:'公開済み',reported:'報道・公式確認待ち'}],
  ['date','年／年月／年月日'],['sourceUrl','地域別出典URL'],['checkedAt','確認日']
 ]){
  const label=document.createElement('label'),control=document.createElement(options?'select':'input');
  label.textContent=text;
  if(options)for(const [k,v] of Object.entries(options))control.add(new Option(v,k));
  if(field==='checkedAt')control.type='date';
  if(field==='sourceUrl')control.type='url';
  control.dataset.field=field;
  if(r[field])control.value=r[field];
  label.append(control);group.append(label);
 }
 const remove=document.createElement('button');
 remove.type='button';remove.textContent='この行を削除';
 remove.onclick=()=>{if($('#regions').children.length>1){group.remove();persist()}else message('少なくとも1地域を設定してください')};
 group.append(remove);$('#regions').append(group);
}
$('#add-region').onclick=()=>{addRegion();persist()};
function capture(){
 const n=rows.find(x=>x.id===id);if(!n)return;
 const previousCategory=n.category;
 for(const k of names)n[k]=['published','featured'].includes(k)?form.elements[k].value==='true':form.elements[k].value.trim();
 if(n.category!=='series')n.category=['horror','thriller'].includes(n.genre)?'horror':'general';
 if(n.imageType==='editorial')n.imageUrl='';
 if(n.imageType==='trailer'){
  const code=n.trailerUrl.match(/^https:\/\/(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  n.imageUrl=code?'https://i.ytimg.com/vi/'+code[1]+'/mqdefault.jpg':'';
  n.imageSource=n.trailerUrl;
  n.imageBasis='YouTube • unmodified video preview linking to source. No separate poster rights claimed.';
 }
 if(previousCategory!==n.category)n.categories=[n.category];
 n.format=n.category==='series'?'series':'film';
 n.releases=Array.from($('#regions').children,group=>{
  const r=Object.fromEntries([...group.querySelectorAll('[data-field]')].map(el=>[el.dataset.field,el.value.trim()]));
  r.date=r.date||null;
  r.precision=({4:'year',7:'month',10:'day'})[r.date?.length]||'unknown';
  r.sourceUrl ||= n.sourceUrl;
  r.checkedAt ||= n.updatedAt;
  return r;
 });
 const first=n.releases[0];
 if(!n.imageUrl){n.imageSource='HORAMI CINEMA';n.imageBasis='Original editorial SVG'}
 n.releaseType=first.type;
 n.releaseDate=first.precision==='day'&&!['postponed','reported'].includes(first.status)?first.date:null;
}
function draw(){
 const select=$('#news-list');select.replaceChildren();
 for(const n of rows)select.add(new Option((n.published?'公開：':'下書き：')+(n.titleJa||n.titleEn||'新しい記事'),n.id));
 select.value=id;
 const n=rows.find(x=>x.id===id);
 for(const key of names){form.elements[key].disabled=!n;form.elements[key].value=n?String(key==='category'&&n.category==='horror'?'general':n[key]??''):''}
 $('#regions').replaceChildren();n?.releases.forEach(addRegion);
 for(const k of ['delete','save','add-region'])$('#'+k).disabled=!n;
}
function validDate(d){
 if(!/^20[0-9]{2}(-[0-9]{2}(-[0-9]{2})?)?$/.test(d))return false;
 const v=new Date(d);
 return Number.isFinite(+v)&&v.toISOString().startsWith(d);
}
function validate(data,strict=false){
 if(!Array.isArray(data))throw Error('JSONは記事の配列にしてください');
 const ids=new Set();
 return data.map(row=>{
  if(!row.id||ids.has(row.id))throw Error('記事IDが未入力か重複しています');
  ids.add(row.id);
  if(row.category==='drama')row.category='general';
  const n=adaptNews(row);
  if(!['horror','general','series'].includes(n.category)||typeof n.published!=='boolean')throw Error('分類・表示設定を確認してください');
  if(n.published&&strict){
   const fail=msg=>{throw Error((n.titleJa||n.id)+'：'+msg)};
   if(!['titleJa','titleEn','bodyJa','bodyEn','updatedAt','sourceUrl'].every(k=>n[k]?.trim()))fail('日英タイトル・紹介文・確認日・出典は必須です');
   if(n.imageType!=='editorial'&&!n.imageUrl)fail('画像またはYouTube予告編URLを確認してください');
   if(n.imageType!=='trailer'&&n.imageBasis?.startsWith('YouTube •'))fail('画像の出典と利用根拠を更新してください');
   if(n.imageUrl&&(!n.imageSource||!n.imageBasis||n.imageBasis==='Original editorial SVG'||!/^(assets[/]|https:[/][/])/.test(n.imageUrl)))fail('画像の参照先・提供元・利用根拠を確認してください');
   if(n.reviewId&&(!/^[a-zA-Z0-9_-]+$/.test(n.reviewId)||reviews.size&&!reviews.has(n.reviewId)))fail('レビューIDを確認してください');
   for(const url of [n.sourceUrl,n.trailerUrl].filter(Boolean))if(!/^https:[/][/][^ ]+$/.test(url))fail('https のURLが必要です');
   if(n.category!=='series'&&(n.category==='horror')!==['horror','thriller'].includes(n.genre))fail('分類とジャンルを合わせてください');
   for(const r of n.releases){
    if(r.region==='ZZ'&&r.date)fail('公開日の対象地域を選択してください');
    if(!Object.hasOwn(regions,r.region)||!['cinema','streaming'].includes(r.type)||!['announced','released','postponed','reported'].includes(r.status))fail('地域・形式・発表状況を確認してください');
    if(!/^https:[/][/][^ ]+$/.test(r.sourceUrl||'')||!validDate(r.checkedAt)||r.checkedAt.length!==10)fail('地域別出典・確認日を入力してください');
    if(r.date&&!validDate(r.date)||r.status==='postponed'&&r.date||r.status==='released'&&r.date?.length!==10)fail('日付を確認してください。延期の場合は空欄にしてください');
   }
  }
  return n;
 });
}
const reviews=new Set();
fetch('data/reviews.json').then(r=>r.json()).then(data=>data.forEach(m=>{reviews.add(m.id);$('#review-ids').append(new Option(m.jp,m.id))})).catch(()=>{});
function persist(){capture();try{localStorage.setItem(storeKey,JSON.stringify(rows));message('下書きを保存しました。公開サイトへの反映はJSONをダウンロードして行います。')}catch(e){message('保存できませんでした。JSONをダウンロードして保管してください。')}}
$('#news-list').onchange=e=>{capture();id=e.target.value;draw()};$('#add').onclick=()=>{capture();const n={id:'news-'+crypto.randomUUID(),titleJa:'',titleEn:'',category:'horror',updatedAt:new Date().toISOString().slice(0,10),releaseJa:'',releaseEn:'',bodyJa:'',bodyEn:'',sourceUrl:'',imageUrl:'',releaseDate:'',featured:false,releaseType:'cinema',published:false};rows.unshift(adaptNews(n));id=n.id;draw();persist()};$('#save').onclick=()=>{persist();draw()};form.onsubmit=e=>e.preventDefault();form.onchange=persist;
$('#export').onclick=()=>{capture();try{validate(rows,true);persist();const u=URL.createObjectURL(new Blob([JSON.stringify(rows,null,2)+'\n'],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='news.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);message('news.json を出力しました。GitHubの data/news.json と置き換えてください。')}catch(e){message(e.message)}};
$('#delete').onclick=()=>{if(!confirm('選択中の記事を削除しますか？'))return;rows=rows.filter(n=>n.id!==id);id=rows[0]?.id||'';draw();persist()};
$('#import').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const d=validate(JSON.parse(await f.text()));if(rows.length&&!confirm('現在の下書きをこのファイルで置き換えますか？'))return;rows=d;id=rows[0]?.id||'';draw();persist()}catch(e){message(e.message)}};
(async()=>{try{let draft;try{draft=localStorage.getItem(storeKey)}catch{}if(draft&&confirm('このブラウザの下書きを復元しますか？ キャンセルで最新の公開データを開きます。'))rows=validate(JSON.parse(draft));else{const r=await fetch('data/news.json',{cache:'no-cache'});if(!r.ok)throw Error();rows=validate(await r.json())}id=rows[0]?.id||'';draw();message(rows.length+'件の記事。新しい記事から追加できます。')}catch{draw();message('既存データを読み込めませんでした。手元の news.json を読み込んでください。')}})();
