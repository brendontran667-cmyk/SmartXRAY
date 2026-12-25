// Reduces the person mask to a few numbers: how far the body edge is from each limb
// axis on both sides, and how wide the neck is. Distances are fractions of image width.
const LIMBS=[['arm',11,13,.4],['fore',13,15,.38],['thigh',23,25,.3],['leg',25,27,.27]]
function outline(mask,w,h,lm){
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
 return {limbs,neck}
}
if(typeof module!=='undefined')module.exports=outline
