// Crop, person box and pose filter, ported from InstantHMR (Apache-2.0), instanthmr/inference.py,
// pipeline.py and smoothing.py.
const DETECTOR_TO_TRUTH=1/.866,CROP_SCALE=.9,CROP_EXPAND=1.2
// Body points without the fingers, which would make the box jump.
const BODY=[...Array(21).keys()].concat(41,62,63,64,65,66,67,68,69)

export function crop([x1,y1,x2,y2],w,h,f){
 const cx=(x1+x2)/2,cy=(y1+y2)/2,size=Math.max(x2-x1,y2-y1)*DETECTOR_TO_TRUTH*CROP_SCALE,side=size*CROP_EXPAND
 const x=Math.floor(cx-side/2),y=Math.floor(cy-side/2)
 return {cliff:[Math.atan((cx-w/2)/f),Math.atan((cy-h/2)/f),size/f],square:[x,y,Math.ceil(cx+side/2)-x,Math.ceil(cy+side/2)-y]}
}

const clip=([x1,y1,x2,y2],w,h)=>{
 const box=[Math.max(0,x1),Math.max(0,y1),Math.min(w,x2),Math.min(h,y2)]
 return box[2]-box[0]>.05*w&&box[3]-box[1]>.05*h?box:null
}

function around(points,pad,w,h){
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
 const x1=Math.min(...xs),x2=Math.max(...xs),y1=Math.min(...ys),y2=Math.max(...ys)
 return clip([(x1+x2)/2-(x2-x1)*pad,(y1+y2)/2-(y2-y1)*pad,(x1+x2)/2+(x2-x1)*pad,(y1+y2)/2+(y2-y1)*pad],w,h)
}

export const follow=(joints,w,h)=>around(BODY.map(i=>[joints[2*i],joints[2*i+1]]),.65/DETECTOR_TO_TRUTH,w,h)

// The first box, from the 17 joints of the detector the app already uses.
export function fromDetector(points,w,h){
 const seen=points.filter(p=>p.score>.3).map(p=>[p.x*w,p.y*h])
 return seen.length<4?null:around(seen,.62,w,h)
}

export function overlap(a,b){
 const area=r=>(r[2]-r[0])*(r[3]-r[1])
 const both=Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]))
 return both/(area(a)+area(b)-both)
}

const wrap=a=>a-2*Math.PI*Math.floor((a+Math.PI)/(2*Math.PI))
const weight=(cutoff,dt)=>1/(1+1/(2*Math.PI*cutoff*dt))
// One Euro filter on the root turn and the body angles.
export class PoseFilter{
 next(pose,time){
  if(!this.x){this.x=Array.from(pose);this.speed=this.x.map(()=>0);this.time=time;return pose}
  const dt=time>this.time?time-this.time:1/30,a=weight(1,dt)
  this.time=time
  for(let i=3;i<68;i++){
   const r=wrap(pose[i]-this.x[i])
   this.speed[i]=a*r/dt+(1-a)*this.speed[i]
   this.x[i]+=weight(12+.5*Math.abs(this.speed[i]),dt)*r
   pose[i]=this.x[i]
  }
  return pose
 }
}
