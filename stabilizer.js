// Turns sparse, noisy detector results into a pose for every displayed video frame.
// observe() is called per detection, sample() per video frame. Coordinates are
// normalized; distances are measured in widths of the longer image side.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
const ramp=(v,a,b)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
const alpha=(hz,dt)=>1-Math.exp(-2*Math.PI*hz*dt/1000)
const ENTER=.55,KEEP=.35
const MIN_HZ=.6,DEPTH_HZ=.6
const OWN_LOW=.07,OWN_HIGH=.22,OWN_V=2.5,SHARED_V=3
const REACH=350,BLEND=55,FADE_IN=140,FADE_OUT=350,MAX_GAP=1200

export const inFrame=(p,margin=.12)=>!!p&&[p.x,p.y,p.z].every(Number.isFinite)&&p.x>=-margin&&p.x<=1+margin&&p.y>=-margin&&p.y<=1+margin

// Mirror-symmetric pairs that a body detector may swap for a few frames.
const LIMBS=[[[11,12],[13,14],[15,16]],[[23,24],[25,26],[27,28],[29,30],[31,32]]]
const WITH_HAND=[[17,18],[19,20],[21,22]]

// How the whole subject moved between two detections, as a similarity transform.
// Landmarks that move on their own, or are guessed, get little say.
function sharedMotion(pairs,ax,ay){
 if(pairs.length<4)return null
 const list=pairs.map(({from,to,weight})=>({x:from.x*ax,y:from.y*ay,u:to.x*ax,v:to.y*ay,weight}))
 const middle=k=>{const a=list.map(k).sort((p,q)=>p-q);return a[a.length>>1]}
 let a=1,b=0,cx=0,cy=0,qx=middle(p=>p.u-p.x),qy=middle(p=>p.v-p.y)
 const at=(x,y)=>[qx+a*(x-cx)-b*(y-cy),qy+b*(x-cx)+a*(y-cy)]
 for(let round=0;round<3;round++){
  let sum=0,sx=0,sy=0,su=0,sv=0
  for(const p of list){
   const [u,v]=at(p.x,p.y),r=((u-p.u)**2+(v-p.v)**2)/.006**2
   p.w=p.weight/(1+r)**2
   sum+=p.w;sx+=p.w*p.x;sy+=p.w*p.y;su+=p.w*p.u;sv+=p.w*p.v
  }
  if(sum<.5)return null
  sx/=sum;sy/=sum;su/=sum;sv/=sum
  // The prior keeps rotation and scale at rest unless well supported.
  let n=.02,m=0,d=.02
  for(const p of list){
   const x=p.x-sx,y=p.y-sy,u=p.u-su,v=p.v-sv
   n+=p.w*(x*u+y*v);m+=p.w*(x*v-y*u);d+=p.w*(x*x+y*y)
  }
  a=clamp(n/d,.7,1.4);b=clamp(m/d,-.5,.5);cx=sx;cy=sy;qx=su;qy=sv
 }
 return p=>{const [u,v]=at(p.x*ax,p.y*ay);return {x:u/ax-p.x,y:v/ay-p.y}}
}

export function stabilizer(count,{sides=false,margin=.12,agility=14,patience=450}={}){
 let points=[],interval=80,lastObservation=-Infinity,lastSample=-Infinity,swapped=[0,0],widths=[[],[]]
 const reset=()=>{points=Array.from({length:count},()=>null);swapped=[0,0];widths=[[],[]]}
 reset()
 // Slow devices see fewer frames, so a fixed timeout would expire between two of them.
 const hold=()=>clamp(3.5*interval,patience,MAX_GAP-FADE_OUT)
 const lost=()=>hold()+FADE_OUT
 function predict(s,time){
  // Never extrapolate measurement noise while the subject is still.
  const lead=time-s.time,span=lead<0?Math.max(-80,lead):REACH*(1-Math.exp(-lead/REACH))
  const own=span/1000*ramp(Math.hypot(s.vx,s.vy),OWN_LOW,OWN_HIGH),shared=span/1000*ramp(Math.hypot(s.cx,s.cy),.02,.06)
  return {x:s.x+s.vx*own+s.cx*shared,y:s.y+s.vy*own+s.cy*shared,z:s.z}
 }
 function unswap(raw,time,ax,ay){
  LIMBS.forEach((pairs,limb)=>{
   let same=0,cross=0,seen=0
   const pair=pairs.findIndex(([a,b])=>raw[a]&&raw[b]),[l,r]=pairs[pair]||[],width=pair<0?null:(raw[l].x-raw[r].x)*ax
   const past=widths[limb].filter(w=>time-w.time<700&&w.pair===pair),before=past.at(-1)?.width
   // A turning body narrows before its sides cross. A detector swap comes out of nowhere.
   const turning=past.length>0&&Math.abs(before)<.8*Math.max(...past.map(w=>Math.abs(w.width)))
   widths[limb]=width===null?past:[...past,{time,width,pair}]
   for(const [a,b] of pairs){
    const p=raw[a],q=raw[b],s=points[a],t=points[b]
    if(!p||!q||!s||!t)continue
    const d=(u,v)=>{const g=predict(v,time);return Math.hypot((u.x-g.x)*ax,(u.y-g.y)*ay)}
    same+=d(p,s)+d(q,t);cross+=d(p,t)+d(q,s);seen++
   }
   // A lasting swap means the first assignment was wrong, so follow the detector again.
   if(!seen||same<.05*seen||cross>.4*same){swapped[limb]=0;return}
   if(!swapped[limb]&&turning)return
   swapped[limb]||=time
   if(time-swapped[limb]>700){for(const [a,b] of pairs)points[a]=points[b]=null;swapped[limb]=0;return}
   for(const [a,b] of limb?pairs:pairs.concat(WITH_HAND))[raw[a],raw[b]]=[raw[b],raw[a]]
  })
 }
 return {
  reset,
  get interval(){return interval},
  observe(raw,time,w,h){
   if(time<=lastObservation)return
   if(Number.isFinite(lastObservation))interval+=(clamp(time-lastObservation,16,600)-interval)*.2
   const previous=lastObservation
   lastObservation=time
   const size=Math.max(w,h),ax=w/size,ay=h/size
   raw=Array.from({length:count},(_,i)=>{
    const p=raw?.[i]
    if(!inFrame(p,margin))return null
    const confidence=Math.min(p.visibility??1,p.presence??1)
    return confidence>=(points[i]?KEEP:ENTER)?{x:p.x,y:p.y,z:p.z,confidence}:null
   })
   if(sides)unswap(raw,time,ax,ay)
   const pairs=[]
   raw.forEach((p,i)=>{const s=points[i];if(p&&s&&s.time===previous)pairs.push({from:s.raw,to:p,weight:ramp(p.confidence,.4,1)})})
   const motion=time-previous<400?sharedMotion(pairs,ax,ay):null
   points=raw.map((p,i)=>{
    let s=points[i]
    if(s&&time-s.time>lost())s=null
    if(!p)return s
    if(!s)return {...p,raw:p,vx:0,vy:0,cx:0,cy:0,dx:0,dy:0,ox:0,oy:0,oz:0,time,shown:0,jump:null}
    const dt=time-s.time,guess=predict(s,time)
    const jump=Math.hypot((p.x-guess.x)*ax,(p.y-guess.y)*ay)
    // One wild landmark is ignored unless the next detection agrees with it.
    if(jump>.12+dt*.0006&&!(s.jump&&Math.hypot((p.x-s.jump.x)*ax,(p.y-s.jump.y)*ay)<.1))return {...s,jump:p}
    // Carry the point along with the body first, then filter only what is left. The
    // whole model moves without lag while each joint stays quiet relative to the others.
    const c=motion&&s.time===previous?motion(s.raw):{x:0,y:0},bx=s.x+c.x,by=s.y+c.y
    const rate=1000/dt
    const slow=alpha(1.2,dt),fast=alpha(OWN_V,dt),shared=alpha(SHARED_V,dt),rx=(p.x-bx)*rate,ry=(p.y-by)*rate
    const dx=s.dx+(rx-s.dx)*slow,dy=s.dy+(ry-s.dy)*slow
    const trust=ramp(p.confidence,.2,.7)
    const k=alpha((MIN_HZ+agility*Math.max(0,Math.hypot(dx*ax,dy*ay)-.04))*(.35+.65*trust),dt)
    const n={x:bx+(p.x-bx)*k,y:by+(p.y-by)*k,z:s.z+(p.z-s.z)*alpha(DEPTH_HZ+5*Math.hypot(dx*ax,dy*ay),dt)}
    const next={...n,confidence:p.confidence,raw:p,dx,dy,vx:s.vx+((n.x-bx)*rate-s.vx)*fast,vy:s.vy+((n.y-by)*rate-s.vy)*fast,cx:s.cx+(c.x*rate-s.cx)*shared,cy:s.cy+(c.y*rate-s.cy)*shared,time,shown:s.shown,jump:null}
    // Spread the correction over a few displayed frames.
    const old=predict(s,lastSample>s.time?lastSample:time),now=predict(next,Math.max(time,lastSample))
    return {...next,ox:old.x+s.ox-now.x,oy:old.y+s.oy-now.y,oz:old.z+s.oz-now.z}
   })
  },
  // Returns null for lost points. visibility stays above every fitting threshold while
  // a point is held, so the fit does not alternate; fade is the display opacity.
  sample(time){
   const dt=Number.isFinite(lastSample)?clamp(time-lastSample,0,250):16
   lastSample=time
   const keep=Math.exp(-dt/BLEND),expiry=lost(),wait=hold()
   return points.map((s,i)=>{
    if(!s)return null
    const age=time-s.time
    if(age>expiry){points[i]=null;return null}
    s.ox*=keep;s.oy*=keep;s.oz*=keep
    s.shown=age>wait?Math.min(s.shown,1-(age-wait)/FADE_OUT):Math.min(1,s.shown+dt/FADE_IN)
    const p=predict(s,time)
    return {x:p.x+s.ox,y:p.y+s.oy,z:p.z+s.oz,visibility:Math.max(.7,s.confidence),fade:s.shown,held:age>wait}
   })
  }
 }
}

// Follows up to two hands. The 21 landmarks of a hand appear and disappear together.
export function handTracker(limit=2){
 let slots=[],last=-Infinity,interval=80
 const reach=(slot,pts,time,w,h)=>{
  const palm=slot.at(time),d=Math.hypot((pts[9].x-palm.x)*w,(pts[9].y-palm.y)*h)/Math.max(w,h)
  return d<.2+(time-slot.seen)*.0006?d:Infinity
 }
 const create=()=>{
  const filter=stabilizer(21,{margin:.3,agility:30})
  // Continue the last movement briefly, so crossing hands keep their identity.
  const slot={filter,palm:null,vx:0,vy:0,seen:-Infinity,votes:0,side:null}
  slot.at=time=>{const t=Math.min(200,time-slot.seen);return {x:slot.palm.x+slot.vx*t,y:slot.palm.y+slot.vy*t}}
  return slot
 }
 function feed(slot,{pts,label},time,w,h){
  const dt=time-slot.seen
  if(slot.palm&&dt<400){
   slot.vx+=((pts[9].x-slot.palm.x)/dt-slot.vx)*.5
   slot.vy+=((pts[9].y-slot.palm.y)/dt-slot.vy)*.5
  }else slot.vx=slot.vy=0
  slot.palm=pts[9];slot.seen=time
  if(label?.categoryName)slot.votes=clamp(slot.votes+(/left/i.test(label.categoryName)?1:-1)*(label.score??1),-8,8)
  // Mirroring the model on a single uncertain frame looks like a flash.
  if(!slot.side||(slot.side==='l'?slot.votes<-4:slot.votes>4))slot.side=slot.votes>0?'l':'r'
  slot.filter.observe(pts.map(p=>({x:p.x,y:p.y,z:p.z,visibility:1})),time,w,h)
 }
 return {
  observe(result,time,w,h){
   if(time<=last)return
   if(Number.isFinite(last))interval+=(clamp(time-last,16,600)-interval)*.2
   last=time
   slots=slots.filter(s=>time-s.seen<=MAX_GAP)
   const names=result?.handednesses||result?.handedness
   // Fingertips may leave the picture while the palm is still well tracked.
   const found=(result?.landmarks||[]).map((pts,i)=>({pts,label:names?.[i]?.[0]||names?.[i]}))
    .filter(({pts})=>pts.length===21&&pts.every(p=>inFrame(p,.3))&&[0,5,9,17].every(j=>inFrame(pts[j],.05))).slice(0,limit)
   // Compare whole assignments: greedy matching exchanges hands that pass closely.
   let best=null
   const assign=(i,used,picks,matched,cost)=>{
    if(i===found.length){
     if(!best||matched>best.matched||matched===best.matched&&cost<best.cost)best={picks,matched,cost}
     return
    }
    slots.forEach(s=>{
     const d=used.includes(s)?Infinity:reach(s,found[i].pts,time,w,h)
     if(d<Infinity)assign(i+1,[...used,s],[...picks,s],matched+1,cost+d)
    })
    assign(i+1,used,[...picks,null],matched,cost)
   }
   assign(0,[],[],0,0)
   const matched=new Set(best.picks.filter(Boolean))
   best.picks.forEach((slot,i)=>{if(slot)feed(slot,found[i],time,w,h)})
   for(const s of slots)if(!matched.has(s))s.filter.observe(null,time,w,h)
   best.picks.forEach((slot,i)=>{
    if(slot)return
    const p=found[i].pts[9],size=Math.hypot((p.x-found[i].pts[0].x)*w,(p.y-found[i].pts[0].y)*h)
    // The detector sometimes reports the same hand twice.
    if(slots.some(s=>time-s.seen<=interval*3&&Math.hypot((p.x-s.palm.x)*w,(p.y-s.palm.y)*h)<size*.45))return
    if(slots.length>=limit){
     const stale=slots.find(s=>!matched.has(s))
     if(!stale)return
     slots.splice(slots.indexOf(stale),1)
    }
    const next=create();slots.push(next);feed(next,found[i],time,w,h)
   })
  },
  sample(time){
   return slots.map(({filter,side})=>{
    const hand=filter.sample(time)
    return hand.every(Boolean)?{hand,side,fade:Math.min(...hand.map(p=>p.fade)),held:hand[9].held}:null
   }).filter(Boolean)
  }
 }
}
