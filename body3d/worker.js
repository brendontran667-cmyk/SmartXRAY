// Runs InstantHMR (one crop, with its kinematic fit) and the MHR body graph off the main thread.
import * as ort from 'onnxruntime-web/webgpu'
import {crop,follow,PoseFilter} from './geometry.js'

// A fixed revision, so an update on the model page cannot change what this page measures.
const MODELS='https://huggingface.co/momolesang/InstantHMR/resolve/fcde80ffe1181c946ef99251484c80083e8faede/'
const SIZE=288
const canvas=new OffscreenCanvas(SIZE,SIZE),ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
let network,body,box=null,filter=new PoseFilter()

async function download(name,report){
 const url=MODELS+name,cache=await caches.open('instanthmr').catch(()=>null)
 const saved=await cache?.match(url)
 if(saved)return new Uint8Array(await saved.arrayBuffer())
 const reply=await fetch(url)
 if(!reply.ok)throw Error('Không tải được '+name+' ('+reply.status+')')
 const total=+reply.headers.get('content-length')||0,parts=[]
 let done=0
 for(const reader=reply.body.getReader();;){
  const {value,done:end}=await reader.read()
  if(end)break
  parts.push(value);done+=value.length;report(done,total)
 }
 const data=new Uint8Array(await new Blob(parts).arrayBuffer())
 // A full disk or private window only costs a second download.
 await cache?.put(url,new Response(data)).catch(()=>{})
 return data
}

async function graphicsCard(){
 const adapter=await navigator.gpu?.requestAdapter({powerPreference:'high-performance'}).catch(()=>null)
 if(!adapter)return {ok:false,why:'trình duyệt không có WebGPU'}
 const {vendor='',architecture='',description=''}=adapter.info||{}
 const name=[vendor,architecture,description].filter(Boolean).join(' ')
 if(!adapter.features.has('shader-f16'))return {ok:false,name,why:'card đồ họa không hỗ trợ số 16 bit'}
 return {ok:true,name}
}

async function start({model,device}){
 ort.env.wasm.wasmPaths=new URL('./',location.href).href
 // More threads need headers that GitHub Pages does not send.
 ort.env.wasm.numThreads=1
 const card=await graphicsCard()
 let gpu=device!=='cpu'&&card.ok,why=device==='cpu'?'':card.why||''
 const load=async name=>download(`instanthmr-${name}-fit1.onnx`,(done,total)=>postMessage({progress:{name,done,total}}))
 const open=async(name,backend)=>{
  const data=await load(name)
  postMessage({preparing:backend})
  const session=await ort.InferenceSession.create(data,{executionProviders:[backend]})
  try{
   // The first runs compile. A blank picture also shows whether this device returns usable numbers.
   for(let i=0;i<3;i++)await infer(session,new Uint8Array(SIZE*SIZE*3).fill(128),{cliff:[0,0,.5],square:[0,0,600,600]},{f:1500,w:1280,h:720})
  }catch(e){await session.release();throw e}
  return session
 }
 if(gpu)try{
  model=model==='auto'?'medium':model
  network=await open(model,'webgpu')
 }catch(e){gpu=false;why='card đồ họa báo lỗi: '+String(e.message||e).slice(0,200);model='nano'}
 if(!gpu){
  model=model==='auto'?'nano':model
  network=await open(model,'wasm')
 }
 body=await ort.InferenceSession.create(await download('mhr-body.onnx',()=>{}),{executionProviders:['wasm']})
 postMessage({ready:{model,backend:gpu?'webgpu':'cpu',card:card.name||'',why}})
}

async function infer(session,pixels,{cliff,square},{f,w,h}){
 const T=ort.Tensor
 const out=await session.run({
  image:new T('uint8',pixels,[1,SIZE,SIZE,3]),cliff_cond:new T('float32',cliff,[1,3]),
  crop_box:new T('float32',square,[1,4]),cam:new T('float32',[f,w/2,h/2],[1,3])})
 const read={}
 for(const name in out)read[name]=await out[name].getData()
 for(const name in read)if(!read[name].every(Number.isFinite))throw Error('kết quả không hợp lệ')
 return read
}

async function estimate({image,time,person}){
 const {width:w,height:h}=image,f=1.05*Math.hypot(w,h),began=performance.now()
 // The person's box follows the previous result. The joint detector starts it and corrects it when it drifts.
 if(person)box=person
 if(!box)return postMessage({image,empty:true},[image])
 const cut=crop(box,w,h,f),[x,y,side]=cut.square
 ctx.fillStyle='#000';ctx.fillRect(0,0,SIZE,SIZE)
 ctx.drawImage(image,-x*SIZE/side,-y*SIZE/side,w*SIZE/side,h*SIZE/side)
 const rgba=ctx.getImageData(0,0,SIZE,SIZE).data,pixels=new Uint8Array(SIZE*SIZE*3)
 for(let i=0,j=0;i<rgba.length;i+=4){pixels[j++]=rgba[i];pixels[j++]=rgba[i+1];pixels[j++]=rgba[i+2]}
 const prepared=performance.now(),out=await infer(network,pixels,cut,{f,w,h}),inferred=performance.now()
 box=follow(out.joints_2d,w,h)
 const pose=filter.next(Float32Array.from(out.mhr_params),time)
 const mesh=await body.run({mhr_params:new ort.Tensor('float32',pose,[1,204]),shape_params:new ort.Tensor('float32',out.shape_params,[1,45])})
 const vertices=Float32Array.from(mesh.vertices.data),joints=Float32Array.from(mesh.joints_3d.data),[tx,ty,tz]=out.cam_trans
 for(const a of [vertices,joints])for(let i=0;i<a.length;i+=3){a[i]+=tx;a[i+1]+=ty;a[i+2]+=tz}
 const ended=performance.now()
 postMessage({image,vertices,joints,points:out.joints_2d,box,focal:f,ms:{crop:prepared-began,ai:inferred-prepared,mesh:ended-inferred,all:ended-began}},[image,vertices.buffer,joints.buffer])
}

onmessage=async({data})=>{
 try{
  if(data.start)await start(data.start)
  else if(data.forget){box=null;filter=new PoseFilter()}
  else await estimate(data)
 }catch(e){data.image?.close?.();postMessage({error:String(e.message||e)})}
}
