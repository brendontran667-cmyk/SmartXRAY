import {adaptive} from './tracking.js'
import {outline} from './outline.js'
import {bodySex} from './sex.js'
import {footReader,onlyHanging} from './foot.js'
import {bodySource} from './body3d/source.js'
// Joins the two body detectors. MoveNet places the joints. MediaPipe adds what MoveNet does
// not know: depth, hands, feet and the person mask, as long as it sees the same body.
const COCO=[0,2,5,7,8,11,12,13,14,15,16,23,24,25,26,27,28]
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
// MoveNet scores of .3 are about as certain as a MediaPipe visibility of .5.
const certainty=s=>s<.3?s/.6:Math.min(1,.5+(s-.3)*2.2)
const blank=()=>({x:0,y:0,z:0,visibility:0})
export function fusion(){
 const front=[0,0],feet={}
 let hands=0,arms=0,before=0
 // time in ms; w and h give the picture its proportions.
 return function(points,other,time,w,h){
  if(!points)return other?{landmarks:other,agrees:true}:{landmarks:null,agrees:false}
  const out=Array.from({length:33},blank),aspect=h/w
  COCO.forEach((id,i)=>{const p=points[i];out[id]={x:p.x,y:p.y,z:0,visibility:certainty(p.score)}})
  const far=(p,q)=>Math.hypot(p.x-q.x,(p.y-q.y)*aspect),seen=i=>out[i].visibility>.5
  const both=[11,12,13,14,23,24,25,26,27,28].filter(i=>seen(i)&&other?.[i]?.visibility>.4)
  // The longest visible part stands for the size of the body in the picture.
  let size=0
  for(const [a,b,k] of [[11,12,1],[11,23,.68],[12,24,.68],[11,13,1.2],[12,14,1.2],[23,25,.8],[24,26,.8],[25,27,.95],[26,28,.95]])if(seen(a)&&seen(b))size=Math.max(size,k*far(out[a],out[b]))
  const middle=list=>list.sort((p,q)=>p-q)[list.length>>1]??Infinity
  const gap=middle(both.map(i=>far(out[i],other[i]))),crossed=middle(both.map(i=>far(out[i],other[i%2?i+1:i-1])))
  const agrees=both.length>1&&gap<.25*size&&gap<=crossed+.05*size
  if(agrees)for(const i of COCO)out[i].z=other[i].z
  // Joints outside the picture get stuck at its edge. Only MediaPipe places them beyond it.
  for(const i of COCO){
   const p=out[i],edge=Math.min(p.x,p.y,1-p.x,1-p.y)
   if(edge>.035)continue
   if(agrees&&other[i].visibility>.4&&Math.min(other[i].x,other[i].y,1-other[i].x,1-other[i].y)<.035)out[i]={...other[i]}
   else p.visibility*=clamp(edge/.035,.3,1)
  }
  // Without depth only the side in front has to be known; the missing width gives the angle.
  // Somebody in profile looks towards the side of the picture that the chest points at.
  const ahead=!agrees&&[0,11,12].every(seen)?out[0].x-(out[11].x+out[12].x)/2:0
  if(Math.abs(ahead)>.15*size&&far(out[11],out[12])<.6*size)front.fill(Math.sign(ahead))
  // From the side the body hides the far arm, so MoveNet is less sure of it.
  const inside=i=>out[i].x>.04&&out[i].x<.96&&out[i].y>.04&&out[i].y<.93
  const lead=i=>inside(i)&&inside(i+1)?points[COCO.indexOf(i)].score-points[COCO.indexOf(i+1)].score:0
  const gain=1-Math.exp(-Math.min(500,Math.max(0,time-before))/350);before=time
  // Facing the camera the scores say nothing about depth.
  const narrow=Math.min(far(out[11],out[12]),1.75*far(out[23],out[24]))<.6*size
  hands+=((narrow?lead(15):0)-hands)*gain;arms+=((narrow?lead(13)+lead(15):0)-arms)*gain
  const nearer=Math.abs(arms)>.25?arms:Math.abs(hands)>.15?hands:0
  if(!agrees&&nearer&&narrow)front.fill(-Math.sign(nearer))
  for(const [k,[a,b]] of [[11,12],[23,24]].entries()){
   if(agrees){const d=out[a].z-out[b].z;front[k]=Math.abs(d)>.3*size?Math.sign(d):front[k];continue}
   const half=.25*size*(front[k]||front[1-k])
   out[a].z=half;out[b].z=-half
  }
  // With one foot out of the picture MoveNet puts both ankles on the other one.
  if([25,26].every(i=>out[i].visibility>.3)&&[27,28].every(i=>out[i].visibility>.3)){
   const shin=i=>far(out[i],out[i+2]),apart=far(out[25],out[26]),long=Math.max(shin(25),shin(26))
   if(far(out[27],out[28])<.15*long){
    if(apart>.5*long)out[points[15].score<points[16].score?27:28].visibility=0
    // Both knees on the other leg as well: no shin is longer than its thigh by this much.
    else if([23,24].every(i=>out[i].visibility>.3)&&long>1.05*Math.max(far(out[23],out[25]),far(out[24],out[26])))out[27].visibility=out[28].visibility=0
   }
  }
  for(const s of [0,1]){
   // Mouth corners are only a hint for the head, so they need the face to agree.
   const wrist=15+s,ankle=27+s,knee=25+s
   if(agrees)out[9+s]={...other[9+s]}
   if(agrees&&seen(wrist)&&far(out[wrist],other[wrist])<.3*size)for(const i of [17,19,21])out[i+s]={...other[i+s],x:other[i+s].x+out[wrist].x-other[wrist].x,y:other[i+s].y+out[wrist].y-other[wrist].y}
   if(!seen(ankle))continue
   const toe=31+s,heel=29+s,leg=seen(knee)?Math.max(.6*size,far(out[knee],out[ankle])):size
   const own=other&&[ankle,toe,heel].every(i=>other[i]?.visibility>.4)&&far(out[ankle],other[ankle])<.2*leg
   if(own)feet[s]={time,toe:sub(other[toe],other[ankle],leg),heel:sub(other[heel],other[ankle],leg)}
   // A foot out of MediaPipe's sight follows from the bend of the knee, keeps its last
   // direction or points at the camera.
   const lifted=bent(out,s),along=lifted&&own?lifted.toe.x*feet[s].toe.x+lifted.toe.y*feet[s].toe.y*aspect**2:0
   const wrong=lifted&&own&&lifted.flat>.6&&along<.6*Math.hypot(lifted.toe.x,lifted.toe.y*aspect)*Math.hypot(feet[s].toe.x,feet[s].toe.y*aspect)
   const kept=own&&!wrong?feet[s]:lifted||(feet[s]&&time-feet[s].time<1500?feet[s]:resting(out,s))
   out[toe]=add(out[ankle],kept.toe,leg,out[ankle].visibility*.95);out[heel]=add(out[ankle],kept.heel,leg,out[ankle].visibility*.95)
  }
  return {landmarks:out,agrees}
  function sub(p,q,k){return {x:(p.x-q.x)/k,y:(p.y-q.y)/k,z:(p.z-q.z)/k}}
  function add(p,d,k,visibility){return {x:p.x+d.x*k,y:p.y+d.y*k,z:p.z+d.z*k,visibility}}
  // A knee only bends backwards, so the thigh shows which side of the shin is its front.
  function bent(lm,s){
   const [h,k,a]=[23,25,27].map(i=>lm[i+s])
   if(!(h.visibility>.3&&k.visibility>.42))return null
   const t=[k.x-h.x,(k.y-h.y)*aspect],u=[a.x-k.x,(a.y-k.y)*aspect],shin=Math.hypot(...u)
   if(shin<.4*size)return null
   u[0]/=shin;u[1]/=shin
   const along=t[0]*u[0]+t[1]*u[1],n=[t[0]-along*u[0],t[1]-along*u[1]],side=Math.hypot(...n)
   if(side<.35*size)return null
   const flat=Math.min(1,side/(.75*size)),deep=-.4*Math.sqrt(1-flat*flat)
   // A foot held in the air hangs down a little from the right angle.
   const at=(front,down)=>({x:n[0]/side*front*flat+u[0]*down,y:(n[1]/side*front*flat+u[1]*down)/aspect})
   return {flat,toe:{...at(.4,.2),z:deep},heel:{...at(-.12,.1),z:-.3*deep}}
  }
  function resting(lm,s){
   // From behind, the person's left is on the left of the picture.
   const pair=[[23,24],[25,26],[27,28]].find(([a,b])=>seen(a)&&seen(b))
   const width=pair?(lm[pair[0]].x-lm[pair[1]].x)/size:.5,ahead=width<-.1?-1:1,out=(s?-1:1)*Math.sign(width||1)
   return {toe:{x:.07*out,y:.22*ahead/aspect,z:-.4*ahead},heel:{x:-.01*out,y:.06/aspect,z:.12*ahead}}
  }
 }
}
function second(look){
 let worker,ready=false,failed=false,finish=null,flipped=null
 const times=[]
 try{worker=new Worker('./movenet/worker.js?v=2')}catch{return null}
 const fail=()=>{failed=true;finish?.(null);worker.terminate()}
 worker.onerror=fail
 worker.onmessage=({data})=>{
  if(data.error)return fail()
  if(data.ready){ready=true;return}
  if(data.male!==undefined){if(data.broken)bodySex.fail();else bodySex.hear(data.male,performance.now());return}
  if(!data.points)return fail()
  if(look)bodySex.person(data.points.filter(p=>p.score>.4).length>3,performance.now())
  finish?.(data);finish=null
  if(times.push(data.ms)>9)times.shift()
 }
 worker.postMessage({kind:'body',only:window.smartXrayPoseModel})
 return {
  get ready(){return ready&&!failed},
  get ms(){return times.length<9?0:times.slice().sort((a,b)=>a-b)[4]},
  close(){finish?.(null);worker.terminate()},
  // Null when this picture has to do without: not loaded, broken or still on an older one.
  // turned: look at the picture upside down. The joints come back for the picture as it is.
  async run(frame,turned=false){
   if(!ready||failed||finish)return null
   if(turned){
    const w=frame.width||frame.videoWidth,h=frame.height||frame.videoHeight,ctx=(flipped??=document.createElement('canvas')).getContext('2d',{alpha:false})
    flipped.width=w;flipped.height=h
    ctx.translate(w,h);ctx.rotate(Math.PI);ctx.drawImage(frame,0,0,w,h)
    const answer=await this.ask(flipped,false)
    return answer&&{...answer,points:answer.points.map(p=>({...p,x:1-p.x,y:1-p.y}))}
   }
   return this.ask(frame,!!look)
  },
  async ask(frame,look){
   const image=await createImageBitmap(frame)
   return new Promise(resolve=>{finish=resolve;worker.postMessage({image,look:look&&bodySex.due(performance.now())},[image])})
  }
 }
}
export async function skeleton(video,gl){
 const main=await adaptive('pose',video,gl),helper=second(true),merge=fusion(),body=helper&&bodySource(),above=ownFeet(helper)
 // With the body AI in charge the others no longer hold up a picture. Every CHECK ms MoveNet confirms
 // the body, and every MASK ms MediaPipe adds the outline of the person.
 const CHECK=160,MASK=500
 let deep=false,checking=null,checked=-Infinity,masked=-Infinity,edge=null,helperMs=0
 async function confirm(frame,time,w,h,estimate){
  checked=time
  const drawn=time-masked>MASK
  if(drawn)masked=time
  // Both take their copy of the picture here, before it changes.
  const own=helper.run(frame),masks=drawn?main.run(frame,time).catch(()=>null):null
  try{
   const [data,answer]=await Promise.all([estimate,own]),points=answer?.points
   helperMs=answer?.ms||helperMs
   body.check(data,points,time,w,h)
   const lm=body.joints(data),other=(await masks)?.[0],mask=other?.mask
   if(mask&&lm&&points&&merge(points,other.landmarks?.[0],time,w,h).agrees)edge=outline(mask.data,mask.width,mask.height,lm)
  }catch(e){console.warn(e)}
  finally{checking=null}
 }
 return {
  close(){main.close();helper?.close();body?.close()},
  get deep(){return deep},
  get pace(){return deep?`AI 3D ${body.ms} ms · đối chiếu ${Math.round(helperMs)} ms · `:''},
  get gpu(){return main.gpu},
  get light(){return main.light},
  async run(frame,time){
   const w=frame.width||frame.videoWidth,h=frame.height||frame.videoHeight,steady=!!helper?.ready
   const feet=await above?.run(frame,time)
   if(feet){deep=false;return [feet]}
   deep=steady&&body.active(time)
   if(deep){
    const estimate=body.estimate(frame)
    if(!checking&&(body.doubtful||time-checked>CHECK))checking=confirm(frame,time,w,h,estimate)
    const data=await estimate,lm=body.joints(data),drawn=edge
    edge=null
    // Without a body there is nothing to wait for but MoveNet.
    if(!data)await checking
    above?.upright(lm,w,h)
    return [{landmarks:lm?[lm]:[],skeleton:true,ms:body.ms,outline:drawn,scale:data?.scale}]
   }
   const [[result],own]=await Promise.all([main.run(frame,time),helper?.run(frame)])
   const points=own?.points
   // Swapping detectors moves every joint a little, so a missed answer is not filled in.
   if(steady&&!points&&helper.ready)return [{landmarks:[],ms:result.ms}]
   const {landmarks,agrees}=merge(points,result.landmarks?.[0],time,w,h),mask=result.mask
   above?.upright(landmarks,w,h)
   return [{...result,mask:undefined,landmarks:landmarks?[landmarks]:[],skeleton:!!points,model:own?.model,
    outline:mask&&agrees?outline(mask.data,mask.width,mask.height,landmarks):null}]
  }
 }
}
// Somebody who films their own feet sees them upside down: toes up, knees at the lower edge. The detectors
// know people the right way up and find nothing or a wrong leg there, but MoveNet finds the legs once the
// picture is turned. Returns null as long as nothing speaks for this view.
const LOST=700,ASK=200
function ownFeet(helper){
 if(!helper||!/^(cổ|bàn) chân$/i.test(window.smartXrayRegionLabel||''))return null
 const read=footReader()
 let found=-Infinity,asked=-Infinity,doubt=false
 return {
  // Whether the usual view showed a leg. Clears lm of feet it cannot have seen.
  upright(lm,w,h){doubt=!lm||!onlyHanging(lm,h/w);return lm},
  async run(frame,time){
   const sure=time-found<LOST
   if(!helper.ready||!sure&&(!doubt||time-asked<ASK))return null
   asked=time
   const answer=await helper.run(frame,true),lm=answer&&read(answer.points,frame,time)
   if(lm)found=time
   return lm||sure?{landmarks:lm?[lm]:[],skeleton:true,ms:answer?.ms,model:answer?.model}:null
  }
 }
}
// Hand detector with the body detector beside it, which only tells where the wrists are.
const GUIDE_MS=90
export async function handSkeleton(video,gl){
 const main=await adaptive('hand',video,gl)
 let helper=second()
 return {
  close(){main.close();helper?.close()},
  get gpu(){return main.gpu},
  get light(){return main.light},
  async run(frame,time){
   // The wrists are a help, not a need: on a slow device the hands matter more.
   if(helper?.ms>GUIDE_MS){helper.close();helper=null}
   const [[result],own]=await Promise.all([main.run(frame,time),helper?.run(frame)])
   return [{...result,body:own?.points}]
  }
 }
}
