// How bones move about their real joint axes. Everything here is plain geometry in atlas mm, left side
// (x to the side, y up, z to the front), so that it can be tested without a page.
import {Vector3,Matrix4,Matrix3,Quaternion} from 'three'
const V=Vector3
export const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),RAD=Math.PI/180
// Joint centres measured on the atlas bones: circles through the two femoral condyles (they fit within
// 0.6 mm), trochlea and capitulum, spheres through the heads of femur and humerus, middle of the malleoli.
export const PIVOT={shoulder:[168,113,-27],elbow:[222,-166,-35],hip:[84,-409,-5],knee:[74,-813,-34],ankle:[78,-1201,-43],wrist:[263,-411,17]}
// Direction about which the joint flexes: from capitulum to trochlea, from medial to lateral condyle.
export const HINGE={elbow:[-28.5,-4.7,4],knee:[47,4.2,.6]}
// The forearm turns about a line from the head of the radius to the head of the ulna. The ulna stays.
export const FOREARM_AXIS=[[237.9,-181.9,-29.2],[246,-405.7,13.6]]
// From the knuckle of the index finger to that of the little finger.
export const KNUCKLES=[-53.4,13.6,3]
const TUBEROSITY=[84,-893,0]
export const side3=([x,y,z],right)=>new V(right?-x:x,y,z)
// An axis of rotation is mirrored the other way round.
export const spin3=([x,y,z],right)=>right?new V(x,-y,-z):new V(x,y,z)
// Angle that turns from into to around axis, both taken at right angles to it.
export function around(axis,from,to){
 const a=from.clone().addScaledVector(axis,-from.dot(axis)),b=to.clone().addScaledVector(axis,-to.dot(axis))
 return a.length()<1e-6||b.length()<1e-6?0:Math.atan2(new V().crossVectors(a,b).dot(axis),a.dot(b))
}
// An angle that is measured with a varying weight. Remembered as a direction, so 180 degrees is no seam.
function steady(){
 let c=1,s=0,fresh=true
 return {
  get angle(){return Math.atan2(s,c)},
  add(angle,weight,dt,quick,rest=Infinity){
   const k=fresh&&weight>.5?1:weight*(1-Math.exp(-dt/quick)),back=(1-weight)*(1-Math.exp(-dt/rest))
   if(weight>.5)fresh=false
   c+=(Math.cos(angle)-c)*k;s+=(Math.sin(angle)-s)*k
   c+=(1-c)*back;s-=s*back
   return Math.atan2(s,c)
  },
  forget(){c=1;s=0;fresh=true}
 }
}
export const limbMemory=()=>({roll:steady(),turn:steady(),lost:0})
// A hinge joint bends in one plane only, so a bent elbow or knee tells how the upper bone is turned about
// its own length. hinge: flexion axis carried along by the shortest turn; hand: +1 or -1, mirrored picture.
export function hingeRoll(memory,upper,lower,hinge,hand,dt,leg){
 const bend=upper.angleTo(lower)/RAD,n=new V().crossVectors(upper,lower).multiplyScalar(hand)
 const angle=around(upper,hinge,n),off=Math.abs(angle)/RAD
 // A plane beyond the reach of the joint means that the depth was read the wrong way round.
 const possible=leg?1-smooth(100,145,off):1-smooth(125,155,off)
 return memory.roll.add(angle,smooth(18,42,bend)*possible,dt,90,2500)
}
// Pronation from the fully supinated atlas, in radians. palm: index to little finger.
export function forearmTurn(memory,axis,rest,palm,hand,right,dt,width){
 if(palm&&palm.length()>0){
  const flat=palm.clone().addScaledVector(axis,-palm.dot(axis)).length()/width
  let angle=around(axis,rest,palm)*hand*(right?-1:1)
  // No forearm turns that far back: it came the other way round.
  if(angle<-60*RAD)angle+=2*Math.PI
  memory.lost=0
  return clamp(wrap(memory.turn.add(clamp(angle,-10*RAD,165*RAD),smooth(.3,.7,flat),dt,120)),-10*RAD,165*RAD)
 }
 memory.lost+=dt
 return clamp(wrap(memory.turn.angle),-10*RAD,165*RAD)
}
const wrap=a=>a<-90*RAD?a+2*Math.PI:a
// Rotation of the radius about the ulna, in rest coordinates of that side.
export function radiusTurn(angle,right){
 const a=side3(FOREARM_AXIS[0],right),d=side3(FOREARM_AXIS[1],right).sub(a).normalize()
 return new Matrix4().makeTranslation(a).multiply(new Matrix4().makeRotationAxis(d,right?-angle:angle)).multiply(new Matrix4().makeTranslation(a.clone().negate()))
}
export function forearmLine(angle,right){
 const a=side3(FOREARM_AXIS[0],right),d=side3(FOREARM_AXIS[1],right).sub(a).normalize()
 return {at:a,axis:d,angle:right?-angle:angle}
}
// The patella hangs on a tendon of constant length from the tibia. As the knee bends, the tendon leans back
// (DeFrate et al. 2007) until about 100 degrees. LEAN is what keeps the patella on the groove of the atlas
// femur, with the cartilage of the resting pose in between: tried in steps of 20 degrees up to 140.
export const LEAN=.115
export function patellaTurn(bend,right){
 const t=side3(TUBEROSITY,right),angle=-LEAN*clamp(bend,0,100*RAD)
 return new Matrix4().makeTranslation(t).multiply(new Matrix4().makeRotationX(angle)).multiply(new Matrix4().makeTranslation(t.clone().negate()))
}
// Bends skin around a joint. Averaging two matrices pulls the flesh towards the joint (at 140 degrees to a
// third of its distance); dividing by that loss gives the average rotation instead.
export function jointBend(from,to){
 const q=to.clone().multiply(from.clone().invert()).normalize()
 if(q.w<0)q.set(-q.x,-q.y,-q.z,-q.w)
 const l=Math.hypot(q.x,q.y,q.z)
 return {axis:l>1e-5?new V(q.x/l,q.y/l,q.z/l):new V(1,0,0),loss:Math.min(1.85,2*l*l)}
}
// The shoulder blade turns upwards by one degree for every two of the arm once the arm has left the side,
// and tips back a little (Ludewig et al. 2009). It turns about the head of the humerus, which stays where
// the camera sees the shoulder. raised: angle between arm and trunk.
export function bladeTurn(raised,right){
 const up=clamp((raised-25*RAD)/3.1,0,50*RAD),back=-.5*up
 const q=new Quaternion().setFromAxisAngle(spin3([0,0,1],right),up).premultiply(new Quaternion().setFromAxisAngle(new V(1,0,0),back))
 return new Matrix3().setFromMatrix4(new Matrix4().makeRotationFromQuaternion(q))
}
export function aboutShoulder(turn,right){
 const c=side3(PIVOT.shoulder,right)
 return new Matrix4().makeTranslation(c).multiply(new Matrix4().setFromMatrix3(turn)).multiply(new Matrix4().makeTranslation(c.clone().negate()))
}
export const linear=m=>new Matrix3().setFromMatrix4(m)
