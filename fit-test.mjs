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

// Shoulder and hip views: a whole girdle from the joint pair, or one side hung from its joint.
{
 const {partialFit,reanchor,torsoWarp,earCentre}=await import('./torso.js')
 const values={width:100,height:100,depth:100,dx:0,dy:0}
 const point=p=>new V((.5-p.x)*1000,(.5-p.y)*1000,0)
 const joints={arm:[11,13,[172,113,-25],[222,-169,-30]],thigh:[23,25,[98,-410,-22],[82,-837,-25]]}
 const frame=marks=>{const lm=[];for(const [i,x,y] of marks)lm[i]={x,y,z:0,visibility:.9};return lm}
 const fit=(marks,region)=>{const lm=frame(marks);return [partialFit(lm,point,values,true,region,true),lm.map(p=>p&&point(p))]}
 const near=(m,v,p)=>assert(new V(...v).applyMatrix4(m).setZ(0).distanceTo(p)<12,'joint off its landmark')
 for(const [region,view,a,b,atlas] of [['Vai',0,11,13,[172,113,-25]],['Hông',5,23,25,[98,-410,-22]]]){
  // Facing the camera, then facing away: always upright.
  for(const x of [.65,.35]){
   const [pose,points]=fit([[a,x,.4],[a+1,1-x,.4],[b,x,.8],[b+1,1-x,.8]],region)
   assert.equal(pose.pair,a+'-'+(a+1))
   assert(pose.matrix.elements[5]>0)
   near(pose.matrix,atlas,points[a])
  }
  // No elbow or knee in the picture.
  let [pose,points]=fit([[a,.65,.6],[a+1,.35,.6]],region)
  assert(!Object.keys(reanchor(pose.matrix,points,pose.partial,view,joints)).includes('l'))
  assert(points[b].estimated&&points[b].y<points[a].y)
  // One side only: that side is placed, the other is not invented.
  ;[pose,points]=fit([[a,.45,.35],[b,.5,.8]],region)
  const trunks=reanchor(pose.matrix,points,pose.partial,view,joints)
  assert.equal(pose.partial,'local');assert(trunks.l&&!trunks.r)
  near(trunks.l,view?atlas:[atlas[0]+17,atlas[1],atlas[2]],points[a])
  assert(!Object.keys(reanchor(pose.matrix,points,pose.partial,2,joints)).includes('l'))
 }
 console.log('Shoulder and pelvic girdle placement OK')
}

// Spine: straight down from uneven shoulders, and a neck that ends under the skull.
{
 const {partialFit,torsoWarp,earCentre}=await import('./torso.js')
 const point=p=>new V((.5-p.x)*1000,(.5-p.y)*1000,0)
 for(const [ears,drop] of [[.5,0],[.5,.06],[.56,0],[.44,-.06]]){
  const lm=[];for(const [i,x,y] of [[0,ears,.14],[7,ears+.05,.12],[8,ears-.05,.12],[11,.68,.45+drop],[12,.32,.45-drop]])lm[i]={x,y,z:0,visibility:.9}
  const pose=partialFit(lm,point,defaults,true,'Cột sống',true),warp=torsoWarp()
  warp.update(pose.shape,16,pose.matrix,earCentre(lm,point))
  const at=y=>warp.midline(y).applyMatrix4(pose.matrix)
  const skull=at(273),waist=at(-300)
  assert(Math.abs(skull.x-point({x:ears,y:0}).x)<16,'neck beside the head')
  assert(skull.y<380&&skull.y>300,'neck does not reach the skull base')
  assert(Math.abs(waist.x-at(113).x)<100,'spine swings with one raised shoulder')
 }
 console.log('Spine curve OK')
}

// Turning to profile: the shoulder pair collapses on screen, yet the trunk must stay
// upright and keep turning instead of facing the camera again.
{
 const {partialFit}=await import('./torso.js'),{settle}=await import('./sizing.js'),{farSide,sideFade}=await import('./full.js')
 const point=p=>new V((.5-p.x)*1000,(.5-p.y)*1000,-p.z*1000)
 for(const sign of [1,-1])for(const yaw of [0,30,60,80,88,90,95])for(const slip of [-.012,0,.012]){
  const a=sign*yaw*Math.PI/180,lm=[]
  // Depth is understated and the shoulders are not quite level, as detected.
  for(const [i,x,y] of [[11,172,slip],[12,-172,-slip],[7,60,-.27],[8,-60,-.27],[0,0,-.25]])lm[i]={x:.5+x*Math.cos(a)/1000,y:.5+y,z:.7*x*Math.sin(a)/1000,visibility:.9}
  const fit=settle(lm,point,1),pose=partialFit(fit,point,defaults,true,'Vai',true,'',1)
  assert.equal(pose?.pair,'11-12','the shoulders were dropped at '+yaw)
  const x=new V().setFromMatrixColumn(pose.matrix,0).normalize(),y=new V().setFromMatrixColumn(pose.matrix,1).normalize()
  assert(y.y>.97,'the trunk tips over at '+yaw)
  const got=Math.atan2(-x.z,-x.x)*180/Math.PI
  assert(Math.abs(got-sign*yaw)<(yaw?22:4),'turned '+got+' instead of '+sign*yaw)
  const far=sideFade(farSide(pose.matrix,fit.map(p=>p&&point(p)),1),'girdle',sign>0?'l':'r'),near=sideFade(farSide(pose.matrix,[],1),'girdle',sign>0?'r':'l')
  assert.equal(near,1);assert(yaw<=30?far===1:yaw>=80?far<.2:true)
 }
 // A hanging far arm shows beside the body in a slight turn and is hidden behind it in a deep one.
 for(const [yaw,seen] of [[20,true],[75,false]]){
  const c=Math.cos(yaw*Math.PI/180),n=Math.sin(yaw*Math.PI/180),root=new M().makeBasis(new V(-c,0,-n),new V(0,1,0),new V(-n,0,c)),points=[]
  for(const [i,x,y] of [[11,172,113],[13,222,-169],[12,-172,113],[14,-222,-169]])points[i]=new V(x,y,0).applyMatrix4(root)
  const {l,r}=farSide(root,points,1),hidden=Math.min(l.arm,r.arm)
  assert(seen?hidden===1:hidden<.2,'far arm at '+yaw+': '+hidden)
 }
 console.log('Turning to profile OK')
}

// Without real depth the two shoulders still show a profile, and with only one arm in
// sight the trunk stays turned instead of opening towards the camera.
{
 const {partialFit,acrossTrunk}=await import('./torso.js'),point=p=>new V((.5-p.x)*1000,(.5-p.y)*1000,-p.z*1000)
 for(const sign of [1,-1]){
  const lm=[],set=(i,x,y,z)=>lm[i]={x:.5+x/1000,y:.5+y/1000,z:z/1000,visibility:.9}
  set(11,2,-3,sign*60);set(12,-2,3,-sign*60);set(13,2,280,sign*60)
  const memory={age:0},side=partialFit(lm,point,defaults,true,'Vai',true,'',1,memory)
  assert.equal(side?.pair,'11-12','the shoulders were dropped in profile')
  memory.across=acrossTrunk(side.matrix);assert(memory.across.z*sign>.9,'turned to the wrong side')
  lm[11].z=lm[12].z=0
  assert(acrossTrunk(partialFit(lm,point,defaults,true,'Vai',true,'',1,memory).matrix).z*sign>.9,'flat shoulders forgot the turn')
  lm[12].visibility=.2
  const arm=partialFit(lm,point,defaults,true,'Vai',true,'',1,memory)
  assert.equal(arm.partial,'local');assert(acrossTrunk(arm.matrix).z*sign>.9,'one arm turned the trunk to the camera')
 }
 console.log('Profile without depth OK')
}

// Turning back and forth: neither hips at the edge of the picture nor a detector that
// briefly swaps front and back may make the spine jump.
{
 const {partialFit,trunkGlide}=await import('./torso.js'),{bodySizing}=await import('./sizing.js')
 const point=p=>new V((.5-p.x)*640,(.5-p.y)*640,-p.z*640),size=bodySizing(),glide=trunkGlide(),memory={age:0}
 let last=null,pair,worst=0,off=0
 for(let t=0;t<12000;t+=33){
  const a=80*Math.sin(t/3000*2*Math.PI)*Math.PI/180,slot=Math.floor(t/330),lm=Array.from({length:33},()=>({x:0,y:0,z:0,visibility:0}))
  const at=(x,y,z)=>{const X=x*Math.cos(a)+z*Math.sin(a),Z=-x*Math.sin(a)+z*Math.cos(a);return {x:.5+(X+.12*y)*.5/640,y:.4-y*.5/640,z:-Z*.5/640,visibility:.9}}
  for(const [i,...p] of [[7,72,302,-12],[8,-72,302,-12],[0,0,300,90],[11,172,113,0],[12,-172,113,0]])lm[i]=at(...p)
  if(slot%3)for(const [i,x] of [[23,98],[24,-98]])lm[i]=at(x,-410,0)
  if(slot%4===1)[lm[11].z,lm[12].z]=[lm[12].z,lm[11].z]
  size.update(lm,point,null,33);memory.age+=33
  const pose=partialFit(size.settle(lm,point,33),point,defaults,true,'Cột sống',true,pair,size.unit,memory)
  pair=pose.pair;glide.apply(pose.matrix,pose.pivot,33,pose.mode)
  const now=[113,-150,-400].map(y=>{const p=at(0,y,0);return new V(0,y,0).applyMatrix4(pose.matrix).sub(point(p)).setZ(0)})
  if(t>1500){worst=Math.max(worst,...now.map((p,i)=>p.distanceTo(last[i])));off=Math.max(off,...now.map(p=>p.length()))}
  last=now
 }
 assert(worst<12,'the spine jumps '+worst.toFixed(1)+' px in one frame');assert(off<45,'the spine is '+off.toFixed(1)+' px off')
 console.log('Spine while turning OK, largest step',worst.toFixed(1),'px, largest error',off.toFixed(1),'px')
}

// Near profile the measured angle shakes. The trunk may not shake with it, nor fall behind
// a steady turn.
{
 const {trunkGlide}=await import('./torso.js'),{easeSides}=await import('./full.js'),glide=trunkGlide()
 let seed=3;const noise=()=>(seed=seed*16807%2147483647)/2147483647-.5
 const turn=a=>new M().makeRotationY(a).multiply(new M().makeScale(-1,1,1))
 let before=[],after=[],lag=0
 for(let t=0;t<1500;t+=33){
  const a=2.6*t/1500-1.3,raw=a+.3*noise(),m=turn(raw)
  glide.apply(m,113,33)
  const got=Math.atan2(-m.elements[2],-m.elements[0]),clean=turn(raw),want=Math.atan2(-clean.elements[2],-clean.elements[0])
  before.push(want);after.push(got);if(t>500)lag=Math.max(lag,Math.abs(got-Math.atan2(-turn(a).elements[2],-turn(a).elements[0])))
 }
 const shake=l=>Math.sqrt(l.slice(2).reduce((s,v,i)=>s+(v-2*l[i+1]+l[i])**2,0)/(l.length-2))
 assert(shake(after)<.6*shake(before),'the trunk shakes: '+shake(after)+' of '+shake(before));assert(lag<.2,'the trunk lags by '+lag)
 // The far arm comes into view over several pictures.
 const sides=v=>({l:{trunk:1,arm:1,thigh:1},r:{trunk:v,arm:v,thigh:v}})
 let shown=sides(.1),step=0,n=0
 for(;shown.r.arm<.95&&n<60;n++){const next=easeSides(shown,sides(1),33);step=Math.max(step,next.r.arm-shown.r.arm);shown=next}
 assert(step<.25&&n<20,'the far arm pops up');assert.equal(easeSides(null,sides(1),33).r.arm,1)
 console.log('Steady turning OK')
}
