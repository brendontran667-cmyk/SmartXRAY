import assert from 'node:assert/strict'
import {continuity} from './continuity.js'
const c=continuity()
const p=(x,visibility=1)=>({x,y:.5,z:0,visibility})
const pose=(v,t)=>c.pose(v==null?[]:[p(.4,v)],t,33,640,480)
assert.equal(pose(.45,0),null)
assert.ok(pose(.8,30))
assert.ok(pose(.45,65))
assert.ok(pose(null,100))
assert.ok(pose(.2,220))
assert.equal(pose(null,240),null)
const hand=(xs,t)=>c.hand({landmarks:xs.map(x=>Array.from({length:21},()=>p(x)))},t,33).hand
assert.equal(hand([.2,.8],0)[0].x,.2)
assert.equal(hand([.8,.2],30)[0].x,.2)
assert.equal(hand([.8],75)[0].x,.2)
assert.equal(hand([],145)[0].x,.2)
assert.equal(hand([],210),null)
assert.equal(hand([.8],240)[0].x,.8)
