import {adaptive,smoothHands,workSize} from './tracking.js'
import assert from 'node:assert/strict'
const pose=x=>Array.from({length:21},(_,i)=>({x,y:.3+i*.015,z:0}))
const [still,fast]=smoothHands([pose(.7),pose(.2)],[pose(.201),pose(.8)],16)
assert(still[9].x<.2005&&still[9].x>.2)
assert(fast[9].x>.797)
assert.equal(smoothHands([pose(.2)],[pose(.7)],16)[0][9].x,.7)
assert.equal(smoothHands([pose(.2)],[pose(.22)],300)[0][9].x,.22)
assert.deepEqual(workSize(720,1280,720),[404,720])
assert.deepEqual(workSize(1280,720,720),[720,405])
assert.deepEqual(workSize(480,640,720),[480,640])
assert.deepEqual(workSize(640,480,640),[640,480])
// On a slow device the lighter model takes over without losing the frame in progress.
{
 const made=[]
 globalThis.createImageBitmap=async()=>({})
 globalThis.Worker=class{
  constructor(){made.push(this);this.closed=false}
  postMessage(m){
   if(m.kind)this.model=m.model
   setTimeout(()=>{if(!this.closed)this.onmessage({data:m.kind?{ready:true}:{landmarks:[],ms:this.model?200:60}})},m.kind?1:12)
  }
  terminate(){this.closed=true}
 }
 const pose=await adaptive('pose',{},{getExtension:()=>null})
 assert.equal(made[0].model,'pose-full')
 for(let i=0;i<16;i++){
  const frame=await Promise.race([pose.run({},i,false),new Promise(done=>setTimeout(done,500))])
  assert(frame,'frame '+i+' was lost while changing model')
 }
 assert.equal(made.length,2);assert.equal(made[1].model,undefined)
 assert(made[0].closed&&!made[1].closed)
 pose.close()
}
console.log('Jitter, rapid motion, swapped order, reacquisition OK')
