import {Matrix4 as M} from 'three'
export function faceFit(face,point,pose){
 const lm=face?.faceLandmarks?.[0]
 if(!lm||lm.length<455)return null
 const at=i=>point(lm[i])
 const eye=(a,b)=>at(a).lerp(at(b),.5)
 const a=eye(33,133),b=eye(263,362),mid=a.clone().lerp(b,.5)
 const width=at(234).distanceTo(at(454))
 if(!Number.isFinite(width)||width<24||a.distanceTo(b)<10)return null
 if(pose[0]&&Math.hypot(pose[0].x-mid.x,pose[0].y-mid.y)>width*.8)return null
 const x=b.clone().sub(a).normalize()
 if(x.x>0)x.negate()
 const y=mid.clone().sub(at(152))
 y.addScaledVector(x,-x.dot(y))
 if(y.length()<15)return null
 const gap=at(13).distanceTo(at(14))
 const sx=.7*width/149+.3*a.distanceTo(b)/62
 const sy=Math.max(.78*sx,Math.min(1.35*sx,(y.length()-.5*gap)/100))
 y.normalize()
 const z=y.clone().cross(x).normalize()
 if(z.z<.25)return null
 mid.z=pose[0]?.z||0
 // In the whole-body atlas the orbital midpoint is 330 - 9 mm above the origin.
 return new M().makeBasis(x.multiplyScalar(sx),y.multiplyScalar(sy),z.multiplyScalar(sx))
  .setPosition(mid).multiply(new M().makeTranslation(0,-321,-72))
}
export function matchHands(hands,point,pose){
 const pairs=[],result={},used=new Set()
 for(const hand of hands||[]){
  if(hand.length!==21)continue
  const pts=hand.map(point),span=pts[0].distanceTo(pts[9])
  if(!Number.isFinite(span)||span<6)continue
  for(const [side,i] of [['l',15],['r',16]]){
   const wrist=pose[i]
   if(!wrist)continue
   const d=Math.hypot(pts[0].x-wrist.x,pts[0].y-wrist.y)/span
   if(d<.85)pairs.push({side,i,d,pts})
  }
 }
 for(const {side,i,pts} of pairs.sort((a,b)=>a.d-b.d)){
  if(result[side]||used.has(pts))continue
  used.add(pts)
  const depth=pts[0].z
  for(const p of pts)p.z=pose[i].z+(p.z-depth)*.42
  pose[i]=pts[0]
  pose[i+4]=pts[8]
  result[side]={points:pts,side}
 }
 return result
}
