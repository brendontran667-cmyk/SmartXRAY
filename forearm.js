// Which way the forearm leaves the wrist. Close to the camera the elbow is outside the picture and
// the body detector finds nothing. The hand detector gives 21 points of the hand, and beyond the
// wrist only the picture itself tells more. A small network reads it, with or without a sleeve
// (training/FOREARM.md). Until its weights are loaded the edges of bare skin have to do.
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
// The network: convolutions of 3x3 as [channels in, out, step], then the hand joins in.
const LAYERS=[[3,12,2],[12,20,2],[20,32,1],[32,48,2],[48,48,1],[48,64,2]],SIDE=64,TURNS=48
// Side of the square around the wrist in mm, and the share of the answer that has to agree.
const VIEW=280,SURE=.7
// Weights are bytes with one scale for each output, after the scales and the offsets.
export function forearmNet(buffer){
 let at=0
 const take=(n,size)=>{
  const scale=new Float32Array(buffer,at,n),bias=new Float32Array(buffer,at+4*n,n),bytes=new Int8Array(buffer,at+8*n,n*size)
  at+=8*n+Math.ceil(n*size/4)*4
  return {bias,weight:Float32Array.from(bytes,(v,i)=>v*scale[i/size|0]),size}
 }
 const convs=LAYERS.map(([i,o])=>take(o,9*i)),fromPicture=take(64,64*16),fromHand=take(32,63),last=take(TURNS,96)
 if(at!==buffer.byteLength)throw Error('forearm.bin does not fit')
 // A border of zeros around each plane saves asking for the edges.
 function conv({weight,bias},[inputs,outputs,step],x,side){
  const wide=side+2,padded=new Float32Array(inputs*wide*wide),n=Math.ceil(side/step),y=new Float32Array(outputs*n*n)
  for(let c=0;c<inputs;c++)for(let r=0;r<side;r++)padded.set(x.subarray((c*side+r)*side,(c*side+r+1)*side),(c*wide+r+1)*wide+1)
  for(let o=0;o<outputs;o++){
   const out=y.subarray(o*n*n,(o+1)*n*n).fill(bias[o])
   for(let c=0;c<inputs;c++){
    const k=9*(o*inputs+c),a=weight[k],b=weight[k+1],d=weight[k+2],e=weight[k+3],f=weight[k+4],g=weight[k+5],h=weight[k+6],i=weight[k+7],j=weight[k+8]
    for(let r=0,q=0;r<n;r++){
     let p=(c*wide+r*step)*wide
     const p2=wide,p3=2*wide
     for(let s=0;s<n;s++,p+=step)out[q++]+=a*padded[p]+b*padded[p+1]+d*padded[p+2]+e*padded[p+p2]+f*padded[p+p2+1]+g*padded[p+p2+2]+h*padded[p+p3]+i*padded[p+p3+1]+j*padded[p+p3+2]
    }
   }
   for(let q=0;q<out.length;q++)if(out[q]<0)out[q]=0
  }
  return y
 }
 const dense=({weight,bias,size},x)=>bias.map((v,o)=>{for(let i=0;i<size;i++)v+=weight[o*size+i]*x[i];return v})
 const above=x=>x.map(v=>Math.max(0,v))
 // picture: 3 planes of 64x64 from -1 to 1 with the hand pointing up and 0 outside the picture.
 // hand: 21 points in the same directions, in tenths of a metre from the wrist.
 // Returns how far the forearm turns away from straight down, and how sure that is.
 return (picture,hand)=>{
  let x=picture,side=SIDE
  LAYERS.forEach((l,i)=>{x=conv(convs[i],l,x,side);side=Math.ceil(side/l[2])})
  const joined=new Float32Array(96);joined.set(above(dense(fromPicture,x)));joined.set(above(dense(fromHand,hand)),64)
  const score=dense(last,joined),top=Math.max(...score),p=score.map(v=>Math.exp(v-top)),sum=p.reduce((a,b)=>a+b)
  const near=i=>p[(i+TURNS)%TURNS],blur=p.map((v,i)=>near(i-1)+v+near(i+1)),best=blur.indexOf(Math.max(...blur))
  let sure=0,cos=0,sin=0
  for(let i=best-2;i<=best+2;i++){const a=(i+.5)*2*Math.PI/TURNS-Math.PI,v=near(i)/sum;sure+=v;cos+=v*Math.cos(a);sin+=v*Math.sin(a)}
  return {turn:Math.atan2(sin,cos),sure}
 }
}
// Reads the surroundings of each wrist from a picture and returns where the elbows would be, in the
// coordinates of the landmarks. Copies only a small patch, because reading pixels back is slow.
export function forearmReader(file='./forearm.bin'){
 const SIZE=128,canvas=document.createElement('canvas');canvas.width=canvas.height=SIZE
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 let net=null
 fetch(file).then(r=>{if(!r.ok)throw Error(file+' '+r.status);return r.arrayBuffer()}).then(b=>{net=forearmNet(b)}).catch(e=>console.warn(e))
 function byNet(px,hand,mm,picture){
  const w=picture.width,h=picture.height,straight=Math.atan2(px[0].y-px[9].y,px[0].x-px[9].x),c=Math.cos(straight),s=Math.sin(straight)
  const k=SIZE/(VIEW*mm),cx=px[0].x,cy=px[0].y
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,SIZE,SIZE)
  // The wrist in the middle and the straight forearm downwards.
  ctx.setTransform(k*s,k*c,-k*c,k*s,SIZE/2-k*(cx*s-cy*c),SIZE/2-k*(cx*c+cy*s))
  ctx.drawImage(picture,0,0);ctx.setTransform(1,0,0,1,0,0)
  const data=ctx.getImageData(0,0,SIZE,SIZE).data,x=new Float32Array(3*SIDE*SIDE)
  for(let r=0;r<SIDE;r++)for(let q=0;q<SIDE;q++){
   const a=4*(2*r*SIZE+2*q),b=a+4,d=a+4*SIZE,e=d+4
   if(data[a+3]+data[b+3]+data[d+3]+data[e+3]<1000)continue
   // Red, green, blue here; blue comes first in the network.
   for(let i=0;i<3;i++)x[(2-i)*SIDE*SIDE+r*SIDE+q]=(data[a+i]+data[b+i]+data[d+i]+data[e+i])/510-1
  }
  const points=new Float32Array(63)
  hand.forEach((p,i)=>{
   const dx=px[i].x-cx,dy=px[i].y-cy
   points.set([(dx*s-dy*c)/mm/100,(dx*c+dy*s)/mm/100,(p.z||0)*w/mm/100],3*i)
  })
  const {turn,sure}=net(x,points)
  return sure<SURE?null:straight+turn
 }
 function bySkin(px,mm,picture){
  const half=100*mm,k=SIZE/(2*half),left=px[0].x-half,top=px[0].y-half
  ctx.clearRect(0,0,SIZE,SIZE)
  ctx.drawImage(picture,left,top,2*half,2*half,0,0,SIZE,SIZE)
  const data=ctx.getImageData(0,0,SIZE,SIZE).data
  return forearmAngle(px.map(p=>({x:(p.x-left)*k,y:(p.y-top)*k})),(x,y)=>{
   x=Math.round(x);y=Math.round(y)
   const i=4*(y*SIZE+x)
   return x<0||y<0||x>=SIZE||y>=SIZE||data[i+3]<250?null:[data[i],data[i+1],data[i+2]]
  })
 }
 return (hands,picture)=>{
  const w=picture.width,h=picture.height
  return hands.map(hand=>{
   const px=hand.map(p=>({x:p.x*w,y:p.y*h})),d=(a,b)=>Math.hypot(px[a].x-px[b].x,px[a].y-px[b].y)
   const mm=Math.max(d(0,9)/94,d(5,17)/68)
   if(!(mm>.25))return null
   const angle=net?byNet(px,hand,mm,picture):bySkin(px,mm,picture)
   return angle===null?null:{x:hand[0].x+Math.cos(angle)*FOREARM*mm/w,y:hand[0].y+Math.sin(angle)*FOREARM*mm/h,z:0,visibility:.8}
  })
 }
}
