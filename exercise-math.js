// Counting repetitions with the camera, and what a plan of exercises for a patient is made of. Plain functions
// without a page, checked by exercise-test.mjs. Angles are read by range-math.js, as in "Đo tầm vận động".
import {read,degrees} from './range-math.js'
import {byId} from './exercises.js'
// Landmarks of the left side with the joint in the middle, as range-math.js wants them.
const chains={vai:[23,11,13],khuyu:[11,13,15],goi:[23,25,27],hong:[11,23,25]}
// Region of the camera screen that shows the joint, and the letters for the page.
export const regionOf={vai:0,khuyu:2,goi:7,hong:5}
export const motionOf=cam=>({joint:cam.joint,view:cam.view,chain:chains[cam.joint]})
// Like read, and the hip too: there the thigh is compared with the middle of the trunk, as the shoulders are
// wider than the hips.
export function look(cam,side,points,w,h){
 const m=motionOf(cam),r=read(m,side,points,w,h)
 if(!r.points||cam.joint!=='hong')return r
 const at=i=>points[i]&&{x:points[i].x*w,y:points[i].y*h},[a,b,c,d]=[11,12,23,24].map(at)
 if(!a||!b||!c||!d)return {...r,points:null,hint:'Đứng để thấy đủ hai vai và hai hông'}
 const j=r.points[1],chain=[{x:j.x+(a.x+b.x-c.x-d.x)/2,y:j.y+(a.y+b.y-c.y-d.y)/2},j,r.points[2]]
 return {...r,points:chain,deg:degrees(m,chain)}
}
// Counts a repetition when the joint reaches the goal and has stayed there for the time to hold, then waits until
// it has come back most of the way. goal: {from,to,hold} in degrees and seconds; `to` may be below `from`.
//  push(angle, time in ms) returns {share: 0 at rest to 1 at the goal, held: 0 to 1, count, said, news}
//  said: 'low' the last movement stopped short of the goal, 'short' it was not held long enough, otherwise ''
//  news: true at the moment a repetition is counted
export const SLACK=5,BACK=.35
export function counter({from,to,hold=0}){
 const span=to-from,slack=Math.min(.25,SLACK/Math.abs(span))
 let list=[],armed=false,since=null,best=0,reached=false,count=0,said='',seen=null
 return {
  get count(){return count},
  push(deg,time){
   if(seen!==null&&time-seen>800){list=[];since=null}
   seen=time
   list.push({deg,time});list=list.filter(o=>time-o.time<=350).slice(-7)
   // The middle one, so that a single bad picture neither counts nor breaks a hold.
   const now=list.map(o=>o.deg).sort((a,b)=>a-b)[list.length>>1],share=(now-from)/span
   let news=false
   if(share<=BACK){
    // Back at rest. Say why the last try did not count.
    if(armed&&best>.55)said=reached?'short':'low'
    armed=true;best=0;reached=false;since=null
   }else if(armed){
    best=Math.max(best,share)
    // While holding, the joint may sink a little more than it may miss the goal.
    if(share>=1-slack*(since===null?1:2)){reached=true;since??=time}else since=null
    if(since!==null&&time-since>=hold*1000){count++;news=true;said='';armed=false;since=null}
   }
   return {share:Math.max(0,Math.min(1,share)),held:since===null?0:hold?Math.min(1,(time-since)/hold/1000):0,holding:since!==null,resting:armed,count,said,news}
  }
 }
}
// ---- A plan: a list of {id, side, sets, reps, hold, times, days, to, note}. to: goal of the camera in degrees
export const limits={sets:[1,10],reps:[1,60],hold:[0,120],times:[1,10],days:[1,7]}
export const goalLimits=cam=>{const [a,b]=cam.to>cam.from?[cam.from+15,{vai:180,khuyu:150,goi:140,hong:45}[cam.joint]]:[0,cam.from-15];return cam.joint==='hong'?[15,b]:[a,b]}
export const between=(v,[a,b])=>Math.max(a,Math.min(b,Math.round(v)))
export function item(id,side='r'){
 const e=byId.get(id)
 return {id,side:e.one?side:'',...e.dose,...(e.cam?{to:e.cam.to}:{}),note:''}
}
const text=(t,n)=>typeof t==='string'?t.slice(0,n):'',isDay=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)
// Accepts only what this page wrote itself, whatever a saved copy holds.
export function cleanPlan(list){
 return (Array.isArray(list)?list:[]).filter(o=>o&&byId.has(o.id)).slice(0,30).map(o=>{
  const e=byId.get(o.id),out=item(o.id,['l','r','both'].includes(o.side)?o.side:'r')
  for(const [k,v] of Object.entries(limits))if(Number.isFinite(o[k]))out[k]=between(o[k],v)
  if(e.cam&&Number.isFinite(o.to))out.to=between(o.to,goalLimits(e.cam))
  out.note=text(o.note,300)
  return out
 })
}
// ---- Sessions: {at: time in ms, date, pain: 0 to 10 or null, done: [{id, side, sets, reps, by}]}
export function cleanSessions(list){
 return (Array.isArray(list)?list:[]).filter(s=>s&&Number.isFinite(s.at)&&isDay(s.date)&&Array.isArray(s.done)).slice(-400).map(s=>({at:s.at,date:s.date,
  pain:Number.isInteger(s.pain)&&s.pain>=0&&s.pain<=10?s.pain:null,
  done:s.done.filter(d=>d&&byId.has(d.id)&&Number.isFinite(d.reps)&&Number.isFinite(d.sets)).map(d=>({id:d.id,side:['l','r'].includes(d.side)?d.side:'',sets:between(d.sets,[0,99]),reps:between(d.reps,[0,999]),by:d.by==='camera'?'camera':'hand'}))})).sort((a,b)=>a.at-b.at)
}
export function mergeSessions(here,coming){const out=here.slice();for(const s of coming)if(!out.some(o=>o.at===s.at))out.push(s);return out.sort((a,b)=>a.at-b.at)}
// What there is to do now, one side after the other.
export const todo=plan=>plan.flatMap((o,n)=>(o.side==='both'?['l','r']:[o.side]).map(side=>({...o,side,n})))
// The dose in words.
export function doseText(o){
 const e=byId.get(o.id),each=o.side==='both'?' mỗi bên':''
 return [`${o.sets>1?o.sets+' hiệp × ':''}${o.reps} lần${each}`,o.hold?`giữ ${o.hold} giây`:'',o.times>1?`${o.times} lượt mỗi ngày`:'1 lượt mỗi ngày',o.days===7?'hằng ngày':`${o.days} ngày mỗi tuần`].filter(Boolean).join(', ')+(e.cam?`. Góc đích ${o.to}°`:'')
}
export const sideText=s=>s==='l'?'bên trái':s==='r'?'bên phải':s==='both'?'hai bên':''
