// The body AI as a source of joints for the app. It needs a graphics card, a download of about
// 85 MB on first use and an explicit choice, which is remembered on this device.
import {fromDetector} from './geometry.js'
import {landmarks,verify,repair} from './landmarks.js'
const KEY='body-ai',TOO_SLOW=120,LOST=1200,REST=4000
let worker=null,state='off',note='',listener=null,answer=null,pace=[]
const set=(next,text='')=>{state=next;note=text;listener?.({state,note})}
const wanted=()=>{try{return localStorage.getItem(KEY)==='1'}catch{return false}}
const middle=a=>a.slice().sort((p,q)=>p-q)[a.length>>1]

function end(next,text){
 worker?.terminate();worker=null;pace=[]
 answer?.(null);answer=null
 set(next,text)
}
export function load(){
 if(worker||state==='failed'||!wanted())return
 set('loading','Đang chuẩn bị…')
 try{worker=new Worker('./thu-ai-3d/worker.js?v=3')}catch{return end('failed','Trình duyệt không chạy được AI 3D')}
 worker.onerror=()=>end('failed','AI 3D gặp lỗi, đang dùng cách bám thường')
 worker.onmessage=({data})=>{
  if(data.error)return end('failed',data.error)
  if(data.progress){const {done,total}=data.progress;return set('loading','Đang tải '+Math.round(done/1e6)+(total?'/'+Math.round(total/1e6):'')+' MB')}
  if(data.preparing)return set('loading','Đang khởi động…')
  if(data.ready)return set('ready')
  answer?.(data);answer=null
 }
 worker.postMessage({start:{model:'auto',device:window.smartXrayBodyDevice||'gpu'}})
}
export const bodyAI={
 watch(f){listener=f;f({state,note})},
 get chosen(){return wanted()},
 get loading(){return state==='loading'},
 // Why the other detectors are in charge, for the measuring panel.
 get idle(){return state==='failed'?(note||'AI 3D dừng'):state==='loading'?'AI 3D đang tải':state==='ready'?'AI 3D tạm nghỉ':'AI 3D tắt'},
 choose(on){
  try{on?localStorage.setItem(KEY,'1'):localStorage.removeItem(KEY)}catch{}
  end('off')
  if(on)load()
 }
}

// One per camera session. The worker itself stays, because loading it takes seconds.
export function bodySource(){
 load()
 // repairs is null as long as nobody has confirmed where the body is.
 let person=null,placed=false,lostAt=0,rest=0,repairs=null
 const forget=()=>{placed=false;repairs=null;worker?.postMessage({forget:true})}
 if(state==='ready')forget()
 return {
  // Whether this source answers now. Otherwise the detectors of the app do.
  active:time=>state==='ready'&&time>=rest,
  // Unconfirmed or repaired bodies are compared with every picture there is time for.
  get doubtful(){return !repairs||repairs.length>0},
  get ms(){return pace.length?Math.round(middle(pace)):0},
  close(){answer?.(null);answer=null;if(state==='ready')forget()},
  async estimate(frame){
   if(answer||state!=='ready')return null
   const box=placed?null:person
   if(!placed&&!box)return null
   const image=await createImageBitmap(frame)
   if(state!=='ready'||answer){image.close();return null}
   placed=true
   const data=await new Promise(resolve=>{answer=resolve;worker.postMessage({image,person:box},[image])})
   if(!data?.flat){placed=false;return null}
   pace.push(data.ms)
   if(pace.length>20)pace.shift()
   if(pace.length===20&&middle(pace)>TOO_SLOW)end('failed','Máy này chạy AI 3D quá chậm, đang dùng cách bám thường')
   return landmarks(data)
  },
  // Compares a body with the 17 joints of the same picture. The answer counts for the next pictures.
  check(body,points,time,w,h){
   if(!points)return
   person=points.filter(p=>p.score>.3).length<3?null:fromDetector(points,w,h)
   const found=body&&person?verify(body,points,w,h):null
   if(found){repairs=found;lostAt=0;return}
   if(body)forget()
   // Somebody is there and the AI keeps missing them: let the other detectors try for a while.
   if(!person)lostAt=0
   else{lostAt||=time;if(time-lostAt>LOST){lostAt=0;rest=time+REST}}
  },
  joints:body=>body&&repairs?repair(body,repairs):null
 }
}
