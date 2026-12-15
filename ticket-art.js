// Only explicitly export-cleared art may be drawn. Probe in isolation before use.
async function clearedArt(src){
 if(!src)return null;
 const image=new Image();image.crossOrigin='anonymous';image.referrerPolicy='no-referrer';
 try{
  image.src=src;
  await Promise.race([image.decode(),new Promise((_,reject)=>setTimeout(reject,3500))]);
  const test=document.createElement('canvas').getContext('2d');
  test.drawImage(image,0,0,1,1);test.getImageData(0,0,1,1);
  return image;
 }catch{return null}
}
async function renderPass(o,story,en){
 const canvas=document.createElement('canvas');
 canvas.width=story?1080:1800;canvas.height=story?1920:830;
 const c=canvas.getContext('2d');
 const ink='#173e4a',lilac=o.type==='DESTINY PASS',a=lilac?'#d6c9f4':'#97e4e0';
 const grad=(x,y,w,h,...colors)=>{const g=c.createLinearGradient(x,y,x+w,y+h);colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));return g};
 function text(str,x,y,size,max,style='',font='Georgia',color=ink){
  c.fillStyle=color;c.font=style+' '+size+'px '+font+',serif';c.textAlign='center';
  while(c.measureText(str).width>max&&size>11)c.font=style+' '+(--size)+'px '+font+',serif';
  c.fillText(str,x,y);
 }
 function shine(x,y,r){
  c.save();c.translate(x,y);c.fillStyle='white';c.shadowColor='#23bfc8';c.shadowBlur=10;
  c.beginPath();c.moveTo(0,-r);for(let i=0;i<4;i++){c.quadraticCurveTo(0,0,r,0);c.rotate(Math.PI/2)}c.fill();c.restore();
 }
 function img(src){
  const v=new Image();v.src='assets/'+src;return v.decode().then(()=>v).catch(()=>null);
 }
 const [paper,logo,ghost,art]=await Promise.all(['crystal-ribbons.png','horami-pearl-wordmark.png','horami-brand-ghost.svg'].map(img).concat(clearedArt(o.art?.print)));
 function mark(y,w){
  if(logo)c.drawImage(logo,540-w/2,y,w,w*logo.height/logo.width);
  else text('HORAMI',540,y+70,76,810);
 }
 if(story){
  c.fillStyle=grad(0,0,1080,1920,'#94dddd','#f3fafc','#bbaede');c.fillRect(0,0,1080,1920);
  if(paper){const k=Math.max(1080/paper.width,1920/paper.height);c.drawImage(paper,(1080-paper.width*k)/2,0,paper.width*k,paper.height*k)}
  c.fillStyle='#efffff44';c.fillRect(0,0,1080,1920);
  for(let i=0;i<35;i++)shine(38+(i*727)%1000,60+(i*393)%1800,5+i%17);
  mark(190,600);text('C  I  N  E  M  A',540,386,29,600);
  text(o.type,540,575,56,930);text(o.sign,540,652,42,990,'italic');
  text(o.title,540,1370,62,961);text('Collect the stories that stay with you.',540,1475,40,970,'italic');
  text('horami55555.github.io/horami_cinema/',540,1660,30,910,'','Arial');
  c.translate(54,771);c.scale(.54,.54);
 }
 c.save();c.translate(28,34);

 c.fillStyle=grad(0,0,1744,540,a,'#fff','#f9fcf9',a,'#f6f7ff','#e7dafa','#e1fffc');
 c.save();c.beginPath();c.rect(-50,-50,1890,890);for(const x of [0,1744]){c.moveTo(x+50,380);c.arc(x,380,50,0,Math.PI*2)}c.clip('evenodd');
 c.shadowColor='#12445444';c.shadowBlur=28;c.shadowOffsetY=13;c.beginPath();c.roundRect(0,0,1744,760,44);c.fill();c.restore();
 c.save();c.beginPath();c.roundRect(0,0,1430,760,[44,0,0,44]);c.moveTo(50,380);c.arc(0,380,50,0,Math.PI*2);c.clip('evenodd');
 if(art){
  const scale=Math.max(1430/art.width,760/art.height);
  c.drawImage(art,(1430-art.width*scale)/2,(760-art.height*scale)*(o.art.position??35)/100,art.width*scale,art.height*scale);
 }else{
  const hue=Number.parseInt(o.serial.slice(-4),16)%360;
  const sky=grad(0,0,1430,700,'#081621','#173445','hsl('+hue+' 42% 32%)','#0d1b34');
  c.fillStyle=sky;c.fillRect(0,0,1430,760);
  for(let j=0;j<36;j++){c.beginPath();c.ellipse(1100,380,175,286,j*Math.PI/36,0,Math.PI*2);c.strokeStyle='#ebffff42';c.lineWidth=1.5;c.stroke()}
  text('HC',1100,430,148,360,'italic','Georgia','#fff');shine(965,255,65);shine(1266,470,43);
  for(let j=0;j<32;j++)shine(50+j*347%1350,50+j*733%650,3+j%11);
 }
 c.fillStyle=grad(0,0,1430,0,'#021328d9','#05142985','#07132414');c.fillRect(0,0,1430,760);c.restore();
 c.strokeStyle='#c7f7fa';c.lineWidth=2;c.beginPath();c.roundRect(63,34,1618,692,25);c.stroke();
 c.setLineDash([9,11]);c.beginPath();c.moveTo(1430,0);c.lineTo(1430,760);c.stroke();c.setLineDash([]);
 c.save();c.shadowColor='#000';c.shadowBlur=9;
 if(ghost)c.drawImage(ghost,103,75,57,62);
 text('H O R A M I   C I N E M A',453,118,37,550,'','Georgia','#fff');
 text(o.serial,1195,117,27,350,'','monospace','#fff');
 const left=(v,y,size,max,font='Georgia',color='#fff')=>{
  c.textAlign='left';c.fillStyle=color;c.font=size+'px '+font+',serif';
  while(c.measureText(v).width>max&&size>15)c.font=(--size)+'px '+font+',serif';
  c.fillText(v,110,y);
 };
 left(o.kicker,239,32,760,'Arial','#b9fff7');left(o.title,357,82,882);
 left(String(o.line),431,34,867);left(o.sign,508,36,740,'Georgia','#e3ffff');
 if(o.type==='TONIGHT’S TICKET')left('CRYSTAL ATELIER    /    ADMIT ONE',579,23,710);
 left('ISSUED    '+o.date,663,26,500,'monospace');
 text(en?'Souvenir only · No admission or monetary value':'記念用・入場、予約、割引には利用できません',948,664,25,810,'','sans-serif','#fff');
 c.restore();
 c.save();c.translate(1530,380);c.rotate(-Math.PI/2);text(o.type,0,0,44,646);c.restore();
 for(let i=0;i<79;i++){c.fillStyle=ink;c.fillRect(1580,100+7*i,60,1+(i*17)%5)}
 if(o.watched){c.translate(1180,532);c.rotate(-.09);c.fillStyle='#fff7ebee';c.fillRect(-141,-32,282,64);c.strokeStyle='#94424f';c.lineWidth=4;c.strokeRect(-141,-32,282,64);text('WATCHED',0,14,40,242,'bold','Georgia','#94424f')}
 c.restore();
 return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error()),'image/png'));
}
