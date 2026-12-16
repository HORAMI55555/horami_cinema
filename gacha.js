'use strict';
(()=>{
const M=Maison,{$,t,lang,track}=M,query=new URLSearchParams(location.search);
document.documentElement.lang=query.get('lang')==='en'?'en':'ja';
let horror=query.get('mode')!=='all',busy=false,pool=[],rows=[],last=null,recent=[],failed=false;
const select=$('#draw-theme'),historyKey='horami_cinema.atelier.recent.v1';
if(horror&&[...select.options].some(o=>o.value===query.get('theme')))select.value=query.get('theme');
try{const a=JSON.parse(sessionStorage.getItem(historyKey));if(Array.isArray(a))recent=a.map(CinemaStore.alias).slice(-5)}catch{}
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const capsule=(x,y,r,i)=>`<g transform="translate(${x} ${y}) rotate(${(i*41)%130-65}) scale(${r/25})">
 <circle r="25" fill="url(#gem${i%4})" stroke="url(#platinum)"/>
 <path d="M-25 0 Q0 7 25 0" stroke="url(#platinum)" fill="none" stroke-width="4"/>
 <ellipse rx="10" ry="4" cx="-9" cy="-13" fill="white" opacity=".69" transform="rotate(-26 -9 -13)"/>
 <path d="M-19 10 Q-3 34 19 10 L4 17Z" fill="#fff" opacity=".53"/></g>`;
function miniatures(){
 const count=Math.min(8,pool.length);
 const samples=Array.from({length:count},(_,i)=>pool[Math.floor(i*pool.length/count)]);
 $('.jewels').innerHTML=[[149,213,39],[215,224,45],[291,223,43],[232,138,45],[157,144,35],[305,151,37],[194,184,32],[267,184,32]].map(([x,y,r],i)=>{
  const m=samples[i];
  if(!m)return pool.length?'':capsule(x,y,18,i);
  return `<g transform="translate(${x} ${y}) rotate(${[12,-7,14,-6,-17,18,-9,8][i]}) scale(${r/40})">
   <circle r="39" fill="url(#gem${i%4})" stroke="url(#platinum)" stroke-width="2"/>
   <rect x="-21" y="-30" width="42" height="60" rx="2" fill="#0c2331" stroke="#fff"/>
   <foreignObject class="miniature" x="-20" y="-29" width="40" height="58"><img xmlns="http://www.w3.org/1999/xhtml" alt="" data-film="${m.id}" width="40" height="58" style="display:block;object-fit:contain" src="${M.esc(m.posterUrl)}"/></foreignObject>
   <circle r="39" fill="url(#glass)" opacity=".55"/>
   <path d="M-39 1Q0 16 39 1" fill="none" stroke="url(#platinum)" stroke-width="2"/>
   <path d="M-33 -8 Q-27 -34 1 -34 Q-20 -30 -33 -8 M33 9Q25 31 5 33Q25 25 33 9" fill="white"/>
   <ellipse rx="7" ry="3" cx="-19" cy="-23" fill="#fff" opacity=".8" transform="rotate(-32 -19 -23)"/></g>`;
 }).join('');
}
function sculpture(){
 const colors=['var(--gem)','var(--opal)','#dfc6ef','#95b7cb'];
 $('#machine').innerHTML=`<svg viewBox="0 0 480 510" xmlns="http://www.w3.org/2000/svg">
 <defs>
 <linearGradient id="platinum"><stop stop-color="#627e90"/><stop offset=".09" stop-color="#fafaff"/><stop offset=".17" stop-color="#a0bbcd"/><stop offset=".23" stop-color="#fcfcf7"/><stop offset=".43" stop-color="#859ba8"/><stop offset=".52" stop-color="#fff"/><stop offset=".74" stop-color="#afc8dd"/><stop offset=".84" stop-color="#fffeec"/><stop offset=".95" stop-color="#6d929f"/><stop offset="1" stop-color="#e4fafa"/></linearGradient>
 <linearGradient id="enamel"><stop stop-color="var(--edge)"/><stop offset=".15" stop-color="var(--gem)"/><stop offset=".27" stop-color="var(--sheen)"/><stop offset=".52" stop-color="var(--gem)"/><stop offset=".8" stop-color="var(--edge)"/><stop offset=".95" stop-color="var(--gem)"/><stop offset="1" stop-color="var(--edge)"/></linearGradient>
 <radialGradient id="glass" cx=".45" cy=".43" r=".57"><stop stop-color="#fff" stop-opacity=".13"/><stop offset=".52" stop-color="#b6fbff" stop-opacity=".38"/><stop offset=".72" stop-color="#f7f5ff" stop-opacity=".28"/><stop offset=".84" stop-color="#85e6f9" stop-opacity=".44"/><stop offset=".91" stop-color="#dfbcfb" stop-opacity=".48"/><stop offset=".96" stop-color="#fff" stop-opacity=".8"/><stop offset="1" stop-color="#6da4ab" stop-opacity=".8"/></radialGradient>
 ${colors.map((color,i)=>`<radialGradient id="gem${i}" cx=".36" cy=".24" r=".79"><stop stop-color="#fff"/><stop offset=".24" stop-color="${color}"/><stop offset=".71" stop-color="var(--edge)"/><stop offset=".88" stop-color="${color}"/><stop offset="1" stop-color="#f9f5ff"/></radialGradient>`).join('')}
 <clipPath id="bowl"><circle cx="240" cy="176" r="143"/></clipPath>
 <path id="star" d="M0 -25Q1 -1 16 0Q1 1 0 25Q-1 1 -16 0Q-1 -1 0 -25" fill="white"/>
 </defs>
 <ellipse cx="240" cy="474" rx="213" ry="28" fill="url(#glass)" stroke="white"/>
 <ellipse cx="240" cy="466" rx="166" ry="17" fill="#164659" opacity=".25"/>
 <circle cx="240" cy="176" r="145" fill="url(#glass)" stroke="url(#platinum)" stroke-width="5"/>
 <g clip-path="url(#bowl)">
 <g class="jewels"></g>
 <circle cx="240" cy="176" r="144" fill="url(#glass)" opacity=".53"/>
 <path d="M114 156 Q122 66 225 51 Q152 73 114 156 M341 77 Q396 165 355 222 Q381 143 341 77" fill="white" opacity=".88"/>
 <ellipse cx="168" cy="87" rx="36" ry="11" transform="rotate(-38 168 87)" fill="#ffffffb5"/>
 <path d="M107 200 Q121 274 228 287 Q125 252 107 200" fill="#fffeed" opacity=".76"/>
 </g>
 <g fill="url(#platinum)" stroke="#efffff">
 <path d="M177 48 Q240 0 303 48 Q240 33 177 48Z"/><ellipse cx="240" cy="33" rx="37" ry="6"/>
 <path d="M213 19 L223 6 H257 L267 19 L240 36Z" fill="url(#gem0)"/><path d="M213 19H267M223 6L235 19L240 36L245 19L257 6" fill="none"/>
 <path d="M129 274Q240 295 351 274L375 451Q240 483 105 451Z" fill="url(#enamel)" stroke="url(#platinum)" stroke-width="8"/>
 ${repeat(10,i=>`<path d="M${137+i*3} 289 L${117+i*3} 451 M${343-i*3} 289 L${363-i*3} 451" stroke="url(#platinum)" opacity=".52"/>`)}
 <path d="M118 270 Q240 295 362 270 L362 284 Q240 309 118 284Z"/>
 <path d="M104 440 Q240 470 376 440 L382 459 Q240 491 98 459Z"/>
 <rect x="186" y="306" width="108" height="24" rx="12" fill="#133b48" stroke="url(#platinum)" stroke-width="3"/>
 <text x="240" y="323" font-family="Georgia,serif" font-size="15" letter-spacing="2" text-anchor="middle" fill="#fbf9ee" stroke="none">HORAMI</text>
 <circle cx="240" cy="368" r="34" fill="url(#platinum)"/><circle cx="240" cy="368" r="26" fill="url(#gem0)"/>
 <g class="handle"><rect x="200" y="359" width="80" height="18" rx="8" stroke="#567b86"/><path d="M205 364H275"/><circle cx="240" cy="368" r="9" fill="url(#gem1)"/></g>
 <rect x="195" y="410" width="90" height="34" rx="13" fill="#112b39" stroke="url(#platinum)" stroke-width="5"/>
 </g>
 ${[[129,88],[337,246],[383,126],[146,282],[273,31],[356,438],[63,165],[420,296]].map(([x,y],i)=>`<use href="#star" transform="translate(${x} ${y}) scale(${i%2?.55:1})"/>`).join('')}
 <g class="drop"><g class="lid"><path d="M211 427a29 29 0 0 1 58 0Z" fill="url(#gem1)" stroke="white" stroke-width="2"/></g><path d="M211 427a29 29 0 0 0 58 0Z" fill="url(#gem0)" stroke="white" stroke-width="2"/></g>
 </svg><div class="bloom"></div>`;
}
function paint(){
 M.localize();
 document.body.classList.toggle('midnight',horror);
 document.querySelectorAll('[data-mode]').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.mode===(horror?'horror':'all'));b.disabled=busy});
 select.parentElement.hidden=!horror;select.disabled=busy;
 const u=new URL(location.href);u.searchParams.set('lang',lang());u.searchParams.set('mode',horror?'horror':'all');
 if(horror&&select.value)u.searchParams.set('theme',select.value);else u.searchParams.delete('theme');
 history.replaceState(null,'',u);
 pool=rows.filter(m=>($('#include').checked||!CinemaStore.seen(m.id))&&m.format==='film'&&Number.isFinite(m.rating)&&m.rating>=3.5&&(!horror||m.rating_category==='horror'&&(!select.value||M.discovery[m.id]?.tags?.includes(select.value))));
 const options=[horror&&select.value?select.selectedOptions[0].textContent:'',$('#include').checked?t('鑑賞済みも含む','Rewatch on'):''].filter(Boolean);
 $('.preferences summary').textContent=options.join(' · ')||t('詳細設定','Preferences');
 miniatures();$('#include').disabled=busy;
 $('#pool').textContent=failed?t('読み込みに失敗しました。再読み込みしてください。','Please reload to try again.'):!pool.length?t('候補がありません。条件を変更してください。','No matches. Adjust your filters.'):t('おすすめ度 3.5以上　·　映画 '+pool.length+'本','Rated 3.5+　·　'+pool.length+' films');
 $('#draw').hidden=!!last;$('#draw').disabled=busy||!pool.length;$('#language').disabled=busy;
 $('#draw').textContent=busy?t('今夜の一本を選んでいます…','Choosing your film…'):t('映画を引く','Draw a film');
 $('#drawn').innerHTML=last?`<h2 tabindex="-1">TONIGHT’S TICKET</h2>${M.details(last)}<button id="again">${t('もう一度引く','Draw again')}</button>`:'';
 if(last){$('#again').onclick=draw;$('#again').disabled=busy||!pool.length}
}
function draw(){
 if(busy||!pool.length)return;
 last=null;$('.preferences').open=false;busy=true;paint();
 let allowed=pool,skip=recent.slice(-5);
 while(skip.length){allowed=pool.filter(m=>!skip.includes(m.id));if(allowed.length)break;skip.shift()}
 if(!allowed.length)allowed=pool;
 const winner=allowed[Math.floor(Math.random()*allowed.length)];
 track('gacha-draw/'+(horror?'horror':'all'));
 const machine=$('#machine'),reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
 machine.scrollIntoView({block:'center'});machine.classList.add('rolling');
 setTimeout(()=>{
  machine.classList.remove('rolling');busy=false;
  if(!$('#include').checked&&CinemaStore.seen(winner.id)){paint();return}
  recent=[...recent,winner.id].slice(-5);
  try{sessionStorage.setItem(historyKey,JSON.stringify(recent))}catch{}
  last=M.issue('tonight',winner.id);track('gacha-result/'+winner.id);track('ticket_issue/tonight');
  paint();$('#drawn h2').focus({preventScroll:true});$('#drawn').scrollIntoView({block:'start',behavior:reduce?'instant':'smooth'});
 },reduce?0:1610);
}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{
 if(busy||horror===(b.dataset.mode==='horror'))return;
 horror=!horror;last=null;track('gacha-mode/'+b.dataset.mode);paint();
});
$('#include').onchange=()=>{last=null;paint()};
addEventListener('cinema-change',()=>{if(!busy)paint()});
select.onchange=()=>{last=null;track('gacha-theme/'+(select.value||'any'));paint()};
$('#language').onclick=()=>{document.documentElement.lang=t('en','ja');paint()};
$('#draw').onclick=draw;
sculpture();paint();M.load().then(data=>{rows=data;paint()}).catch(()=>{failed=true;paint()});
})();
