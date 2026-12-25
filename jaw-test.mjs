import assert from 'node:assert/strict'
import * as T from 'three'
import {jawProfile,sculptJaw} from './jaw.js'
const points=[]
for(const i of [58,172,136])points[i]={x:-60,y:-76}
for(const i of [288,397,365])points[i]={x:60,y:-76}
const {jawWidth,jawDrop}=jawProfile(points,p=>p,1,1)
assert.ok(jawWidth>1.39&&jawWidth<1.41)
assert.equal(jawDrop,12)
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
assert.equal(positions.getY(0),-87)
assert.deepEqual([...positions.array.slice(6)],original.slice(6))
assert.deepEqual([...teeth.geometry.attributes.position.array],original)
shape(1,0)
assert.deepEqual([...positions.array],original)
