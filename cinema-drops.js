(() => {
  const grid = document.getElementById('cards');
  const seen = new Set();
  const impressions = 'IntersectionObserver' in window && new IntersectionObserver(entries => {
    for (const {target,isIntersecting,intersectionRatio} of entries) {
      if (!isIntersecting || intersectionRatio < .35) continue;
      const key = target.dataset.feature;
      if (!seen.has(key)) window.track?.('drop_impression/'+key+'/'+lang);
      seen.add(key);
      impressions.unobserve(target);
    }
  }, {threshold:.35});
  const tag = key => movie => discovery[movie.id]?.tags?.includes(key);
  const theme = (id,section,ja,en) => ({id,section,ja,en,match:tag(id),query:'theme='+id});
  const month = new Date().getMonth()+1;
  const winter = month===12 || month<=2;
  const seasonal = month===10 ? ['supernatural','ハロウィンの怪談','Ghosts for Halloween'] :
    winter ? ['heartwarming','冬の夜に、心温まる一本','Warm stories for winter nights'] :
    month>=6 && month<=8 ? ['survival','夏の夜のサバイバル','Summer survival nights'] :
    ['drama','季節の変わり目に観るドラマ','Drama for a changing season'];
  const choices = [
    {id:'intense',section:'THE HORROR EDIT',ja:'本気で怖い映画',en:'For a serious scare',match:m=>m.scare>=4,query:'scare=high'},
    theme('psychological','MIND GAMES','心がざわつく心理スリラー','Inside the psychological thriller'),
    theme('trapped','SURVIVAL EDIT','逃げ場のない映画','When there is no way out'),
    {id:'rated',section:'HIDDEN GEMS',ja:'編集部セレクト · おすすめ度4.5以上',en:'Editor’s shelf · rated 4.5 or higher',match:m=>m.rating>=4.5,query:'rating=4.5'},
    {...theme(seasonal[0],'SEASONAL EDIT',seasonal[1],seasonal[2]),id:'seasonal'},
    theme('romance','MOOD EDIT','恋愛映画に浸る夜','A night for romance'),
    {id:'coming',section:'COMING SOON',ja:'新作映画をチェック',en:'On the release calendar',page:'coming-soon.html',image:'assets/news-crystal-world.png'},
    {id:'latest',section:'LATEST DROPS',ja:'新着レビューを読む',en:'Fresh from the journal',match:m=>Boolean(m.postedAt),query:'sort=date'},
    theme('possession','THE HORROR EDIT','悪魔と悪魔祓い','Demons and exorcisms'),
    theme('mystery','MIND GAMES','謎が深まるミステリー','Mysteries to unravel'),
    theme('survival','SURVIVAL EDIT','極限状態を生き抜く','Against the odds'),
    {id:'weekly',section:'LATEST DROPS',ja:'今週の映画特集',en:'This week’s feature',page:'features.html',image:'assets/haunted-home-weekly.webp'},
    {id:'gentle',section:'THE HORROR EDIT',ja:'ホラー初心者の最初の一本',en:'A gentler first scare',match:m=>m.scare!=null && m.scare<=2,query:'scare=low'}
  ];
  // Rotate across visits. Keep the order fixed across re-renders and history traversal.
  let start = history.state?.cinemaStart;
  if (!Number.isInteger(start)) {
    start = Math.floor(Date.now()/86400000);
    try { start=Number(sessionStorage.getItem('horami.dropRotation')??start)+1;sessionStorage.setItem('horami.dropRotation',start); } catch {}
    history.replaceState({...history.state,cinemaStart:start},'');
  }
  const order = choices.map((_,i)=>choices[(i+start)%choices.length]);
  let active = false;
  function measure() {
    if (!active) return;
    const nodes = [...grid.children];
    const sizes = nodes.map(node=>Math.ceil((node.getBoundingClientRect().height+12)/4));
    nodes.forEach((node,i)=>node.style.gridRowEnd='span '+sizes[i]);
  }
  const resize = 'ResizeObserver' in window && new ResizeObserver(measure);
  window.decorateCinema = (visible,browse) => {
    active=false;
    resize?.disconnect();
    if(impressions) impressions.disconnect();
    grid.classList.remove('cascade');
    if (!browse || !visible.length) return;
    const cards=[...grid.children];
    const available=order.flatMap(item=>{
      const match=item.match && movies.find(item.match);
      return item.image || match ? [{...item,image:item.image||safeUrl(match.posterUrl)}] : [];
    });
    available.forEach((item,i)=>{
      const anchor=cards[i*8+1];
      if(!anchor)return;
      const link=document.createElement('a');
      link.className='cinema-drop';
      link.dataset.feature=item.id;
      link.dataset.track='drop_click/'+item.id+'/'+lang;
      link.href=item.page ? item.page+'?lang='+lang : 'index.html?lang='+lang+'&'+item.query+'#collection';
      link.innerHTML='<img loading="lazy" alt="" src="'+esc(item.image)+'"><span class="drop-copy"><small>'+esc(item.section)+'</small><strong>'+esc(t(item.ja,item.en))+'</strong><i aria-hidden="true">↗︎</i></span>';
      anchor.before(link);
      if(impressions) impressions.observe(link);
    });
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
