// Worker with a second body detector. MediaPipe looks for a face first and guesses the
// rest from there, so it goes wrong on legs alone, backs and close-ups. MoveNet reads the
// joints straight from the picture, but gives no depth, hands or feet.
import * as tf from '@tensorflow/tfjs-core'
import {loadGraphModel} from '@tensorflow/tfjs-converter'
import {setWasmPaths} from '@tensorflow/tfjs-backend-wasm'
import '@tensorflow/tfjs-backend-webgl'
import '@tensorflow/tfjs-backend-cpu'
import {faceBox} from './facebox.js'
const base=new URL('./',location.href).href
const SIZE={thunder:256,lightning:192}
// The large model is steadier. Use it when it still leaves time for the picture.
const LARGE_MS=60
let engine=null
const median=a=>a.slice().sort((p,q)=>p-q)[a.length>>1]
// Backends are global, so detections and trials must take turns.
let queue=Promise.resolve()
const turn=job=>{const run=queue.then(job);queue=run.catch(()=>{});return run}
async function open(name,backend){
 const model=await loadGraphModel(base+'movenet-'+name+'.json')
 const size=SIZE[name],canvas=new OffscreenCanvas(size,size)
 const next={name,backend,size,canvas,ctx:canvas.getContext('2d',{alpha:false,willReadFrequently:true}),model},times=[]
 // The first runs compile and do not count. Detections continue between them.
 for(let i=0;i<5;i++)await turn(async()=>{const t=performance.now();await infer(next);if(i>1)times.push(performance.now()-t)})
 next.ms=median(times)
 return next
}
async function infer({backend,model,ctx,size}){
 if(tf.getBackend()!==backend){await tf.setBackend(backend);await tf.ready()}
 const pixels=ctx.getImageData(0,0,size,size)
 const output=tf.tidy(()=>model.execute(tf.expandDims(tf.browser.fromPixels(pixels))))
 try{return await output.data()}finally{output.dispose()}
}
async function detect(e,image){
 const {ctx,size}=e,{width:w,height:h}=image,side=Math.max(w,h),k=size/side,dx=(side-w)/2,dy=(side-h)/2
 ctx.fillStyle='#000';ctx.fillRect(0,0,size,size)
 ctx.drawImage(image,dx*k,dy*k,w*k,h*k)
 const v=await infer(e)
 return Array.from({length:17},(_,i)=>({x:(v[3*i+1]*side-dx)/w,y:(v[3*i]*side-dy)/h,score:v[3*i+2]}))
}
// Male or female from the face, once in a while. The crop follows eyes and nose, upright.
const FACE=112
let face=null
async function openFace(){
 const model=await loadGraphModel(base+'face.json')
 const canvas=new OffscreenCanvas(FACE,FACE)
 return {backend:'wasm',model,ctx:canvas.getContext('2d',{alpha:false,willReadFrequently:true})}
}
async function readFace(image,points){
 const crop=faceBox(points,image.width,image.height)
 if(!crop)return null
 face??=await openFace()
 const {ctx,model}=face,k=FACE/crop.side
 ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#808080';ctx.fillRect(0,0,FACE,FACE)
 ctx.translate(FACE/2,FACE/2);ctx.rotate(-crop.angle);ctx.scale(k,k);ctx.drawImage(image,-crop.x,-crop.y)
 if(tf.getBackend()!=='wasm'){await tf.setBackend('wasm');await tf.ready()}
 const pixels=ctx.getImageData(0,0,FACE,FACE)
 const output=tf.tidy(()=>model.execute(tf.expandDims(tf.sub(tf.div(tf.cast(tf.browser.fromPixels(pixels),'float32'),127.5),1))))
 try{return 1/(1+Math.exp(-(await output.data())[0]))}finally{output.dispose()}
}
function graphics(){
 try{
  const gl=new OffscreenCanvas(1,1).getContext('webgl2'),name=gl?.getExtension('WEBGL_debug_renderer_info')
  return !!gl&&!(name&&/swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(name.UNMASKED_RENDERER_WEBGL)))
 }catch{return false}
}
async function improve(){
 const use=next=>turn(()=>{engine.model.dispose();engine=next})
 if(graphics())try{const gpu=await open('lightning','webgl');if(gpu.ms<.8*engine.ms)await use(gpu);else gpu.model.dispose()}catch(e){console.warn(e)}
 if(engine.ms*3<=LARGE_MS)try{
  const large=await open('thunder',engine.backend)
  if(large.ms<=LARGE_MS)await use(large);else large.model.dispose()
 }catch(e){console.warn(e)}
}
onmessage=async({data:{kind,image,only,look}})=>{
 try{
  if(kind){
   setWasmPaths(base)
   await tf.setBackend('wasm');await tf.ready()
   // Start on the small model at once and replace it later if this device is fast enough.
   engine=await open(only||'lightning','wasm')
   postMessage({ready:true})
   if(!only)improve()
  }else await turn(async()=>{
   const t=performance.now(),points=await detect(engine,image)
   postMessage({points,ms:performance.now()-t,model:engine.name+'/'+engine.backend})
   // The joints have already left, so this only takes time from the next picture.
   if(look){
    let male=null,broken=false
    try{male=await readFace(image,points)}catch(e){console.warn(e);broken=true}
    postMessage({male,broken})
   }
  })
 }catch(e){postMessage({error:String(e)})}
 finally{image?.close()}
}
