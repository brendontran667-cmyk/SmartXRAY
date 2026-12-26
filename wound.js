// The place of an injury in a clinical scenario: a ring that follows the model.
import {pointNear,follow} from './labels.js'
import {settings} from './layers.js'
let wound=null,rings=[],since=0,told=true
// {spot:[structure, x, y, z], own, side, placed} in atlas mm of the left side, or null. own: the place in the
// coordinates of the bone itself. placed(points) is called once, with the first places on the screen.
// sight(shown) tells when the place of one chosen side has been out of view for a while, and when it is back.
export function setWound(next){
 wound=next;since=0;told=true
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
  // What lies in the middle of the body has no side of its own, only the place in it has.
  r.at??=pointNear(name,r.side,x,y,z)||(wound.side?pointNear(name,'own',r.side==='r'?-x:x,y,z):null)
  // The bones of a finger are the same for both hands, so the hand drawn last must be the chosen one.
  const p=root&&r.at&&!(own&&wound.side&&settings.hands.length&&settings.hands.at(-1)!==wound.side)&&follow(r.at,cam,rear)
  r.el.hidden=!p
  if(p)seen.push(p)
  if(p)r.el.style.transform=`translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`
 }
 if(wound.sight&&wound.side){
  const now=performance.now(),other=settings.hands.length>0&&!settings.hands.includes(wound.side)
  if(!root||seen.length||settings.hands.includes(wound.side))since=now
  const fine=!other&&(now-since<1500||!since)
  if(!since)since=now
  if(fine!==told)wound.sight(told=fine)
 }
 if(placed&&seen.length){wound.placed=null;placed(seen)}
}
