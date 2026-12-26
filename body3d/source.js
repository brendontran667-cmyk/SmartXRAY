// The body AI as a source of joints for the app. It needs a graphics card, a download of about
// 85 MB on first use and an explicit choice, which is remembered on this device.
import {fromDetector} from './geometry.js'
import {landmarks,verify,repair} from './landmarks.js'
import {sharing} from './share.js'
const KEY='body-ai',STEP='body-ai-step',FIRST='body-ai-first',USELESS=400,LOST=1200,REST=4000
const kept=key=>{try{return localStorage.getItem(key)}catch{return null}}
const keep=(key,value)=>{try{value?localStorage.setItem(key,value):localStorage.removeItem(key)}catch{}}
let worker=null,state='off',note='',listener=null,answer=null,pace=[],news=[],crawl=0,typical=0,told=''
const newShare=()=>sharing({get step(){return +kept(STEP)||0},set step(v){keep(STEP,v?String(v):'')}})
let share=newShare()
const lookFirst=()=>kept(FIRST)==='look'
const tell=()=>listener?.({state,note:note||(state==='ready'?standing():''),choice:state==='ready'&&(share.step>0||lookFirst()),lookFirst:lookFirst()})
const set=(next,text='')=>{state=next;note=text;tell()}
const wanted=()=>kept(KEY)==='1'
const middle=a=>a.slice().sort((p,q)=>p-q)[a.length>>1]

// What the AI costs on this device and what was left out for it, in the words of the switch.
function standing(){
 const pays=typical?`AI 3D mất ${typical} ms mỗi hình`:'AI 3D đang chạy'
 if(lookFirst())return `Ưu tiên đồ họa. ${pays}${typical>85?', nên xương có thể theo chậm hơn':''}.`
 if(share.slow)return `${pays} trên máy này, kể cả với đồ họa nhẹ. Bạn có thể giữ, hoặc tắt để bám nhanh hơn.`
 return 'Đang dùng cho xương và cơ, trừ bàn tay.'+['',' Đã bớt bóng đổ để AI chạy kịp.',' Đã chuyển sang đồ họa nhẹ để AI chạy kịp.'][share.step]
}
function end(next,text){
 worker?.terminate();worker=null;pace=[];news=[];crawl=typical=0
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
  if(data.ready){share.settle();return set('ready')}
  answer?.(data);answer=null
 }
 worker.postMessage({start:{model:'auto',device:window.smartXrayBodyDevice||'gpu'}})
}
export const bodyAI={
 watch(f){listener=f;tell()},
 get chosen(){return wanted()},
 get loading(){return state==='loading'},
 // Why the other detectors are in charge, for the measuring panel.
 get idle(){return state==='failed'?(note||'AI 3D dừng'):state==='loading'?'AI 3D đang tải':state==='ready'?'AI 3D tạm nghỉ':'AI 3D tắt'},
 choose(on){
  keep(KEY,on?'1':'')
  end('off')
  if(on){share=newShare();load()}
 },
 // The person decides what gives way when the graphics chip cannot do both.
 prefer(look){keep(FIRST,look?'look':'');keep(STEP,'');share=newShare();tell()},
 // Asked once a second by the picture: how much to leave out. rich: whether it has the full look now.
 ease(rich){
  if(state!=='ready')return 0
  // Enough answers for a fair value; a very slow AI gives few.
  if(news.length>=5||news.reduce((a,b)=>a+b,0)>1500){
   const ms=middle(news);news=[];typical=Math.round(ms)
   if(!lookFirst())share.update(ms,rich)
   crawl=ms>USELESS?crawl+1:0
   if(crawl>=5){end('failed',`AI 3D mất ${Math.round(ms)} ms mỗi hình trên máy này nên đã dừng, đang dùng cách bám thường. Tắt rồi bật lại để thử lại.`);return 0}
   const now=share.step+' '+share.slow+' '+Math.round(typical/20);if(now!==told){told=now;tell()}
  }
  return lookFirst()?0:share.step
 }
}

// One per camera session. The worker itself stays, because loading it takes seconds.
export function bodySource(){
 load()
 // repairs is null as long as nobody has confirmed where the body is.
 let person=null,placed=false,lostAt=0,rest=0,repairs=null
 const forget=()=>{placed=false;repairs=null;worker?.postMessage({forget:true})}
 if(state==='ready')forget()
 share.settle();news=[]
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
   news.push(data.ms)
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
