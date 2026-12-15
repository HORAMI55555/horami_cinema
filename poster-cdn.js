// One catalogue for both languages. Preview manifests are accepted only on loopback.
(() => {
  if (window.HoramiPosters) return;
  const root = new URL('.', document.currentScript.src);
  const loopback = ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const active = new Map(), byPath = new Map(), failed = new Set();
  const local = file => new URL(file, root).href;
  const asset = /^https:\/\/assets\.fanart\.tv\/fanart\/[\w./-]+\.jpe?g$/;
  const small = url => url.replace('/fanart/', '/preview/');
  const medium = url => url.replace('/fanart/', '/bigpreview/');
  const mode = (() => {
    try { return loopback ? sessionStorage.getItem('horami.preview') : null; }
    catch { return null; }
  })();
  const preview = mode === 'draft';
  const attr = (id, detail) => {
    const entry = active.get(id);
    if (!entry || failed.has(entry.url)) return '';
    const url = detail ? entry.url : medium(entry.url);
    return 'data-cdn-id="'+id+'" src="'+url+'" '+(detail ? '' : 'width="1000" height="1426" ');
  };
  const api = window.HoramiPosters = {
    attr, released: id => !preview && active.has(id) && !failed.has(active.get(id).url)
  };

  function credit() {
    const el = document.createElement('small');
    el.style.cssText='display:block;max-width:92%;margin:1rem auto 2rem;text-align:center;font:12px/1.7 system-ui;color:#264c51';
    const link = document.createElement('a');
    link.href='https://fanart.tv/';link.textContent='Fanart.tv';
    link.style.color='inherit';link.rel='noopener noreferrer';link.target='_blank';
    function translate(){
      const english=document.documentElement.lang==='en';
      el.replaceChildren(english?'Credits · Poster source: ':'Credits · ポスター提供元　',link,
        english?'. All poster copyrights belong to their respective owners.':'　各ポスターの著作権はそれぞれの権利者に帰属します。');
      const ids = new Set([...document.querySelectorAll('img[data-cdn-id]')].map(img=>img.dataset.cdnId));
      const credits = [...ids].map(id=>active.get(id)).filter(item=>item?.credit);
      for(const item of credits){
        el.append(document.createElement('br'));
        const source = document.createElement('a');
        source.href = item.url;
        source.textContent = item.credit;
        source.rel = 'noreferrer';
        source.style.color = 'inherit';
        el.append(source);
      }
    }
    const footer=document.querySelector('footer');
    if(footer) footer.after(el); else document.body.append(el);
    translate();
    new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    return translate;
  }

  function fallback(img) {
    const item=active.get(img.dataset.cdnId);
    if (!item) return;
    const src=img.getAttribute('src');
    if (src===medium(item.url) && item.smallAvailable!==false) {
      img.src=small(item.url); return;
    }
    if (src!==item.url && src!==small(item.url) && src!==medium(item.url)) return;
    failed.add(item.url);
    delete img.dataset.cdnId;
    if(img.classList.contains('poster-image')){
      [img.width,img.height]=window.posterDimensions?.(item.id)||[1,1];
    }
    img.src=local(item.file);
  }
  function activate(img){
    if(img.dataset.cdnId) return;
    let path;
    try { path = new URL(img.src).pathname; } catch { return; }
    const item=byPath.get(path.slice(path.lastIndexOf('/')+1));
    if (!item || !path.endsWith('/'+item.file) || failed.has(item.url)) return;
    img.dataset.cdnId=item.id;
    img.referrerPolicy='no-referrer';
    img.loading='lazy';
    if(img.classList.contains('poster-image')){img.width=1000;img.height=1426;}
    img.src=img.closest('.jewel-poster-frame,.film-hero') ? item.url :
      img.closest('.rank,.weekly-film,.pick,.miniature') && item.smallAvailable!==false ? small(item.url) : medium(item.url);
  }
  async function init(){
    const translate=credit();
    if(mode==='original') return;
    const response=await fetch(local(preview?'__poster_preview.json':'data/poster-cdn.json'),
      {cache:'no-store',signal:AbortSignal.timeout(4000)});
    if(!response.ok) return;
    const data=await response.json();
    if(data.enabled!==true || !!data.preview!==preview) return;
    for (const [id,item] of Object.entries(data.posters||{})){
      if(!/^[\w-]+$/.test(id) || !item || item.enabled!==true ||
         !/^posters\/[\w-]+\.(jpg|webp|png|jpeg)$/.test(item.file) ||
         !asset.test(item.url) || item.url.includes('..')) continue;
      if(!preview) {
        const confirmed = item.status === 'approved' && item.verified === true &&
          typeof item.basis === 'string' && item.basis.trim();
        const inline = item.status === 'published-inline' &&
          data.usageBasis?.id === 'direct-cdn-inline' && item.basis === data.usageBasis.id;
        if (!confirmed && !inline) continue;
      }
      const entry={...item,id};
      active.set(id,entry);byPath.set(item.file.split('/')[1],entry);
    }
    if(!active.size) return;
    const style=document.createElement('style');
    style.textContent='body img[data-cdn-id]{object-fit:contain!important} #cards img.poster-image[data-cdn-id]{height:auto;aspect-ratio:auto 1000/1426}';
    document.head.append(style);
    document.addEventListener('error',event=>{
      if(event.target instanceof HTMLImageElement) fallback(event.target);
    },true);
    document.querySelectorAll('img').forEach(activate);
    translate();
    new MutationObserver(records=>{
      let changed=false;
      for(const rec of records){
        if(rec.type==='attributes'){
          const img=rec.target;
          if(!(img instanceof HTMLImageElement))continue;
          if(!img.src.startsWith('https://assets.fanart.tv/')) delete img.dataset.cdnId;
          activate(img);changed=true;
        } else {
          for(const node of rec.addedNodes){
            if(node.nodeType!==1)continue;
            if(node.matches('img')) {activate(node);changed=true;}
            for(const img of node.querySelectorAll('img')){activate(img);changed=true;}
          }
        }
      }
      if(changed)translate();
    }).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['src']});
  }
  api.ready=init().catch(()=>{ active.clear();byPath.clear(); });
})();
