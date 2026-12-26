// The body at work: how long each muscle is, which one is working, how tight a ligament is, how blood and
// nerve signals run. The joint angles come from the camera. Everything else is a model built on published
// values, because no camera can see it. All geometry is taken to atlas mm of the left side before use.
import {Vector3,Vector4,Matrix4,Int8BufferAttribute,Uint16BufferAttribute,Uint8BufferAttribute} from 'three'
import {HINGE,KNUCKLES,PIVOT,smooth} from './kinematics.js'
const V=Vector3,RAD=Math.PI/180,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),v=a=>new V(...a)
// explain: name the movement on the screen; tint: colour the muscles that make and oppose it.
export const motion={on:true,glow:true,flow:true,explain:true,tint:true}
try{Object.assign(motion,JSON.parse(localStorage.getItem('motion'))||{})}catch{}
export function keepMotion(){try{localStorage.setItem('motion',JSON.stringify(motion))}catch{}}

// docs/living.bin, written by living-data.mjs
export async function readLiving(unpack){
 const data=await unpack('./living.bin?v=1'),size=new DataView(data).getUint32(0,true),at=4+size
 const {parts,network}=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,size)))
 const bytes=(from,n,Type=Uint8Array)=>new Type(data,at+from,n)
 for(const p of parts){
  if(p.A!==undefined){p.away=bytes(p.A,3*p.n,Int8Array);p.along=bytes(p.B,3*p.n,Int8Array)}
  for(const k of ['share','twist','cap','grip'])if(p[k]!==undefined)p[k]=bytes(p[k],p.n)
 }
 const n=network.n,low=bytes(network.low,n),high=bytes(network.high,n),far=new Uint16Array(n)
 for(let i=0,sum=0;i<n;i++)far[i]=sum=sum+low[i]+256*high[i]&65535
 return {parts:new Map(parts.map(p=>[p.set+'/'+p.index,p])),far,radius:bytes(network.radius,n),twist:bytes(network.twist,n),reach:bytes(network.reach,n)}
}
// Attributes flexA and flexB for the skin in full.js. index: place of this structure in its mesh.
export function dress(geometry,info,index){
 const n=geometry.attributes.position.count,a=new Int8Array(4*n),b=new Int8Array(4*n)
 for(let i=0;i<n;i++){
  if(info?.away)for(let k=0;k<3;k++){a[4*i+k]=info.away[3*i+k];b[4*i+k]=info.along[3*i+k]}
  a[4*i+3]=index;b[4*i+3]=info?.twist?info.twist[i]:127
 }
 geometry.setAttribute('flexA',new Int8BufferAttribute(a,4));geometry.setAttribute('flexB',new Int8BufferAttribute(b,4,true))
}
// The next n vertices of the network: distance from the heart or spinal cord, and radius of the tube.
export function dressCord(geometry,living,from){
 const n=geometry.attributes.position.count,b=new Int8Array(4*n)
 for(let i=0;i<n;i++)b[4*i+3]=living.twist[from+i]
 geometry.setAttribute('far',new Uint16BufferAttribute(living.far.subarray(from,from+n),1))
 geometry.setAttribute('bore',new Uint8BufferAttribute(living.radius.subarray(from,from+n),1))
 geometry.setAttribute('flexB',new Int8BufferAttribute(b,4,true))
 geometry.setAttribute('grip',new Uint8BufferAttribute(living.reach.subarray(from,from+n),1,true))
}
// Those of a limb hang on its first bone where they leave the trunk.
export function holdCords(grip){
 const slots=new Uint8Array(2*grip.count).fill(255)
 for(let i=0;i<grip.count;i++)if(grip.getX(i)>.5)slots[2*i]=slots[2*i+1]=0
 return {slots,share:new Float32Array(grip.count),cap:[]}
}

// Moment arms in mm: how much a muscle shortens per radian of the joint. Peaks from Murray et al. 2000
// (elbow) and Arnold et al. 2010 (leg), wrist from Brand; the rest are rounded from the same models.
// e elbow flexion, p pronation, w wrist flexion, c curling fingers, f arm forwards, a arm sideways,
// h hip flexion, o hip abduction, k knee flexion, d ankle up.
const ARMS=[
 [/^(Long|Short) head of biceps br/,{e:47,p:-9,f:12}],[/^Brachialis/,{e:26}],[/^Brachioradialis/,{e:77}],[/^Coracobrach/,{f:25,a:-10}],
 [/^Long head of triceps/,{e:-23,f:-25}],[/triceps/,{e:-23}],[/^Anconeus/,{e:-12}],
 [/pronator teres/,{e:17,p:9}],[/^Pronator quadratus/,{p:7}],[/^Supinator/,{p:-8}],
 [/^Flexor carpi radialis/,{w:15,e:5}],[/^Palmaris/,{w:16,e:5}],[/flexor carpi ulnaris/i,{w:16,e:4}],
 [/flexor digitorum superficialis/,{w:12,c:11}],[/^Flexor digitorum profundus/,{w:11,c:13}],[/^Flexor pollicis/,{w:10,c:8}],
 [/^Extensor carpi radialis longus/,{w:-12,e:32}],[/^Extensor carpi radialis brevis/,{w:-15,e:12}],[/extensor carpi ulnaris/i,{w:-7}],
 [/^Extensor (digitorum\.|indicis|digiti minimi)/,{w:-13,c:-9}],[/^(Extensor|Abductor) pollicis/,{w:-5,c:-5}],
 [/^Clavicular part of deltoid/,{f:32,a:10}],[/^Acromial part of deltoid/,{a:27,f:8}],[/spinal part of deltoid/,{f:-30,a:5}],
 [/^Supraspinatus/,{a:20}],[/^(Subscap|Infrasp)/,{a:6}],[/^Teres major/,{f:-30,a:-28}],[/^Teres minor/,{a:-8}],
 [/^Clavicular head of pec/,{f:32,a:-4}],[/^Sternocostal head|^\(Abdominal/,{f:14,a:-34}],[/^Latissimus/,{f:-34,a:-34}],
 [/^Rectus femoris/,{k:-44,h:42}],[/^Vastus/,{k:-42}],[/^Sartorius/,{k:16,h:60,o:15}],[/^Gracilis/,{k:27,h:10,o:-60}],[/^Iliotibial/,{}],
 [/^(Pectineus)/,{h:35,o:-35}],[/^Adductor magnus/,{h:-32,o:-45}],[/^\(?Adductor/,{h:20,o:-55}],
 [/^Semi/,{k:42,h:-60}],[/^Long head of biceps fem/,{k:30,h:-62}],[/^Short head of biceps fem/,{k:28}],
 [/^Gluteus maximus/,{h:-50}],[/^Gluteus med/,{o:45}],[/^Gluteus min/,{o:40}],[/^Tensor/,{h:50,o:30}],[/^(Iliacus|Psoas)/,{h:35}],
 [/gastrocnemius|^Plantaris/,{d:-48,k:20}],[/^Soleus/,{d:-48}],[/^Popliteus/,{k:10}],[/^Tibialis anterior/,{d:38}],
 [/^Extensor (digitorum|hallucis) longus|^Fibularis tertius/,{d:36}],[/^(Fibularis|Tibialis post|Flexor (dig|hal))/,{d:-14}]
]
export const armsOf=label=>ARMS.find(([test])=>test.test(label))?.[1]||null
// The tendon slides only where a joint beyond the belly moves. At the near end the belly itself gives way.
const beyond={armM:'e',foreM:'wcp',thighM:'k',legM:'d',glute:'ho',pecs:'fa',lat:'fa',cuff:'fa',hipM:'ho'}
// Flexors gain leverage as the joint closes. Shortening over an angle x from the resting pose.
export function shortening(arm,x,joint){
 return arm>0&&(joint==='e'||joint==='k')?arm*(.45*x+.55*Math.sign(x)*(1-Math.cos(x))):arm*x*(arm<0||joint==='d'?.9:.75)
}
// Length of the belly against its resting length in the atlas, and what follows from its constant volume.
export function belly(info,arms,angles,key){
 let short=0,slide=0
 for(const [joint,arm] of Object.entries(arms)){
  const s=shortening(arm,angles[joint]||0,joint)
  short+=s;if(beyond[key]?.includes(joint))slide+=s
 }
 const length=info.belly?clamp(1-short/info.belly,.5,1.5):1
 return {length,swell:clamp(1/Math.sqrt(length),.8,1.38),slide:clamp(slide,-info.reach,info.reach)}
}

// Directions of the bones of one limb, as left atlas ones.
const REST={arm:v(PIVOT.elbow).sub(v(PIVOT.shoulder)).normalize(),fore:v(PIVOT.wrist).sub(v(PIVOT.elbow)).normalize(),thigh:v(PIVOT.knee).sub(v(PIVOT.hip)).normalize(),leg:v(PIVOT.ankle).sub(v(PIVOT.knee)).normalize()}
const BEND={arm:REST.arm.angleTo(REST.fore),thigh:REST.thigh.angleTo(REST.leg)}
// Which way the arm points: forwards and sideways, both in radians, together the elevation.
function raise(d){
 const up=Math.acos(clamp(-d.y,-1,1)),flat=Math.hypot(d.x,d.z)
 return flat<1e-4?[0,0]:[up*d.z/flat,up*d.x/flat]
}
export function angles(id,rig,fingers){
 const arm=id[0]==='a',{segments:[one,two,three],base,right,bend,turn}=rig,back=base.clone().invert()
 const local=q=>{const p=q.clone().transformDirection(back);if(right)p.x=-p.x;return p}
 const d=[one,two,three].map(s=>s?local(s.next):null),out={dirs:d,down:local(new V(0,-1,0))}
 const still=raise(arm?REST.arm:REST.thigh)
 if(d[0]){const [f,s]=raise(d[0]);out[arm?'f':'h']=f-still[0];out[arm?'a':'o']=s-still[1];out.raised=Math.hypot(f,s)}
 if(d[0]&&d[1])out[arm?'e':'k']=bend-BEND[arm?'arm':'thigh']
 if(arm)out.p=turn
 if(two&&three){
  // Turn of the hand or foot against the bone before it, about the axis of that joint.
  const spin=(p)=>{p=p.clone();if(right)p.x=-p.x;return local(p.applyMatrix4(base).applyQuaternion(rig.wrist||two.spin))}
  const axis=arm?spin(v(KNUCKLES).normalize()):spin(v(HINGE.knee).normalize()),rest=three.rest.clone(),to=d[2]
  if(right)rest.x=-rest.x
  const from=spin(rest)
  const a=from.addScaledVector(axis,-from.dot(axis)),b=to.clone().addScaledVector(axis,-to.dot(axis))
  if(a.length()>.2&&b.length()>.2)out[arm?'w':'d']=clamp(Math.atan2(new V().crossVectors(a,b).dot(axis),a.dot(b))*(arm?1:-1),-85*RAD,85*RAD)
 }
 if(fingers){
  const p=fingers,seg=(a,b)=>p[b].clone().sub(p[a]).normalize();let sum=0
  for(const k of [5,9,13,17])sum+=seg(0,k).angleTo(seg(k+1,k+3))
  out.c=clamp(sum/4-.35,-.3,2.6)*1.4
 }
 return out
}
// Quasi-static load of the joints, in Nm: what the muscles must hold against gravity. Shares of body mass
// and centres of mass after Winter, for 70 kg and the lengths of the atlas. Positive: the flexor side.
const G=70*9.81,LONG={arm:.286,fore:.249,hand:.08,thigh:.404,leg:.388,foot:.12}
export function loads(arm,{dirs,down},stance){
 const [a,b,c]=dirs,torque=(r,share)=>new V().crossVectors(r,down).multiplyScalar(-share*G),out={},X=new V(-1,0,0),Z=new V(0,0,1)
 if(!a)return out
 const hinge=b&&new V().crossVectors(a,b),bent=hinge&&hinge.length()>.2
 if(hinge)hinge.normalize()
 if(!bent)hinge?.copy(v(arm?HINGE.elbow:HINGE.knee).normalize())
 if(arm){
  const own=torque(a.clone().multiplyScalar(.436*LONG.arm),.028)
  if(b){
   const f=torque(b.clone().multiplyScalar(.682*(LONG.fore+LONG.hand)*.8),.022)
   out.e=f.dot(hinge)
   own.add(torque(a.clone().multiplyScalar(LONG.arm).addScaledVector(b,.6*LONG.fore),.022))
  }
  out.f=own.dot(X);out.a=own.dot(Z)
  return out
 }
 if(!stance){
  const leg=torque(a.clone().multiplyScalar(.433*LONG.thigh),.1),low=a.clone().multiplyScalar(LONG.thigh)
  if(b){low.addScaledVector(b,.6*LONG.leg);out.k=torque(b.clone().multiplyScalar(.6*LONG.leg),.061).dot(hinge)}
  leg.add(torque(low,.061));out.h=leg.dot(X);out.o=leg.dot(Z)
  return out
 }
 if(!b)return out
 // Standing: the ground pushes up under the middle of the foot, on a chain that is balanced on it.
 const push=down.clone().multiplyScalar(-stance*G),foot=(c||new V(0,0,1)).clone().multiplyScalar(.055)
 const need=r=>new V().crossVectors(r,push).multiplyScalar(-1)
 const low=b.clone().multiplyScalar(LONG.leg).add(foot),all=a.clone().multiplyScalar(LONG.thigh).add(low)
 // On straight legs the body hangs on its ligaments and needs hardly any muscle.
 const bow=smooth(10,32,a.angleTo(b)/RAD)
 out.k=bow*need(low).dot(hinge);out.h=bow*need(all).dot(X);out.o=stance>.8?40:0;out.d=need(foot).dot(X)
 return out
}
// Strength of an adult at each joint in Nm, flexor side and extensor side, rounded from dynamometer studies.
const STRONG={e:[70,45],f:[80,80],a:[70,70],h:[130,200],o:[110,110],k:[110,210],d:[40,150],w:[14,9],p:[9,9],c:[12,8]}
// Moment arm of the main muscles of each joint. One with less leverage takes a smaller part.
const MAIN={e:26,f:30,a:27,h:42,o:42,k:40,d:36,w:12,p:8,c:9}
export function effort(arms,load,speed){
 let sum=0
 for(const [joint,arm] of Object.entries(arms)){
  const [flex,extend]=STRONG[joint],sign=Math.sign(arm),need=sign*(load[joint]||0)/(sign>0?flex:extend)
  // Moving takes more than holding: the side that shortens works, the other brakes a little.
  sum=Math.max(sum,(need+.022*Math.max(0,sign*(speed[joint]||0)))*Math.min(1,Math.abs(arm)/MAIN[joint])**2)
 }
 return clamp(sum-.015,0,1)
}

// Pressure in an artery over one beat: steep rise, slow fall and the small second wave of the closing valve.
export function pulse(t){
 return t<0?0:smooth(0,.11,t)*Math.exp(-Math.max(0,t-.11)*4.2)+.16*Math.exp(-(((t-.40)/.055)**2))
}
// Shared by the shaders of all vessels and nerves.
//  beat: seconds since the last beat left the heart, seconds per beat, way of the arterial and venous blood
//  nerve: way of the signals outwards, of those inwards, on or off
export const flow={beat:{value:new Vector4(0,.85,0,0)},nerve:{value:new Vector4(0,0,0,0)}}
export function life(){
 const minds={},state={rate:68,work:0,limbs:{},found:false,phase:0,t:0}
 const shown=[]
 // Called for every drawn picture. dt in ms.
 function clock(dt,on){
  dt=Math.min(dt,200)/1000
  const beat=flow.beat.value,nerve=flow.nerve.value
  if(on){
   const goal=68+92*Math.sqrt(clamp(state.work,0,1))
   state.rate+=(goal-state.rate)*(1-Math.exp(-dt/(goal>state.rate?12:35)))
  }
  beat.y=60/state.rate;beat.x+=dt;while(beat.x>beat.y)beat.x-=beat.y
  // Mean speeds in mm/s for middle-sized vessels; the pulse adds the rush after each beat.
  beat.z=(beat.z+dt*(state.rate/68)*(70+330*pulse(beat.x-.05)))%4096
  beat.w=(beat.w+dt*(state.rate/68)*(90+160*state.work))%4096
  nerve.x=(nerve.x+dt*420)%4096;nerve.y=(nerve.y+dt*420)%4096
  nerve.w=on&&motion.flow?1:0
 }
 function step(found,{dt,hands,infos,on}){
  let total=0,n=0
  state.limbs={}
  const feet=['l','r'].map(s=>{const f=found['thigh.'+s];return f?.ankle?f.ankle.dot(new V(0,1,0))/f.unit:null})
  for(const [id,rig] of Object.entries(found)){
   if(!rig.segments[0])continue
   const mind=minds[id]??={speed:{},act:{}},arm=id[0]==='a',now=angles(id,rig,hands[id.slice(-1)]?.points)
   const k=1-Math.exp(-dt/70)
   mind.at??={}
   for(const j of 'epwcfahokd'){
    if(now[j]===undefined){mind.at[j]=(mind.at[j]||0)*(1-.2*k);mind.speed[j]=0;continue}
    const was=mind.at[j],next=was===undefined?now[j]:was+(now[j]-was)*(1-Math.exp(-dt/35))
    if(dt>0&&was!==undefined)mind.speed[j]=(mind.speed[j]||0)+(clamp((next-was)/dt*1000,-12,12)-(mind.speed[j]||0))*k
    mind.at[j]=next
   }
   const i=id.endsWith('r')?1:0,own=feet[i],other=feet[1-i]
   // The lower foot carries the body; both do when they are level.
   const stance=arm||own===null?0:other===null||now.down.y>-.6?0:clamp(.5+(other-own)/160,0,1)
   const load=loads(arm,now,stance>.12?stance:0)
   state.limbs[id]={at:mind.at,speed:mind.speed,load,raised:now.raised}
   for(const s of Object.values(mind.speed))total+=Math.min(6,Math.abs(s))/(arm?30:14)
   for(const [j,x] of Object.entries(load))total+=(arm?.25:1)*Math.abs(x)/600
   n++
   if(!on)continue
   for(const {info,label,key,index,drive} of infos[id]||[]){
    if(info.belly===undefined)continue
    const arms=armsOf(label)
    if(!arms)continue
    const b=belly(info,arms,mind.at,key),goal=Math.sqrt(effort(arms,load,mind.speed)),q=4*index
    drive[q]=b.swell+.03*drive[q+2];drive[q+1]=b.slide
    // A muscle takes some time to build up its pull and longer to let go.
    drive[q+2]+=(goal-drive[q+2])*(1-Math.exp(-dt/(goal>drive[q+2]?60:140)))
   }
  }
  state.work+=(clamp(n?total/4:0,0,1)-state.work)*(1-Math.exp(-dt/3000));state.found=n>0
 }
 // A ligament is tight when its two ends are further apart than in the resting pose.
 const p=new V(),q=new V()
 function bands(list,matrices,right){
  for(const {info,index,drive} of list||[]){
   if(!info.ends)continue
   const [A,B]=info.ends.map(e=>v(right?[-e[0],e[1],e[2]]:e)),rest=A.distanceTo(B)
   p.copy(A).applyMatrix4(matrices[info.slots[0]]);q.copy(B).applyMatrix4(matrices[info.slots[1]])
   const strain=p.distanceTo(q)/Math.max(rest,4)-1
   drive[4*index+3]=clamp(strain/.12,-1,1)
  }
 }
 return {state,clock,step,bands}
}
