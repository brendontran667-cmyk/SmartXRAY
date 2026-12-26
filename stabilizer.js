// Turns sparse, noisy detector results into a pose for every displayed video frame.
// observe() is called per detection, sample() per video frame. Coordinates are
// normalized; distances are measured in widths of the longer image side.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
const ramp=(v,a,b)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
const ENTER=.55,KEEP=.35
const REACH=60,HISTORY=1000,BLEND=25,FADE_IN=140,FADE_OUT=350,MAX_GAP=1200,DOUBLE=600

export const inFrame=(p,margin=.12)=>!!p&&[p.x,p.y,p.z].every(Number.isFinite)&&p.x>=-margin&&p.x<=1+margin&&p.y>=-margin&&p.y<=1+margin

// Mirror-symmetric pairs that a body detector may swap for a few frames.
const LIMBS=[[[11,12],[13,14],[15,16]],[[23,24],[25,26],[27,28],[29,30],[31,32],[33,34]]]
const WITH_HAND=[[17,18],[19,20],[21,22]]

// Follows a set of landmarks. Each one keeps its recent detections with their times, and a
// sample is read from a line fitted to the detections around the asked moment. The picture
// is shown a little late, so there normally is a detection on both sides and nothing has to
// be guessed ahead. Guessing ahead and correcting it was what made the model jerk.
// fast is the width of the fit in ms during motion, slow at rest. whole treats all
// landmarks as one object, which is seen or missed together. misses is how many detections
// in a row may fail before a landmark starts to fade.
export function stabilizer(count,{sides=false,margin=.12,patience=450,misses=3.5,fade=FADE_OUT,fast=60,slow=230,whole=false}={}){
 let points=[],interval=80,lastObservation=-Infinity,lastSample=-Infinity,swapped=[0,0],widths=[[],[]],ax=1,ay=1
 const reset=()=>{points=Array.from({length:count},()=>null);swapped=[0,0];widths=[[],[]]}
 reset()
 // Slow devices see fewer frames, so a fixed timeout would expire between two of them.
 const hold=()=>clamp(misses*interval,patience,MAX_GAP-fade)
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
   if(time-swapped[limb]>450){for(const [a,b] of pairs)points[a]=points[b]=null;swapped[limb]=0;return}
   for(const [a,b] of limb?pairs:pairs.concat(WITH_HAND))[raw[a],raw[b]]=[raw[b],raw[a]]
  })
 }
 // A quick kick or swing blurs a limb, and the detector then puts both sides on the one it
 // still sees. Such a landmark leaps away from where it was heading and lands on its
 // partner. Leave it out, so the limb fades instead of being thrown across the body.
 function doubled(raw,time){
  for(const [limb,pairs] of LIMBS.entries())for(const side of [0,1]){
   const chain=(limb?pairs:pairs.concat(WITH_HAND)).slice(1).map(pair=>pair[side])
   const stray=pairs.slice(1).findIndex(pair=>{
    const s=points[pair[side]],p=raw[pair[side]],q=raw[pair[1-side]]
    if(!s||!p||!q)return false
    const g=at(s,time),leap=Math.hypot((p.x-g.x)*ax,(p.y-g.y)*ay),apart=Math.hypot((p.x-q.x)*ax,(p.y-q.y)*ay)
    return leap>.06&&apart<(s.lost?.5:.35)*leap
   })
   // Everything further out hangs from it, or the bone between them would stretch.
   // If it stays there the two limbs really are side by side: start afresh, all of it.
   if(stray>=0&&chain.some(i=>points[i]?.lost&&time-points[i].lost>DOUBLE)){
    chain.forEach((i,k)=>{if(k>=stray||!raw[i])points[i]=null})
    continue
   }
   chain.forEach((i,k)=>{
    const s=points[i]
    if(!s)return
    if(stray<0||k<stray){if(raw[i])s.lost=0;return}
    s.lost||=time
    raw[i]=null
   })
  }
 }
 return {
  reset,
  get interval(){return interval},
  observe(raw,time,w,h){
   if(time<=lastObservation)return
   const given=raw
   if(Number.isFinite(lastObservation))interval+=(clamp(time-lastObservation,16,600)-interval)*.2
   lastObservation=time
   const size=Math.max(w,h);ax=w/size;ay=h/size
   raw=Array.from({length:count},(_,i)=>{
    const p=raw?.[i]
    if(!inFrame(p,margin))return null
    const confidence=Math.min(p.visibility??1,p.presence??1)
    return confidence>=(points[i]?KEEP:ENTER)?{x:p.x,y:p.y,z:p.z,confidence}:null
   })
   if(sides){unswap(raw,time);doubled(raw,time)}
   // A point that left the picture is not merely unseen for a moment. Holding it at the edge while the rest
   // of the limb moves on would bend the bones, so it fades.
   given?.forEach((p,i)=>{if(!raw[i]&&points[i]&&[p?.x,p?.y].some(v=>v<0||v>1))points[i].lost||=time})
   points=raw.map((p,i)=>{
    let s=points[i]
    if(s&&time-s.time>lost())s=null
    if(!p)return s
    const seen={x:p.x,y:p.y,z:p.z,time,weight:.1+.9*ramp(p.confidence,.3,.8)}
    if(!s)return {track:[seen],confidence:p.confidence,ox:0,oy:0,oz:0,time,shown:0,jump:null,lost:0}
    let track=s.track
    if(!whole){
     const guess=at(s,time),jump=Math.hypot((p.x-guess.x)*ax,(p.y-guess.y)*ay)
     if(jump>.16+(time-s.time)*.0012){
      // One wild landmark is ignored unless the next detection agrees with it.
      if(!s.jump||Math.hypot((p.x-s.jump.x)*ax,(p.y-s.jump.y)*ay)>=.1)return {...s,jump:seen}
      track=[s.jump]
     }
    }
    const next={...s,lost:0,track:[...track.filter(o=>time-o.time<HISTORY),seen],confidence:p.confidence,time,jump:null}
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
    s.shown=s.lost?Math.max(0,s.shown-dt/FADE_IN):age>wait?Math.min(s.shown,1-(age-wait)/fade):Math.min(1,s.shown+dt/FADE_IN)
    if(s.lost&&!s.shown)return null
    const p=at(s,time)
    return {x:p.x+s.ox,y:p.y+s.oy,z:p.z+s.oz,visibility:Math.max(.7,s.confidence),fade:s.shown,held:age>wait}
   })
  }
 }
}

// Wrists and elbows of a body in the 17-point order of the second detector.
const ARMS=[[9,7],[10,8]]
// Follows up to two hands. The 21 landmarks of a hand appear and disappear together.
// The hand detector loses a hand as soon as motion blurs it, while a body detector still
// finds the wrist. In between, the last seen shape of the hand travels with that wrist.
export function handTracker(limit=2){
 let slots=[],last=-Infinity,interval=80,ax=1,ay=1
 const CARRY=1200
 const dist=(p,q)=>Math.hypot((p.x-q.x)*ax,(p.y-q.y)*ay)
 // Outline of the palm, which stays the same while the fingers move.
 const reachOf=pts=>dist(pts[0],pts[5])+dist(pts[5],pts[17])+dist(pts[17],pts[0])
 const reach=(slot,pts,time)=>{
  const d=dist(pts[9],slot.at(time))
  return d<.2+(time-slot.seen)*.0006?d:Infinity
 }
 const create=()=>{
  const filter=stabilizer(21,{margin:.3,patience:340,misses:5,fade:200,fast:30,slow:90,whole:true})
  // Continue the last movement briefly, so crossing hands keep their identity.
  const slot={filter,joint:stabilizer(1,{margin:3,patience:340,misses:5,fade:200}),guess:null,memory:{},palm:null,vx:0,vy:0,seen:-Infinity,fed:-Infinity,votes:0,side:null,shape:null,arm:null,odd:false}
  slot.at=time=>{
   if(slot.arm&&slot.arm.time>slot.seen)return carried(slot)[9]
   const t=Math.min(200,time-slot.seen);return {x:slot.palm.x+slot.vx*t,y:slot.palm.y+slot.vy*t}
  }
  return slot
 }
 // The hand as last seen, moved and turned with the forearm since then.
 function carried({shape,arm}){
  // A wrist at rest wanders a little from picture to picture. That is not movement.
  const {from}=arm,far=ramp(dist(from,arm.wrist),.004,.025),turn=ramp(Math.abs(arm.angle),.05,.3)*arm.angle
  const wrist={x:from.x+(arm.wrist.x-from.x)*far,y:from.y+(arm.wrist.y-from.y)*far},c=Math.cos(turn),s=Math.sin(turn)
  return shape.map(p=>{
   const x=(p.x-from.x)*ax,y=(p.y-from.y)*ay
   return {x:wrist.x+(c*x-s*y)/ax,y:wrist.y+(s*x+c*y)/ay,z:p.z}
  })
 }
 function forearms(body){
  return (body||[]).length?ARMS.map(([w,e])=>{
   const wrist=body[w],elbow=body[e]
   if(!(wrist?.score>.3)||!inFrame({...wrist,z:0},-.01))return null
   const long=dist(wrist,elbow)
   // Pointing at the camera the forearm has no direction to go by.
   return {wrist,length:long,elbow:elbow.score>.3?{x:elbow.x,y:elbow.y,z:0,visibility:.5+elbow.score/2}:null,turn:elbow.score>.3&&long>.06?Math.atan2((wrist.y-elbow.y)*ay,(wrist.x-elbow.x)*ax):null}
  }).filter(Boolean):[]
 }
 // Left and right of the body detector may swap, so go by which wrist is where.
 function bind(slot,arms,time){
  const size=dist(slot.shape[0],slot.shape[9])
  const near=arms.map(a=>({a,d:dist(a.wrist,slot.shape[0])})).filter(({d})=>d<Math.max(.05,1.1*size)).sort((p,q)=>p.d-q.d)[0]
  slot.arm=near?{from:near.a.wrist,wrist:near.a.wrist,elbow:near.a.elbow,turn:near.a.turn,angle:0,time}:null
 }
 function carry(slot,arms,taken,time){
  const arm=slot.arm
  if(!arm||time-slot.seen>CARRY)return null
  const limit=.07+.0045*(time-arm.time)
  const next=arms.filter(a=>!taken.has(a)).map(a=>({a,d:dist(a.wrist,arm.wrist)})).filter(({d})=>d<limit).sort((p,q)=>p.d-q.d)[0]?.a
  if(!next)return null
  taken.add(next)
  if(next.turn!==null&&arm.turn!==null){
   const step=Math.atan2(Math.sin(next.turn-arm.turn),Math.cos(next.turn-arm.turn))
   if(Math.abs(step)<.9)arm.angle+=step
  }
  if(next.turn!==null)arm.turn=next.turn
  arm.wrist=next.wrist;arm.elbow=next.elbow;arm.time=time
  return carried(slot)
 }
 const show=(slot,pts,time,w,h)=>{slot.fed=time;slot.filter.observe(pts.map(p=>({x:p.x,y:p.y,z:p.z,visibility:1})),time,w,h)}
 function feed(slot,{pts,label,elbow},time,w,h,arms){
  const dt=time-slot.seen
  if(slot.palm&&dt<400){
   slot.vx+=((pts[9].x-slot.palm.x)/dt-slot.vx)*.5
   slot.vy+=((pts[9].y-slot.palm.y)/dt-slot.vy)*.5
  }else slot.vx=slot.vy=0
  slot.palm=pts[9];slot.seen=time;slot.shape=pts;slot.guess=elbow
  bind(slot,arms,time)
  if(label?.categoryName)slot.votes=clamp(slot.votes+(/left/i.test(label.categoryName)?1:-1)*(label.score??1),-8,8)
  // Mirroring the model on a single uncertain frame looks like a flash.
  if(!slot.side||(slot.side==='l'?slot.votes<-4:slot.votes>4))slot.side=slot.votes>0?'l':'r'
  show(slot,pts,time,w,h)
 }
 return {
  get interval(){return interval},
  // body holds the joints found by the second detector in the same picture, if any, and elbows
  // where forearm.js expects the elbow of each hand.
  observe(result,time,w,h,body,elbows){
   if(time<=last)return
   if(Number.isFinite(last))interval+=(clamp(time-last,16,600)-interval)*.2
   last=time
   ax=w/Math.max(w,h);ay=h/Math.max(w,h)
   slots=slots.filter(s=>time-s.fed<=MAX_GAP)
   const arms=forearms(body),names=result?.handednesses||result?.handedness
   // Fingertips may leave the picture while the palm is still well tracked.
   const found=(result?.landmarks||[]).map((pts,i)=>({pts,label:names?.[i]?.[0]||names?.[i],elbow:elbows?.[i]}))
    .filter(({pts})=>pts.length===21&&pts.every(p=>inFrame(p,.3))&&[0,5,9,17].every(j=>inFrame(pts[j],.05)))
    // In a blur the detector also sees hands in a face or a shoulder. With both wrists in
    // view, a hand belongs to one of them.
    .filter(({pts})=>arms.length<2||arms.some(a=>dist(a.wrist,pts[0])<.02+.9*dist(pts[0],pts[9]))).slice(0,limit)
   // Where every known hand should be by now, going by its wrist.
   const taken=new Set(),moved=new Map(slots.map(s=>[s,carry(s,arms,taken,time)]))
   // Compare whole assignments: greedy matching exchanges hands that pass closely.
   let best=null
   const assign=(i,used,picks,matched,cost)=>{
    if(i===found.length){
     if(!best||matched>best.matched||matched===best.matched&&cost<best.cost)best={picks,matched,cost}
     return
    }
    slots.forEach(s=>{
     const d=used.includes(s)?Infinity:reach(s,found[i].pts,time)
     if(d<Infinity)assign(i+1,[...used,s],[...picks,s],matched+1,cost+d)
    })
    assign(i+1,used,[...picks,null],matched,cost)
   }
   assign(0,[],[],0,0)
   const matched=new Set(best.picks.filter(Boolean))
   // A hand that moved too far to match while its old place is empty is still the same hand.
   best.picks.forEach((slot,i)=>{
    const old=!slot&&slots.filter(s=>!matched.has(s)&&!moved.get(s)&&time-s.seen<400).sort((a,b)=>b.seen-a.seen)[0]
    if(old){best.picks[i]=old;matched.add(old);old.vx=old.vy=0}
   })
   best.picks.forEach((slot,i)=>{
    if(!slot)return
    // A palm does not grow or shrink by half from one picture to the next.
    const ratio=reachOf(found[i].pts)/reachOf(slot.shape),odd=time-slot.seen<250&&Math.abs(Math.log(ratio))>.6
    if(odd&&!slot.odd){slot.odd=true;const pts=moved.get(slot);if(pts)show(slot,pts,time,w,h);else slot.filter.observe(null,time,w,h);return}
    slot.odd=false
    feed(slot,found[i],time,w,h,arms)
   })
   for(const s of slots)if(!matched.has(s)){
    const pts=moved.get(s)
    if(pts)show(s,pts,time,w,h);else s.filter.observe(null,time,w,h)
   }
   // The direction read at the wrist comes first. The body detector is a little finer with the elbow
   // in view, but without it sometimes takes another joint for it.
   for(const s of slots)s.joint.observe([s.seen===time&&s.guess||(s.arm?.time===time?s.arm.elbow:null)],time,w,h)
   best.picks.forEach((slot,i)=>{
    if(slot)return
    const p=found[i].pts[9],size=dist(p,found[i].pts[0])
    // The detector sometimes reports the same hand twice.
    if(slots.some(s=>time-s.fed<=interval*3&&dist(p,s.at(time))<size*.45))return
    if(slots.length>=limit){
     const stale=slots.filter(s=>!matched.has(s)).sort((a,b)=>a.seen-b.seen)[0]
     if(!stale)return
     slots.splice(slots.indexOf(stale),1)
    }
    const next=create();slots.push(next);feed(next,found[i],time,w,h,arms)
   })
  },
  sample(time){
   return slots.map(slot=>{
    const {filter,side,memory}=slot,hand=filter.sample(time),[elbow]=slot.joint.sample(time)
    if(!hand.every(Boolean))return null
    // Without a wrist to follow, a hand lost in the middle of a movement is somewhere else.
    const quick=ramp(1000*Math.hypot(slot.vx*ax,slot.vy*ay),.25,.7),age=time-slot.fed-Math.max(170,2.6*interval)
    const fade=age>0?1-quick*clamp(age/90):1
    return {hand,side,elbow:elbow?.held?null:elbow,memory,fade:fade*Math.min(...hand.map(p=>p.fade)),held:hand[9].held}
   }).filter(h=>h?.fade>.01)
  }
 }
}
