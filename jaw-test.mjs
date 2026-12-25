import assert from 'node:assert/strict'
import * as T from 'three'
import {jawProfile,sculptJaw,solveOpening} from './jaw.js'
const points=[]
for(const i of [58,172,136])points[i]={x:-60,y:-76}
for(const i of [288,397,365])points[i]={x:60,y:-76}
const {jawWidth,jawDrop}=jawProfile(points,p=>p,1,1)
assert.ok(jawWidth>1.39&&jawWidth<1.41)
assert.equal(jawDrop,10)
const eye=new T.Group(),bone=new T.Mesh(),teeth=new T.Mesh()
bone.name='Mandible'
teeth.name='Lower teeth'
const original=[41,-75,20,-41,-75,20,0,-95,71,51,-25,5,20,-65,72,0,-80,74]
bone.geometry.setAttribute('position',new T.Float32BufferAttribute(original,3))
teeth.geometry=bone.geometry
eye.add(bone,teeth)
const shape=sculptJaw(eye)
shape(jawWidth,jawDrop)
const positions=bone.geometry.attributes.position
assert.ok(positions.getX(0)>57)
assert.equal(positions.getX(0),-positions.getX(1))
assert.equal(positions.getY(0),-85)
assert.deepEqual([...positions.array.slice(6)],original.slice(6))
assert.deepEqual([...teeth.geometry.attributes.position.array],original)
shape(1,0)
assert.deepEqual([...positions.array],original)
assert.equal(solveOpening(0,0,0).angle,0)
assert.ok(solveOpening(15,0,0).angle<.03)
for(const bite of [-6,0,6]){
 let previous=0
 for(const gap of [5,12,24,34,44]){
  const travel=gap*.54
  const {angle,chinShift}=solveOpening(gap,travel,bite)
  assert(angle>previous)
  previous=angle
  const tip=69.47*Math.sin(angle)+80.44*(Math.cos(angle)-1)+6*angle-chinShift*Math.cos(angle)
  assert(Math.abs(tip-travel)<.1)
  const teeth=82*Math.sin(angle)+(50-bite)*(Math.cos(angle)-1)+6*angle
  assert(teeth<gap && teeth>gap*.45)
 }
}
