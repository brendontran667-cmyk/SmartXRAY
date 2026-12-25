import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {Vector3 as V} from 'three'
import {bodySizing,LENGTH} from './sizing.js'
const outline=createRequire(import.meta.url)('./docs/outline.js')
// A thigh 60 px wide whose landmarks sit 8 px off its middle.
const w=640,h=480,mask=new Float32Array(w*h)
for(let y=60;y<440;y++)for(let x=300;x<360;x++)mask[y*w+x]=1
const lm=Array.from({length:33},()=>({x:0,y:0,z:0,visibility:0}))
lm[23]={x:322/w,y:100/h,z:0,visibility:.9};lm[25]={x:322/w,y:314/h,z:0,visibility:.9}
const o=outline(mask,w,h,lm).limbs['thigh.l']
assert(Math.abs((o.left+o.right)*w-60)<2)
const point=p=>new V((.5-p.x)*w,(.5-p.y)*h,-p.z*w),sizes=bodySizing()
for(let t=0;t<90;t++)sizes.update(lm,point,{...outline(mask,w,h,lm)},33)
assert(Math.abs(sizes.unit-214/LENGTH.thigh)<.01)
assert(Math.abs(sizes.girth.thigh-60/sizes.unit/155)<.05)
const points=lm.map(p=>p.visibility?point(p):null)
sizes.centre(points)
assert(Math.abs(points[25].x-point({x:330/w,y:0,z:0}).x)<3,'joint not centred in the limb')
// Pointing the limb at the camera for half a second must not shrink the body.
const before=sizes.unit,short=lm.slice();short[25]={...lm[25],y:150/h}
for(let t=0;t<15;t++)sizes.update(short,point,null,33)
assert(sizes.unit>before*.5)
// Two thighs in one blob have no outline of their own.
mask.fill(1);assert.equal(outline(mask,w,h,lm).limbs['thigh.l'],undefined)
console.log('Outline and body sizes OK')
