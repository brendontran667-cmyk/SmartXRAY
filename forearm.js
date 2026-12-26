// Which way the forearm leaves the wrist, read from the skin around it. Close to the camera the
// elbow is outside the picture and the body detector finds nothing. The hand detector gives
// 21 points of the hand, and beyond the wrist only the picture itself tells more.
const RINGS=[52,62,72,82,92],STEP=3,WIDEST=84
// Atlas length of the forearm, and the widths in mm that a forearm can have near the wrist.
const FOREARM=248,THIN=34,THICK=88
// Points on the palm as mixtures of landmarks, away from its edges and creases.
const PALM=[[0,5,.5],[0,9,.45],[0,9,.7],[0,13,.5],[0,17,.5],[5,17,.3],[5,17,.6],[0,9,.25],[0,5,.75],[0,13,.75]]
// color(x,y) returns [r,g,b] at a place in pixels, or null outside the picture. pts are in pixels.
// Returns the angle of the forearm in the picture, or null when the skin does not clearly show it.
export function forearmAngle(pts,color){
 const d=(a,b)=>Math.hypot(pts[a].x-pts[b].x,pts[a].y-pts[b].y),mm=Math.max(d(0,9)/94,d(5,17)/68)
 if(!(mm>.25)||d(0,9)<40*mm)return null
 const tone=c=>{const s=c[0]+c[1]+c[2]+30;return [300*c[0]/s,300*c[2]/s,s/3]}
 const palm=PALM.map(([a,b,t])=>color(pts[a].x+(pts[b].x-pts[a].x)*t,pts[a].y+(pts[b].y-pts[a].y)*t)).filter(Boolean).map(tone)
 if(palm.length<6)return null
 const middle=[0,1,2].map(i=>palm.map(c=>c[i]).sort((p,q)=>p-q)[palm.length>>1])
 const spread=[4,4,24].map((least,i)=>Math.max(least,1.5*palm.map(c=>Math.abs(c[i]-middle[i])).sort((p,q)=>p-q)[palm.length>>1]))
 const skin=c=>tone(c).reduce((sum,v,i)=>sum+((v-middle[i])/spread[i])**2,0)<9
 const straight=Math.atan2(pts[0].y-pts[9].y,pts[0].x-pts[9].x),found=[]
 for(const ring of RINGS){
  const row=[]
  for(let a=-WIDEST;a<=WIDEST;a+=STEP){
   const t=straight+a*Math.PI/180,c=color(pts[0].x+Math.cos(t)*ring*mm,pts[0].y+Math.sin(t)*ring*mm)
   row.push(c?skin(c):null)
  }
  // Single odd spots, such as a hair or a glint, do not split the arm.
  const calm=row.map((v,i)=>v===null||!i||i===row.length-1?v:row[i-1]===row[i+1]&&row[i-1]!==null?row[i-1]:v)
  let best=null
  for(let i=0;i<calm.length;i++){
   if(!calm[i])continue
   let j=i
   while(calm[j+1])j++
   // Both edges have to be in sight, against something that is not skin.
   if(i&&j<calm.length-1&&calm[i-1]===false&&calm[j+1]===false){
    const wide=2*ring*Math.sin((j-i+1)*STEP*Math.PI/360),at=(i+j)/2*STEP-WIDEST
    if(wide>THIN&&wide<THICK&&(!best||Math.abs(at)<Math.abs(best)))best=at
   }
   i=j
  }
  if(best!==null)found.push(best)
 }
 if(found.length<3)return null
 found.sort((p,q)=>p-q)
 const at=found[found.length>>1],agree=found.filter(v=>Math.abs(v-at)<9)
 if(agree.length<3||agree.length<.6*found.length)return null
 return straight+agree.reduce((p,q)=>p+q)/agree.length*Math.PI/180
}
// Reads the surroundings of each wrist from a picture and returns where the elbows would be, in the
// coordinates of the landmarks. Copies only a small patch, because reading pixels back is slow.
export function forearmReader(){
 const SIZE=96,canvas=document.createElement('canvas');canvas.width=canvas.height=SIZE
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 return (hands,picture)=>{
  const w=picture.width,h=picture.height
  return hands.map(hand=>{
   const px=hand.map(p=>({x:p.x*w,y:p.y*h})),d=(a,b)=>Math.hypot(px[a].x-px[b].x,px[a].y-px[b].y)
   const mm=Math.max(d(0,9)/94,d(5,17)/68),half=100*mm,k=SIZE/(2*half),left=px[0].x-half,top=px[0].y-half
   if(!(mm>.25))return null
   ctx.clearRect(0,0,SIZE,SIZE)
   ctx.drawImage(picture,left,top,2*half,2*half,0,0,SIZE,SIZE)
   const data=ctx.getImageData(0,0,SIZE,SIZE).data
   const angle=forearmAngle(px.map(p=>({x:(p.x-left)*k,y:(p.y-top)*k})),(x,y)=>{
    x=Math.round(x);y=Math.round(y)
    const i=4*(y*SIZE+x)
    return x<0||y<0||x>=SIZE||y>=SIZE||data[i+3]<250?null:[data[i],data[i+1],data[i+2]]
   })
   return angle===null?null:{x:hand[0].x+Math.cos(angle)*FOREARM*mm/w,y:hand[0].y+Math.sin(angle)*FOREARM*mm/h,z:0,visibility:.8}
  })
 }
}
