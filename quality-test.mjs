import assert from 'node:assert/strict'
import {quality} from './quality.js'
// speed(q) gives the frame rate a device reaches with the current settings.
const run=(q,speed,seconds=30)=>{const log=[];for(let i=0;i<seconds;i++){q.update(speed(q));log.push(q.density.toFixed(2)+(q.rich?'+':''))}return log}
const state=q=>[+q.density.toFixed(2),q.rich]
let q=quality({ratio:2})
run(q,()=>30);assert.deepEqual(state(q),[2,true],'fast computer keeps everything')
let memory={}
q=quality({ratio:2,memory})
let log=run(q,q=>q.rich?12:29);assert.deepEqual(state(q),[1.25,false],'slow graphics go light');assert.equal(log[0],'1.25','in one step')
assert.deepEqual(state(quality({ratio:2,memory})),[1.25,false],'and start light next time')
memory={}
q=quality({ratio:2,memory})
log=run(q,()=>15);assert.deepEqual(state(q),[2,true],'a 15 fps camera is not blamed on drawing')
assert(log.slice(4).every(v=>v===log.at(-1)),'and the picture settles');assert(!memory.slow)
q=quality({ratio:2})
log=run(q,q=>q.rich?4:q.density>.9?6:9);assert.deepEqual(state(q),[.8,false],'very slow computer ends light')
assert(!log.slice(1).some(v=>v.endsWith('+')),'without going back up')
assert.deepEqual(state(quality({ratio:2,software:true})),[1.25,false],'no graphics card starts light')
q=quality({light:true,ratio:3})
assert.deepEqual(state(q),[1.25,false],'phones start light')
run(q,()=>30);assert.deepEqual(state(q),[1.5,true],'fast phone earns the full look')
q=quality({light:true,ratio:3})
log=run(q,q=>q.rich?14:30,60);assert.equal(q.rich,false,'slow phone returns to the light look')
assert(log.slice(12).every(v=>v===log.at(-1)),'and tries only once')
// Detection on the same graphics chip: the picture stays smooth while tracking slows down.
memory={}
q=quality({ratio:2,memory})
for(let i=0;i<20;i++)q.update(30,q.rich?110:45)
assert.deepEqual(state(q),[1.25,false],'a full look that slows detection is dropped');assert(memory.slow)
memory={};q=quality({ratio:2,memory});log=[]
for(let i=0;i<20;i++){q.update(30,100);log.push(q.rich)}
assert.deepEqual(state(q),[2,true],'slow detection alone does not cost the full look')
assert.equal(log.filter(v=>!v).length,4,'after one short comparison');assert(!memory.slow)
// A picture that skips camera frames is not smooth, even above 20 per second.
const seen=(q,speed,camera)=>{for(let i=0;i<20;i++)q.update(speed(q),0,camera)}
memory={};q=quality({ratio:2,memory});seen(q,q=>q.rich?21:30,30);assert.deepEqual(state(q),[1.25,false],'skipped camera frames cost the full look')
memory={};q=quality({ratio:2,memory});seen(q,()=>15,15);assert.deepEqual(state(q),[2,true],'a camera slow in dim light does not');assert(!memory.slow)
// Opening a region or loading the body AI stutters for a moment.
memory={};q=quality({ratio:2,memory});q.settle();for(let i=0;i<3;i++)q.update(9);run(q,()=>30);assert.deepEqual(state(q),[2,true],'a stutter while loading costs nothing');assert(!memory.slow)
q=quality({ratio:2,memory:{slow:true}});run(q,()=>15,3);assert(q.density<1.25);run(q,()=>30,40);assert.deepEqual(state(q),[1.25,false],'sharpness comes back after a hiccup')
console.log('quality ok')
