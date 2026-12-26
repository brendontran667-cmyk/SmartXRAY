// Follows the joints of the person in front of the camera and explains the movement in words.
// The angles are measured. Which group works against gravity comes from the simple load model in living.js.
import {movements,watched} from './movements.js'
import {muscleById} from './knowledge.js'
import {setTint} from './focus.js'
const RAD=Math.PI/180
// Travel in degrees before a movement gets its name. Chosen on recordings of a real person, where the
// measured angles wander by 5 to 10 degrees at rest, and by more for the forearm.
const STEP={e:15,k:15,d:12,f:15,a:18,h:20,o:18,p:35,w:18,v:10,c:20}
// Close to the trunk the camera cannot tell whether an arm hangs a little in front or behind.
const HANGING=30,OTHER={f:'a',a:'f',h:'o',o:'h'}
const travel=(kind,x)=>kind==='f'?Math.sign(x)*Math.max(0,Math.abs(x)-HANGING):x
// A name stays for at least so long, in ms, or nobody could read it.
const READ=1500
// Load in Nm beyond which gravity decides which group works.
const HEAVY={e:.8,f:2.5,a:2.5,h:8,o:8,k:6,d:6}
// The angles a doctor would read, in degrees, from the measured values of living.js in radians.
// Arm and thigh move in one plane at a time: forwards and back, or sideways. Close to the resting position the
// plane means nothing, so the last one is kept. planes: memory of one person, id: side of the limb.
export function readings(limb,arm,planes,id){
 const {at,raised=0}=limb,[front,aside]=arm?['f','a']:['h','o'],out={}
 if(at[front]!==undefined&&at[aside]!==undefined){
  const now=planes[id]??=aside,other=now===front?aside:front
  if(raised/RAD>25&&Math.abs(at[other])>1.3*Math.abs(at[now]))planes[id]=other
  const j=planes[id]
  // The height of the arm from the side of the trunk is what is called flexion or abduction.
  out[j]=arm?raised/RAD*(j===front&&at[j]<0?-1:1):at[j]/RAD
 }
 for(const j of 'ekd')if(at[j]!==undefined)out[j]=at[j]/RAD
 // No ankle bends that far. The foot points at the camera, and its angle cannot be read.
 if(out.d<-60||out.d>35)delete out.d
 // Half way between palm up and palm down is neutral for the forearm.
 if(at.p!==undefined)out.p=at.p/RAD-80
 return out
}
export function follower(){
 let joints={},current=null,chosen=0
 return {
  reset(){joints={};current=null},
  // values: {'l.e':degrees,…}, loads: {'l.e':Nm,…}, now in ms. Returns what to say, or null.
  step(values,loads,now){
   for(const id of Object.keys(joints))if(values[id]===undefined&&now-joints[id].seen>1500){delete joints[id];if(current===id)current=null}
   for(const [id,x] of Object.entries(values)){
    if(x===undefined||!Number.isFinite(x))continue
    const kind=id.slice(2),other=id.slice(0,2)+OTHER[kind],was=joints[other]
    // The limb went on in the other plane: one movement, counted from where it began.
    if(was&&values[other]===undefined){
     joints[id]??={...was,x,end:travel(kind,Math.sign(x)*Math.min(Math.abs(x),Math.abs(was.x))),dir:0,moved:-1e9,score:0}
     delete joints[other];if(current===other)current=null
    }
    const j=joints[id]??={x,end:travel(kind,x),dir:0,moved:-1e9,score:0,since:now,seen:now}
    const dt=Math.min(300,now-j.seen);j.seen=now
    j.x+=(x-j.x)*(1-Math.exp(-dt/90));j.score*=Math.exp(-dt/900)
    const at=travel(kind,j.x),gone=at-j.end
    if(j.dir&&gone*j.dir>0){
     // Still under way. Only real steps count, or slow drift would never rest.
     if(Math.abs(gone)>2.5){j.score+=Math.abs(gone)/STEP[kind];j.end=at;j.moved=now}
    }else if(Math.abs(gone)>STEP[kind]){
     // The first step counts from where the turn began.
     j.dir=Math.sign(gone);j.score+=1;j.end=at;j.moved=now;j.since=now
    }
   }
   const best=Object.entries(joints).filter(([,j])=>now-j.moved<700).sort((a,b)=>b[1].score-a[1].score)[0]
   if(best&&best[0]!==current&&(!joints[current]||now-chosen>READ&&(now-joints[current].moved>700||best[1].score>1.6*joints[current].score))){current=best[0];chosen=now}
   const j=current&&joints[current]
   if(!j)return null
   const kind=current.slice(2),m=movements[kind],moving=now-j.moved<900
   // A little beyond neutral is an error of the measurement, not a bend to the other side.
   const side=j.x>=-12?m.plus:m.minus,degrees=side===m.plus?Math.max(0,j.x):-j.x
   // Resting near neutral: nothing to explain.
   if(!moving&&Math.abs(j.x)<(kind==='p'?35:kind==='f'?HANGING:20)||now-j.seen>1500)return null
   const load=loads[current]||0,heavy=Math.abs(load)>(HEAVY[kind]??Infinity)?Math.sign(load):0
   const goal=moving?j.dir>0?m.plus:m.minus:side
   const sign=moving?j.dir:Math.sign(j.x)||1
   // The group that pulls: against gravity when that decides, otherwise the one that shortens.
   const work=heavy||sign,agonists=work>0?m.plus:m.minus,antagonists=work>0?m.minus:m.plus
   const effort=!moving?heavy?'static':'':heavy&&heavy!==j.dir?'eccentric':'concentric'
   return {id:current,joint:kind,side:current[0],moving,movement:goal,towards:goal===side,place:m.place,degrees:Math.round(degrees/5)*5,state:side.state,range:side.range,agonists,antagonists,group:m.groups[work>0?0:1],effort,sure:!!heavy}
  }
 }
}
const SIDE={l:'trái',r:'phải'},short=ref=>{const [id,,name]=ref.split('|');return name||muscleById(id).name.replace(/^Các /,'').replace(/^C/,'c')}
const list=(side,n=9)=>side.muscles.slice(0,n).map(short).join(', ')
const WORK={concentric:'co hướng tâm (ngắn lại)',eccentric:'co ly tâm để hãm lại, vì trọng lực kéo theo chiều này',static:'co đẳng trường để giữ nguyên tư thế'}
// A bend of 0 is the normal end of straightening, so there is no range to name.
const reach=s=>s.range?`bình thường tới ${s.range}°`:'bình thường 0°'
export function sentence(s){
 const name=s.movement.short||s.movement.name,where=' '+SIDE[s.side]
 const head=s.moving?name+where:'Giữ '+s.place+where
 return {
  line:`${head}${s.moving&&s.towards?'':' · '+s.state} ${s.degrees}° (${reach(s)})${s.moving||s.effort?(s.effort==='eccentric'?'\nCơ hãm lại: ':'\nChủ vận: ')+list(s.agonists,2):''}`,
  title:s.moving?s.movement.name+', bên'+where:'Đang giữ '+s.place+where,
  angle:`${s.state[0].toUpperCase()+s.state.slice(1)} ${s.degrees}°, ${reach(s)}`,
  over:s.degrees>s.range+10?'Số đo vượt tầm bình thường. Thường là do camera nhìn lệch, không nên kết luận từ số này.':'',
  agonists:list(s.agonists),antagonists:list(s.antagonists),
  work:s.effort?`Nhóm ${s.group} ${WORK[s.effort]}.`:'',
  share:s.degrees/(s.range||s.degrees||1)
 }
}
export function tints(s){
 const out=[]
 for(const [group,role] of [[s.agonists,'agonist'],[s.antagonists,'antagonist']])for(const ref of group.muscles){
  const [id,part]=ref.split('|')
  // A muscle with parts on both sides, such as deltoid, keeps the colour of the part.
  for(const name of part?[part]:muscleById(id).heads)if(!out.some(e=>e.name===name))out.push({name,side:s.side,role})
 }
 return out
}
export const showTint=(s,on)=>setTint(on&&s&&(s.moving||s.effort)?tints(s):null)

// Bends of the wrist and fingers in the views of the hand, where no arm is followed. In degrees.
const V=(a,b)=>b.clone().sub(a)
export function fingerBend(p){
 let sum=0
 for(const k of [5,9,13,17])sum+=V(p[k],p[k+1]).angleTo(V(p[k+1],p[k+2]))
 return sum/4/RAD
}
// hand and forearm: matrices of both in the picture; rest: wrist, elbow and knuckle in the atlas.
// A bend can only be seen from the side, a lean only with the palm or the back of the hand in view.
export function wristBend(hand,forearm,{wrist,elbow,knuckle},right){
 const inverse=hand.clone().invert(),at=p=>p.clone().applyMatrix4(forearm).applyMatrix4(inverse)
 const arm=V(at(wrist),at(elbow)),metacarpal=V(wrist,knuckle),out={}
 if(right){arm.x*=-1;metacarpal.x*=-1}
 const facing=i=>{const e=hand.elements;return Math.abs(e[4*i+2])/Math.hypot(e[4*i],e[4*i+1],e[4*i+2])}
 // The palm looks to the front in the atlas, and the thumb to the side.
 if(facing(0)>.7)out.w=(Math.atan2(arm.z,arm.y)-Math.atan2(-metacarpal.z,-metacarpal.y))/RAD
 if(facing(2)>.7)out.v=(Math.atan2(arm.x,arm.y)-Math.atan2(-metacarpal.x,-metacarpal.y))/RAD
 return out
}
export {watched}
