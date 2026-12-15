(() => {
  const toggle = document.querySelector('#menu-trigger');
  const menu = document.querySelector('#cinema-menu');
  function show(open) {
    menu.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  }
  toggle.onclick = () => show(toggle.getAttribute('aria-expanded') !== 'true');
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
    menu.querySelector('.feature-link').href = 'features.html?lang=' + lang;
    menu.querySelector('.menu-quiz').href = 'quiz.html?lang=' + lang;
  }
  links();
  new MutationObserver(links).observe(document.documentElement, {attributes:true,attributeFilter:['lang']});
  matchMedia('(max-width: 840px)').addEventListener('change', () => show(false));
})();

(() => {
  const menu=document.getElementById('cinema-menu');
  if(!menu) return;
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
    for(const a of links){a.href=en?'contact-en.html':'contact.html';a.textContent=en?'Contact':'お問い合わせ';}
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
