import {smoothHands} from './tracking.js'
import assert from 'node:assert/strict'
const pose=x=>Array.from({length:21},(_,i)=>({x,y:.3+i*.015,z:0}))
const [still,fast]=smoothHands([pose(.7),pose(.2)],[pose(.201),pose(.8)],16)
assert(still[9].x<.2005&&still[9].x>.2)
assert(fast[9].x>.797)
assert.equal(smoothHands([pose(.2)],[pose(.7)],16)[0][9].x,.7)
assert.equal(smoothHands([pose(.2)],[pose(.22)],300)[0][9].x,.22)
console.log('Jitter, rapid motion, swapped order, reacquisition OK')
