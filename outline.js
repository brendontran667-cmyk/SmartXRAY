// Reduces the person mask to a few numbers: how far the body edge is from each limb
// axis on both sides, and how wide the neck is. Distances are fractions of image width.
const LIMBS=[['arm',11,13,.4],['fore',13,15,.38],['thigh',23,25,.3],['leg',25,27,.27]]
export function outline(mask,w,h,lm){
 const inside=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&mask[Math.floor(y)*w+Math.floor(x)]>.5
 // Null when the scan leaves the picture or runs into another part of the body.
 function reach(x,y,nx,ny,limit){
  for(let d=0;d<=limit;d++){
   const u=x+nx*d,v=y+ny*d
   if(u<0||v<0||u>=w||v>=h)return null
   if(!inside(u,v))return d
  }
  return null
 }
 const middle=a=>a.sort((p,q)=>p-q)[a.length>>1]
 const seen=p=>p&&p.visibility>.5&&p.x>-.12&&p.x<1.12&&p.y>-.12&&p.y<1.12
 const limbs={}
 for(const [name,a,b,ratio] of LIMBS)for(const side of [0,1]){
  const p=lm[a+side],q=lm[b+side]
  if(!seen(p)||!seen(q))continue
  const dx=(q.x-p.x)*w,dy=(q.y-p.y)*h,length=Math.hypot(dx,dy)
  if(length<24)continue
  const nx=-dy/length,ny=dx/length,left=[],right=[]
  for(const t of [.35,.42,.5,.58,.65]){
   const x=p.x*w+dx*t,y=p.y*h+dy*t
   if(!inside(x,y))continue
   const l=reach(x,y,-nx,-ny,ratio*length),r=reach(x,y,nx,ny,ratio*length)
   if(l!==null&&r!==null){left.push(l);right.push(r)}
  }
  if(left.length>2)limbs[name+'.'+'lr'[side]]={left:middle(left)/w,right:middle(right)/w,nx,ny,length:length/w}
 }
 let neck=null
 if([7,8,11,12].every(i=>seen(lm[i]))){
  const mid=(i,j,k)=>(lm[i][k]+lm[j][k])/2
  const x0=mid(11,12,'x')*w,y0=mid(11,12,'y')*h,dx=mid(7,8,'x')*w-x0,dy=mid(7,8,'y')*h-y0,length=Math.hypot(dx,dy)
  if(length>16){
   const widths=[]
   for(const t of [.45,.5,.55,.6,.65]){
    const l=reach(x0+dx*t,y0+dy*t,dy/length,-dx/length,length),r=reach(x0+dx*t,y0+dy*t,-dy/length,dx/length,length)
    if(l!==null&&r!==null)widths.push(l+r)
   }
   if(widths.length>2)neck=Math.min(...widths)/w
  }
 }
 // Upper edge of the body column by column, starting from the line between the shoulders,
 // and how far the body reaches outside each shoulder joint a little below it.
 let top=null
 const edge={}
 if([11,12].every(i=>seen(lm[i]))){
  const [p,q]=lm[11].x<lm[12].x?[lm[11],lm[12]]:[lm[12],lm[11]],span=(q.x-p.x)*w
  // Turned to the side the shoulders look narrow, but the trunk keeps its length.
  const size=Math.max(span,[23,24].every(i=>seen(lm[i]))?.66*Math.hypot((lm[11].x+lm[12].x-lm[23].x-lm[24].x)/2*w,(lm[11].y+lm[12].y-lm[23].y-lm[24].y)/2*h):0)
  if(span>24){
   top=Array.from({length:48},(_,c)=>{
    const x=(c+.5)/48*w,t=Math.max(0,Math.min(1,(x/w-p.x)/(q.x-p.x))),start=Math.round((p.y+(q.y-p.y)*t)*h)
    let y=start
    if(inside(x,y)){while(y>=0&&start-y<span&&inside(x,y))y--;return y<0||start-y>=span?null:(y+1)/h}
    while(y<h&&y-start<.3*span&&!inside(x,y))y++
    return inside(x,y)?y/h:null
   })
   for(const [i,side] of [[11,'l'],[12,'r']]){
    const s=lm[i],out=s.x===p.x?-1:1,list=[]
    for(const t of [.1,.15,.2]){
     const y=s.y*h+t*size
     if(!inside(s.x*w,y))continue
     const d=reach(s.x*w,y,out,0,.45*size)
     if(d!==null)list.push(d)
    }
    if(list.length===3)edge[side]=middle(list)/w
   }
  }
 }
 return {limbs,neck,top,edge}
}
