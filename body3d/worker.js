// Runs InstantHMR (one crop, with its kinematic fit) and hands each pose to the mesh worker, so the next
// picture can start while the previous body is still being built. Started without a mesh worker, it answers
// with the 70 body points instead: that is what the app uses.
import * as ort from 'onnxruntime-web/webgpu'
import {crop,follow,PoseFilter} from './geometry.js'
import {download} from './download.js'

const SIZE=288
const canvas=new OffscreenCanvas(SIZE,SIZE),ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
let network,meshes,skeleton,box=null,filter=new PoseFilter()

async function graphicsCard(){
 const adapter=await navigator.gpu?.requestAdapter({powerPreference:'high-performance'}).catch(()=>null)
 if(!adapter)return {ok:false,why:'trình duyệt không có WebGPU'}
 const {vendor='',architecture='',description=''}=adapter.info||{}
 const name=[vendor,architecture,description].filter(Boolean).join(' ')
 if(adapter.info?.isFallbackAdapter||/swiftshader|llvmpipe/i.test(name))return {ok:false,name,why:'máy không có card đồ họa'}
 if(!adapter.features.has('shader-f16'))return {ok:false,name,why:'card đồ họa không hỗ trợ số 16 bit'}
 return {ok:true,name}
}

async function start({model,device},port){
 meshes=port
 ort.env.wasm.wasmPaths=new URL('./',location.href).href
 // More threads need headers that GitHub Pages does not send.
 ort.env.wasm.numThreads=1
 const card=await graphicsCard()
 // The app has other detectors for devices without a usable card.
 if(device==='gpu'&&!card.ok)throw Error('AI 3D không chạy được: '+card.why)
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
 }catch(e){if(device==='gpu')throw e;gpu=false;why='card đồ họa báo lỗi: '+String(e.message||e).slice(0,200);model='nano'}
 if(!gpu){
  model=model==='auto'?'nano':model
  network=await open(model,'wasm')
 }
 if(!meshes)skeleton=await ort.InferenceSession.create(new Uint8Array(await (await fetch(new URL('joints.onnx',location.href))).arrayBuffer()),{executionProviders:['wasm']})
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

async function estimate({image,time,person,sent}){
 const {width:w,height:h}=image,f=1.05*Math.hypot(w,h)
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
 if(skeleton){
  image.close()
  const T=ort.Tensor,{joints_3d}=await skeleton.run({mhr_params:new T('float32',out.mhr_params,[1,204]),shape_params:new T('float32',out.shape_params,[1,45])})
  const deep=Float32Array.from(joints_3d.data,(v,i)=>v+out.cam_trans[i%3])
  return postMessage({flat:out.joints_2d,deep,focal:f,w,h,ms:performance.now()-prepared})
 }
 const pose=filter.next(Float32Array.from(out.mhr_params),time)
 meshes.postMessage({image,pose,shape:out.shape_params,shift:out.cam_trans,focal:f,sent,ai:inferred-prepared},[image])
 postMessage({free:true,box})
}

onmessage=async({data})=>{
 try{
  if(data.start)await start(data.start,data.meshes)
  else if(data.forget){box=null;filter=new PoseFilter()}
  else await estimate(data)
 }catch(e){data.image?.close?.();postMessage({error:String(e.message||e)})}
}
