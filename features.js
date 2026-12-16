let lang = new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'ja';
let catalogThemes = [];
const lists=document.querySelectorAll('[data-list]');
for(const tab of lists)tab.onclick=()=>{
 for(const item of lists)item.setAttribute('aria-pressed',String(item===tab));
 document.querySelector('#story-ranks').hidden=tab.dataset.list!=='story';
 document.querySelector('#horror').hidden=tab.dataset.list==='story';
};
const directoryToggle = document.querySelector('#directory-toggle');
const narrowDirectory = matchMedia('(max-width: 600px)');
function updateDirectory() {
  const directory = document.querySelector('.drop-directory');
  const expanded = directoryToggle.getAttribute('aria-expanded') === 'true';
  const count = narrowDirectory.matches ? 2 : 4;
  const themes = expanded ? catalogThemes : catalogThemes.slice(0,count);
  const links = themes.map(theme => {
    const a = document.createElement('a');
    a.className = 'directory-card';
    a.href = DropCatalog.url(theme,lang);
    const img = document.createElement('img');
    Object.assign(img,{src:theme.image, width:theme.imageWidth, height:theme.imageHeight, alt:'', loading:'lazy'});
    const caption = document.createElement('span');
    caption.textContent = lang === 'en' ? theme.titleEn : theme.titleJa;
    const number=document.createElement('small');
    number.textContent='Nº '+String(theme.number).padStart(2,'0');
    a.append(img,number,caption);
    return a;
  });
  directory.querySelector('nav').replaceChildren(...links);
  directoryToggle.textContent = expanded ? (lang==='en'?'Show fewer':'閉じる') :
    (lang==='en'?'View all edits':'すべての特集を見る')+' ('+catalogThemes.length+')';
  directory.hidden = !links.length;
}
if(location.hash==='#edits')directoryToggle.setAttribute('aria-expanded','true');
directoryToggle.onclick = () => {
  directoryToggle.setAttribute('aria-expanded',String(directoryToggle.getAttribute('aria-expanded') !== 'true'));
  updateDirectory();
};
narrowDirectory.addEventListener('change',updateDirectory);
DropCatalog.ready.then(config => {
  if (!config) return;
  const rank = DropCatalog.seasonPriority(config);
  catalogThemes = [...config.themes].sort((a,b)=>rank(b)-rank(a));
  updateDirectory();
  if(location.hash==='#edits')document.querySelector('#edits').scrollIntoView();
});
function translate() {
  document.documentElement.lang=lang;
  document.querySelectorAll('[data-ja]').forEach(el=>el.textContent=el.dataset[lang]);
  const en = lang==='en';
  document.title=(en?'Features & rankings':'特集・ランキング')+' | HORAMI CINEMA';
  document.querySelector('#language').textContent=en?'JP':'EN';
  for(const a of document.querySelectorAll('[data-edition]'))a.href=a.dataset.edition+(en?'-en':'')+'.html';
  updateDirectory();
  showEdition();
  document.querySelectorAll('[data-review]').forEach(a=>a.href='reviews/'+a.dataset.review+(en?'-en':'')+'.html');
  for (const selector of ['.brand','.gacha-link','.news-link']) {
    const a=document.querySelector(selector), url=new URL(a.href);url.searchParams.set('lang',lang);a.href=url;
  }
}
document.querySelector('#language').onclick=()=>{
  lang=lang==='en'?'ja':'en';const u=new URL(location.href);u.searchParams.set('lang',lang);history.replaceState(null,'',u);translate();
};
translate();

function showEdition(){
  const editions=JSON.parse(document.querySelector('#editions').textContent);
  const week=Math.floor((Date.now()-Date.parse('2026-11-16T00:00:00+09:00'))/604800000);
  const index=((week%editions.length)+editions.length)%editions.length;
  const edition=editions[index], en=lang==='en', i=en?1:0;
  const story=document.querySelector('#story');
  story.href=edition.slug+(en?'-en':'')+'.html';
  story.querySelector('h2 span').textContent=edition.title[i];
  story.querySelector('div > span:last-of-type').textContent=edition.intro[i];
  story.querySelector('img').src=edition.cover;
  document.querySelector('#feature-action').textContent=en?'Read feature ↗':'特集を読む ↗';
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)translate();});
