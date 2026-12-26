import assert from 'node:assert/strict'
import fs from 'node:fs'
import z from 'node:zlib'
import * as T from 'three'
import {HINGE,PIVOT,KNUCKLES,side3,spin3,limbMemory,hingeRoll,forearmTurn,bladeTurn,patellaTurn,jointBend,radiusTurn} from './kinematics.js'
globalThis.localStorage={getItem:()=>null,setItem(){}}
const {armsOf,belly,angles,loads,effort,pulse,life,flow,readLiving,shortening}=await import('./living.js')
const V=T.Vector3,RAD=Math.PI/180,near=(a,b,e,m)=>assert(Math.abs(a-b)<=e,`${m}: ${a} instead of ${b}`)
const v=a=>new V(...a),dir=(a,b)=>v(b).sub(v(a)).normalize()

// A bent elbow gives back how far the upper arm is turned about its own length, on both sides and mirrored.
for(const right of [false,true])for(const hand of [1,-1])for(const roll of [-70,-20,35,90]){
 const flip=new T.Matrix4().makeScale(hand,1,1),upper=side3(dir(PIVOT.shoulder,PIVOT.elbow).toArray(),right).applyMatrix4(flip).normalize()
 const rest=spin3(HINGE.elbow,right).normalize(),axis=rest.clone().applyMatrix4(flip),turned=axis.clone().applyAxisAngle(upper,roll*RAD)
 const lower=upper.clone().addScaledVector(turned,-upper.dot(turned)).applyAxisAngle(turned,hand*80*RAD).normalize(),mind=limbMemory()
 near(hingeRoll(mind,upper,lower,axis,hand,33,false)/RAD,roll,6,`roll ${right} ${hand}`)
}
// A straight arm keeps what was known.
{const mind=limbMemory(),down=new V(0,-1,0);near(hingeRoll(mind,down,down.clone(),new V(-1,0,0),1,33,false),0,1e-6,'straight')}
// Palm forwards is the atlas, palm backwards half a turn. It never jumps past the end of the movement.
{
 const axis=new V(0,-1,0),rest=v(KNUCKLES),width=55
 near(forearmTurn(limbMemory(),axis,rest,rest.clone(),1,false,33,width),0,.05,'supinated')
 near(forearmTurn(limbMemory(),axis,rest,rest.clone().applyAxisAngle(axis,150*RAD),1,false,33,width)/RAD,150,3,'pronated')
}
// Published rhythm: 11 to 50 degrees of upward rotation, about one for every two of the arm.
near(2*Math.acos(new T.Quaternion().setFromRotationMatrix(new T.Matrix4().setFromMatrix3(bladeTurn(120*RAD,false))).w)/RAD,34,6,'shoulder blade')
assert(bladeTurn(10*RAD,false).equals(new T.Matrix3()),'blade at rest')
// The kneecap keeps its distance from the shin.
{const p=new V(84,-826,8),t=new V(84,-893,0),q=p.clone().applyMatrix4(patellaTurn(90*RAD,false));near(q.distanceTo(t),p.distanceTo(t),1e-6,'patella tendon');assert(q.z<p.z)}
{const a=new T.Quaternion(),b=new T.Quaternion().setFromAxisAngle(new V(1,0,0),Math.PI/2),{axis,loss}=jointBend(a,b);near(axis.x,1,1e-6,'axis');near(loss,1,1e-6,'loss')}
{const wrist=v(PIVOT.wrist);near(wrist.clone().applyMatrix4(radiusTurn(Math.PI,false)).distanceTo(wrist),0,60,'radius around ulna')}

// Every muscle of the data file has moment arms, and moves the right way.
const unpack=async f=>{const b=z.gunzipSync(fs.readFileSync('docs/'+f.slice(2).replace(/\?.*/,'')));return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}
const data=await readLiving(unpack),catalog=(await import('./catalog.js')).default,list=[]
for(const p of data.parts.values()){
 const label=catalog[p.set][p.index]
 if(p.belly===undefined)continue
 const arms=armsOf(label);if(!arms){assert.match(label,/gemellus|Obturator|Piriformis|Quadratus|Pectoralis minor|Calcaneal|Tendon of/i,label);continue}
 list.push({info:p,label,key:p.set.split('.')[0],index:p.index,drive:new Float32Array(128)})
}
const one=name=>list.find(l=>l.label.startsWith(name))
const at=(name,a)=>{const l=one(name);return belly(l.info,armsOf(l.label),a,l.key)}
let b=at('Long head of biceps br',{e:120*RAD})
assert(b.length<.72&&b.length>.5&&b.swell>1.15&&b.slide>0,'biceps shortens, thickens, pulls its tendon '+JSON.stringify(b))
assert(at('Lateral head of triceps',{e:120*RAD}).length>1.1,'triceps lengthens')
assert(at('Rectus femoris',{k:90*RAD}).length>1.1&&at('Semitendinosus',{k:90*RAD}).length<.9,'knee')
assert(at('Soleus',{d:20*RAD}).length>1,'calf is stretched when the foot goes up')
near(shortening(47,0,'e'),0,0,'at rest');for(const l of list){const r=belly(l.info,armsOf(l.label),{},l.key);assert(r.length===1&&r.swell===1&&r.slide===0,l.label)}
// The excursion of the biceps over 20 to 120 degrees is about half of its fascicles of 128 mm (Murray et al. 2000).
near((shortening(47,120*RAD,'e')-shortening(47,20*RAD,'e'))/128,.52,.1,'excursion')

// Forearm held level: the bending side works. Overhead with the forearm hanging back: the stretching side.
const down=new V(0,-1,0),out=(o,s)=>loads(true,{dirs:o,down},s)
assert(out([down,new V(0,0,1),null]).e>1.5,'level forearm');assert(out([new V(0,1,0),new V(0,0,-1),null]).e<-1.5,'forearm behind the head')
near(out([down,down.clone(),null]).e,0,.05,'hanging arm')
const squat=loads(false,{dirs:[new V(0,-.3,.95).normalize(),new V(0,-.9,-.4).normalize(),new V(0,-.1,1).normalize()],down},.5)
assert(squat.k<-20&&squat.h<=0,'squat needs the front of the thigh and the buttock '+JSON.stringify(squat))
const stand=loads(false,{dirs:[down,down.clone(),new V(0,-.1,1).normalize()],down},.5)
assert(Math.abs(stand.k)<1&&stand.d<0,'standing: only the calf')
assert(effort(armsOf('Vastus lateralis muscle.l'),squat,{})>.1&&effort(armsOf('Vastus lateralis muscle.l'),stand,{})===0)

// Pulse: one main peak soon after the beat, nothing left at its end.
const wave=Array.from({length:85},(_,i)=>pulse(i/100)),top=wave.indexOf(Math.max(...wave))
assert(top>5&&top<16&&wave[84]<.08,'pulse')
// Distances grow away from the heart: thigh between trunk and foot.
assert(data.far.length===data.radius.length&&data.far.reduce((m,x)=>Math.max(m,x),0)/16<1700)

// A whole limb through the model: same angles left and right, no NaN, and cheap.
const model=life(),found={}
for(const s of ['l','r']){
 const right=s==='r',base=new T.Matrix4().makeScale(1,1,1),q=new T.Quaternion(),f=a=>side3(a,right).normalize()
 const arm=f([.1,-1,0]),fore=f([.1,0,1]),hand=f([.1,.3,1])
 found['arm.'+s]={bend:arm.angleTo(fore),turn:0,right,base,unit:1,wrist:null,ankle:null,segments:[{next:arm,spin:q,rest:arm},{next:fore,spin:q,rest:fore},{next:hand,spin:q,rest:fore}]}
}
const infos={'arm.l':list.filter(l=>/^(armM|foreM)/.test(l.key))};infos['arm.r']=infos['arm.l'].map(l=>({...l,drive:new Float32Array(128)}))
const t=performance.now();for(let i=0;i<300;i++){model.step(found,{dt:33,hands:{},infos,on:true});model.clock(33,true)}
const cost=(performance.now()-t)/300
const [l,r]=['arm.l','arm.r'].map(k=>model.state.limbs[k].at);for(const k of Object.keys(l))near(l[k],r[k],1e-6,'side '+k)
for(const i of infos['arm.l'])assert(i.drive.every(Number.isFinite),i.label)
assert(model.state.rate>=68&&model.state.rate<165&&flow.beat.value.toArray().every(Number.isFinite));assert(cost<2,'slow '+cost)
console.log('living ok,',cost.toFixed(2),'ms per picture for two arms')
