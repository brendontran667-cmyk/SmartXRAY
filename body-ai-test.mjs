import assert from 'node:assert/strict'
import {landmarks,verify as compare,repair,TRUNK} from './body3d/landmarks.js'
// A person standing 3 m away, facing the camera, seen by a camera with a long lens.
const verify=(body,...rest)=>{const list=compare(body,...rest);return list&&repair(body,list)}
const w=640,h=480,focal=700,Z=3
const at={0:[0,-.75],3:[.07,-.77],4:[-.07,-.77],5:[.17,-.52],6:[-.17,-.52],7:[.22,-.25],8:[-.22,-.25],62:[.24,0],41:[-.24,0],9:[.0785,0],10:[-.0785,0],11:[.09,.42],12:[-.09,.42],13:[.09,.8],14:[-.09,.8]}
const person=(lift=0)=>{
 const flat=new Float32Array(140),deep=new Float32Array(210)
 for(let j=0;j<70;j++){const [x,y]=at[j]||[0,0];deep.set([x,y+lift,Z],3*j);flat.set([w/2+focal*x/Z,h/2+focal*(y+lift)/Z],2*j)}
 return {flat,deep,focal,w,h}
}
const COCO=[0,2,5,7,8,11,12,13,14,15,16,23,24,25,26,27,28]
const seen=(lm,change={})=>COCO.map(i=>({x:lm[i].x,y:lm[i].y,score:.8,...change[i]}))
{
 const {landmarks:lm,scale}=landmarks(person())
 assert(Math.abs((lm[23].x-lm[24].x)/scale/(TRUNK*1.077)-196/523)<1e-3,'hips as far apart as in the atlas')
 assert(lm[11].x>lm[12].x&&Math.abs(lm[11].z)<1e-6)
 assert(lm[11].visibility===.9&&lm[9].visibility===0)
 assert(Math.abs(((lm[23].y+lm[24].y)/2-(lm[11].y+lm[12].y)/2)*h/w/scale-.52*1.05)<.01&&TRUNK>.5)
}
{
 // Feet far below the picture must not be drawn.
 const {landmarks:lm}=landmarks(person(.5))
 assert(lm[11].visibility===.9&&lm[27].visibility<.35)
}
{
 const body=landmarks(person()),lm=body.landmarks
 assert.deepEqual(verify(body,seen(lm),w,h),lm)
 // The wrist follows the joint detector and takes the hand along; the other arm stays.
 const moved=verify(body,seen(lm,{15:{x:lm[15].x+.15,y:lm[15].y}}),w,h)
 assert(Math.abs(moved[15].x-lm[15].x-.15)<1e-6&&Math.abs(moved[19].x-lm[19].x-.15)<1e-6&&moved[16]===lm[16])
 assert.deepEqual(verify(body,seen(lm,{15:{x:lm[15].x+.15,score:.35}}),w,h)[15].x,moved[15].x)
 const unsure=verify(body,seen(lm,{15:{x:lm[15].x+.15,score:.2}}),w,h)
 assert(unsure[15].visibility<.35&&unsure[15].x===lm[15].x&&unsure[13]===lm[13],'an arm nobody confirms is left out')
 // Mixed up sides are no disagreement, another place is.
 const swapped=seen(lm).map((p,k)=>{const i=COCO[k];return i<11?p:{...p,x:lm[i%2?i+1:i-1].x}})
 assert.deepEqual(verify(body,swapped,w,h),lm)
 assert.equal(verify(body,seen(lm).map(p=>({...p,x:p.x-.3})),w,h),null)
}
assert.equal(landmarks(person()).landmarks.length,35)
console.log('body-ai ok')
