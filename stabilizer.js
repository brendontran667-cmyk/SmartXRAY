// Turns sparse, noisy detector results into a pose for every displayed video frame.
// observe() is called per detection, sample() per video frame. Coordinates are
// normalized; distances are measured in widths of the longer image side.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
const ramp=(v,a,b)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
const alpha=(hz,dt)=>1-Math.exp(-2*Math.PI*hz*dt/1000)
const ENTER=.55,KEEP=.35
const MIN_HZ=.9,SPEED_HZ=26,DEPTH_HZ=.6
const REACH=180,BLEND=55,FADE_IN=140,FADE_OUT=350,MAX_GAP=1200

export const inFrame=(p,margin=.12)=>!!p&&[p.x,p.y,p.z].every(Number.isFinite)&&p.x>=-margin&&p.x<=1+margin&&p.y>=-margin&&p.y<=1+margin

// Mirror-symmetric pairs that a body detector may swap for a few frames.
const LIMBS=[[[11,12],[13,14],[15,16]],[[23,24],[25,26],[27,28],[29,30],[31,32]]]
const WITH_HAND=[[17,18],[19,20],[21,22]]

export function stabilizer(count,{sides=false,margin=.12}={}){
 let points=[],interval=80,lastObservation=-Infinity,lastSample=-Infinity,swapped=[0,0]
 const reset=()=>{points=Array.from({length:count},()=>null);swapped=[0,0]}
 reset()
 // Slow devices see fewer frames, so a fixed timeout would expire between two of them.
 const hold=()=>clamp(3.5*interval,450,MAX_GAP-FADE_OUT)
 const lost=()=>hold()+FADE_OUT
 function predict(s,time){
  const speed=Math.hypot(s.vx,s.vy)
  // Never extrapolate measurement noise while the subject is still.
  const lead=time-s.time,span=lead<0?Math.max(-80,lead):REACH*(1-Math.exp(-lead/REACH))
  const reach=span/1000*ramp(speed,.04,.12)
  return {x:s.x+s.vx*reach,y:s.y+s.vy*reach,z:s.z}
 }
 function unswap(raw,time,ax,ay){
  LIMBS.forEach((pairs,limb)=>{
   let same=0,cross=0,seen=0
   for(const [a,b] of pairs){
    const p=raw[a],q=raw[b],s=points[a],t=points[b]
    if(!p||!q||!s||!t)continue
    const d=(u,v)=>{const g=predict(v,time);return Math.hypot((u.x-g.x)*ax,(u.y-g.y)*ay)}
    same+=d(p,s)+d(q,t);cross+=d(p,t)+d(q,s);seen++
   }
   // A lasting swap means the first assignment was wrong, so follow the detector again.
   if(!seen||same<.05*seen||cross>.4*same){swapped[limb]=0;return}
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
   lastObservation=time
   const size=Math.max(w,h),ax=w/size,ay=h/size
   raw=Array.from({length:count},(_,i)=>{
    const p=raw?.[i]
    if(!inFrame(p,margin))return null
    const confidence=Math.min(p.visibility??1,p.presence??1)
    return confidence>=(points[i]?KEEP:ENTER)?{x:p.x,y:p.y,z:p.z,confidence}:null
   })
   if(sides)unswap(raw,time,ax,ay)
   points=raw.map((p,i)=>{
    let s=points[i]
    if(s&&time-s.time>lost())s=null
    if(!p)return s
    if(!s)return {...p,vx:0,vy:0,dx:0,dy:0,ox:0,oy:0,oz:0,time,shown:0,jump:null}
    const dt=time-s.time,guess=predict(s,time)
    const jump=Math.hypot((p.x-guess.x)*ax,(p.y-guess.y)*ay)
    // One wild landmark is ignored unless the next detection agrees with it.
    if(jump>.12+dt*.0006&&!(s.jump&&Math.hypot((p.x-s.jump.x)*ax,(p.y-s.jump.y)*ay)<.1))return {...s,jump:p}
    const rate=1000/dt
    const slow=alpha(1.2,dt),fast=alpha(3,dt),rx=(p.x-s.x)*rate,ry=(p.y-s.y)*rate
    const dx=s.dx+(rx-s.dx)*slow,dy=s.dy+(ry-s.dy)*slow
    const trust=ramp(p.confidence,.2,.7)
    const k=alpha((MIN_HZ+SPEED_HZ*Math.max(0,Math.hypot(dx*ax,dy*ay)-.02))*(.35+.65*trust),dt)
    const n={x:s.x+(p.x-s.x)*k,y:s.y+(p.y-s.y)*k,z:s.z+(p.z-s.z)*alpha(DEPTH_HZ+5*Math.hypot(dx*ax,dy*ay),dt)}
    const next={...n,confidence:p.confidence,dx,dy,vx:s.vx+((n.x-s.x)*rate-s.vx)*fast,vy:s.vy+((n.y-s.y)*rate-s.vy)*fast,time,shown:s.shown,jump:null}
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

// Follows one hand. All 21 landmarks appear and disappear together.
export function handTracker(){
 const filter=stabilizer(21,{margin:.3})
 let palm=null,seen=-Infinity,votes=0,side=null
 return {
  get interval(){return filter.interval},
  observe(result,time,w,h){
   const size=Math.max(w,h)
   if(time-seen>MAX_GAP)palm=null
   let best=-1,distance=Infinity
   const list=result?.landmarks||[]
   list.forEach((pts,i)=>{
    // Fingertips may leave the picture while the palm is still well tracked.
    if(pts.length!==21||!pts.every(p=>inFrame(p,.3))||![0,5,9,17].every(j=>inFrame(pts[j],.05)))return
    const d=palm?Math.hypot((pts[9].x-palm.x)*w,(pts[9].y-palm.y)*h)/size:0
    if(d<distance&&d<.2+(time-seen)*.0006){best=i;distance=d}
   })
   if(best<0)return filter.observe(null,time,w,h)
   const category=(result.handednesses||result.handedness)?.[best],label=category?.[0]||category
   if(!palm&&time-seen>2500){side=null;votes=0}
   palm=list[best][9];seen=time
   if(label?.categoryName)votes=clamp(votes+(/left/i.test(label.categoryName)?1:-1)*(label.score??1),-8,8)
   // Mirroring the model on a single uncertain frame looks like a flash.
   if(!side||(side==='l'?votes<-4:votes>4))side=votes>0?'l':'r'
   filter.observe(list[best].map(p=>({x:p.x,y:p.y,z:p.z,visibility:1})),time,w,h)
  },
  sample(time){
   const hand=filter.sample(time)
   if(!hand.every(Boolean))return {hand:null,side,fade:0,held:false}
   return {hand,side,fade:Math.min(...hand.map(p=>p.fade)),held:hand[9].held}
  }
 }
}
