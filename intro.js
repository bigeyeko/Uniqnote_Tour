const byId=id=>document.getElementById(id);
const intro=byId('uqIntro'), atlas=byId('uqAtlas'), retry=intro.querySelector('button'), msg=intro.querySelector('p');
const quiet=matchMedia('(prefers-reduced-motion:reduce)');
const sleep=ms=>new Promise(ok=>setTimeout(ok,ms));
const frame=()=>new Promise(ok=>requestAnimationFrame(ok));
let start=performance.now(), ink=0;
function fill(fraction){
  if(fraction<=ink)return;
  ink=fraction;
  intro.style.setProperty('--ink',((1-ink)*88).toFixed(2)+'%');
}
function align(){
  const w=innerWidth,h=innerHeight,portrait=w/h<.87;
  const H=portrait?Math.max(Math.min(w*1.53,h*.78),h*.70):h;
  const W=portrait?H*1.52:Math.max(w,H*1.44);
  const b=byId('tourBoard')?.getBoundingClientRect();
  const [x,y,width,height]=b?.width?[b.x,b.y,b.width,b.height]:
    [Math.round((w-W)/2+(portrait?W*(.5-757/1672):0)),Math.round(portrait?h*.44-H/2+Math.max(0,(H-h*.76)/2):0),W,H];
  Object.assign(atlas.style,{left:x+'px',top:y+'px',width:width+'px',height:height+'px'});
}
align();
addEventListener('resize',align);
const showChart=()=>intro.classList.add('chart');
if(atlas.complete)showChart();else atlas.addEventListener('load',showChart,{once:true});
const introKeys=e=>{if(!retry.hidden)return;e.stopImmediatePropagation();if(e.key==='Tab')e.preventDefault()};
document.addEventListener('keydown',introKeys,true);
requestAnimationFrame(()=>fill(.17));
async function arrive(){
  const tour=byId('journey'),board=byId('tourBoard');
  if(!tour||!board||!byId('playButton'))throw Error('Map failed to start');
  tour.inert=true;
  align();
  const artwork=new Image();
  const url=getComputedStyle(board).getPropertyValue('--world-art').trim().match(/^url\(["']?([^"']+)["']?\)$/);
  if(url)artwork.src=url[1];
  const images=[artwork,...board.querySelectorAll('.tour-geography img,.figureArt img')];
  const decoded=Promise.allSettled(images.filter(i=>i.src).map(i=>i.decode()));
  await Promise.all([Promise.race([decoded,sleep(2300)]),sleep(quiet.matches?0:Math.max(0,600-(performance.now()-start)))]);
  await frame();await frame();
  align();fill(1);
  if(!quiet.matches)await sleep(130);
  tour.classList.add('uqArriving');
  intro.classList.add('leaving');
  removeEventListener('resize',align);
  await new Promise(done=>{
    intro.addEventListener('animationend',e=>{if(e.target===intro&&e.animationName==='uqDissolve')done()});
    setTimeout(done,quiet.matches?195:1570);
  });
  tour.classList.remove('uqArriving');tour.inert=false;
  document.removeEventListener('keydown',introKeys,true);
  intro.remove();byId('uqIntroStyle')?.remove();byId('uqIntroCode')?.remove();
  document.dispatchEvent(new Event('uq-intro-done'));
}
document.addEventListener('DOMContentLoaded',async()=>{
  await frame();fill(.83);
  try{await arrive()}catch(e){
    intro.classList.add('error');msg.removeAttribute('aria-label');
    msg.textContent='지도를 불러오지 못했어요.';
    retry.hidden=false;retry.onclick=()=>location.reload();
  }
},{once:true});
