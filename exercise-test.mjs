import assert from 'node:assert/strict'
import {exercises,groups,goals,sources,byId} from './exercises.js'
import {joints,at,still,between} from './exercise-figure.js'
import {counter,look,item,todo,doseText,cleanPlan,cleanSessions,limits,goalLimits,regionOf} from './exercise-math.js'
import {clean,merge} from './range-math.js'
import {muscleById} from './knowledge.js'
// The content.
assert.equal(exercises.length,50);assert.equal(byId.size,50);assert.equal(new Set(exercises.map(e=>e.name)).size,50)
for(const e of exercises){
 const say=t=>e.id+': '+t
 assert(groups[e.region]&&goals[e.goal],say('group'));assert(e.steps.length===3&&e.wrong.length>=2&&e.care&&e.pos&&e.said,say('text'))
 assert(e.src.length&&e.src.every(s=>sources[s]),say('source'));assert(e.muscles.every(m=>muscleById(m)),say('muscles'))
 for(const [k,[a,b]] of Object.entries(limits))assert(e.dose[k]>=a&&e.dose[k]<=b,say(k))
 for(const t of [...e.steps,...e.wrong,e.care])assert(/[.]$/.test(t)&&!/—/.test(t),say(t))
 if(e.cam){const [a,b]=goalLimits(e.cam);assert(e.cam.to>=a&&e.cam.to<=b&&regionOf[e.cam.joint]!==undefined,say('camera'))}
 // Drawings: all places are numbers, nothing sinks into the floor, nothing jumps.
 assert(!/NaN|undefined/.test(still(e)),say('drawing'))
 let last=null
 for(let k=0;k<e.art.poses.length&&!e.art.kind;k+=.02){
  const j=joints(at(e.art,k))
  for(const n of ['head','hn','hf','kn','fn','ff','en','ef']){
   assert(j[n].every(Number.isFinite)&&j[n][1]<181.5,say(n+' at '+k.toFixed(2)))
   if(last)assert(Math.hypot(j[n][0]-last[n][0],j[n][1]-last[n][1])<9,say(n+' jumps at '+k.toFixed(2)))
  }
  last=j
 }
}
assert(sourcesUsed());function sourcesUsed(){const used=new Set(exercises.flatMap(e=>e.src));return Object.keys(sources).every(s=>used.has(s))}
// Counting.
function run(goal,angle,ms){const c=counter(goal),at=[];let last;for(let t=0;t<ms;t+=50){last=c.push(angle(t)+2*Math.sin(t),t);if(last.news)at.push(t)}return {n:c.count,at,last}}
const wave=(low,high,every)=>t=>low+(high-low)*(1-Math.cos(t/every*2*Math.PI))/2
assert.equal(run({from:20,to:55},wave(5,75,3000),30000).n,10)
assert.equal(run({from:65,to:20},wave(85,5,3000),30000).n,10)
let r=run({from:20,to:75},wave(5,50,3000),9100);assert.equal(r.n,0);assert.equal(r.last.said,'low')
// Held long enough, or not. Sinking a little while holding is fine, one lost second is not.
const hold=(up,dip=0)=>t=>{const s=(t+up)%(up+2000);return s<up?80-(s>up/2&&s<up/2+300?dip:0):5}
assert.equal(run({from:20,to:75,hold:5},hold(6000,5),16000).n,2)
r=run({from:20,to:75,hold:5},hold(3000),9900);assert.equal(r.n,0);assert.equal(r.last.said,'short')
assert.equal(run({from:20,to:75,hold:5},hold(6000,40),15900).n,0)
// Bent from the beginning: the first movement counts only after a rest. One wild picture is nothing.
assert.equal(run({from:20,to:55},()=>80,3000).n,0)
assert.equal(run({from:20,to:55},t=>t%1000===500?90:5,9000).n,0)
// The hip is measured against the middle of the trunk.
const lm=Array(33).fill(null),put=(i,x,y)=>lm[i]={x:x/1000,y:y/1000}
put(11,560,200);put(12,440,200);put(23,535,480);put(24,465,480);put(25,535+200*Math.sin(.5),480+200*Math.cos(.5));put(26,465,680)
assert(Math.abs(look({joint:'hong',view:'front'},'l',lm,1000,1000).deg-29)<=1);assert(look({joint:'hong',view:'front'},'r',lm,1000,1000).deg<=1)
lm[23]=null;assert(!look({joint:'hong',view:'front'},'r',lm,1000,1000).points)
// Plans and sessions.
const plan=[item('con-lac','l'),{...item('duoi-goi-ngoi','r'),side:'both',note:'chậm'},item('bac-cau')]
assert.deepEqual(todo(plan).map(o=>o.id+o.side),['con-lacl','duoi-goi-ngoil','duoi-goi-ngoir','bac-cau'])
assert.equal(doseText(plan[1]),'3 hiệp × 10 lần mỗi bên, giữ 5 giây, 1 lượt mỗi ngày, 5 ngày mỗi tuần. Góc đích 20°')
assert.deepEqual(cleanPlan(JSON.parse(JSON.stringify(plan))),plan)
assert.deepEqual(cleanPlan([{id:'x'},null,{id:'con-lac',sets:1e9,reps:'<b>',note:5,side:'z',extra:1}]),[{...item('con-lac','r'),sets:limits.sets[1]}])
const session={at:5,date:'2026-12-26',pain:3,done:[{id:'con-lac',side:'l',sets:2,reps:20,by:'hand'}]}
assert.deepEqual(cleanSessions([session,{at:1},{...session,pain:99,date:'x'}]),[session])
// They travel with the patient and are never overwritten.
const p={id:'a',code:'BN1',since:'',side:'r',compare:true,joints:[],visits:[],plan,sessions:[session]}
assert.deepEqual(clean([JSON.parse(JSON.stringify(p))])[0],p)
const both=merge([{...p,plan:[item('bac-cau')]}],[{...p,sessions:[session,{...session,at:9}]}])[0]
assert.equal(both.plan.length,1);assert.equal(both.sessions.length,2)
assert.equal(merge([{...p,plan:undefined,sessions:undefined}],[p])[0].plan.length,3)
console.log('OK')
