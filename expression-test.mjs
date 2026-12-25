import assert from 'node:assert/strict'
import * as T from 'three'
import {rig,trace} from './expression.js'
import {solveOpening} from './jaw.js'
const head=new T.Group()
for(const name of ['Mandible','Lower medial incisor.r','Upper medial incisor.r','Frontal bone','Palpebral part of orbicularis oculi.r','Orbicularis oris muscle.l']){
 const m=new T.Mesh(new T.BufferGeometry())
 m.geometry.setAttribute('position',new T.Float32BufferAttribute([20,-71,80,31,-5,73],3))
 m.name=name;m.userData.layer=head.children.length<4?0:2;head.add(m)
}
const r=rig(T,head),[jaw,tooth,upper,forehead,lid,lip]=head.children
const before=new T.Vector3(0,-75,80)
const open=solveOpening(36,20,0).angle
assert(open>.3&&open<.55)
const score=k=>({eyeBlinkLeft:1,mouthSmileRight:1,jawRight:.5}[k]||0)
r.animate(open,score)
assert(r.jawPoint(before.clone()).y<before.y-17)
assert(jaw.position.equals(tooth.position)&&jaw.quaternion.equals(tooth.quaternion))
assert(upper.position.length()===0&&forehead.position.length()===0)
assert(lid.geometry.attributes.position.getY(1)<-5)
assert(lip.geometry.attributes.position.getY(0)<-71)
r.animate(solveOpening(0,0,0).angle,()=>0)
assert(r.jawPoint(before.clone()).distanceTo(before)<1e-6)
let arcs=0
const ctx=new Proxy({canvas:{height:300},arc(){arcs++}},{get:(o,k)=>o[k]||(()=>{})})
const points=Array.from({length:478},(_,i)=>new T.Vector3(i,10,0))
trace(ctx,points,score,true,true)
assert.equal(arcs,3)
trace(ctx,points,()=>1,true,true)
assert.equal(arcs,3)
console.log('Jaw, teeth, muscles, independent eyelids and reset OK')
