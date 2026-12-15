'use strict';
function adaptNews(item){
 const n={...item};
 n.imageType ||= n.imageUrl?'legacy':'editorial';
 n.format ||= n.category==='series'?'series':'film';
 n.genre ||= n.category==='horror'?'horror':'general';
 n.releaseType ||= 'cinema';
 if(n.imageUrl&&!n.releases){n.imageSource ||= n.sourceUrl;n.imageBasis ||= 'Legacy image • verify before republishing'}
 if(!n.releases?.length){
  const region=/日本|Japan/i.test(n.releaseJa+' '+n.releaseEn)?'JP':/\bUS(A)?\b|米国/i.test(n.releaseEn+' '+n.releaseJa)?'US':'ZZ';
  n.releases=[{region,type:n.releaseType,date:n.releaseDate||null,precision:n.releaseDate?'day':'unknown',status:'announced',sourceUrl:n.sourceUrl,checkedAt:n.updatedAt}];
 }
 return n;
}
