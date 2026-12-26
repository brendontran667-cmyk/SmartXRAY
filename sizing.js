import {Vector3} from 'three'
import {inFrame} from './stabilizer.js'
// Body sizes do not change while a person moves, so they are slow running estimates.
// Only the distance to the camera may change quickly.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
// Atlas length between joint centres, and width including skin, in mm.
export const LENGTH={arm:287,fore:248,thigh:428,leg:363}
const WIDTH={arm:82,fore:88,thigh:155,leg:99},NECK=104
const JOINTS={arm:[11,13],fore:[13,15],thigh:[23,25],leg:[25,27]}
// Atlas height of the trapezius ridge and acromion at these distances from the midline.
const KNOTS=[65,85,115,145],RIDGE=[186,169,157,155],SKIN=6
const resting=()=>({l:{lift:[2,8,10,8],out:9,push:0},r:{lift:[2,8,10,8],out:9,push:0}})
const usual={arm:1,fore:1,thigh:1,leg:1,neck:1}
// How far a left-right pair is turned towards profile, 0 to 1, from detected depth.
function turned(a,b){
 const flat=Math.hypot(a.x-b.x,a.y-b.y),deep=.8*Math.abs(a.z-b.z)
 return flat+deep>1?deep/Math.hypot(flat,deep):0
}
// Near profile both joints of a pair fall on almost the same spot and the detector guesses
// which one is in front. Draw them closer together there, so that the model neither
// spreads out of the body nor swings when the guess changes.
// Width of the shoulders in the units of the detected depth, which grows away from the camera.
const shoulderSpan=(point,unit)=>344*unit/(point({x:0,y:0,z:-1}).z-point({x:0,y:0,z:0}).z)
// memory keeps which side is in front: near profile the detector swaps the two for a
// moment, which would spin the model half a turn.
export function settle(lm,point,unit,memory,dt=0){
 if(!lm||!unit)return lm
 let out=lm
 for(const [i,j,width] of [[11,12,344],[23,24,196]]){
  if(![i,j].every(k=>lm[k]?.visibility>.42&&inFrame(lm[k])))continue
  let p=point(lm[i]),q=point(lm[j])
  if(memory){
   const m=memory[i]??={front:0,wait:0},deep=.8*(p.z-q.z),sign=Math.abs(deep)>.35*width*unit?Math.sign(deep):0
   // Facing the camera either side may come forward, so a change counts at once.
   if(Math.hypot(p.x-q.x,p.y-q.y)>.8*width*unit)Object.assign(m,{front:sign,wait:0})
   else if(!m.front||sign===m.front)Object.assign(m,{front:m.front||sign,wait:0})
   else if((m.wait+=dt)>500)Object.assign(m,{front:sign,wait:0})
   if(m.wait){
    if(out===lm)out=lm.slice()
    const z=(lm[i].z+lm[j].z)/2,half=m.front*.45*width/344*Math.abs(shoulderSpan(point,unit))
    out[i]={...lm[i],z:z-half};out[j]={...lm[j],z:z+half}
    p=point(out[i]);q=point(out[j])
   }
  }
  const side=clamp((turned(p,q)-.6)/.3,0,1)
  if(!side)continue
  const t=clamp(Math.hypot(p.x-q.x,p.y-q.y)/(.45*width*unit),0,1),pull=side*(1-t*t*(3-2*t))
  const x=(lm[i].x+lm[j].x)/2,y=(lm[i].y+lm[j].y)/2
  if(out===lm)out=lm.slice()
  for(const k of [i,j])out[k]={...out[k],x:lm[k].x+(x-lm[k].x)*pull,y:lm[k].y+(y-lm[k].y)*pull}
 }
 return out
}
// With the head out of the picture the detector sometimes finds a small body standing on
// its head, for example on an arm. Shoulders under the hips or a head under the
// shoulders cannot be right for somebody sitting or standing at the camera.
export function upright(lm,point){
 const mid=(i,j)=>[i,j].every(k=>lm?.[k]?.visibility>.5)?point(lm[i]).lerp(point(lm[j]),.5).setZ(0):null
 const shoulders=mid(11,12),hips=mid(23,24),ears=mid(7,8)
 const falls=(top,base)=>{if(!top||!base)return false;const d=top.sub(base);return d.y<-.35*d.length()}
 return !falls(shoulders?.clone(),hips)&&!falls(ears,shoulders)
}
export function bodySizing(){
 let shoulder=resting(),facing={},unit=0,quiet=0,waited=0,girth,count,shift,target,last=null,close=0
 function reset(){shoulder=resting();facing={};unit=0;quiet=0;girth={...usual};count={};shift={};target={};last=null;close=0}
 reset()
 function measure(lm,point){
  const at=i=>lm?.[i]?.visibility>.5&&inFrame(lm[i])?point(lm[i]).setZ(0):null
  const span=(a,b)=>a&&b?a.distanceTo(b):0,mid=(a,b)=>a&&b?a.clone().lerp(b,.5):null
  const shoulders=mid(at(11),at(12)),hips=mid(at(23),at(24)),ears=mid(at(7),at(8))
  // Turning or pointing at the camera only ever shortens a part, so trust the longest.
  const list=[span(at(11),at(12))/344,span(shoulders,hips)/523,.75*span(ears,shoulders)/189]
  for(const k of ['arm','thigh'])for(const s of [0,1])list.push(span(at(JOINTS[k][0]+s),at(JOINTS[k][1]+s))/LENGTH[k])
  const spare=[span(at(23),at(24))/196*.95]
  for(const k of ['fore','leg'])for(const s of [0,1])spare.push(.93*span(at(JOINTS[k][0]+s),at(JOINTS[k][1]+s))/LENGTH[k])
  const top=a=>a.filter(v=>v>.01).sort((p,q)=>q-p).slice(0,2)
  let best=top(list)
  // Feet seen from above: the shin points at the camera, but the toes show the size of the foot.
  const toes=best.length?[]:[0,1].map(s=>at(33+s)&&Math.max(span(at(27+s),at(31+s))/184,span(at(31+s),at(33+s))/79))
  if(!best.length)best=top(toes)
  if(!best.length)best=top(spare)
  return best.length?best.reduce((s,v)=>s+v,0)/best.length:0
 }
 // Everybody carries the shoulders at a different height, and lifts them with the arms.
 // The edge of the body shows where they are; the detected joint alone sits too low.
 function shoulders(lm,point,outline,dt){
  const a=point(lm[11]).setZ(0),b=point(lm[12]).setZ(0),across=a.clone().sub(b),flat=across.length()
  if(flat<.62*344*unit)return
  const mid=a.clone().lerp(b,.5),up=new Vector3(-across.y,across.x,0).divideScalar(flat)
  if(up.y<0)up.negate()
  if(up.y<.8)return
  const origin=point({x:0,y:0,z:0}).x,width=point({x:1,y:0,z:0}).x-origin
  for(const [side,own,elbow] of [['l',a,13],['r',b,14]]){
   const s=shoulder[side],step=own.clone().sub(mid).divideScalar(172/1.08)
   const goal=KNOTS.map((k,i)=>{
    const at=mid.clone().addScaledVector(step,k),c=(at.x-origin)/width*48-.5,j=Math.floor(c),p=outline.top[j],q=outline.top[j+1]
    if(p==null||q==null)return null
    const y=point({x:0,y:p+(q-p)*(c-j),z:0}).y
    return 113+(y-at.y)*up.y/unit-SKIN-(i<2?6:0)-RIDGE[i]
   })
   // Next to the neck or a raised arm there is no edge above the shoulder to measure.
   for(let i=2;i>=0;i--)goal[i]??=goal[i+1]
   goal[3]??=goal[2]
   if(goal.every(v=>v!==null&&v>-30)){
    // Long hair, a collar or the neck itself is not muscle.
    goal[2]=Math.min(goal[2],goal[3]+20);goal[1]=Math.min(goal[1],goal[2]+15);goal[0]=Math.min(goal[0],goal[1])
    goal.forEach((v,i)=>{s.lift[i]+=(clamp(v,-15,42)-s.lift[i])*(1-Math.exp(-dt/300))})
   }
   const e=lm[elbow],d=e?.visibility>.5?point(e).setZ(0).sub(own):null
   // Only beside a hanging arm is the outermost edge the deltoid.
   if(outline.edge[side]!=null&&d&&d.y<-.75*d.length()&&d.length()>60*unit){
    const wide=outline.edge[side]*Math.abs(width)/unit-5-24-45*girth.arm
    s.out+=(clamp(wide,-28,26)-s.out)*(1-Math.exp(-dt/700))
   }
  }
 }
 // Turned halfway, the breadth measured from the front points away from the camera, but the
 // near deltoid is as round as before. The edge of the body still shows where it is.
 function near(lm,point,outline,dt){
  const a=point(lm[11]),b=point(lm[12]),flat=Math.hypot(a.x-b.x,a.y-b.y),cos=clamp(flat/(344*unit),0,1)
  const width=Math.abs(point({x:1,y:0,z:0}).x-point({x:0,y:0,z:0}).x)
  for(const [side,own,other,elbow] of [['l',a,b,13],['r',b,a,14]]){
   const s=shoulder[side],e=lm[elbow],d=e?.visibility>.5?point(e).setZ(0).sub(own.clone().setZ(0)):null
   let goal=0
   if(cos>.25&&cos<.9&&own.z>other.z&&outline.edge[side]!=null&&d&&d.y<-.75*d.length()&&d.length()>60*unit){
    const wide=outline.edge[side]*width/unit-5-24-45*girth.arm
    // From the side the deltoid is narrower than from the front.
    if(wide<70)goal=Math.sign(own.x-other.x)*clamp(wide+25*(1-cos)-s.out*cos,-15,40)
   }
   s.push+=(goal-s.push)*(1-Math.exp(-dt/150))
  }
 }
 return {
  reset,
  get shoulder(){return shoulder},
  get unit(){return unit},
  get girth(){return girth},
  shift:key=>shift[key],
  settle:(lm,point,dt)=>settle(lm,point,unit,facing,dt),
  // closeness: size of a metre in the picture, from a detector that measures distance. Somebody walking away
  // gets smaller at once, while the slow estimate below is left with the size of the body itself.
  update(lm,point,outline,dt,closeness=0){
   if(closeness&&close)unit*=clamp(closeness/close,.8,1.25)
   close=closeness
   const now=measure(lm,point)
   if(!now){quiet+=dt;if(quiet>1500)reset();return}
   quiet=0
   // Slower downwards: a part that turns away looks smaller, a person rarely shrinks.
   // In profile nearly every length is foreshortened, so the size is kept much longer.
   const pair=[11,12].map(i=>lm[i]?.visibility>.5?point(lm[i]):null)
   const away=pair[0]&&pair[1]?clamp((turned(...pair)-.45)/.35,0,1):0
   unit=unit?unit*Math.exp((Math.log(now/unit))*(1-Math.exp(-dt/(now>unit?350:1100+6900*away)))):now
   waited+=dt
   if(outline&&outline!==last){
    last=outline
    // Outlines come once per detection, not once per picture.
    if(outline.top&&away<.2&&pair[0]&&pair[1]&&[11,12].every(i=>inFrame(lm[i],0)))shoulders(lm,point,outline,Math.min(waited,300))
    if(outline.edge&&pair[0]&&pair[1])near(lm,point,outline,Math.min(waited,300))
    waited=0
    const width=Math.abs(point({x:0,y:0,z:0}).x-point({x:1,y:0,z:0}).x)
    const learn=(key,value)=>{
     if(!(value>.55&&value<1.8))return
     count[key]=(count[key]||0)+1
     girth[key]+=(clamp(value,.7,1.45)-girth[key])*Math.max(.03,1/(count[key]+1))
    }
    if(outline.neck)learn('neck',outline.neck*width/unit/NECK)
    target={}
    for(const [key,o] of Object.entries(outline.limbs)){
     const part=key.split('.')[0]
     // A foreshortened limb shows its girth badly and its middle well.
     if(o.length*width>.75*LENGTH[part]*unit)learn(part,(o.left+o.right)*width/unit/WIDTH[part])
     target[key]={n:new Vector3(-o.nx,-o.ny,0),d:clamp((o.right-o.left)/2*width/unit,-40,40)}
    }
   }
   const ease=1-Math.exp(-dt/280)
   for(const key of new Set([...Object.keys(shift),...Object.keys(target)])){
    const goal=target[key],s=shift[key]??={n:goal.n.clone(),d:0}
    if(goal)s.n.lerp(goal.n,ease)
    s.d+=((goal?.d||0)-s.d)*ease
   }
  },
  // Moves joints to the middle of the visible limb. Two limbs meeting at a joint
  // each constrain it across their own direction.
  centre(points,girdle){
   for(const [joint,parts] of [[11,['arm']],[13,['arm','fore']],[15,['fore']],[25,['thigh','leg']],[27,['leg']]])for(const s of [0,1]){
    const p=points[joint+s]
    // In the shoulder view the head of the humerus stays in its socket.
    if(!p||girdle&&joint===11)continue
    let a=.35,b=0,c=.35,u=0,v=0
    for(const part of parts){
     const o=shift[part+'.'+'lr'[s]]
     if(!o)continue
     a+=o.n.x*o.n.x;b+=o.n.x*o.n.y;c+=o.n.y*o.n.y;u+=o.n.x*o.d;v+=o.n.y*o.d
    }
    const det=a*c-b*b,k=unit*(joint===11?.6:1)
    p.x+=(c*u-b*v)/det*k;p.y+=(a*v-b*u)/det*k
   }
  }
 }
}
