// Turns the 70 body points of InstantHMR into the 33 landmarks the app fits its bones to, and
// two more, the small toes: a foot seen from above cannot be told from one seen from the side without them. Also
// checks them against the 17 joints of the app's own detector.
const COCO=[0,2,5,7,8,11,12,13,14,15,16,23,24,25,26,27,28]
// Landmark: body point. Mouth corners have no counterpart.
const POINTS={0:0,1:1,2:1,3:1,4:2,5:2,6:2,7:3,8:4,11:5,12:6,13:7,14:8,15:62,16:41,17:61,18:40,19:49,20:28,21:44,22:23,
 23:9,24:10,25:11,26:12,27:13,28:14,29:17,30:20,31:15,32:18,33:16,34:19}
// The hip joints of the body model are 157 mm apart on a trunk of 563 mm (with the shoulders raised as
// below), those of the anatomy atlas 196 mm on 523 mm. Closer together they stick out of the pelvis.
const HIPS=196/523*563/157
// Its shoulder joints lie lower, by this share of the trunk, and closer together than the points the
// rest of the app was fitted to (median of 378 pictures of one person facing or turning their back).
const SHOULDER=.05,SPREAD=1.03
export const TRUNK=.523
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))

// flat holds pixels, deep metres from the camera. x and y become fractions of the picture, z is in
// picture widths and zero at the hips. scale is the length of a metre at the hips, in widths.
export function landmarks({flat,deep,focal,w,h}){
 const hip=(deep[9*3+2]+deep[10*3+2])/2,scale=focal/hip/w
 const lm=Array.from({length:35},()=>({x:0,y:0,z:0,visibility:0}))
 for(const [i,j] of Object.entries(POINTS))lm[i]={x:flat[2*j]/w,y:flat[2*j+1]/h,z:(deep[3*j+2]-hip)*scale}
 const [a,b,l,r]=[11,12,23,24].map(i=>lm[i])
 for(const k of ['x','y','z']){
  const mid=(l[k]+r[k])/2,half=(l[k]-r[k])/2*HIPS,top=(a[k]+b[k])/2,wide=(a[k]-b[k])/2*SPREAD,high=top+SHOULDER*(top-mid)
  l[k]=mid+half;r[k]=mid-half;a[k]=high+wide;b[k]=high-wide
 }
 // The model always knows a whole body. Joints beyond the edge are only as good as a guess.
 for(const i in POINTS){
  const p=lm[i],out=Math.max(0,-p.x,p.x-1,-p.y,p.y-1)
  p.visibility=clamp(.9-5*out,0,.9)
 }
 return {landmarks:lm,scale}
}

// points are the 17 joints with their scores, from the same picture. An arm right in front of the camera or
// on the hidden side confuses the body model. An elbow or wrist the joint detector sees elsewhere is moved
// there, and one it cannot confirm is left out. Returns those repairs, or null when the bodies differ.
export function verify({landmarks:lm,scale},points,w,h){
 const size=TRUNK*scale,far=(p,q)=>Math.hypot(p.x-q.x,(p.y-q.y)*h/w)/size,at=i=>points[COCO.indexOf(i)]
 const seen=i=>at(i).score>.3&&Math.min(at(i).x,at(i).y,1-at(i).x,1-at(i).y)>.02
 const gaps=COCO.filter(i=>i>10&&seen(i)&&at(i).score>.45).map(i=>Math.min(far(at(i),lm[i]),far(at(i),lm[i%2?i+1:i-1]))).sort((a,b)=>a-b)
 // Most joints elsewhere: the body was put on something else in the picture.
 if(gaps.length>2&&gaps[gaps.length>>1]>.35)return null
 // Without a face the joint detector mixes up left and right. The body model then knows better.
 let same=0,cross=0
 for(const i of [11,13,15])if(seen(i)&&seen(i+1)){
  same+=far(at(i),lm[i])+far(at(i+1),lm[i+1]);cross+=far(at(i),lm[i+1])+far(at(i+1),lm[i])
 }
 const other=cross<.5*same,repairs=[]
 for(const s of [0,1]){
  const mate=i=>at(other?i%2?i+1:i-1:i)
  // A shoulder that disagrees says nothing about which arm this is.
  if(seen(11+s)&&far(mate(11+s),lm[11+s])>.3)continue
  let before=lm[11+s]
  for(const i of [13+s,15+s]){
   const p=mate(i),q=lm[i],unsure=p.score<=.3
   if(q.visibility<.9||far(p,q)<(unsure?.2:.3)){before=q;continue}
   if(unsure||Math.min(p.x,p.y,1-p.x,1-p.y)<=.02){repairs.push({joint:i,hide:true});break}
   // Kept as a distance from the joint before it, so that it fits the pictures that follow.
   repairs.push({joint:i,x:(p.x-before.x)/scale,y:(p.y-before.y)/scale});before=p
  }
 }
 return repairs
}
export function repair({landmarks:lm,scale},repairs){
 const out=lm.slice()
 for(const {joint:i,hide,x,y} of repairs){
  const hand=i>14?[i,i+2,i+4,i+6]:[i]
  if(hide){for(const j of i>14?hand:[i,i+2,i+4,i+6,i+8])out[j]={...out[j],visibility:.3};continue}
  // Its depth was guessed for another place. The joint before it is the best hint left.
  const p=out[i-2],q=out[i],dx=p.x+x*scale-q.x,dy=p.y+y*scale-q.y,dz=p.z-q.z
  for(const j of hand)out[j]={...out[j],x:out[j].x+dx,y:out[j].y+dy,z:out[j].z+dz}
 }
 return out
}
