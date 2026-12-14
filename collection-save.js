(()=>{
  const key='horami_cinema.watchlist.v1',en=document.documentElement.lang==='en';
  const buttons=document.querySelectorAll('[data-save]');
  function read(){const ids=JSON.parse(localStorage.getItem(key)||'[]');return new Set(Array.isArray(ids)?ids:[]);}
  function paint(){try{const ids=read();for(const b of buttons){const saved=ids.has(b.dataset.save);b.hidden=false;b.setAttribute('aria-pressed',String(saved));b.textContent=saved?(en?'✓ Saved':'✓ 保存済み'):(en?'+ Watchlist':'＋ 観たいリスト');}}catch{for(const b of buttons)b.hidden=true;}}
  for(const b of buttons)b.onclick=()=>{try{const ids=read(),id=b.dataset.save;if(ids.has(id))ids.delete(id);else ids.add(id);localStorage.setItem(key,JSON.stringify([...ids]));const place=b.closest(".review-page")?"page":"collection";window.track?.((ids.has(id)?"watchlist_save/":"watchlist_remove/")+place+"/"+id);paint();}catch{b.hidden=true;}};
  addEventListener('pageshow',paint);addEventListener('storage',paint);paint();
})();

(() => {
  const nav=document.querySelector('.review-index,.trapped-edition nav');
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

// Shared by the static review pages and the interactive collections.
if (!window.HoramiPosters && !document.querySelector('script[src$="poster-cdn.js"]')) {
  const posters = document.createElement('script');
  posters.src = new URL('poster-cdn.js', document.currentScript.src).href;
  document.head.append(posters);
}
