// Turns each pose into the body surface and the 3D joints with the MHR body graph.
import * as ort from 'onnxruntime-web/webgpu'
import {download} from './download.js'

let body
async function build({image,pose,shape,shift:[tx,ty,tz],focal,sent,ai}){
 const began=performance.now()
 const out=await body.run({mhr_params:new ort.Tensor('float32',pose,[1,204]),shape_params:new ort.Tensor('float32',shape,[1,45])})
 const vertices=Float32Array.from(out.vertices.data),joints=Float32Array.from(out.joints_3d.data)
 for(const a of [vertices,joints])for(let i=0;i<a.length;i+=3){a[i]+=tx;a[i+1]+=ty;a[i+2]+=tz}
 postMessage({image,vertices,joints,focal,sent,ms:{ai,mesh:performance.now()-began}},[image,vertices.buffer,joints.buffer])
}

// One at a time and in order: a session cannot run twice at once.
let queue
onmessage=({data})=>{
 ort.env.wasm.wasmPaths=new URL('./',location.href).href
 ort.env.wasm.numThreads=1
 queue=(async()=>{body=await ort.InferenceSession.create(await download('mhr-body.onnx',()=>{}),{executionProviders:['wasm']});postMessage({built:true})})()
 queue.catch(e=>postMessage({error:String(e.message||e)}))
 data.poses.onmessage=({data})=>{queue=queue.then(()=>build(data)).catch(e=>{data.image.close();postMessage({error:String(e.message||e)})})}
}
