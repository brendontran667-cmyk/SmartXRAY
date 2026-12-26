// The place of an injury in a clinical scenario: a ring that follows the model.
import {pointNear,follow} from './labels.js'
let wound=null,rings=[]
// {spot:[structure, x, y, z], own, side, placed} in atlas mm of the left side, or null. own: the place in the
// coordinates of the bone itself. placed(points) is called once, with the first places on the screen.
export function setWound(next){
 wound=next
 for(const r of rings)r.el.remove()
 rings=[]
}
// Called for every drawn picture by annotate in labels.js. seen: opacity of the model.
export function drawWound(cam,rear,root){
 if(!wound)return
 const {own,placed}=wound,[name,...atlas]=wound.spot,[x,y,z]=own||atlas,seen=[]
 if(!rings.length)for(const side of own?['own']:wound.side?[wound.side]:['l','r']){
  const el=document.createElement('div');el.className='wound';el.hidden=true
  document.body.append(el);rings.push({el,side,at:null})
 }
 for(const r of rings){
  r.at??=pointNear(name,r.side,x,y,z)
  const p=root&&r.at&&follow(r.at,cam,rear)
  r.el.hidden=!p
  if(p)seen.push(p)
  if(p)r.el.style.transform=`translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`
 }
 if(placed&&seen.length){wound.placed=null;placed(seen)}
}
