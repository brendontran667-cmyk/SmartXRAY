import assert from 'node:assert/strict'
import {readFoot,plausible,footPoints,onlyHanging} from './foot.js'
// A foot from above on a floor: a leg from below, widening towards the toes.
const N=96,ankle={x:48,y:80},SHIN=48
function patch({foot=[150,105,90],floor=[140,138,128],shade=0,turn=0,long=54,shape=true}={}){
 const data=new Uint8ClampedArray(4*N*N)
 let seed=1
 const noise=()=>((seed=seed*16807%2147483647)/2147483647-.5)*8
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const dx=x+.5-ankle.x,dy=ankle.y-y-.5,along=dy*Math.cos(turn)+dx*Math.sin(turn),across=dx*Math.cos(turn)-dy*Math.sin(turn),t=along/long
  const half=t<0?9:t<.7?8+7*t/.7:t<1?15*Math.sqrt(1-((t-.7)/.3)**2):0
  const on=shape&&(t<0?Math.abs(dx)<9:Math.abs(across)<half),c=on?foot:floor,k=on?1:1-shade*Math.exp(-(((x-70)/14)**2)-((y-70)/20)**2)
  for(let i=0;i<3;i++)data[4*(y*N+x)+i]=c[i]*k+noise()
  data[4*(y*N+x)+3]=255
 }
 return data
}
for(const turn of [-.35,0,.3]){
 const found=readFoot(patch({turn}),ankle,SHIN,null)
 assert(plausible(found),'a foot on the floor is found')
 assert(Math.abs(found.long-54)<4&&Math.abs(found.broad-30)<4,'with its size')
 assert(Math.abs(Math.atan2(found.f.x,-found.f.y)-turn)<.08,'and its direction')
}
assert(plausible(readFoot(patch({shade:.35}),ankle,SHIN,null)),'a shadow is not part of the foot')
assert(plausible(readFoot(patch({foot:[60,62,66]}),ankle,SHIN,null,null,30)),'a dark sock counts as a foot')
assert(!plausible(readFoot(patch({shape:false}),ankle,SHIN,null)),'an empty floor shows no foot')
assert(!plausible(readFoot(patch({foot:[142,137,127]}),ankle,SHIN,null)),'a foot in the colour of the floor stays hidden')
{
 // Toes up in the picture: the big toe of the left foot is on the right, of the right foot on the left.
 const foot={f:{x:0,y:-1},long:186,broad:100},l=footPoints({x:0,y:0},foot,false),r=footPoints({x:0,y:0},foot,true)
 assert(l.big.x>l.small.x&&r.big.x<r.small.x&&Math.abs(l.big.x+r.big.x)<1e-9)
 assert(l.big.y<l.small.y&&l.small.y<0&&Math.abs(l.unit-1)<1e-9)
 assert(Math.abs(Math.hypot(l.big.x,l.big.y)-184)<4)
 // Shorter than broad: the toes are further from the camera than the ankle.
 const steep=footPoints({x:0,y:0},{...foot,long:140},false)
 assert(steep.big.z>40&&steep.big.y>l.big.y)
}
{
 const at=(x,y)=>({x,y,z:0,visibility:.8}),legs=(knee,foot)=>{const lm=Array.from({length:33},()=>at(.5,.5));for(const s of [0,1]){lm[25+s]=at(.4+.2*s,knee);lm[27+s]=at(.4+.2*s,foot)}return lm}
 const up=legs(.5,.8),down=legs(.8,.4)
 assert(onlyHanging(up,1.3)&&up[31].visibility===.8,'a standing leg keeps its foot')
 assert(!onlyHanging(down,1.3)&&down[31].visibility===0&&down[27].visibility===0,'a leg upside down loses it')
}
console.log('foot reading ok')
