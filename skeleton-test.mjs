import assert from 'node:assert/strict'
import {fusion} from './skeleton.js'
const COCO=[0,2,5,7,8,11,12,13,14,15,16,23,24,25,26,27,28],w=640,h=480
// Standing, facing the camera: the person's left is on the right of the picture.
const body={0:[.5,.1],2:[.52,.08],5:[.48,.08],7:[.54,.1],8:[.46,.1],11:[.6,.25],12:[.4,.25],13:[.64,.4],14:[.36,.4],15:[.65,.52],16:[.35,.52],23:[.56,.55],24:[.44,.55],25:[.56,.72],26:[.44,.72],27:[.56,.88],28:[.44,.88]}
const moved=f=>COCO.map(i=>{const [x,y]=f(...body[i],i);return {x,y,score:.8}})
const other=f=>Array.from({length:33},(_,i)=>{const at=body[i]||body[i%2?27:28];const [x,y]=f(...at,i);return {x,y:y+(i>28?.03:0),z:i===11?.2:i===12?-.2:0,visibility:.95}})
const same=(x,y)=>[x,y]
{
 // Agreement: joints from MoveNet, depth from MediaPipe, feet attached to the ankle.
 const {landmarks:lm,agrees}=fusion()(moved((x,y)=>[x+.01,y]),other(same),0,w,h)
 assert(agrees)
 assert(Math.abs(lm[11].x-.61)<1e-9&&lm[11].z===.2)
 assert(Math.abs(lm[31].x-lm[27].x)<1e-9&&lm[31].visibility>.5)
}
{
 // MediaPipe standing on its head must not contribute anything.
 const {landmarks:lm,agrees}=fusion()(moved(same),other((x,y)=>[x,1-y]),0,w,h)
 assert(!agrees)
 assert(Math.abs(lm[25].y-.72)<1e-9&&lm[11].z===0)
 assert(lm[31].y>lm[27].y&&lm[31].z<0,'a foot without a direction points at the camera')
 assert.equal(lm[19].visibility,0)
}
{
 // Seen from behind while MediaPipe still reports a front view.
 const {landmarks:lm,agrees}=fusion()(moved((x,y)=>[1-x,y]),other(same),0,w,h)
 assert(!agrees&&lm[11].x<lm[12].x)
}
{
 // The side in front is remembered while MediaPipe is lost, and read from the face in profile.
 const join=fusion(),narrow=(x,y)=>[.5+(x-.5)*.3,y]
 join(moved(narrow),other(narrow),0,w,h)
 assert(join(moved(narrow),null,100,w,h).landmarks[11].z>0)
 const {landmarks:lm}=fusion()(moved((x,y,i)=>i?narrow(x,y):[.36,y]),null,0,w,h)
 assert(lm[11].z<lm[12].z)
}
{
 // A hip stuck to the lower edge is not a hip.
 const {landmarks:lm}=fusion()(moved((x,y,i)=>[x,i===23||i===24?.985:y]),null,0,w,h)
 assert(lm[23].visibility<.5&&lm[11].visibility>.5)
}
{
 // From the side, the arm that MoveNet sees better is the near one.
 const join=fusion(),side=moved((x,y)=>[.5+(x-.5)*.3,y]).map((p,i)=>COCO[i]===15?{...p,score:.2}:p)
 let lm
 for(let t=0;t<1500;t+=100)lm=join(side,null,t,w,h).landmarks
 assert(lm[12].z<lm[11].z,'the hidden left arm is behind')
}
{
 // A lifted leg: thigh forward, shin down and back. The foot points forward, not at the floor.
 const lifted=moved((x,y,i)=>i===23?[.8,.2]:i===25?[.6,.15]:i===27?[.42,.45]:[x,y])
 const {landmarks:lm}=fusion()(lifted,null,0,w,h)
 assert(lm[31].x<lm[27].x-.03&&lm[31].y<lm[27].y+.03)
}
{
 // Both ankles on the same foot: the unsure one is dropped.
 const twice=moved((x,y,i)=>i===26?[.9,.8]:i===25?[.6,.15]:i===27||i===28?[.42,.45]:[x,y]).map((p,i)=>COCO[i]===28?{...p,score:.4}:p)
 const {landmarks:lm}=fusion()(twice,null,0,w,h)
 assert(lm[27].visibility>.5&&lm[28].visibility===0)
}
assert.equal(fusion()(null,null,0,w,h).landmarks,null)
assert.equal(fusion()(undefined,other(same),0,w,h).landmarks[11].x,.6)
