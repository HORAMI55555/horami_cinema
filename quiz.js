'use strict';
(()=>{
const params=new URLSearchParams(location.search);
let en=params.get('lang')==='en', step=0, answers=[], picks=[], movies=[], tags={}, loaded=false;
const say=(ja,english)=>en?english:ja;
const questions=[
  ['今夜観たいのは？','What fits tonight?',[['film','映画を1本','A film'],['series','シリーズに浸りたい','A series'],['any','どちらでも','Either']]],
  ['怖さはどのくらい？','How scary?',[['beyond','今日はホラー以外','Beyond horror tonight'],['horror','ホラーならどれでも','Any horror'],['soft','軽めのホラー（0〜2）','Gentle horror (0–2)'],['mid','ほどよく（2.5〜3.5）','A little tension (2.5–3.5)'],['high','思いきり（4〜5）','Full scares (4–5)'],['any','おまかせ','Surprise me']]],
  ['惹かれるのは？','What draws you in?',[['puzzle','謎を追いたい','A mystery to unravel'],['survive','逃げ場のない緊張感','Survival under pressure'],['people','誰かの気持ちに浸りたい','Characters to care about'],['any','ジャンルはおまかせ','Any theme']]]
];
let detailed = params.get('mode') === 'deep';
const deepQuestions = [
  ...questions.slice(0,2),
  ['今夜いちばん気になる題材は？','Which subject sounds best tonight?',[
    ...questions[2][2].slice(0,3),['ghost','幽霊・呪い','Ghosts and curses'],
    ['strange','SF・モンスター','Sci-fi and creatures'],['laugh','コメディ','Comedy'],
    ['real','実録・ドキュメンタリー','Documentary and true crime'],questions[2][2][3]]],
  ['どの年代から選ぶ？','Which era appeals to you?',[
    ['classic','1999年まで','Before 2000'],['middle','2000〜2014年','2000–2014'],
    ['modern','2015年以降','2015 onward'],['any','年代はおまかせ','Any era']]],
  ['最後の決め手は？','What should tip the balance?',[
    ['story','物語の評価（非ホラー）','Story rating (non-horror)'],['rating','ホラみのおすすめ度','Horami’s rating'],['latest','最近の公開作品','Recent releases'],
    ['surprise','意外な一本との出会い','A surprise discovery']]]
];
const themes={ghost:['supernatural','possession','doll'],strange:['scifi','creature','zombie','vampire'],real:['documentary','truecrime'],laugh:['comedy','darkcomedy'],puzzle:['mystery','psychological','crime'],survive:['trapped','survival','disaster'],people:['romance','heartwarming','teen'],any:[]};
const M=Maison,{$,esc,track}=M,panel=$('#reading');
let stage=detailed?'ask':'start',issued=[];
$('#oracle').innerHTML=`<div class="astrolabe"><div class="crystal">
<svg viewBox="0 0 200 200"><defs><radialGradient id="mist"><stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
<circle cx="97" cy="97" r="84" fill="url(#mist)"/>
<g stroke="#fff" fill="none" stroke-width=".8">
${Array.from({length:13},(_,i)=>`<ellipse rx="62" ry="27" transform="translate(100 100) rotate(${i*180/13})"/>`).join('')}
</g>
<path fill="white" d="M100 44 Q101 98 141 100 Q101 102 100 156 Q99 102 59 100 Q99 98 100 44"/>
</svg></div><div class="vault"></div></div>`;
function hard(m){
 const [fmt,level]=answers;
 if(fmt!=='any'&&m.format!==fmt)return false;
 if(level==='any')return true;
 if(level==='beyond')return m.rating_category==='non_horror';
 if(m.rating_category!=='horror')return false;
 if(level==='horror')return true;
 const v=m.scare;
 return Number.isFinite(v)&&(level==='soft'?v<=2:level==='mid'?v>=2.5&&v<=3.5:v>=4&&v<=5);
}
const era=m=>answers[3]&&answers[3]!=='any'&&m.year&&(answers[3]==='classic'?m.year<2000:answers[3]==='middle'?m.year>=2000&&m.year<=2014:m.year>=2015);
const subject=m=>themes[answers[2]]?.some(tag=>tags[m.id]?.tags?.includes(tag));
function choose(){
 let recent=[];
 try{recent=JSON.parse(sessionStorage.getItem('horami.quiz.recent')||'[]')}catch{}
 recent=Array.isArray(recent)?recent.map(CinemaStore.alias):[];
 const pref=answers[4], pool=movies.filter(m=>hard(m)&&($('#include').checked||!CinemaStore.seen(m.id))&&
   (answers[2]==='any'||subject(m))&&(!detailed||answers[3]==='any'||era(m))&&
   (pref!=='story'||m.rating_category==='non_horror'));
 picks=pool.map(m=>{
  const value=pref==='story'&&m.rating_category==='horror'?-1:pref==='latest'?Number(m.year)||0:pref==='surprise'?Math.random():pref==='story'&&m.rating_category==='non_horror'?m.story:m.rating;
  return {m,value,fit:(subject(m)?2:0)+(era(m)?1:0),seen:Number(recent.includes(m.id)),tie:Math.random()};
 }).sort((a,b)=>b.fit-a.fit||b.value-a.value||a.seen-b.seen||b.tie-a.tie).slice(0,3).map(x=>x.m);
 try{sessionStorage.setItem('horami.quiz.recent',JSON.stringify([...recent,...picks.map(m=>m.id)].slice(-18)))}catch{}
 issued=picks.map((m,i)=>M.issue('destiny',m.id,{first:!i,reason:{ja:reason(m,false),en:reason(m,true)}}));
 if(picks.length)track('ticket_issue/destiny');
}
function reason(m,english){
 const f=(a,b)=>english?b:a;
 const parts=[m.format==='film'?f('映画','Film'):f('シリーズ','Series'),m.rating_category==='horror'?f('ホラー','Horror'):f('非ホラー','Beyond horror')];
 if(['soft','mid','high'].includes(answers[1]))parts[1]=(detailed?deepQuestions:questions)[1][2].find(o=>o[0]===answers[1])[english?2:1];
 if(subject(m))parts.push((detailed?deepQuestions:questions)[2][2].find(o=>o[0]===answers[2])[english?2:1]);
 if(era(m)||answers[4]==='latest')parts.push(m.year);
 if(answers[4]==='story'&&m.rating_category==='non_horror')parts.push(f('物語の評価を優先','Story first'));
 else if(answers[4]==='rating')parts.push(f('おすすめ度を優先','Rating first'));
 return parts.join(' · ');
}
function url(){
 const u=new URL(location.href);u.searchParams.set('lang',en?'en':'ja');
 detailed?u.searchParams.set('mode','deep'):u.searchParams.delete('mode');
 picks.length?u.searchParams.set('picks',picks.map(m=>m.id).join(',')):u.searchParams.delete('picks');
 history.replaceState(null,'',u);
}
function render(focus=false){
 document.documentElement.lang=en?'en':'ja';M.localize();
 document.body.dataset.stage=stage;
 if(!loaded){panel.textContent=say('読み込み中…','Loading…');return}
 if(!movies.length){panel.innerHTML='<button id="reload">'+say('再読み込み','Reload')+'</button>';return}
 let html='';
 if(stage==='start'){
  html=`<h2 class="prompt">${say('どちらの診断にしますか？','Choose your reading')}</h2><div class="paths">`+
   ['Quick','Deep'].map((k,i)=>`<button data-path="${k}"><span class="numeral">${i?'V':'III'}</span><b>${k.toUpperCase()} READING</b><small>${i?say('5問で年代や好みまでじっくり','5 questions · era & preferences'):say('3問で今の気分から','3 questions · follow your mood')}</small><span class="next">→</span></button>`).join('')+'</div>';
 }else if(stage==='ask'){
  const qs=detailed?deepQuestions:questions,[j,e,options]=qs[step];
  const opts=options.filter(([v])=>v!=='story'||['beyond','any'].includes(answers[1]));
  html=`<div class="facets"><div class="maker">${detailed?'DEEP':'QUICK'} READING　·　0${step+1} / 0${qs.length}</div>
   <div class="prism">${qs.map((q,i)=>`<i class="${i<=step?'lit':''}"></i>`).join('')}</div>
   <h2>${say(j,e)}</h2><div class="answers">${opts.map(([v,ja,eng])=>`<button data-answer="${v}" aria-pressed="${answers[step]===v}">${say(ja,eng)}</button>`).join('')}</div>
   <button id="back">←　${say('戻る','Back')}</button></div>`;
 }else{
  html=`<h2>${picks.length?'YOUR CRYSTAL MATCH':say('この条件に合う作品はありません','No exact matches')}</h2>`+
  (picks.length<3?`<p>${say('条件に合う候補は'+picks.length+'件です。',picks.length+' exact matches.')}</p>`:'')+
  `${issued.length?`<section class="primary-pass">${M.details(issued[0])}</section>`:''}
  <div class="actions">${answers.length&&!picks.length?'<button id="edit">'+say('条件を変更','Edit answers')+'</button>':''}<button id="reset">${say('再診断','Start over')}</button></div>
  ${issued.length>1?`<h2>${say('もう少し、迷いたい夜に','More possibilities')}</h2><div class="alternates">${issued.slice(1).map(x=>M.details(x)).join('')}</div>`:''}`;
 }
 $('.preferences').hidden=stage==='ask'||stage==='result'&&!!picks.length;
 $('.preferences summary').textContent=$('#include').checked?say('鑑賞済みも含む','Rewatch on'):say('詳細設定','Preferences');
 panel.innerHTML=html;
 if(focus){const h=panel.querySelector('h2');h.tabIndex=-1;h.focus({preventScroll:true});if(h.getBoundingClientRect().top<100||h.getBoundingClientRect().top>innerHeight*.65)panel.scrollIntoView({block:'start'})}
}
panel.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.id==='reload')return location.reload();
 if(b.dataset.path){
  answers=[];detailed=b.dataset.path==='Deep';stage='ask';track('quiz_start');track('quiz_mode/'+(detailed?'deep':'quick'));
 }else if(b.dataset.answer){
  if(answers[step]!==b.dataset.answer) answers.length=step;
  answers[step]=b.dataset.answer;
  if(step+1===(detailed?5:3)){
   stage='result';choose();track('quiz_complete');if(detailed)track('quiz_deep_complete');
  }else step++;
 }else if(b.id==='back'&&step>0)step--;
 else if(b.id==='edit'){step=0;picks=[];stage='ask'}
 else if(['back','reset'].includes(b.id)){answers=[];picks=[];step=0;stage='start';detailed=false}
 else return;
 url();render(true);
});
$('#include').onchange=()=>{if(stage==='result'&&answers.length){choose();url()}render()};
addEventListener('cinema-change',()=>{if(stage==='result'&&loaded)render()});
$('#language').onclick=()=>{en=!en;url();render()};
render();
M.load().then(rows=>{
 movies=rows;tags=M.discovery;
 const ids=[...new Set((params.get('picks')||'').split(',').map(CinemaStore.alias))];
 if(ids.length<=3&&new Set(ids).size===ids.length&&ids.every(id=>M.sources.review.has(id))){
  picks=ids.map(id=>M.sources.review.get(id));issued=picks.map((m,i)=>M.issue('destiny',m.id,{first:!i}));stage='result';
 }
}).catch(()=>{}).finally(()=>{loaded=true;render()});
})();
