import assert from 'node:assert/strict'
import {Vector3 as V,Matrix4 as M} from 'three'
import {fitMatrix} from './torso.js'
import {headTransform} from './full.js'
const defaults={dx:0,dy:0,width:100,height:100,depth:100}
let count=0
for(const [shoulder,hip] of [[344,196],[385,175],[294,223],[358,240],[310,184]]){
 for(const scale of [.35,.65,1,1.5])for(const tilt of [-.27,0,.18]){
  const input=[[-shoulder/2,113],[shoulder/2,113],[-hip/2,-410],[hip/2,-410]].map(([x,y])=>new V(x,y,0).multiplyScalar(scale).applyAxisAngle(new V(0,0,1),tilt).add(new V(460,620,0)))
  const {matrix,shape}=fitMatrix(input,defaults)
  for(const [i,p] of input.entries()){
   const x=(i%2?-1:1)*(i<2?172:98)
   const v=new V(x,i<2?113:-410,-4).addScaledVector(i<2?shape.shoulders:shape.pelvis,x).applyMatrix4(matrix)
   assert(Math.hypot(v.x-p.x,v.y-p.y)<.01)
  }
  count++
 }
}
for(const w of [120,145,174]){
 const head=headTransform(new M().makeScale(-1,1,1),new V(-w/2,200,0),new V(w/2,200,0),new V(0,196,68))
 assert(new V(0,302,-12).applyMatrix4(head).distanceTo(new V(0,200,0))<1e-5)
 assert(Math.abs(new V(72.5,302,-12).applyMatrix4(head).x+w/2)<.01)
}
assert.equal(fitMatrix(Array.from({length:4},()=>new V()),defaults),undefined)
console.log(count,'synthetic torso cases, 3 head widths and missing pose OK')
import {partialFit} from './torso.js'
const point=p=>new V(p.x*500,p.y*500,0)
for(const [a,b] of [[11,12],[23,24],[13,15],[26,28],[7,8],[27,31]]){
 const lm=[]
 lm[a]={x:.25,y:.4,z:0,visibility:.95}
 lm[b]={x:.75,y:.48,z:0,visibility:.95}
 assert(partialFit(lm,point,defaults,true)?.matrix.elements.every(Number.isFinite))
 lm[b].visibility=.1
 assert.equal(partialFit(lm,point,defaults,true),undefined)
}
