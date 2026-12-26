import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export async function optimize(T,eye){
 const meshes=eye.children
 const groups=new Map(),output=[]
 for(const m of meshes){
  if(m.userData.layer===2||m.name==='Mandible'){output.push(m);continue}
  const key=m.userData.layer===1?'Brain':/^Lower /.test(m.name)?'Lower teeth':'Skull'
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(m)
 }
 for(const [key,parts] of groups){
  const mesh=parts[0].clone()
  mesh.name=key;mesh.geometry=mergeGeometries(parts.map(m=>m.geometry))
  if(!mesh.geometry)throw Error('Cannot combine AR meshes')
  output.push(mesh)
 }
 eye.clear();eye.add(...output)
}
// Size of the copy given to the detectors. MediaPipe aborts when the person mask is not a
// multiple of four wide, as with 405x720 from the upright camera of a phone.
export function workSize(width,height,limit=Infinity){
 const k=Math.min(1,limit/Math.max(width,height))
 return [Math.max(4,4*Math.round(width*k/4)),Math.round(height*k)]
}
export async function parallel(kinds=['face','hand'],delegate,model){
 const workers=kinds.map(()=>new Worker('./tracker.js?v=7'))
 function request(i,msg){
  const w=workers[i]
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('Tracking timeout')),msg.kind?30000:10000)
   w.onmessage=({data})=>{clearTimeout(timer);data.error?reject(Error(data.error)):resolve(data)}
   w.onerror=e=>{clearTimeout(timer);reject(Error(e.message))}
   w.postMessage(msg,msg.image?[msg.image]:[])
  })
 }
 const close=()=>workers.forEach(w=>w.terminate())
 try{
  await Promise.all(kinds.map((kind,i)=>request(i,{kind,delegate,model})))
  return {close,run:async(frame,time,hands)=>{
   const count=hands?(kinds.includes("face")&&kinds.includes("hand")?2:1):1
   const images=await Promise.all(Array.from({length:count},()=>createImageBitmap(frame)))
   return Promise.all(images.map((image,i)=>request(i,{image,time})))
  }}
 }catch(e){close();throw e}
}
// Start on the processor, then try the graphics chip in a second worker on the same
// frames. Switch only if it agrees with the processor and is clearly faster here.
let gpuRejected=false,light=false
export async function adaptive(kind,video,gl){
 const name=gl.getExtension('WEBGL_debug_renderer_info')
 // Without graphics hardware the trial only takes time away from the picture.
 if(typeof OffscreenCanvas==='undefined'||name&&/swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(name.UNMASKED_RENDERER_WEBGL)))gpuRejected=true
 // The full pose model shakes far less when only the upper body is in view.
 const model=()=>kind==='pose'&&!light?'pose-full':undefined
 let main,trial=null,closed=false,waiting=0,frames=0,lighter=null
 const recent=[]
 const slow=[],fast=[],median=a=>a.slice().sort((x,y)=>x-y)[a.length>>1]
 const end=()=>{trial?.close();trial=null;gpuRejected=true}
 // A replaced worker finishes the frame it is on, otherwise that frame never returns.
 const retire=w=>Promise.resolve(w.running).catch(()=>{}).then(()=>w.close())
 // Compile shaders while the loading indicator is shown, within a limited time.
 const warm=gpuRejected?null:parallel([kind],'GPU',model()).then(async w=>{
  if(closed)return w.close()
  trial=w;waiting++
  try{await w.run(video,performance.now(),false)}catch{if(trial===w)end()}finally{waiting--}
 }).catch(()=>{gpuRejected=true})
 try{main=await parallel([kind],undefined,model())}catch(e){closed=true;trial?.close();throw e}
 if(warm)await Promise.race([warm,new Promise(resolve=>setTimeout(resolve,2500))])
 function gap(a,b){
  const list=a.landmarks||[],other=b.landmarks||[]
  if(!list.length||!other.length)return null
  return Math.min(...other.map(l=>l.reduce((s,p,i)=>s+Math.hypot(p.x-list[0][i].x,p.y-list[0][i].y),0)/l.length))
 }
 async function compare(copy,time,reference){
  const worker=trial
  waiting++
  try{
   const [r]=await worker.run(copy,time,false)
   if(closed||worker!==trial)return
   const [result]=await reference,distance=gap(result,r)
   if(closed||worker!==trial)return
   // The landmark model compiles with the first subject.
   if(++frames<3)return
   if(frames>90)return end()
   if(distance===null)return
   if(!(distance<.06)||!(r.ms>0))return end()
   slow.push(result.ms);fast.push(r.ms)
   if(fast.length<10)return
   if(median(fast)>median(slow)*.75)return end()
   const old=main
   main=trial;trial=null;main.gpu=true
   retire(old)
  }catch{if(worker===trial)end()}
  finally{waiting--}
 }
 // Too slow on this device: a steadier model is no help if it only sees a few frames.
 function relieve(ms){
  if(!model()||main.gpu||trial||lighter||!(ms>0))return
  recent.push(ms)
  if(recent.length<12)return
  if(median(recent)<130){recent.length=0;return}
  light=true
  lighter=parallel([kind]).then(w=>{
   if(closed)return w.close()
   const old=main
   main=w;retire(old)
  }).catch(()=>{light=false})
 }
 return {
  close(){closed=true;main.close();trial?.close()},
  get gpu(){return !!main.gpu},
  get light(){return kind==='pose'&&light},
  async run(frame,time){
   const worker=main,reference=worker.run(frame,time,false)
   worker.running=reference
   if(trial&&!waiting)compare(frame,time,reference)
   try{
    const result=await reference
    if(worker===main)relieve(result[0].ms)
    return result
   }catch(e){
    if(closed||!worker.gpu)throw e
    gpuRejected=true;worker.close();main=await parallel([kind],undefined,model())
    if(closed){main.close();throw e}
    return main.run(frame,time,false)
   }
  }
 }
}
export function smoothHands(previous,current,dt){
 const used=new Set()
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
 return current.map(hand=>{
  const old=previous.filter(h=>!used.has(h)).sort((a,b)=>distance(hand[9],a[9])-distance(hand[9],b[9]))[0]
  if(!old||dt>180||distance(hand[9],old[9])>.17)return hand
  used.add(old)
  const size=Math.max(.03,distance(hand[5],hand[17]),distance(hand[0],hand[9]))
  return hand.map((p,j)=>{
   const a=old[j],motion=distance(a,p)/size
   const k=1-Math.exp(-dt*(.014+motion*.9))
   return {x:a.x+k*(p.x-a.x),y:a.y+k*(p.y-a.y),z:a.z+k*(p.z-a.z)}
  })
 })
}
