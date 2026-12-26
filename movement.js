// Follows the joints of the person in front of the camera and explains the movement in words.
// The angles are measured. Which group works against gravity comes from the simple load model in living.js.
import {movements,watched} from './movements.js'
import {muscleById} from './knowledge.js'
import {setTint} from './focus.js'
const RAD=Math.PI/180
// Turning back by less than this is taken for shaking, in degrees.
const STEP={e:7,k:7,d:7,f:9,a:9,h:8,o:7,p:12,w:9,v:6,c:9}
// Load in Nm beyond which gravity decides which group works.
const HEAVY={e:.8,f:2.5,a:2.5,h:8,o:8,k:6,d:6}
// The angle a doctor would read, from the measured values of living.js in radians.
export function reading(at,joint,raised){
 const x=at[joint]
 if(x===undefined)return undefined
 // Half way between palm up and palm down is neutral for the forearm.
 if(joint==='p')return x/RAD-80
 // Height of the arm from the side of the trunk, once it is clearly raised.
 if((joint==='f'||joint==='a')&&raised!==undefined&&x>0&&x/RAD>20){
  const other=Math.abs(at[joint==='f'?'a':'f']||0)
  if(x>=other)return raised/RAD
 }
 return x/RAD
}
export function follower(){
 let joints={},current=null
 return {
  reset(){joints={};current=null},
  // values: {'l.e':degrees,…}, loads: {'l.e':Nm,…}, now in ms. Returns what to say, or null.
  step(values,loads,now){
   for(const id of Object.keys(joints))if(values[id]===undefined&&now-joints[id].seen>1500){delete joints[id];if(current===id)current=null}
   for(const [id,x] of Object.entries(values)){
    if(x===undefined||!Number.isFinite(x))continue
    const kind=id.slice(2),j=joints[id]??={x,end:x,dir:0,moved:-1e9,score:0,since:now,seen:now}
    const dt=Math.min(300,now-j.seen);j.seen=now
    j.x+=(x-j.x)*(1-Math.exp(-dt/90));j.score*=Math.exp(-dt/900)
    const gone=j.x-j.end
    if(j.dir&&gone*j.dir>0){
     // Still under way. Only real steps count, or slow drift would never rest.
     if(Math.abs(gone)>2.5){j.score+=Math.abs(gone)/STEP[kind];j.end=j.x;j.moved=now}
    }else if(Math.abs(gone)>STEP[kind]){
     j.dir=Math.sign(gone);j.score+=1;j.end=j.x;j.moved=now;j.since=now
    }
   }
   const best=Object.entries(joints).filter(([,j])=>now-j.moved<700).sort((a,b)=>b[1].score-a[1].score)[0]
   if(best&&best[0]!==current&&(!current||!joints[current]||now-joints[current].moved>700||best[1].score>1.6*joints[current].score))current=best[0]
   const j=current&&joints[current]
   if(!j)return null
   const kind=current.slice(2),m=movements[kind],moving=now-j.moved<900
   const side=j.x>=0?m.plus:m.minus
   // Resting near neutral: nothing to explain.
   if(!moving&&Math.abs(j.x)<(kind==='p'?25:12)||now-j.seen>1500)return null
   const load=loads[current]||0,heavy=Math.abs(load)>(HEAVY[kind]??Infinity)?Math.sign(load):0
   const goal=moving?j.dir>0?m.plus:m.minus:side
   const sign=moving?j.dir:Math.sign(j.x)||1
   // The group that pulls: against gravity when that decides, otherwise the one that shortens.
   const work=heavy||sign,agonists=work>0?m.plus:m.minus,antagonists=work>0?m.minus:m.plus
   const effort=!moving?heavy?'static':'':heavy&&heavy!==j.dir?'eccentric':'concentric'
   return {id:current,joint:kind,side:current[0],moving,movement:goal,towards:goal===side,place:m.place,degrees:Math.abs(Math.round(j.x/5)*5),state:side.state,range:side.range,agonists,antagonists,group:m.groups[work>0?0:1],effort,sure:!!heavy}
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
  line:`${head}${s.moving&&s.towards?'':' · '+s.state} ${s.degrees}° (${reach(s)})${s.moving||s.effort?'\nChủ vận: '+list(s.agonists,2):''}`,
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
