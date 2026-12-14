'use strict';
(async()=>{
  const root=document.querySelector('[data-vod-id]');
  if(!root || !window.HoramiVod)return;
  const id=root.dataset.vodId;
  const heading=root.previousElementSibling;
  const link=root.nextElementSibling;
  const movie={id,jp:root.dataset.title || document.querySelector('h1').textContent,
    year:root.dataset.year,format:root.dataset.format};
  const records=await fetch('../data/discovery.json',{cache:'no-cache'}).then(r=>r.json()).catch(()=>({}));
  const panel=HoramiVod.render(movie,records[id],false);
  heading?.classList.add('vod-heading','vod-static-heading');
  if(link?.classList.contains('vod-search'))link.remove();
  root.outerHTML=panel;
})();
