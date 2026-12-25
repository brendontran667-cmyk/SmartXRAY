// Turns sparse, noisy detector results into a pose for every displayed video frame.
// observe() is called per detection, sample() per video frame. Coordinates are
// normalized; distances are measured in widths of the longer image side.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
const ramp=(v,a,b)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
const ENTER=.55,KEEP=.35
const REACH=60,HISTORY=1000,BLEND=25,FADE_IN=140,FADE_OUT=350,MAX_GAP=1200

export const inFrame=(p,margin=.12)=>!!p&&[p.x,p.y,p.z].every(Number.isFinite)&&p.x>=-margin&&p.x<=1+margin&&p.y>=-margin&&p.y<=1+margin

// Mirror-symmetric pairs that a body detector may swap for a few frames.
const LIMBS=[[[11,12],[13,14],[15,16]],[[23,24],[25,26],[27,28],[29,30],[31,32]]]
const WITH_HAND=[[17,18],[19,20],[21,22]]

// Follows a set of landmarks. Each one keeps its recent detections with their times, and a
// sample is read from a line fitted to the detections around the asked moment. The picture
// is shown a little late, so there normally is a detection on both sides and nothing has to
// be guessed ahead. Guessing ahead and correcting it was what made the model jerk.
// fast is the width of the fit in ms during motion, slow at rest. whole treats all
// landmarks as one object, which is seen or missed together.
export function stabilizer(count,{sides=false,margin=.12,patience=450,fade=FADE_OUT,fast=60,slow=230,whole=false}={}){
 let points=[],interval=80,lastObservation=-Infinity,lastSample=-Infinity,swapped=[0,0],widths=[[],[]],ax=1,ay=1
 const reset=()=>{points=Array.from({length:count},()=>null);swapped=[0,0];widths=[[],[]]}
 reset()
 // Slow devices see fewer frames, so a fixed timeout would expire between two of them.
 const hold=()=>clamp(3.5*interval,patience,MAX_GAP-fade)
 const lost=()=>hold()+fade
 // Weighted line through the detections near a moment: value and speed at that moment.
 function fit(track,time,width,rest){
  let near=Infinity
  for(const o of track)near=Math.min(near,Math.abs(o.time-time))
  let n=0,t1=0,t2=0,x=0,y=0,z=0,tx=0,ty=0
  for(const o of track){
   const t=o.time-time,w=o.weight*Math.exp(-.5*((Math.abs(t)-near)/width)**2)
   n+=w;t1+=w*t;t2+=w*t*t;x+=w*o.x;y+=w*o.y;z+=w*o.z;tx+=w*t*o.x;ty+=w*t*o.y
  }
  // rest leans towards standing still when there is little to go by.
  const det=n*(t2+rest*n*width*width)-t1*t1,vx=(n*tx-t1*x)/det,vy=(n*ty-t1*y)/det
  return {x:(x-vx*t1)/n,y:(y-vy*t1)/n,z:z/n,vx,vy}
 }
 function at(s,time){
  // The fit has to span a few detections, however rare they are.
  const wide=Math.max(slow,2.4*interval),narrow=Math.max(fast,.6*interval)
  const end=s.track.at(-1).time,lead=time-end
  // Past the newest detection the movement runs out quickly.
  const moment=lead>0?end+REACH*(1-Math.exp(-lead/REACH)):time
  const calm=fit(s.track,moment,wide,.4),speed=1000*Math.hypot(calm.vx*ax,calm.vy*ay)
  // Compare over a short window too: a movement that just began is invisible in the long one.
  const quick=fit(s.track,moment,narrow,.1),rush=1000*Math.hypot(quick.vx*ax,quick.vy*ay)
  const gap=Math.hypot((quick.x-calm.x)*ax,(quick.y-calm.y)*ay)
  const move=Math.max(ramp(speed,.03,.16),ramp(rush,.12,.35),ramp(gap,.009,.022))
  const depth=fit(s.track,moment,wide*(1-.5*move),.4).z
  return {x:calm.x+(quick.x-calm.x)*move,y:calm.y+(quick.y-calm.y)*move,z:depth}
 }
 function unswap(raw,time){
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
    const d=(u,v)=>{const g=at(v,time);return Math.hypot((u.x-g.x)*ax,(u.y-g.y)*ay)}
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
   lastObservation=time
   const size=Math.max(w,h);ax=w/size;ay=h/size
   raw=Array.from({length:count},(_,i)=>{
    const p=raw?.[i]
    if(!inFrame(p,margin))return null
    const confidence=Math.min(p.visibility??1,p.presence??1)
    return confidence>=(points[i]?KEEP:ENTER)?{x:p.x,y:p.y,z:p.z,confidence}:null
   })
   if(sides)unswap(raw,time)
   points=raw.map((p,i)=>{
    let s=points[i]
    if(s&&time-s.time>lost())s=null
    if(!p)return s
    const seen={x:p.x,y:p.y,z:p.z,time,weight:.1+.9*ramp(p.confidence,.3,.8)}
    if(!s)return {track:[seen],confidence:p.confidence,ox:0,oy:0,oz:0,time,shown:0,jump:null}
    let track=s.track
    if(!whole){
     const guess=at(s,time),jump=Math.hypot((p.x-guess.x)*ax,(p.y-guess.y)*ay)
     if(jump>.16+(time-s.time)*.0012){
      // One wild landmark is ignored unless the next detection agrees with it.
      if(!s.jump||Math.hypot((p.x-s.jump.x)*ax,(p.y-s.jump.y)*ay)>=.1)return {...s,jump:seen}
      track=[s.jump]
     }
    }
    const next={...s,track:[...track.filter(o=>time-o.time<HISTORY),seen],confidence:p.confidence,time,jump:null}
    // What is on screen changes a little with every detection. Spread that over the next frames.
    if(Number.isFinite(lastSample)){
     const old=at(s,lastSample),now=at(next,lastSample)
     next.ox=s.ox+old.x-now.x;next.oy=s.oy+old.y-now.y;next.oz=s.oz+old.z-now.z
    }
    return next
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
    s.shown=age>wait?Math.min(s.shown,1-(age-wait)/fade):Math.min(1,s.shown+dt/FADE_IN)
    const p=at(s,time)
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
  const filter=stabilizer(21,{margin:.3,patience:260,fade:200,fast:30,slow:90,whole:true})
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
  get interval(){return interval},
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
   // A hand that moved too far to match while its old place is empty is still the same hand.
   best.picks.forEach((slot,i)=>{
    const old=!slot&&slots.filter(s=>!matched.has(s)&&time-s.seen<400).sort((a,b)=>b.seen-a.seen)[0]
    if(old){best.picks[i]=old;matched.add(old);old.vx=old.vy=0}
   })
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
