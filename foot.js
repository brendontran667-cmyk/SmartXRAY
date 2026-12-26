// Where the feet point when somebody films their own feet from above. The body detector only gives
// ankles there, so the foot itself is read from the picture: what differs from the floor around it.
const GRID=96
// Side of the square patch in shin lengths, and the share of it that lies beyond the ankle.
const SPAN=2,REACH=.84
// An atlas foot seen square to its back, in mm from the ankle joint: length and breadth with skin, the
// middle of the front half, and the tips of the big and small toe. up points out of the back of the foot.
const LONG=186,BROAD=100,FRONT={along:140,across:12}
const BIG={along:184,across:-11,up:4},SMALL={along:139,across:52,up:-14},HEEL={along:-10,across:0,up:-45}
// Shin lengths to try. The shin is foreshortened by an unknown amount, so the best looking foot decides.
const TRIES=[1,.7,.5,.35],CLEAR=3.2,KEEP=600
const middle=a=>a.slice().sort((p,q)=>p-q)[a.length>>1]

function inverse([a,b,c,d,e,f]){ // of the symmetric matrix [a b c; b d e; c e f]
 const A=d*f-e*e,B=c*e-b*f,C=b*e-c*d,det=a*A+b*B+c*C
 return [A,B,C,a*f-c*c,b*c-a*e,a*d-b*b].map(v=>v/det)
}
function describe(tones,mask,want){
 const m=[0,0,0],s=[0,0,0,0,0,0];let n=0
 for(let i=0;i<mask.length;i++)if(mask[i]===want){n++;for(let k=0;k<3;k++)m[k]+=tones[3*i+k]}
 if(n<12)return null
 for(let k=0;k<3;k++)m[k]/=n
 for(let i=0;i<mask.length;i++)if(mask[i]===want){
  const [a,b,c]=[0,1,2].map(k=>tones[3*i+k]-m[k])
  s[0]+=a*a;s[1]+=a*b;s[2]+=a*c;s[3]+=b*b;s[4]+=b*c;s[5]+=c*c
 }
 return {m,s:s.map(v=>v/n)}
}
// like holds the colours of a foot already found, glow says how little brightness counts.
// data is the RGBA patch of GRID x GRID with the toes towards its upper edge; ankle, shin length and the
// other ankle are in its pixels. Returns the foot in the same pixels, or null when there is none to see.
export function readFoot(data,ankle,shin,other,trace,glow=150,like=null){
 const N=GRID,tones=new Float32Array(3*N*N),mask=new Int8Array(N*N)
 // 1 foot, 0 surroundings, -1 unknown or not to be looked at
 const free=new Uint8Array(N*N)
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const i=y*N+x,r=data[4*i],g=data[4*i+1],b=data[4*i+2],sum=r+g+b+12
  tones[3*i]=300*r/sum;tones[3*i+1]=300*b/sum;tones[3*i+2]=40*Math.log(sum/3)
  free[i]=data[4*i+3]>250&&y<ankle.y+.1*shin&&(!other||(x-ankle.x)**2+(y-ankle.y)**2<(x-other.x)**2+(y-other.y)**2)?1:0
  const up=(ankle.y-y)/shin,side=Math.abs(x-ankle.x)/shin
  // Halfway between the feet lies the floor, often in their shadow.
  const between=other?Math.abs(Math.hypot(x-ankle.x,y-ankle.y)-Math.hypot(x-other.x,y-other.y))/shin:1
  mask[i]=!free[i]?-1:up>.02&&up<.4&&side<.09?1:up>1.45||side>.5&&up>.1||up>.05&&between<.2?0:-1
 }
 const seed=mask.slice()
 let clear=0,tints=null
 for(let round=0;round<4;round++){
  const {foot,rest}=!round&&like||{foot:describe(tones,mask,1),rest:describe(tones,mask,0)}
  if(!foot||!rest)return null
  tints={foot,rest}
  // Brightness counts little: the shadow of the foot is as dark as the foot.
  const spread=foot.s.map((v,i)=>(v+rest.s[i])/2+[1,0,0,1,0,glow][i]),q=inverse(spread),d=foot.m.map((v,k)=>v-rest.m[k])
  const w=[q[0]*d[0]+q[1]*d[1]+q[2]*d[2],q[1]*d[0]+q[3]*d[1]+q[4]*d[2],q[2]*d[0]+q[4]*d[1]+q[5]*d[2]]
  clear=Math.sqrt(Math.max(0,w[0]*d[0]+w[1]*d[1]+w[2]*d[2]))
  const cut=w.reduce((s,v,k)=>s+v*(foot.m[k]+rest.m[k])/2,0)
  const near=new Uint8Array(N*N)
  for(let i=0;i<near.length;i++)near[i]=free[i]&&w[0]*tones[3*i]+w[1]*tones[3*i+1]+w[2]*tones[3*i+2]>cut?1:0
  // Majority of the neighbours, then only what hangs together with the ankle.
  const calm=new Uint8Array(N*N)
  for(let y=1;y<N-1;y++)for(let x=1;x<N-1;x++){let n=0;for(let v=-1;v<2;v++)for(let u=-1;u<2;u++)n+=near[(y+v)*N+x+u];calm[y*N+x]=n>4?1:0}
  const stack=[]
  for(let i=0;i<seed.length;i++){mask[i]=free[i]?0:-1;if(seed[i]===1&&calm[i]){mask[i]=1;stack.push(i)}}
  while(stack.length){const i=stack.pop();for(const j of [i-1,i+1,i-N,i+N])if(calm[j]&&mask[j]===0){mask[j]=1;stack.push(j)}}
 }
 if(trace)trace.mask=mask
 const spots=[]
 for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(mask[y*N+x]===1&&y<ankle.y)spots.push({x:x+.5-ankle.x,y:y+.5-ankle.y})
 if(spots.length<60)return null
 // The front half gives the direction, which gives a better front half.
 let f={x:0,y:-1},long=0
 for(let round=0;round<4;round++){
  const along=spots.map(p=>p.x*f.x+p.y*f.y).sort((a,b)=>a-b);long=along[Math.floor(.985*along.length)]
  const front=spots.filter(p=>p.x*f.x+p.y*f.y>.5*long),x=front.reduce((s,p)=>s+p.x,0),y=front.reduce((s,p)=>s+p.y,0),n=Math.hypot(x,y)
  f={x:x/n,y:y/n}
 }
 const across=p=>-p.x*f.y+p.y*f.x,breadths=[],mids=[]
 for(let t=.62;t<.86;t+=.04){
  const row=spots.filter(p=>Math.abs(p.x*f.x+p.y*f.y-t*long)<.03*long).map(across)
  if(row.length<3)return null
  const lo=Math.min(...row),hi=Math.max(...row);breadths.push(hi-lo+1);mids.push((lo+hi)/2)
 }
 const broad=middle(breadths),mid=middle(mids)
 let border=0
 for(const p of spots){const x=Math.floor(p.x+ankle.x),y=Math.floor(p.y+ankle.y);if([[1,0],[-1,0],[0,-1]].some(([u,v])=>x+u<1||x+u>N-2||y+v<1||!free[(y+v)*N+x+u]))border++}
 const found={f,long,broad,mid,clear,tints,border:border/spots.length,area:spots.length/(long*broad)}
 if(trace)Object.assign(trace,found)
 return found
}
// A foot has the proportions of a foot, narrows nowhere to a stalk and does not run into the edge.
export const plausible=o=>!!o&&o.clear>CLEAR&&o.border<.012&&o.f.y<-.6&&o.broad/o.long>.44&&o.broad/o.long<.76&&o.area>.68&&o.area<1.12&&Math.abs(o.mid)<.12*o.long
// Ankle, heel and toes from a foot in the picture. All in pixels, z away from the camera.
export function footPoints(ankle,{f,long,broad},right){
 const byLength=long/LONG,unit=Math.max(byLength,(byLength+broad/BROAD)/2)
 // Shorter than it is broad: seen from straight above, the toes lie lower than the ankle.
 const c=Math.min(1,byLength/unit/.96),s=Math.sqrt(1-c*c),hand=right?1:-1
 const turn=-hand*Math.atan2(FRONT.across,FRONT.along),fx=f.x*Math.cos(turn)-f.y*Math.sin(turn),fy=f.x*Math.sin(turn)+f.y*Math.cos(turn)
 const at=p=>{
  const along=(p.along*c+p.up*s)*unit,across=p.across*hand*unit
  return {x:ankle.x+fx*along-fy*across,y:ankle.y+fy*along+fx*across,z:(p.along*s-p.up*c)*unit}
 }
 return {unit,big:at(BIG),small:at(SMALL),heel:at(HEEL)}
}
// Whether a leg stands the right way up in the picture: the knee above the ankle.
const hanging=(knee,ankle,aspect)=>ankle.y-knee.y>-.3*Math.hypot(knee.x-ankle.x,(knee.y-ankle.y)*aspect)/aspect
// Takes the feet of legs that point upwards out of an upright reading, because such legs are guesses.
// Returns whether a leg is left that is surely seen.
export function onlyHanging(lm,aspect){
 let sure=false
 for(const s of [0,1]){
  const knee=lm[25+s],ankle=lm[27+s]
  if(!(ankle.visibility>0))continue
  if(!hanging(knee,ankle,aspect))for(const i of [27,29,31,33]){if(lm[i+s])lm[i+s]={...lm[i+s],visibility:0}}
  else if(ankle.visibility>.5&&knee.visibility>.3)sure=true
 }
 return sure
}
// Reads the feet of the person holding the camera. points are the 17 joints found in the picture turned
// upside down, already turned back. Returns 35 landmarks as body3d/landmarks.js does, or null.
export function footReader(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=GRID
 const ctx=canvas.getContext('2d',{willReadFrequently:true}),known=[null,null]
 function look(frame,ankle,other,shin,glow,like){
  const side=SPAN*shin,k=GRID/side,left=ankle.x-side/2,top=ankle.y-REACH*side,to=p=>p&&{x:(p.x-left)*k,y:(p.y-top)*k}
  ctx.clearRect(0,0,GRID,GRID);ctx.drawImage(frame,left,top,side,side,0,0,GRID,GRID)
  const found=readFoot(ctx.getImageData(0,0,GRID,GRID).data,to(ankle),shin*k,to(other),null,glow,like)
  return plausible(found)?{...found,long:found.long/k,broad:found.broad/k,shin}:null
 }
 return (points,frame,time)=>{
  const w=frame.width||frame.videoWidth,h=frame.height||frame.videoHeight,px=i=>({x:points[i].x*w,y:points[i].y*h,score:points[i].score})
  const legs=[0,1].map(s=>({knee:px(13+s),ankle:px(15+s)}))
  const seen=legs.map(({knee,ankle})=>ankle.score>.3&&knee.y>ankle.y+20&&ankle.x>0&&ankle.x<w&&ankle.y>0&&ankle.y<h)
  // Both ankles on one foot: only the surer one counts.
  if(seen[0]&&seen[1]&&Math.hypot(legs[0].ankle.x-legs[1].ankle.x,legs[0].ankle.y-legs[1].ankle.y)<.2*Math.hypot(legs[0].knee.x-legs[0].ankle.x,legs[0].knee.y-legs[0].ankle.y))seen[legs[0].ankle.score<legs[1].ankle.score?0:1]=false
  const search=({knee,ankle},s,like)=>{
   if(!seen[s])return null
   const other=seen[1-s]?legs[1-s].ankle:null,before=[known[s],known[1-s]].find(o=>o&&time-o.time<KEEP),shin=Math.hypot(knee.x-ankle.x,knee.y-ankle.y)
   if(like)return TRIES.map(t=>look(frame,ankle,other,t*shin,150,like)).filter(Boolean).reduce((a,b)=>a&&a.clear>=b.clear?a:b,null)
   if(before){
    const found=look(frame,ankle,other,before.shin)||look(frame,ankle,other,.75*before.shin)
    if(found)return found
   }
   // A sock may differ from the floor in brightness alone.
   for(const glow of [150,30]){
    const all=TRIES.map(t=>look(frame,ankle,other,t*shin,glow)).filter(Boolean)
    if(all.length)return all.reduce((a,b)=>b.clear>a.clear?b:a)
   }
   return null
  }
  const feet=legs.map((leg,s)=>search(leg,s))
  // Both feet have the same colours, and one may stand in a better light.
  for(const s of [0,1])if(seen[s]&&!feet[s]&&feet[1-s])feet[s]=search(legs[s],s,feet[1-s].tints)
  // Two feet of one person are the same size.
  if(feet[0]&&feet[1]&&Math.abs(Math.log(feet[0].long/feet[1].long))>.3)feet[feet[0].clear<feet[1].clear?0:1]=null
  if(!feet[0]&&!feet[1])return null
  const lm=Array.from({length:35},()=>({x:0,y:0,z:0,visibility:0}))
  feet.forEach((foot,s)=>{
   if(!foot)return
   known[s]={shin:foot.shin,time}
   const {knee,ankle}=legs[s],{unit,big,small,heel}=footPoints(ankle,foot,s===1),put=(i,p)=>{lm[i+s]={x:p.x/w,y:p.y/h,z:p.z/w,visibility:.9}}
   put(27,{...ankle,z:0});put(29,heel);put(31,big);put(33,small)
   // The knee is between the foot and the camera, and being so near makes the shin look longer.
   const dx=knee.x-ankle.x,dy=knee.y-ankle.y,flat=Math.min(1,.6*363*unit/Math.hypot(dx,dy)),far=Math.hypot(dx,dy)*flat
   put(25,{x:ankle.x+dx*flat,y:ankle.y+dy*flat,z:-Math.sqrt(Math.max(0,(363*unit)**2-far*far))})
  })
  return lm
 }
}
