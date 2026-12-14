'use strict';
(()=>{
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const svg=body=>`<svg viewBox="0 0 120 80" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;
const text=(s,color,size=27)=>`<text x="60" y="48" text-anchor="middle" fill="${color}" font-family="Arial,sans-serif" font-weight="700" font-size="${size}">${s}</text>`;
const marks={
 netflix:svg('<path fill="#b20710" d="M39 10h13v60H39zm29 0h13v60H68z"/><path fill="#e50914" d="M39 10h15l27 60H66z"/>'),
 hulu:svg(text('hulu','#59c52b',37)),
 prime:svg(text('prime video','#069bd4',18)+'<path d="M34 58q26 15 51-1m-9-1 10-1-4 8" fill="none" stroke="#069bd4" stroke-width="4" stroke-linecap="round"/>'),
 disney:svg('<path d="M24 27q35-36 75 0" fill="none" stroke="#0576b3" stroke-width="2"/>'+text('Disney+','#18356a',25)),
 unext:svg('<path d="M43 9h34v29q0 20-17 25-17-5-17-25zM50 16h20v23q0 12-10 16-10-4-10-16z" fill="none" stroke="#142a3c" stroke-width="4"/><text x="60" y="77" text-anchor="middle" fill="#142a3c" font-family="Arial,sans-serif" font-size="13" font-weight="700">U-NEXT</text>'),
 tver:svg(text('TVer','#00a6ca',33)),
 youtube:svg('<rect x="24" y="16" width="72" height="48" rx="13" fill="#ed2340"/><path d="m51 27 24 13-24 13z" fill="white"/>'),
 fod:svg(text('FOD','#ef653a',35)),
 apple:svg('<path d="M36 22c4-6 3-12 3-12-6 0-11 6-10 12 0 0 3 1 7 0zm5 5c-8-6-11 0-16-1-10-3-17 4-16 14 1 10 8 22 13 23 4 1 6-3 11-2 5 3 8 0 12-7-10-6-10-17-4-27z" fill="#172b37"/><text x="77" y="54" text-anchor="middle" fill="#172b37" font-family="Arial,sans-serif" font-size="39" font-weight="600">tv</text>')
};
function provider(name){const n=String(name).trim().toLowerCase();if(n.includes('netflix'))return 'netflix';if(n.includes('hulu'))return 'hulu';if(n.includes('amazon')||n==='prime video')return 'prime';if(n.includes('disney'))return 'disney';if(n.includes('u-next'))return 'unext';if(n==='tver')return 'tver';if(n.includes('youtube'))return 'youtube';if(n.includes('fod'))return 'fod';if(n.includes('apple tv'))return 'apple';return '';}
window.vodPilot=()=>true;
window.renderVodService=(s,id)=>{
 if(!/^https:\/\//.test(s.url||''))return '';
 const key=provider(s.name),en=document.documentElement.lang==='en',label=String(s.name),condition=en?(s.accessEn||''):s.accessJa||'';
 const mark=marks[key]||`<span class="vod-generic-name">${esc(label)}</span>`;
 return `<a class="vod-crystal-link" href="${esc(s.url)}" target="_blank" rel="noopener" data-track="vod/${esc(id)}/${esc(key || encodeURIComponent(label))}"><span class="vod-orb vod-orb-unified" aria-hidden="true"><span class="vod-brand-mark">${mark}</span></span><span class="vod-provider-name">${esc(label)}</span><span class="vod-access">${esc(condition)}</span></a>`;
};
const today = () => new Date(Date.now()+9*3600000).toISOString().slice(0,10);
function fresh(date, now=today()){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const age = Date.parse(now)-Date.parse(date);
  return age>=0 && age<30*86400000 && new Date(date).toISOString().startsWith(date);
}
function state(record={},now=today()){
  const jp = !record.region || record.region==='JP';
  const list = jp ? (record.services || []).filter(s=>s.name && /^https:\/\//.test(s.url)) : [];
  const dateOf = service => service.checkedAt || record.checkedAt;
  const current = list.filter(s=>fresh(dateOf(s),now));
  const expired = list.filter(s=>!fresh(dateOf(s),now));
  const none = jp && record.availabilityStatus==='unavailable' && !list.length;
  const status = current.length ? 'verified' : none && fresh(record.checkedAt,now) ? 'unavailable' :
    expired.length || (record.checkedAt && !fresh(record.checkedAt,now)) ? 'stale' : 'pending';
  return {current,expired,status,dateOf};
}
function matches(record,service,access){
  if(!service && !access) return true;
  return state(record).current.some(s=>{
    const key = provider(s.name);
    const group = ['netflix','prime','unext','hulu','disney'].includes(key) ? key : 'other';
    const included = s.accessTypes ? s.accessTypes.includes('subscription') :
      /(^|[・／/])\s*見放題\s*($|[・／/])/.test(s.accessJa||'') && !/チャンネル|追加契約/.test(s.accessJa);
    return (!service || service===group) && (!access || included);
  });
}
function searchUrl(movie, record={}){
  const links = [record.lookupUrl,record.availabilitySource,...(record.services||[]).map(s=>s.sourceUrl)];
  const direct = links.find(s=>/^https:\/\/(?:www\.justwatch\.com\/jp\/(?:映画|テレビ番組|movie|tv-show|%E6%98%A0%E7%94%BB)\/|filmarks\.com\/(?:movies|dramas)\/[0-9/]+\/vod)/i.test(s));
  const query=[movie.jp,movie.year,movie.format==='series'?'ドラマ':'映画','日本 配信 見放題 レンタル'].filter(Boolean).join(' ');
  return direct || 'https://www.google.com/search?hl=ja&gl=jp&q='+encodeURIComponent(query);
}
function render(movie,record={},heading=true){
  const en=document.documentElement.lang==='en';
  const t=(ja,english)=>en?english:ja;
  const {status,current,expired,dateOf}=state(record);
  const labels={
    verified:t('配信確認済み','Availability confirmed'),
    unavailable:t('調査した範囲では配信なし','No offers found on the services checked'),
    stale:t('情報の再確認が必要','Availability needs rechecking'),
    pending:t('確認中','Availability under review')
  };
  const groups=new Map();
  for(const service of current){
    const day=dateOf(service);
    if(!groups.has(day))groups.set(day,[]);
    groups.get(day).push(service);
  }
  const checked=day=>day?' · '+t('確認日 ','Checked ')+esc(day):'';
  const cards=[...groups].sort(([a],[b])=>b.localeCompare(a)).map(([day,services])=>
    '<p class="fine">'+labels.verified+checked(day)+'</p><div class="vod-links vod-crystal-links">'+
    services.map(s=>window.renderVodService(s,movie.id)).join('')+'</div>').join('');
  const previous=expired.map(s=>'<a target="_blank" rel="noopener" data-track="vod-recheck/'+esc(movie.id)+'/'+esc(provider(s.name)||'other')+'" href="'+esc(s.url)+'">'+esc(s.name)+checked(dateOf(s))+' ↗</a>').join(' · ');
  return '<section class="vod-section vod-crystal-section">'+
    (heading?'<h3 class="vod-heading">'+t('どこで観られる？ · 日本','Where to watch · Japan')+'</h3>':'')+
    (cards||'<p class="fine">'+labels[status]+(status==='pending'?'':checked(record.checkedAt))+'</p>')+
    (previous?'<details class="vod-past"><summary>'+t('過去の掲載先を再確認','Recheck previous listings')+'</summary>'+previous+'</details>':'')+
    '<div class="vod-search-row"><a class="vod-search" data-track="vod-search/'+esc(movie.id)+'" href="'+esc(searchUrl(movie,record))+'" target="_blank" rel="noopener">'+t('最新の配信先を確認する','Check current availability')+' ↗</a></div></section>';
}
window.HoramiVod={state,matches,render,searchUrl,today};
})();
