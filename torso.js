import {Vector3,Vector4,Matrix3,Matrix4,Quaternion} from 'three'
import {PIVOT} from './kinematics.js'
import {inFrame} from './stabilizer.js'
const storageKey='smartxray-torso-v1'
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
export function torsoFit(){
 const panel=document.querySelector('#torsoFit'),canvas=document.querySelector('#model')
 const controls={}
 let preferences={}
 if(!document.querySelector('#welcome'))try{preferences=JSON.parse(localStorage.getItem(storageKey))||{}}catch{}
 const save=()=>{try{localStorage.setItem(storageKey,JSON.stringify(values()))}catch{}}
 function values(){return Object.fromEntries(Object.entries(controls).map(([k,v])=>[k,+v.value]))}
 function set(k,v){
  const input=controls[k]
  input.value=String(Math.round(v))
  input.previousElementSibling.lastChild.value=input.value+'%'
 }
 for(const [k,name,min,max,start] of [
 ['width','Rộng lồng ngực',65,145,100],['height','Dài thân',65,145,100],
 ['dx','Trái / phải',-40,40,0],['dy','Lên / xuống',-40,40,0],['depth','Chiều sâu',55,150,100]
 ]){
  const label=document.createElement('label'),input=document.createElement('input')
  label.htmlFor='torso-'+k;label.innerHTML=name+'<output></output>'
  Object.assign(input,{type:'range',id:label.htmlFor,min,max,defaultValue:String(start)})
  panel.append(label,input);controls[k]=input
  set(k,Number.isFinite(preferences[k])?preferences[k]:start)
  input.oninput=()=>set(k,+input.value);input.onchange=save
 }
 const reset=document.createElement('button')
 reset.textContent='Đặt lại vị trí và kích thước'
 reset.onclick=()=>{for(const [k,input] of Object.entries(controls))set(k,+input.defaultValue);save()}
 panel.append(reset)
 let drag,span=0,length=0
 canvas.addEventListener('pointerdown',e=>{
  if(window.endTrauma||panel.hidden||!span)return
  canvas.setPointerCapture(e.pointerId)
  drag={...values(),id:e.pointerId,x:e.clientX,y:e.clientY}
 })
 canvas.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId||!span||panel.hidden)return
  set('dx',drag.dx+100*(e.clientX-drag.x)/span)
  set('dy',drag.dy+100*(e.clientY-drag.y)/length)
 })
 canvas.addEventListener('lostpointercapture',()=>{if(drag)save();drag=null})
 return {values,measure:(w,h)=>{span=w;length=h}}
}
// Joint centres in the atlas coordinate frame (millimetres), relative to z=1.27 m.
export function fitMatrix([a,b,c,d],v,body=0){
 // Monocular depth has a different error scale from screen coordinates.
 for(const p of [a,b,c,d])p.z*=body?.8:.42
 // The trunk length says how wide the shoulders and hips should look when facing the
 // camera. Depth beyond the missing width is detector error and turns the chest too far.
 const unit=body||Math.hypot(a.x+b.x-c.x-d.x,a.y+b.y-c.y-d.y)/2/523
 const tall=Math.hypot(a.x+b.x-c.x-d.x,a.y+b.y-c.y-d.y)/2/523
 for(const [p,q,width] of [[a,b,344],[c,d,196]]){
  // The size follows slowly when somebody steps back. The trunk already shows the new one,
  // and a few percent of missing width is build, not a turn.
  const size=body?Math.min(unit,tall*1.02):unit
  const flat=Math.hypot(p.x-q.x,p.y-q.y),limit=Math.sqrt(Math.max(0,((body?.94:1.05)*width*size)**2-flat**2)),gap=p.z-q.z
  // With a known body size the missing width gives the angle. Detected depth lags behind
  // a turn, so it only tells which side is in front.
  const goal=body?limit*clamp(gap/(.3*width*unit),-1,1):clamp(gap,-limit,limit),cut=(gap-goal)/2
  p.z-=cut;q.z+=cut
 }
 const top=a.clone().lerp(b,.5),bottom=c.clone().lerp(d,.5)
 const up=top.clone().sub(bottom),across=b.clone().sub(a)
 const hip=d.clone().sub(c)
 const length=up.length(),span=across.length()
 if(length<25||span<20||hip.length()<8)return
 const height=length/523
 const width=clamp(.84*span/345+.16*hip.length()/197,body?body*.85:height*.72,body?body*1.25:height*1.35)
 const side=across.normalize().lerp(hip.normalize(),.14).normalize()
 const y=up.normalize(),z=new Vector3().crossVectors(side,y)
 if(z.length()<.35)return
 z.normalize()
 const horizontal=side.clone().lerp(new Vector3().crossVectors(y,z),.5).normalize()
 const inverse=new Matrix4().makeBasis(horizontal.clone().multiplyScalar(-width),y.clone().multiplyScalar(height),z.clone().multiplyScalar(width)).invert()
 function correction(left,right,span){
  const delta=left.clone().sub(right).applyMatrix4(inverse).divideScalar(span)
  delta.x=clamp(delta.x-1,-.35,.40)
  delta.y=clamp(delta.y,-.45,.45)
  delta.z=clamp(delta.z,-.6,.6)
  return delta
 }
 const shape={shoulders:correction(a,b,344),pelvis:correction(c,d,196),ratio:(height/width)**2}
 const origin=top.addScaledVector(y,-113*height*v.height/100).addScaledVector(z,4*width*v.depth/100)
 origin.x+=v.dx*span/100;origin.y-=v.dy*length/100
 origin.z=0
 const matrix=new Matrix4().makeBasis(horizontal.multiplyScalar(-width*v.width/100),y.multiplyScalar(height*v.height/100),z.multiplyScalar(width*v.depth/100*(body?.92:1)))
 return {matrix:matrix.setPosition(origin),span,length,shape,offset:{x:v.dx*span/100,y:-v.dy*length/100}}
}

// The shoulder landmarks sit inside the shoulder joint, about 17 mm nearer the midline.
export const SHOULDER_OUT=17
const EAR=302,C1=273
// Lateral drift per mm of height at both ends of the trunk, perpendicular to the
// measured shoulder and hip lines, plus the shift that brings the skull base under the ears.
function spineCurve({shoulders,pelvis,ratio=1},matrix,ears){
 const slope=d=>clamp(-.6*d.y*ratio,-.25,.25)
 const bend=new Vector3(slope(shoulders),slope(pelvis),0),neck=new Vector3()
 if(ears){
  const rest=new Vector3(bend.x*(EAR-113),EAR,-12).applyMatrix4(matrix)
  // Screen offset only. Detector depth is too noisy to place the neck.
  const d=new Vector3(ears.x-rest.x,ears.y-rest.y,0),e=matrix.elements
  const along=k=>(d.x*e[k]+d.y*e[k+1])/(e[k]**2+e[k+1]**2+e[k+2]**2)
  neck.set(clamp(along(0),-70,70),clamp(along(4),-40,85),clamp(along(8),-25,25))
 }
 return {bend,neck}
}
// Each side of the torso follows the measured shoulder and hip axes independently.
// Offsets per unit of lateral distance in the atlas.
export function torsoWarp(){
 const shoulders=new Vector3(),pelvis=new Vector3(),bend=new Vector3(),neck=new Vector3()
 const cut=new Vector3(1e3,0,0),liftL=new Vector4(),liftR=new Vector4(),wide=new Vector3(SHOULDER_OUT,SHOULDER_OUT,0)
 const bladeL=new Matrix3(),bladeR=new Matrix3()
 // Upper arms and thighs, left and right. A zero in the last place means: not in the picture.
 const limbs=Array.from({length:4},()=>new Matrix4())
 for(const m of limbs)m.elements[15]=0
 let initialized=false,chin=null
 const materials=[]
 const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)},mix=(a,b,t)=>a+(b-a)*t
 // The same as torsoShift in the shader below, for labels. Change both together.
 function shift(p,girdle,girth,grip=0){
  const {x,y,z}=p,far=Math.abs(x),lift=x>0?liftL:liftR,out=x>0?wide.x:wide.y
  const k=pelvis.clone().lerp(shoulders,smooth(-410,113,y)).multiplyScalar(1-smooth(125,242,y))
  const d=k.clone().multiplyScalar(x);d.x-=z*k.z
  // The shoulder blade turns with a raised arm. The collarbone and the muscles follow towards it.
  const hold=girdle==='blade'?1:girdle==='shoulder'?smooth(50,145,far):girdle==='ridge'?grip:0
  if(hold){const from=p.clone().sub(new Vector3(x>0?PIVOT.shoulder[0]:-PIVOT.shoulder[0],PIVOT.shoulder[1],PIVOT.shoulder[2]));d.addScaledVector(from.clone().applyMatrix3(x>0?bladeL:bladeR).sub(from),hold)}
  // The blade is one bone: a broader shoulder carries it outwards instead of stretching it.
  if(girdle==='blade'){d.x+=Math.sign(x)*out-(y-113)*k.y;d.y+=lift.w;return p.add(d)}
  if(girdle==='shoulder'||girdle==='pelvis'){
   d.x-=(y-(girdle==='pelvis'?-410:113))*k.y
   if(girdle==='shoulder'){d.x+=x*out/172;d.y+=lift.w*smooth(12,125,far)}
   return p.add(d)
  }
  if(girdle==='ridge'){
   const rise=far<85?mix(lift.x*smooth(42,68,far),lift.y,clamp((far-65)/20,0,1)):mix(mix(lift.y,lift.z,clamp((far-85)/30,0,1)),lift.w,clamp((far-115)/30,0,1))
   // What holds on to the blade goes with it.
   d.y+=rise*smooth(20,110,y)*(1-smooth(190,240,y))+lift.w*grip*(1-smooth(20,110,y))
   d.x+=mix(x*out/172*smooth(80,130,far),Math.sign(x)*out,grip)
  }
  d.x+=x*(girth-1)*(girdle==='ridge'?.35:1)*smooth(150,200,y)*(1-smooth(60,130,far))
  const t=clamp((y+410)/523,0,1),u=clamp(y/C1,0,1.1),near=1-smooth(60,150,far)
  d.x+=near*(523*(bend.y*(t**3-2*t*t+t)+bend.x*(t**3-t*t))+bend.y*Math.min(y+410,0)+bend.x*Math.max(y-113,0))
  d.addScaledVector(neck,near*u*u*(2-u))
  d.y-=near*x*neck.x*(4*u-3*u*u)/C1
  if(girdle==='vessel'&&grip){
   // Vessels and nerves on their way into an arm or a leg.
   const m=limbs[(y>-100?0:2)+(x>0?0:1)]
   if(m.elements[15])d.lerp(p.clone().applyMatrix4(m).sub(p),grip)
  }
  return p.add(d)
 }
 return {
  set neckGirth(v){for(const m of materials)m.uniforms.neckGirth.value=v},
  // Seen from the front, the face covers the muscles that climb to the base of the skull.
  // chin is where it ends on the screen, or null with the head out of the picture.
  set chin(p){chin=p},
  // Measured shoulder height and breadth, in atlas mm.
  set shoulder({l,r}){liftL.fromArray(l.lift);liftR.fromArray(r.lift);wide.set(l.out,r.out,0)},
  // Turn of the left and the right shoulder blade, see bladeTurn in kinematics.js.
  limbs(list){list.forEach((m,i)=>m?limbs[i].copy(m):limbs[i].elements[15]=0)},
  blades(l,r){bladeL.copy(l);bladeR.copy(r)},
  attach(mesh,part=''){
   if(mesh.userData.torsoWarpActive)return
   const girdle=part==='blade'?'shoulder':part
   mesh.userData.bend=(p,vertex)=>shift(p,part,mesh.material.uniforms.neckGirth.value,mesh.geometry.attributes.grip?.getX(vertex))
   const source=mesh.material,m=source.clone(),active={value:1}
   mesh.userData.torsoWarpActive=active
   m.uniforms={...source.uniforms,shoulders:{value:shoulders},pelvis:{value:pelvis},spineBend:{value:bend},spineNeck:{value:neck},neckGirth:{value:1},liftL:{value:liftL},liftR:{value:liftR},wide:{value:wide},bladeL:{value:bladeL},bladeR:{value:bladeR},limbs:{value:limbs},cut:{value:cut},torsoWarpActive:active}
   m.vertexShader=`attribute float grip;uniform vec3 shoulders,pelvis,spineBend,spineNeck,wide,cut;varying float above;uniform vec4 liftL,liftR;uniform mat3 bladeL,bladeR;uniform mat4 limbs[4];uniform float torsoWarpActive,neckGirth;
   vec3 torsoShift(vec3 p){
    vec3 k=mix(pelvis,shoulders,smoothstep(-410.,113.,p.y))*(1.-smoothstep(125.,242.,p.y));
    // Turn the slice instead of shearing it, so that nothing flattens.
    vec3 d=p.x*k;d.x-=p.z*k.z;
    ${{blade:'float hold=1.;',shoulder:'float hold=smoothstep(50.,145.,abs(p.x));',ridge:'float hold=grip;'}[part]||''}
    ${['blade','shoulder','ridge'].includes(part)?`vec3 from=p-vec3(p.x>0.?${PIVOT.shoulder[0]}.:-${PIVOT.shoulder[0]}.,${PIVOT.shoulder[1]}.,${PIVOT.shoulder[2]}.);d+=hold*((p.x>0.?bladeL:bladeR)*from-from);`:''}
    ${girdle==='shoulder'||girdle==='pelvis'?`d.x-=(p.y-${girdle==='pelvis'?'(-410.)':'113.'})*k.y;${part==='blade'?'d.x+=p.x>0.?wide.x:-wide.y;d.y+=p.x>0.?liftL.w:liftR.w;':girdle==='shoulder'?`d.x+=p.x*(p.x>0.?wide.x:wide.y)/172.;d.y+=(p.x>0.?liftL.w:liftR.w)*smoothstep(12.,125.,abs(p.x));`:''}`:`
    ${girdle==='ridge'?`vec4 up=p.x>0.?liftL:liftR;float far=abs(p.x);
    d.y+=(far<85.?mix(up.x*smoothstep(42.,68.,far),up.y,clamp((far-65.)/20.,0.,1.)):mix(mix(up.y,up.z,clamp((far-85.)/30.,0.,1.)),up.w,clamp((far-115.)/30.,0.,1.)))*smoothstep(20.,110.,p.y)*(1.-smoothstep(190.,240.,p.y))+up.w*grip*(1.-smoothstep(20.,110.,p.y));
    d.x+=mix(p.x*(p.x>0.?wide.x:wide.y)/172.*smoothstep(80.,130.,far),p.x>0.?wide.x:-wide.y,grip);`:''}
    d.x+=p.x*(neckGirth-1.)*${girdle==='ridge'?'.35*':''}smoothstep(150.,200.,p.y)*(1.-smoothstep(60.,130.,abs(p.x)));
    float t=clamp((p.y+410.)/523.,0.,1.),u=clamp(p.y/${C1}.,0.,1.1);
    float near=1.-smoothstep(60.,150.,abs(p.x));
    d.x+=near*(523.*(spineBend.y*(t*t*t-2.*t*t+t)+spineBend.x*(t*t*t-t*t))+spineBend.y*min(p.y+410.,0.)+spineBend.x*max(p.y-113.,0.));
    d+=near*spineNeck*u*u*(2.-u);
    d.y-=near*p.x*spineNeck.x*(4.*u-3.*u*u)/${C1}.;${part==='vessel'?`
    if(grip>0.){mat4 m=limbs[(p.y>-100.?0:2)+(p.x>0.?0:1)];if(m[3][3]>.5)d=mix(d,(m*vec4(p,1.)).xyz-p,grip);}`:''}`}
    return d;
   }
   `+source.vertexShader.replace('vec4(position,1.)','vec4(position+torsoWarpActive*torsoShift(position),1.)').replace('void main(){','void main(){above=torsoWarpActive*cut.y*smoothstep(-16.,4.,position.y+torsoShift(position).y-cut.x);')
   if(girdle==='ridge'||girdle==='vessel')m.fragmentShader='varying float above;'+source.fragmentShader.replace(/}\s*$/,'if(above>.98)discard;gl_FragColor.a*=1.-above;}')
   materials.push(m)
   mesh.material=m
  },
  // Where a midline atlas point is drawn after the curve above.
  midline(y){
   const t=clamp((y+410)/523,0,1),u=clamp(y/C1,0,1.1),f=u*u*(2-u)
   const x=523*(bend.y*(t**3-2*t*t+t)+bend.x*(t**3-t*t))+bend.y*Math.min(y+410,0)+bend.x*Math.max(y-113,0)
   return new Vector3(x,y,0).addScaledVector(neck,f)
  },
  update(shape,dt,matrix,ears){
   if(!shape){initialized=false;for(const v of [shoulders,pelvis,bend,neck])v.set(0,0,0);return}
   const z=matrix.elements[10]/Math.hypot(matrix.elements[8],matrix.elements[9],matrix.elements[10])
   const line=chin?chin.clone().setZ(0).applyMatrix4(matrix.clone().setPosition(matrix.elements[12],matrix.elements[13],0).invert()).y:cut.x<999?cut.x:215
   const covered=clamp((z-.25)/.35,0,1),ease=initialized&&cut.x<999?1-Math.exp(-dt/150):1
   cut.x+=(clamp(line,150,260)-cut.x)*ease;cut.y+=(covered-cut.y)*ease
   const gain=initialized?1-Math.exp(-dt/70):1,curve=spineCurve(shape,matrix,ears)
   shoulders.lerp(shape.shoulders,gain)
   pelvis.lerp(shape.pelvis,gain)
   const slow=initialized?1-Math.exp(-dt/180):1
   bend.lerp(curve.bend,slow)
   // The face often leaves the picture during a turn. Keep the neck where it was.
   if(ears)neck.lerp(curve.neck,initialized?1-Math.exp(-dt/110):1)
   else neck.multiplyScalar(Math.exp(-dt/2500))
   initialized=true
  }
 }
}

// Near profile the shoulders nearly coincide, so a little noise swings the angle a lot.
// Follow it by its own speed of turning: noise averages out, while a steady turn is not
// left behind. pace is how long, in ms, the follower takes to trust a new speed.
function turnFollower(pace=90){
 let shown=null,speed=new Vector3()
 return {
  reset(){shown=null},
  step(goal,dt){
   if(!shown||dt>250){shown=goal.clone();speed.set(0,0,0);return shown.clone()}
   const by=v=>{const a=v.length();return a<1e-9?new Quaternion():new Quaternion().setFromAxisAngle(v.clone().divideScalar(a),a)}
   const next=by(speed.clone().multiplyScalar(dt)).multiply(shown),miss=goal.clone().multiply(next.clone().invert())
   if(miss.w<0)miss.set(-miss.x,-miss.y,-miss.z,-miss.w)
   const axis=new Vector3(miss.x,miss.y,miss.z),half=axis.length()
   axis.multiplyScalar(half<1e-9?2:2*Math.atan2(half,miss.w)/half)
   const r=Math.exp(-dt/pace)
   shown=by(axis.clone().multiplyScalar(1-r*r)).multiply(next).normalize()
   speed.addScaledVector(axis,(1-r)**2/dt)
   return shown.clone()
  }
 }
}

// Turns sudden changes of the fit, such as another reference pair or hips entering the
// picture, into a short glide. Ordinary movement passes through without any delay.
export function trunkGlide(){
 const P=Vector3,part=m=>{const p=new P(),q=new Quaternion(),s=new P();m.decompose(p,q,s);return {q,s}}
 let last=null,turn=new Quaternion(),shift=new P(),size=1
 const follow=turnFollower()
 const none=new Quaternion()
 return {
  reset(){last=null;follow.reset()},
  // Changes matrix in place. pivot is the atlas height that the landmarks hold in place.
  apply(matrix,pivot,dt,mode=pivot){
   // A mirrored matrix has no rotation, so take the mirror out first.
   const flip=new Matrix4().makeScale(-1,1,1),raw=part(matrix.clone().multiply(flip))
   const at=new P(0,pivot,0),spot=at.clone().applyMatrix4(matrix)
   if(last){
    const keep=Math.exp(-dt/160)
    turn.slerp(none,1-keep);shift.multiplyScalar(keep);size=size**keep
    // Faster than anybody turns or moves: absorb the difference and let it fade.
    const was=last.raw,unit=raw.s.y
    if(was.q.angleTo(raw.q)>.12+.009*dt||Math.abs(Math.log(raw.s.y/was.s.y))>.04+.0012*dt||mode!==last.mode||at.clone().applyMatrix4(last.rawMatrix).setZ(0).distanceTo(spot.clone().setZ(0))>unit*(25+2.5*dt)){
     turn=last.q.clone().multiply(raw.q.clone().invert())
     size=last.s/raw.s.y
     shift=at.clone().applyMatrix4(last.shown).sub(spot).setZ(0)
     // Someone who really moved elsewhere should not see the model fly across.
     if(shift.length()>unit*350){turn.identity();size=1;shift.set(0,0,0)}
    }
   }
   const keepRaw=matrix.clone(),q=follow.step(turn.clone().multiply(raw.q),dt)
   matrix.compose(new P(),q,raw.s.clone().multiplyScalar(size)).multiply(flip)
   const now=at.clone().applyMatrix4(matrix)
   matrix.setPosition(spot.clone().add(shift).sub(now).setZ(spot.z-now.z))
   last={raw,rawMatrix:keepRaw,mode,q,s:raw.s.y*size,shown:matrix.clone()}
   return matrix
  }
 }
}

// Nose tip to chin is about one and a half times the distance from the eyes to the nose.
export function chinPoint(lm,point,unit=0){
 const seen=i=>lm?.[i]?.visibility>.5&&inFrame(lm[i])
 if(!seen(0))return null
 const nose=point(lm[0])
 if(!seen(2)||!seen(5)){
  // Eyes above the picture: the chin is about 70 mm from the nose, towards the shoulders.
  if(!unit||!seen(11)||!seen(12))return null
  const down=point(lm[11]).lerp(point(lm[12]),.5).sub(nose).setZ(0)
  return down.length()>90*unit?nose.addScaledVector(down.normalize(),70*unit):null
 }
 const eyes=point(lm[2]).lerp(point(lm[5]),.5)
 return nose.clone().addScaledVector(nose.clone().sub(eyes),1.5)
}
export function earCentre(lm,point){
 return lm&&[7,8].every(i=>lm[i]?.visibility>.5&&inFrame(lm[i]))?point(lm[7]).lerp(point(lm[8]),.5):null
}
// Infer the reference frame from one visible pair. Never invent distal joints.
export function partialFit(lm,point,v,full,region='',strict=false,preferred='',body=0,memory={}){
 if(!lm)return
 const torso=[[11,12,344,113],[23,24,196,-410]]
 const upper=[[11,13,285],[12,14,285],[13,15,250],[14,16,250],[15,19,150],[16,20,150]]
 const lower=[[23,25,430],[24,26,430],[25,27,364],[26,28,364],[27,31,165],[28,32,165]]
 const n=region.toLowerCase()
 // Shoulder and hip views need the whole girdle, which only the left-right pair can place.
 const girdle=/^(vai|cánh tay)$/.test(n)?[torso[0]]:/^hông$/.test(n)?[torso[1]]:[]
 const priority=/cổ chân/.test(n)?lower.slice(4).concat(lower.slice(2,4)):/bàn chân/.test(n)?lower.slice(4):/gối/.test(n)?lower.slice(0,4):/chân|đùi|hông|chi dưới/.test(n)?lower:/khuỷu|cánh tay|cẳng tay|vai|chi trên/.test(n)?upper:[]
 const candidates=/cột sống/.test(n)?torso:strict?girdle.concat(priority):full?priority.concat(torso,upper,lower,[[7,8,145,302]]):torso
 // Stay on the pair already in use. Another pair gives a slightly different scale and
 // rotation, so switching back and forth makes the model jump.
 const pairs=girdle.concat(candidates.filter(p=>p[0]+'-'+p[1]===preferred),candidates)
 for(const [i,j,width,y] of pairs){
  if(![i,j].every(k=>lm[k]?.visibility>.5&&inFrame(lm[k])))continue
  const a=point(lm[i]),b=point(lm[j])
  // Shoulders or hips seen as one point are a body in profile, however little depth the
  // detector reports. Only the side in front has to be known.
  if(body&&(j===12||j===24)){
   const gap=b.z-a.z,flat=Math.hypot(b.x-a.x,b.y-a.y),least=.65*width*body,front=Math.sign(gap)||Math.sign(memory.across?.z||0)
   if(flat<.5*width*body&&Math.abs(gap)<least&&front){const mid=(a.z+b.z)/2;a.z=mid-front*least/2;b.z=mid+front*least/2}
  }
  const axis=b.clone().sub(a),deep=.8*Math.abs(axis.z);axis.z=0
  // In profile the pair collapses on screen but still places the trunk. Falling back to
  // another pair there would turn the model to face the camera.
  const profile=body&&y!==undefined&&(j===12||j===24)&&Math.hypot(axis.length(),deep)>.5*width*body
  if(axis.length()<12&&!profile)continue
  if(axis.length()<1)axis.set(b.x<a.x?-1:1,0,0)
  const span=axis.length(),scale=y===undefined&&body||span/width
  const depth=[a.z,b.z]
  const x=y===undefined?new Vector3(1,0,0):axis.normalize()
  const up=new Vector3(-x.y,x.x,0),center=a.lerp(b,.5)
  // The pair alone reads upside down when the subject faces away from the camera.
  if(y!==undefined){
   const mark=lm[i===23?25:0],lean=mark?.visibility>.5&&inFrame(mark)?up.dot(point(mark).setZ(0).sub(center.clone().setZ(0)))*(i===23?-1:1):0
   if(Math.abs(lean)>.25*span?lean<0:up.y<0)up.negate()
  }
  const origin=center.clone().addScaledVector(up,-(y||0)*scale)
  // One arm or leg says nothing about the trunk, so it stays turned the way it was last seen.
  const across=y===undefined&&memory.across||x
  const p=(dx,dy)=>origin.clone().addScaledVector(across,dx*scale).addScaledVector(up,dy*scale)
  let mode='',frame=[p(-172,113),p(172,113),p(-98,-410),p(98,-410)]
  if(j===12||j===24){
   // One raised shoulder or hip must not swing the far end of the spine, so lean
   // towards the vertical and the neck. A subject lying down keeps the measured axis.
   const top=i===11,mid=a.clone().setZ(0),guide=new Vector3(0,1,0)
   let height=body||scale
   const ears=earCentre(lm,point),seen=body?clamp((span/(width*body)-.25)/.4,0,1):1
   // The other pair, when it is in the picture, shows where the trunk really goes.
   const ends=body&&(top?[23,24]:[11,12]).map(k=>lm[k]?.visibility>.5&&inFrame(lm[k],.03)?point(lm[k]).setZ(0):null)
   const reach=ends?.[0]&&ends[1]?ends[0].lerp(ends[1],.5).sub(mid).multiplyScalar(top?-1:1):null
   const whole=reach&&reach.length()>.45*523*body
   if(whole){
    height=clamp(reach.length()/523,.85*body,1.15*body);guide.copy(reach).normalize()
    Object.assign(memory,{guide:guide.clone(),tall:height/body,age:0})
   }else if(top&&ears){
    const neck=ears.setZ(0).sub(mid),length=neck.length()
    // The neck keeps its length when the subject turns and the shoulder width shrinks.
    // In profile the head sits forward of the shoulders, which says little about the trunk.
    if(length>height*60){guide.addScaledVector(neck.normalize(),body?.25+.75*seen:1).normalize();if(!body)height=clamp(.75*length/189,scale,1.4*scale)}
   }
   // The shorter the pair looks, the less its slope says about which way is up.
   // Hips at the edge of the picture come and go. Forget the last direction slowly.
   const recall=!whole&&memory.guide?Math.exp(-memory.age/3000):0
   if(recall>.02){guide.lerp(memory.guide,recall).normalize();height+=(memory.tall*body-height)*recall}
   mode=whole?'whole':ears?'ears':''
   const angle=up.angleTo(guide),w=whole?.9+.1*(1-seen):1+(.65*(1-clamp((angle-.45)/.35,0,1))-1)*(deep>span?seen:1)
   const axisUp=up.clone().lerp(guide,w).normalize(),side=new Vector3(axisUp.y,-axisUp.x,0)
   if(side.dot(x)<0)side.negate()
   const far=mid.clone().addScaledVector(axisUp,(top?-523:523)*height),half=(top?98:172)*scale
   const other=[far.clone().addScaledVector(side,-half),far.clone().addScaledVector(side,half)]
   const own=[point(lm[i]).setZ(depth[0]),point(lm[j]).setZ(depth[1])]
   // Without the other pair in view, the whole trunk turns with this one.
   const turn=body?(own[1].z-own[0].z)/2:0,share=top?98/172:172/98
   own[0].z=-turn;own[1].z=turn;other[0].z=-turn*share;other[1].z=turn*share
   frame=top?[...own,...other]:[...other,...own]
  }
  const result=fitMatrix(frame,v,body)
  if(result)return {...result,pair:i+'-'+j,pivot:j===12?113:-410,mode:i+mode,partial:i===11&&j===12?'upper':i===23&&j===24?'lower':'local'}
 }
}

// Which way the shoulders and hips point on the screen, left to right, without the lean.
export function acrossTrunk(matrix){
 const e=matrix.elements,v=new Vector3(-e[0],0,-e[2])
 return v.length()>1e-6?v.normalize():null
}
// Shoulder blade, collarbone and pelvis for the views centred on those joints. With one
// side in view the trunk is assumed upright and hung from that joint. When the elbow or knee
// is outside the picture, the shoulder and hip views keep the bone in its resting direction.
export function reanchor(root,points,partial,view,joints){
 const chain=view===0||view===1?'arm':view===5?'thigh':null,trunks={chain}
 if(!root||!chain)return trunks
 const [start,end,a,b]=joints[chain]
 for(const [right,side] of ['l','r'].entries()){
  const p=points[start+right]
  if(!p)continue
  const at=v=>new Vector3(right?-v[0]:v[0],v[1],v[2]).applyMatrix4(root)
  const origin=at(chain==='arm'?[a[0]+SHOULDER_OUT,a[1],a[2]]:a),joint=at(a)
  if(view!==1&&!points[end+right])points[end+right]=Object.assign(p.clone().add(at(b)).sub(joint),{fade:p.fade,held:p.held,estimated:true})
  if(partial==='local')trunks[side]=new Matrix4().makeTranslation(p.clone().sub(origin)).multiply(root)
 }
 return trunks
}
