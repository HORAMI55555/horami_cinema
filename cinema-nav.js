(() => {
  const root=new URL('.',document.currentScript.src);
  const toggle = document.querySelector('#menu-trigger');
  const menu = document.querySelector('#cinema-menu');
  function show(open) {
    menu.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  }
  const find=document.createElement('a');
  find.className='nav-pill browse-link';
  menu.prepend(find);
  menu.querySelector('.gacha-link').after(menu.querySelector('.menu-quiz'));
  toggle.onclick = () => show(toggle.getAttribute('aria-expanded') !== 'true');
  toggle.addEventListener('click',()=>{if(menu.classList.contains('is-open'))find.focus()});
  menu.addEventListener('click',()=>show(false));
  document.addEventListener('focusin',e=>{if(!menu.contains(e.target)&&e.target!==toggle)show(false)});
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      show(false);
      toggle.focus();
    }
  });
  document.addEventListener('click', e => {
    if (!menu.contains(e.target) && !toggle.contains(e.target)) show(false);
  });
  function links() {
    const lang = document.documentElement.lang === 'en' ? 'en' : 'ja';
    const en=lang==='en';
    const page=location.pathname.split('/').pop().replace('-en.html','.html')||'index.html';
    find.textContent=en?'Explore':'映画を探す';
    const brand=document.querySelector('.cinema-nav .brand');
    brand.href=new URL('index.html?lang='+lang,root);
    const entries={'browse-link':'index','gacha-link':'gacha','menu-quiz':'quiz','feature-link':'features','news-link':'coming-soon'};
    for(const [cls,path] of Object.entries(entries)){
      const a=menu.querySelector('.'+cls);
      a.href=new URL(path+'.html?lang='+lang+(a===find?'#collection':''),root);
      if(a.dataset[lang])a.textContent=a.dataset[lang];
      a.removeAttribute('aria-current');
      if(page===path+'.html'||(path==='features'&&document.body.matches('.trapped-edition'))||
        (a===find&&document.querySelector('.review-page')))a.setAttribute('aria-current','page');
    }
    if(page==='index.html')find.href='#collection';
    menu.querySelector('.feature-link').textContent=en?'Features':'特集';
    menu.querySelector('.news-link').textContent=en?'Releases':'新作';

  }
  links();
  new MutationObserver(links).observe(document.documentElement, {attributes:true,attributeFilter:['lang']});
  matchMedia('(max-width: 840px)').addEventListener('change', () => show(false));
})();

(() => {
  const menu=document.getElementById('cinema-menu');
  if(!menu) return;
  const root=new URL(".",document.currentScript.src);
  function insert(node,cls) {
    let a=node.querySelector('.contact-link');
    if(!a){a=document.createElement('a');a.className=cls+' contact-link';node.append(a);}
    return a;
  }
  let footer=document.querySelector('footer');
  if(!footer){footer=document.createElement('footer');footer.className='quiet-footer';document.body.append(footer);}
  const links=[insert(menu,'nav-pill'),insert(footer,'')];
  function localize(){
    const en=document.documentElement.lang==='en';
    for(const a of links){a.href=new URL(en?'contact-en.html':'contact.html',root);a.textContent=en?'Contact':'お問い合わせ';}
  }
  localize();
  new MutationObserver(localize).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();

// Shared by the static review pages and the interactive collections.
if (!window.HoramiPosters && !document.querySelector('script[src*="poster-cdn.js"]')) {
  const posters = document.createElement('script');
  posters.src = new URL('poster-cdn.js?v=cm20', document.currentScript.src).href;
  document.head.append(posters);
}
