import assert from 'node:assert/strict'
import {Vector3 as V} from 'three'
import {bodySizing,LENGTH} from './sizing.js'
import {outline} from './outline.js'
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
// Walking away is known from the measured distance, so the body need not be suspected of turning.
{
 const s=bodySizing(),at=k=>lm.map((p,i)=>i===25?{...p,y:lm[23].y+(lm[25].y-lm[23].y)*k}:p)
 for(let t=0;t<60;t++)s.update(at(1),point,null,33,.6)
 const full=s.unit
 for(let t=1;t<=20;t++)s.update(at(1-t/40),point,null,33,.6*(1-t/40))
 assert(Math.abs(s.unit/full-.5)<.02,'the size lags behind the distance: '+s.unit/full)
}
// Two thighs in one blob have no outline of their own.
mask.fill(1);assert.equal(outline(mask,w,h,lm).limbs['thigh.l'],undefined)
// A body standing on its head is a wrong detection. Lying down and leaning are not.
{
 const {upright}=await import('./sizing.js'),at=(s,h,e)=>{const l=[];for(const [i,[x,y]] of [[11,s],[12,s],[23,h],[24,h],[7,e],[8,e]])l[i]={x,y,z:0,visibility:.9};return l}
 assert(upright(at([.5,.4],[.5,.8],[.5,.2]),point));assert(upright(at([.3,.5],[.7,.5],[.15,.5]),point))
 assert(!upright(at([.5,.8],[.5,.4],[.5,.9]),point));assert(!upright(at([.5,.4],[.5,.8],[.5,.6]),point))
}
// The shoulder line follows the edge of the body, here 30 mm above a relaxed shoulder.
{
 const marks=Array.from({length:33},()=>({x:0,y:0,z:0,visibility:0})),blob=new Float32Array(w*h),s=bodySizing()
 marks[11]={x:492/w,y:250/h,z:0,visibility:.9};marks[12]={x:148/w,y:250/h,z:0,visibility:.9}
 for(let y=0;y<h;y++)for(let x=80;x<560;x++)if(250-y<78-Math.max(0,Math.abs(x-320)-160)*.8)blob[y*w+x]=1
 for(let t=0;t<90;t++)s.update(marks,point,{...outline(blob,w,h,marks)},33)
 for(const side of ['l','r'])assert(Math.abs(s.shoulder[side].lift[3]-(113+78-6-155))<4,'shoulder height '+s.shoulder[side].lift)
}
console.log('Outline and body sizes OK')
