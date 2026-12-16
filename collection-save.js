// Shared by the static review pages and the interactive collections.
if (!window.HoramiPosters && !document.querySelector('script[src*="poster-cdn.js"]')) {
  const posters = document.createElement('script');
  posters.src = new URL('poster-cdn.js?v=cm20', document.currentScript.src).href;
  document.head.append(posters);
}

if(!window.CinemaStore&&!document.querySelector('script[src*="ticket-store.js"]')){
 const shared=document.createElement('script');
 shared.src=new URL('ticket-store.js?v=cm30a1',document.currentScript.src);
 document.head.append(shared);
}

(() => {
  const nav=document.querySelector('.review-index,.trapped-edition main nav');
  if(!nav)return;
  const prefix=nav.matches('.review-index')?'../':'';
  const en=document.documentElement.lang==='en';
  const link=document.createElement('a');
  link.href=prefix+(en?'contact-en.html':'contact.html');
  link.textContent=en?'Contact':'お問い合わせ';
  nav.append(link);
  let footer=document.querySelector('footer');
  if(!footer){footer=document.createElement('footer');footer.className='quiet-footer';document.body.append(footer);}
  footer.append(' · ',link.cloneNode(true));
})();
