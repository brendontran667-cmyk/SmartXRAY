// The X-ray lens as the user meets it: the ring on the screen, moving and resizing it, holding it to a place on
// the body, the depth and the name of what lies in its middle. How it cuts the picture: lens.js.
import {lens,steps,setCircle,opening} from './lens.js'
import {place,probe,grip} from './labels.js'
import {cover} from './snapshot.js'
import {free,showStrip,hideStrip} from './toolbar.js'
import {settings} from './layers.js'
const $=s=>document.querySelector(s)
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
const rear=()=>document.body.classList.contains('rear')
// size: radius chosen by the user. grown: how much larger the body has become since the lens was pinned.
let size=120,grown=1,held=null,fresh=true,named=true,found=null
// goal: where the lens belongs. shift: what is left of a jump, so that it glides there.
const goal={x:0,y:0},shift={x:0,y:0}
let aim=null,before=0,turned=0,look=()=>{},say=()=>{},parts=null
function jump(x,y){
 shift.x=lens.x-x;shift.y=lens.y-y
 goal.x=x;goal.y=y
}
function move(x,y){goal.x=clamp(x,0,innerWidth);goal.y=clamp(y,0,innerHeight)}
function resize(k){size=clamp(size*k,45/grown,.62*Math.min(innerWidth,innerHeight)/grown)}
function setDepth(v){lens.depth=clamp(v,0,steps.length-1);showDepth()}
function showDepth(){
 const at=Math.round(aim??lens.depth)
 parts.depth.value=lens.depth;parts.depth.setAttribute('aria-valuetext',steps[at])
 parts.steps.forEach((b,i)=>b.setAttribute('aria-pressed',i===at))
}
function release(){
 if(held){size*=grown;grown=1;held=null}
 parts?.pin.setAttribute('aria-pressed',false)
}
function pin(){
 release()
 const at=grip(lens.x,lens.y,.8*lens.radius)
 if(!at)return false
 held=at;parts.pin.setAttribute('aria-pressed',true)
 return true
}
function setName(t){
 found=t
 const text=lens.on&&named&&t?t.name:''
 if(parts.name.textContent!==text)parts.name.textContent=text
}
export function closeLens(){
 if(!lens.on)return
 release();lens.on=lens.seen=false;setCircle(0,0,1);setName(null)
 document.body.classList.remove('lens');$('#lensToggle').setAttribute('aria-pressed',false)
 hideStrip();look()
}
function openLens(){
 lens.on=true;aim=1;lens.depth=0
 freshLens()
 lens.x=goal.x=innerWidth/2;lens.y=goal.y=innerHeight/2;shift.x=shift.y=0
 document.body.classList.add('lens');$('#lensToggle').setAttribute('aria-pressed',true)
 showStrip(parts.strip);showDepth();look()
 say(matchMedia('(hover:hover)').matches?'Rê chuột để di chuyển kính, lăn chuột để đổi cỡ':'Kéo để di chuyển kính, chụm hai ngón để đổi cỡ',5000)
}
// Another region or camera: the place on the body is gone, the lens starts in the middle of the new region.
export function freshLens(){
 release();fresh=true;lens.seen=false;setName(null)
 size=clamp(.27*Math.min(innerWidth,innerHeight),80,165)
}
// Before every picture. anchor holds the place and size of the body, seen tells whether there is one.
export function placeLens(r,cam,anchor,seen){
 if(!lens.on)return
 const now=performance.now(),dt=Math.min(200,now-before),back=rear();before=now
 const e=anchor.matrixWorld.elements,unit=Math.hypot(e[4],e[5],e[6])||1,side=anchor.userData.handWarp?.side
 if(fresh&&seen&&cover.middle){fresh=false;size=clamp(cover.middle.reach,70,size);jump(back?cam.right-cover.middle.x:cover.middle.x,cover.middle.y)}
 // With two hands in the picture each is drawn on its own. The lens goes with the one it was pinned to.
 if(held){
  held.side??=side||'';held.unit??=unit
  if(seen&&(side||'')===held.side&&drawn(held.mesh)){
   held.mesh.updateWorldMatrix(true,false)
   const p=place(held.mesh,held.point,held.vertex),k=unit/held.unit,x=p.x+held.dx*k
   goal.x=back?cam.right-x:x;goal.y=cam.top-p.y+held.dy*k
   grown+=(clamp(k,.4,2.5)-grown)*(1-Math.exp(-dt/200))
  }
 }
 const fade=Math.exp(-dt/80)
 shift.x*=fade;shift.y*=fade
 lens.x=goal.x+shift.x;lens.y=goal.y+shift.y;lens.radius=size*grown;lens.seen=seen
 if(aim!==null){
  const d=aim-lens.depth,most=Math.min(.5,(now-turned)/320)
  setDepth(Math.abs(d)<=most?aim:lens.depth+Math.sign(d)*most)
  if(lens.depth===aim)aim=null
 }
 turned=now
 setCircle(back?cam.right-lens.x:lens.x,cam.top-lens.y,r.getPixelRatio())
 const {ring,disc,name}=parts,at=`translate(${lens.x.toFixed(1)}px,${lens.y.toFixed(1)}px)`
 ring.style.transform=disc.style.transform=at
 ring.style.setProperty('--r',lens.radius.toFixed(1)+'px');disc.style.setProperty('--r',opening().toFixed(1)+'px')
 disc.style.opacity=seen?1:0
 // Below the ring, or above it at the lower edge of the screen, and never beyond the sides.
 const low=lens.y+lens.radius+38>innerHeight-free.bottom,half=name.offsetWidth/2+6
 name.style.transform=`translate(calc(-50% + ${(clamp(lens.x,half,Math.max(half,innerWidth-half))-lens.x).toFixed(1)}px),${(low?-lens.radius-32:lens.radius+8).toFixed(1)}px)`
}
function drawn(m){for(;m;m=m.parent)if(!m.visible)return false;return true}
// After every picture: from time to time, what is in the middle?
let asking=false,asked=0,pause=300,shownAt=0,gap=33
export function readLens(root){
 if(!lens.on)return
 if(!root||lens.depth<.5){if(found)setName(null);return}
 const now=performance.now()
 gap+=(Math.min(500,now-shownAt)-gap)*.1;shownAt=now
 if(asking||!named||now-asked<pause)return
 asked=now;asking=true
 const answer=probe(lens.x,lens.y,lens.depth<2.5)
 // Looks less often on a slow device instead of holding up the picture.
 pause=clamp(Math.max(25*(performance.now()-now),8*gap),300,1500)
 answer.then(t=>{if(lens.on)setName(t)}).catch(e=>console.warn(e)).finally(()=>{asking=false})
}
// A tap at a place of the screen. Returns true or a structure when it was meant for the lens.
export function tapLens(x,y){
 if(!lens.on)return null
 const b=parts.name.textContent&&parts.name.getBoundingClientRect()
 if(b&&found&&x>b.left-6&&x<b.right+6&&y>b.top-6&&y<b.bottom+6)return found
 const far=Math.hypot(x-lens.x,y-lens.y)
 // In the middle the card must be about the same structure as the name.
 if(far<12&&found&&named)return found
 if(held||far<lens.radius)return null
 jump(x,y);fresh=false
 return true
}
function gestures(canvas){
 const points=new Map(),spot=e=>{const b=canvas.getBoundingClientRect();return {x:e.clientX-b.left,y:e.clientY-b.top}}
 let moving=false,start=null,rest=null,last=null,stood=0,wide=0
 canvas.addEventListener('pointerdown',e=>{
  if(!lens.on)return
  points.set(e.pointerId,spot(e))
  if(points.size===1){start=spot(e);moving=false}
 })
 canvas.addEventListener('pointermove',e=>{
  if(!lens.on)return
  const p=spot(e),old=points.get(e.pointerId)
  if(!old){
   if(e.pointerType!=='mouse'||held||e.buttons)return
   // Where the mouse stood still for a moment. The lens goes back there when the mouse leaves for a button.
   const now=e.timeStamp
   if(!last||now-stood>350){rest=last||rest;last=p;stood=now}
   else if(Math.hypot(p.x-last.x,p.y-last.y)>14){last=p;stood=now}
   fresh=false
   if(Math.hypot(p.x-goal.x,p.y-goal.y)>120)jump(p.x,p.y)
   else move(p.x,p.y)
   return
  }
  const gap=()=>{const [a,b]=points.values();return Math.max(20,Math.hypot(a.x-b.x,a.y-b.y))},n=points.size,was=n===2?gap():0
  points.set(e.pointerId,p)
  if(n===2)resize(gap()/was)
  // A tap may tremble a little.
  if(!moving&&n===1&&Math.hypot(p.x-start.x,p.y-start.y)<7)return
  moving=true;fresh=false
  if(held){wide=held.unit;release()}
  move(goal.x+(p.x-old.x)/n,goal.y+(p.y-old.y)/n)
 })
 const up=e=>{
  if(!points.delete(e.pointerId)||points.size)return
  if(moving){rest={x:goal.x,y:goal.y};last=null}
  // A pinned lens that was dragged holds on to the new place.
  if(wide){wide=0;if(lens.on&&!pin())say('Đã bỏ ghim vì dưới kính không có mô hình')}
 }
 for(const k of ['pointerup','pointercancel'])addEventListener(k,up)
 canvas.addEventListener('pointerleave',e=>{
  if(!lens.on||e.pointerType!=='mouse'||held||points.size)return
  if(last&&e.timeStamp-stood>350)rest=last
  if(rest)jump(rest.x,rest.y)
  last=null
 })
 canvas.addEventListener('wheel',e=>{
  if(!lens.on)return
  e.preventDefault()
  const turn=clamp(e.deltaY||e.deltaX,-60,60)
  if(e.shiftKey){aim=null;setDepth(lens.depth+turn*.004)}
  else resize(Math.exp(-turn*(e.ctrlKey?.01:.003)))
 },{passive:false})
 // Safari reports a pinch in its own way and would zoom the page.
 let scale=1
 for(const k of ['gesturestart','gesturechange'])canvas.addEventListener(k,e=>{
  if(!lens.on)return
  e.preventDefault()
  if(k==='gesturechange'&&!points.size)resize(e.scale/scale)
  scale=e.scale
 })
}
// change: called when the layers that have to be drawn change. tell: shows a short message.
export function wireLens(canvas,{change,tell}){
 look=change;say=tell
 const strip=document.createElement('div')
 strip.innerHTML=`<input id="lensDepth" type="range" min="0" max="${steps.length-1}" step=".02" aria-label="Độ sâu của kính">
 <div id="lensSteps" role="group" aria-label="Chọn độ sâu">${steps.map(s=>`<button>${s}</button>`).join('')}</div>
 <div id="lensSwitches"><button data-lens="name">Hiện tên</button><button data-lens="pin">Ghim kính</button><button data-lens="compare">So sánh lớp</button></div>`
 document.body.insertAdjacentHTML('beforeend','<div id="lens"><i></i><b></b><span></span></div>')
 const disc=document.createElement('div');disc.id='lensBack';$('#back').after(disc)
 const button=k=>strip.querySelector(`[data-lens=${k}]`)
 parts={strip,disc,ring:$('#lens'),name:$('#lens span'),depth:strip.querySelector('#lensDepth'),steps:[...strip.querySelector('#lensSteps').children],pin:button('pin')}
 strip.oninput=e=>e.stopPropagation()
 parts.depth.oninput=e=>{e.stopPropagation();aim=null;setDepth(+parts.depth.value)}
 parts.steps.forEach((b,i)=>b.onclick=()=>{aim=i;showDepth()})
 button('name').setAttribute('aria-pressed',named);button('compare').setAttribute('aria-pressed',lens.compare)
 button('name').onclick=()=>{named=!named;button('name').setAttribute('aria-pressed',named);setName(null)}
 button('compare').onclick=()=>{
  lens.compare=!lens.compare;button('compare').setAttribute('aria-pressed',lens.compare)
  if(lens.compare)say(settings.enabled.some(Boolean)?'Ngoài kính hiện các lớp đang bật trong công cụ Lớp':'Hãy bật một lớp trong công cụ Lớp để so sánh',4500)
 }
 parts.pin.onclick=()=>{
  if(held){release();return}
  if(!pin())say('Đưa kính lên phần mô hình rồi ghim lại')
 }
 $('#lensToggle').onclick=()=>lens.on?closeLens():openLens()
 gestures(canvas)
}
