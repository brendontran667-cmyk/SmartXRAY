import {adaptive} from './tracking.js'
import {outline} from './outline.js'
// Joins the two body detectors. MoveNet places the joints. MediaPipe adds what MoveNet does
// not know: depth, hands, feet and the person mask, as long as it sees the same body.
const COCO=[0,2,5,7,8,11,12,13,14,15,16,23,24,25,26,27,28]
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
// MoveNet scores of .3 are about as certain as a MediaPipe visibility of .5.
const certainty=s=>s<.3?s/.6:Math.min(1,.5+(s-.3)*2.2)
const blank=()=>({x:0,y:0,z:0,visibility:0})
export function fusion(){
 const front=[0,0],feet={}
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
  for(const [k,[a,b]] of [[11,12],[23,24]].entries()){
   if(agrees){const d=out[a].z-out[b].z;front[k]=Math.abs(d)>.3*size?Math.sign(d):front[k];continue}
   const half=.25*size*(front[k]||front[1-k])
   out[a].z=half;out[b].z=-half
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
   // A foot out of MediaPipe's sight keeps its last direction, then points at the camera.
   const kept=feet[s]&&time-feet[s].time<1500?feet[s]:resting(out,s)
   out[toe]=add(out[ankle],kept.toe,leg,out[ankle].visibility*.95);out[heel]=add(out[ankle],kept.heel,leg,out[ankle].visibility*.95)
  }
  return {landmarks:out,agrees}
  function sub(p,q,k){return {x:(p.x-q.x)/k,y:(p.y-q.y)/k,z:(p.z-q.z)/k}}
  function add(p,d,k,visibility){return {x:p.x+d.x*k,y:p.y+d.y*k,z:p.z+d.z*k,visibility}}
  function resting(lm,s){
   // From behind, the person's left is on the left of the picture.
   const pair=[[23,24],[25,26],[27,28]].find(([a,b])=>seen(a)&&seen(b))
   const width=pair?(lm[pair[0]].x-lm[pair[1]].x)/size:.5,ahead=width<-.1?-1:1,out=(s?-1:1)*Math.sign(width||1)
   return {toe:{x:.07*out,y:.22*ahead/aspect,z:-.4*ahead},heel:{x:-.01*out,y:.06/aspect,z:.12*ahead}}
  }
 }
}
function second(){
 let worker,ready=false,failed=false,finish=null
 const times=[]
 try{worker=new Worker('./movenet/worker.js?v=1')}catch{return null}
 const fail=()=>{failed=true;finish?.(null);worker.terminate()}
 worker.onerror=fail
 worker.onmessage=({data})=>{
  if(data.error)return fail()
  if(data.ready){ready=true;return}
  if(!data.points)return fail()
  finish?.(data);finish=null
  if(times.push(data.ms)>9)times.shift()
 }
 worker.postMessage({kind:'body',only:window.smartXrayPoseModel})
 return {
  get ready(){return ready&&!failed},
  get ms(){return times.length<9?0:times.slice().sort((a,b)=>a-b)[4]},
  close(){finish?.(null);worker.terminate()},
  // Null when this picture has to do without: not loaded, broken or still on an older one.
  async run(frame){
   if(!ready||failed||finish)return null
   const image=await createImageBitmap(frame)
   return new Promise(resolve=>{finish=resolve;worker.postMessage({image},[image])})
  }
 }
}
export async function skeleton(video,gl){
 const main=await adaptive('pose',video,gl),helper=second(),merge=fusion()
 return {
  close(){main.close();helper?.close()},
  get gpu(){return main.gpu},
  get light(){return main.light},
  async run(frame,time){
   const w=frame.width||frame.videoWidth,h=frame.height||frame.videoHeight,steady=!!helper?.ready
   const [[result],own]=await Promise.all([main.run(frame,time),helper?.run(frame)])
   const points=own?.points
   // Swapping detectors moves every joint a little, so a missed answer is not filled in.
   if(steady&&!points&&helper.ready)return [{landmarks:[],ms:result.ms}]
   const {landmarks,agrees}=merge(points,result.landmarks?.[0],time,w,h),mask=result.mask
   return [{...result,mask:undefined,landmarks:landmarks?[landmarks]:[],skeleton:!!points,model:own?.model,
    outline:mask&&agrees?outline(mask.data,mask.width,mask.height,landmarks):null}]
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
