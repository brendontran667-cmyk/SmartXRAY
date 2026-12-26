// The place of an injury in a clinical scenario: a ring that follows the model.
import {pointNear,follow} from './labels.js'
let wound=null,rings=[]
// {spot:[structure, x, y, z], side} in atlas mm of the left side, or null.
export function setWound(next){
 wound=next
 for(const r of rings)r.el.remove()
 rings=[]
}
// Called for every drawn picture by annotate in labels.js. seen: opacity of the model.
export function drawWound(cam,rear,root){
 if(!wound)return
 const [name,x,y,z]=wound.spot
 if(!rings.length)for(const side of wound.side?[wound.side]:['l','r']){
  const el=document.createElement('div');el.className='wound';el.hidden=true
  document.body.append(el);rings.push({el,side,at:null})
 }
 for(const r of rings){
  r.at??=pointNear(name,r.side,x,y,z)
  const p=root&&r.at&&follow(r.at,cam,rear)
  r.el.hidden=!p
  if(p)r.el.style.transform=`translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`
 }
}
