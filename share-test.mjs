import assert from 'node:assert/strict'
import {sharing} from './body3d/share.js'
// cost(step) gives the time the AI needs with that much left out of the picture.
const run=(s,cost,n=20)=>{const log=[];for(let i=0;i<n;i++){s.update(cost(s.step));log.push(s.step)}return log}
let s=sharing()
run(s,()=>40);assert.equal(s.step,0,'a fast chip does both')
s=sharing();s.update(500);s.update(400);s.update(200);run(s,()=>45);assert.equal(s.step,0,'the slow first seconds say nothing')
let memory={};s=sharing(memory)
run(s,k=>[130,70,40][k]);assert.equal(s.step,1,'only as much as it takes');assert(!s.slow)
assert.equal(sharing(memory).step,1,'and known on the next visit')
s=sharing();run(s,k=>[160,120,60][k],40);assert.equal(s.step,2)
s=sharing();run(s,k=>[150,140,130][k],40);assert.equal(s.step,0,'nothing is left out for nothing');assert(s.slow,'and the person is told')
s=sharing();run(s,k=>[400,250,130][k],40);assert.equal(s.step,2,'a clear gain is kept');assert(s.slow)
s=sharing();run(s,()=>150,40);assert(s.slow);run(s,()=>40,1);assert(!s.slow)
// A chip that has cooled down gets the picture back, but one that cannot is asked only once.
s=sharing({step:1});run(s,()=>40,20);assert.equal(s.step,0)
s=sharing({step:1});const log=run(s,k=>k?40:120,80);assert.equal(s.step,1);assert.equal(log.filter((v,i)=>v!==log[i-1]).length,3)
s=sharing();for(let i=0;i<20;i++)s.update(150,false);assert.equal(s.step,0,'a light picture has nothing to give');assert(s.slow)
console.log('share ok')
