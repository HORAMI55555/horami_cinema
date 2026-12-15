(() => {
  const grid = document.getElementById('cards');
  const seen = new Set();
  const impressions = 'IntersectionObserver' in window && new IntersectionObserver(entries => {
    for (const {target,isIntersecting,intersectionRatio} of entries) {
      if (!isIntersecting || intersectionRatio < .35) continue;
      if (!target.isConnected) continue;
      const key = target.dataset.impression;
      if (!seen.has(key)) window.track?.(key);
      seen.add(key);
      impressions.unobserve(target);
    }
  }, {threshold:.35});
  // Rotate across visits. Keep the order fixed across re-renders and history traversal.
  let start = history.state?.cinemaStart;
  if (!Number.isInteger(start)) {
    start = Math.floor(Date.now()/86400000);
    try { start=Number(sessionStorage.getItem('horami.dropRotation')??start)+1;sessionStorage.setItem('horami.dropRotation',start); } catch {}
    history.replaceState({...history.state,cinemaStart:start},'');
  }
  let order;
  let active = false;
  function measure() {
    if (!active) return;
    const nodes = [...grid.children];
    const sizes = nodes.map(node=>Math.ceil((node.getBoundingClientRect().height+12)/4));
    const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    const heights = Array(columns).fill(1);
    nodes.forEach((node,i)=>{
      const row = Math.min(...heights);
      const column = heights.indexOf(row);
      const position = row+' / '+(column+1)+' / span '+sizes[i]+' / span 1';
      if(node.style.gridArea!==position) node.style.gridArea=position;
      heights[column]+=sizes[i];
    });
  }
  let frame = 0;
  function scheduleMeasure() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      measure();
    });
  }
  const resize = 'ResizeObserver' in window ? new ResizeObserver(scheduleMeasure) : null;
  window.addEventListener('resize',scheduleMeasure);
  document.fonts?.addEventListener('loadingdone',scheduleMeasure);
  grid.addEventListener('load',scheduleMeasure,true);
  function insertGachaCard(anchor) {
    if (!anchor) return;
    const link = document.createElement('a');
    link.className = 'cinema-drop gacha-discovery';
    link.href = 'gacha.html?lang=' + lang;
    link.dataset.track = 'gacha_card_click/' + lang;
    link.dataset.impression = 'gacha_card_impression/' + lang;
    link.innerHTML = '<img src="assets/cinema-gacha-card.webp" width="768" height="512" loading="lazy" alt="">' +
      '<span class="drop-copy"><small>' + t('シネマガチャ','CINEMA DRAW') + '</small><strong>' +
      t('運命の一本と、出会う瞬間。','A little chance. A cinematic destiny.') +
      '</strong><span class="drop-arrow" aria-hidden="true">→</span></span>';
    anchor.after(link);
    if (impressions) impressions.observe(link);
  }
  function insertDrops(){
    const cards=[...grid.children];
    insertGachaCard(cards[4]);
    if(!catalogConfig) return;
    const available = order ||= DropCatalog.order(catalogThemes,start,catalogConfig);
    available.forEach((item,i)=>{
      const anchor=cards[i*8+1];
      if(!anchor)return;
      const link=document.createElement('a');
      link.className='cinema-drop';
      link.dataset.feature=item.id;
      link.dataset.impression='drop_impression/'+item.id+'/'+lang;
      link.dataset.track='drop_click/'+item.id+'/'+lang;
      link.href=DropCatalog.url(item,lang);
      link.innerHTML='<img loading="'+(i ? 'lazy' : 'eager')+'" src="'+esc(item.image)+'" width="'+item.imageWidth+'" height="'+item.imageHeight+'" alt=""><span class="drop-copy"><small>'+esc(item.label)+'</small><strong>'+esc(t(item.titleJa,item.titleEn))+'</strong><span class="drop-arrow" aria-hidden="true">→</span></span>';
      anchor.before(link);
      if(impressions) impressions.observe(link);
    });
  }
  window.decorateCinema = (visible,browse) => {
    resize?.disconnect();
    if(impressions) impressions.disconnect();
    if(browse && visible.length) insertDrops();
    if(resize) {
      active=true;grid.classList.add('cascade');measure();
      for(const node of grid.children) resize.observe(node);
    }
  };
})();

const relatedEditions = [
  [
    "after-horror",
    "怖い映画のあとに、ひと息",
    "A breather after the scares",
    [
      "ig-18279545686010546",
      "ig-17931361091116476",
      "ig-17888646405563068"
    ]
  ],
  [
    "haunted-homes",
    "家の中に、誰かいる。",
    "Someone else is home",
    [
      "ig-17873743862606496",
      "ig-18370153597224869",
      "ig-18079421159225767"
    ]
  ],
  [
    "trapped-films",
    "逃げ場のない映画６選",
    "Six films with no way out",
    [
      "oxygen-2021",
      "fall-2022",
      "open-water-2003",
      "ig-17962666342693837",
      "ig-17956530799745988",
      "ig-17966912902657243"
    ]
  ],
  [
    "nursery-nightmares",
    "子ども部屋から始まる悪夢",
    "Nightmares in the nursery",
    [
      "ig-17912422550467111",
      "ig-17932171453989829",
      "ig-17924596022023891"
    ]
  ]
];
window.relatedEdition = id => relatedEditions.filter(([, , ,ids])=>ids.includes(id)).map(([slug,ja,en])=>
  '<p><a href="'+slug+t('','-en')+'.html">'+t('関連特集 · ','Related feature · ')+esc(t(ja,en))+' ↗</a></p>').join('');
if (typeof movies !== 'undefined' && movies.length) renderCards();
