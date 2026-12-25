import assert from 'node:assert/strict'
import {Vector3 as V} from 'three'
import {faceFit,matchHands} from './detail-fit.js'
const project=p=>p.clone(), lm=Array.from({length:478},()=>new V())
for(const i of [33,133])lm[i].set(231,300,0)
for(const i of [263,362])lm[i].set(169,300,0)
lm[234].set(274.5,300,0);lm[454].set(125.5,300,0)
lm[152].set(200,200,0)
const face={faceLandmarks:[lm]},pose=[new V(200,260,0)]
const fit=faceFit(face,project,pose)
assert.deepEqual(new V(0,321,72).applyMatrix4(fit),new V(200,300,0))
assert.deepEqual(new V(0,221,72).applyMatrix4(fit),lm[152])
assert.equal(faceFit(face,project,[new V()]),null)
assert.equal(faceFit(null,project,pose),null)
const hand=x=>Array.from({length:21},(_,i)=>new V(x,i*5,0))
for(const [a,b] of [[100,300],[300,100]]){
 pose[15]=new V(a,1,4);pose[16]=new V(b,2,5)
 const hands=matchHands([hand(b),hand(a)],project,pose)
 assert.equal(hands.l.points[0].x,a)
 assert.equal(hands.r.points[0].x,b)
 assert.deepEqual(pose[19],new V(a,40,4))
 assert.deepEqual(matchHands([hand(600)],project,pose),{})
}
