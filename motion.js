// Bound residual screen-space lag independently of frame rate.
export function response(error,dt,tolerance=1.5){
 if(dt>160||!Number.isFinite(error))return 1
 const ratio=error/tolerance
 return Math.max(1-Math.exp(-dt*(.014+.003*ratio*ratio)),1-1/Math.max(1,ratio))
}
export function smoothPose(current,history,dt,w,h){
 if(!history||history.length!==current.length||dt>160)return current
 return current.map((p,i)=>{
  const old=history[i]
  if(!p||!old||Math.min(p.visibility??1,old.visibility??1)<.42)return p
  const dx=p.x-old.x,dy=p.y-old.y,dz=p.z-old.z
  if(![dx,dy,dz].every(Number.isFinite))return p
  const k=response(Math.hypot(dx*w,dy*h),dt,Math.max(1.6,Math.min(w,h)*.004))
  return {...p,x:old.x+k*dx,y:old.y+k*dy,z:old.z+dz*response(Math.abs(dz*w),dt,9)}
 })
}
// Fit a similarity transform using pair hypotheses and a consensus refit.
export function similarity(src,dst){
 const ids=src.map((_,i)=>i).filter(i=>dst[i])
 let best=[]
 for(const i of ids)for(const j of ids){
  if(i>=j)continue
  const x=src[j].x-src[i].x,y=src[j].y-src[i].y,u=dst[j].x-dst[i].x,v=dst[j].y-dst[i].y,d=x*x+y*y
  if(d<100)continue
  const a=(x*u+y*v)/d,b=(x*v-y*u)/d
  const group=ids.filter(k=>{
   const dx=src[k].x-src[i].x,dy=src[k].y-src[i].y
   return Math.hypot(dst[k].x-dst[i].x-a*dx+b*dy,dst[k].y-dst[i].y-b*dx-a*dy)<1.8
  })
  if(group.length>best.length)best=group
 }
 if(best.length<Math.max(4,ids.length*.6))return null
 const center=arr=>best.reduce((c,i)=>({x:c.x+arr[i].x/best.length,y:c.y+arr[i].y/best.length}),{x:0,y:0})
 const p=center(src),q=center(dst)
 let a=0,b=0,d=0
 for(const i of best){
  const x=src[i].x-p.x,y=src[i].y-p.y,u=dst[i].x-q.x,v=dst[i].y-q.y
  a+=x*u+y*v;b+=x*v-y*u;d+=x*x+y*y
 }
 if(d<180)return null
 a/=d;b/=d
 const scale=Math.hypot(a,b),turn=Math.atan2(b,a)
 if(scale<.82||scale>1.22||Math.abs(turn)>.3)return null
 return {scale,turn,map:({x,y})=>({x:q.x+a*(x-p.x)-b*(y-p.y),y:q.y+b*(x-p.x)+a*(y-p.y)})}
}
