// Range of motion: which movements are measured, how an angle is read from the picture and what a series
// of visits says. Plain functions without a page, checked by range-test.mjs.
// The angle is read in the picture, as with a goniometer held against it. Camera depth is far too noisy for
// that, so the person has to stand side on or face on, whichever the movement needs.
import {movements} from './movements.js'
import {cleanPlan,cleanSessions,mergeSessions} from './exercise-math.js'
const DEG=180/Math.PI
// Smaller changes than this between two visits may be nothing but error of measurement. README, "Theo dõi
// tầm vận động", says where the number comes from.
export const ERROR=10
// Joints with the region of the camera screen that shows them.
export const joints=[{id:'vai',name:'Vai',region:0},{id:'khuyu',name:'Khuỷu',region:2},{id:'goi',name:'Gối',region:7}]
export const sideName={l:'trái',r:'phải'}
// view: how the person stands. chain: landmarks of the left side, the joint in the middle.
// less: the goal is 0, a straight joint, and the number is what is missing to it.
const motion=(id,joint,name,view,chain,normal,how,more={})=>({id,joint,name,view,chain,normal,how,...more})
export const motions=[
 motion('vai-dang','vai','Dạng vai','front',[23,11,13],movements.a.plus.range,'Đưa tay sang bên rồi lên cao hết mức, giữ yên'),
 motion('vai-gap','vai','Gấp vai','side',[23,11,13],movements.f.plus.range,'Đưa tay ra trước rồi lên cao hết mức, giữ yên',{ahead:1}),
 motion('vai-duoi','vai','Duỗi vai','side',[23,11,13],movements.f.minus.range,'Giữ thẳng lưng, đưa tay ra sau hết mức, giữ yên',{ahead:-1}),
 motion('khuyu-duoi','khuyu','Duỗi khuỷu','side',[11,13,15],0,'Duỗi thẳng khuỷu hết mức, giữ yên',{less:true}),
 motion('khuyu-gap','khuyu','Gấp khuỷu','side',[11,13,15],movements.e.plus.range,'Tay buông dọc thân, gấp khuỷu hết mức, giữ yên'),
 motion('goi-duoi','goi','Duỗi gối','side',[23,25,27],0,'Duỗi thẳng gối hết mức, giữ yên',{less:true}),
 motion('goi-gap','goi','Gấp gối','side',[23,25,27],movements.k.plus.range,'Đứng vịn ghế, gập gối đưa gót về phía mông, giữ yên')
]
export const motionOf=id=>motions.find(m=>m.id===id)
export const other=side=>side==='l'?'r':'l'
// Angle in degrees that a goniometer on three points would show. Points in pixels, the joint in the middle.
export function degrees(m,[a,joint,b]){
 const p=[a.x-joint.x,a.y-joint.y],q=[b.x-joint.x,b.y-joint.y],size=Math.hypot(...p)*Math.hypot(...q)
 if(!size)return 0
 const open=Math.acos(Math.max(-1,Math.min(1,(p[0]*q[0]+p[1]*q[1])/size)))*DEG
 return Math.round(m.joint==='vai'?open:180-open)
}
const minus=(p,q)=>({x:p.x-q.x,y:p.y-q.y}),mid=(p,q)=>({x:(p.x+q.x)/2,y:(p.y+q.y)/2}),long=p=>Math.hypot(p.x,p.y)
// Reads one picture. lm: landmarks in parts of the picture, w and h its size in pixels.
// Returns the three points in pixels, or what is missing. hint: what the person should change, view: whether
// the angle can be trusted from here, true, false or null when it cannot be told.
export function read(m,side,lm,w,h){
 const at=i=>{const p=lm[i];return p&&!p.held&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1?{x:p.x*w,y:p.y*h}:null}
 const chain=m.chain.map(i=>at(i+(side==='r'?1:0)))
 const names={11:'vai',13:'khuỷu',15:'cổ tay',23:'hông',25:'gối',27:'cổ chân'}
 const lost=m.chain.filter((_,i)=>!chain[i])
 if(lost.length)return {points:null,view:null,hint:'Chưa thấy '+lost.map(i=>names[i]).join(', ').replace(/, ([^,]*)$/,' và $1')+' '+sideName[side]+'. Lùi lại hoặc chỉnh camera.'}
 const [ls,rs,lh,rh,nose]=[11,12,23,24,0].map(at)
 let view=null,hint='',lean=0,facing=0
 if(ls&&rs&&lh&&rh){
  const top=mid(ls,rs),low=mid(lh,rh),spine=minus(low,top),trunk=long(spine)
  const wide=Math.abs(ls.x-rs.x)/trunk
  lean=Math.round(Math.atan2(Math.abs(spine.x),spine.y)*DEG)
  view=m.view==='side'?wide<.38:wide>.55
  // In profile the nose is ahead of the shoulders.
  if(nose&&wide<.6&&Math.abs(nose.x-top.x)>.1*trunk)facing=Math.sign(nose.x-top.x)
  if(!view)hint=m.view==='side'?`Xoay người nghiêng, bên ${sideName[side]} hướng về camera`:'Đứng quay mặt thẳng về camera'
  // Not mirrored: somebody who shows the right side looks to the right of the picture.
  else if(m.view==='side'&&facing&&facing!==(side==='r'?1:-1)){view=false;hint=`Quay lại, để bên ${sideName[side]} gần camera hơn`}
  // The hips lie further in than the shoulders, so the middle of the trunk gives the line, not one side.
  if(m.joint==='vai')chain[0]={x:chain[1].x+spine.x,y:chain[1].y+spine.y}
 }
 const deg=degrees(m,chain)
 let wrong=false
 // An arm in front and one behind the trunk make the same angle.
 if(view&&m.ahead&&facing&&deg>12&&deg<150){
  const t=minus(chain[0],chain[1]),a=minus(chain[2],chain[1]),way=Math.sign(t.y*a.x-t.x*a.y)*facing
  if(way!==m.ahead){wrong=true;hint=m.ahead>0?'Đưa tay ra phía trước':'Đưa tay ra phía sau'}
 }
 return {points:chain,deg,view,hint,wrong,lean:m.joint==='vai'&&lean>12?lean:0}
}
// Notices that the joint is held still at the end of its movement. push returns the best angle so far, how
// far the holding has come (0 to 1) and done once.
const HOLD=1000,LOOK=700,CALM=6,MOVED=15
export function holder(m){
 let list=[],first=null,best=null,low=Infinity,since=null,done=false
 const better=(a,b)=>m.less?a<b:a>b
 return {
  push(deg,time){
   first??=time
   if(list.length&&time-list.at(-1).time>500)list=[],since=null
   list.push({deg,time});list=list.filter(o=>time-o.time<=LOOK)
   // The middle of the last few, so that one bad picture is no record.
   const now=list.slice(-5).map(o=>o.deg).sort((a,b)=>a-b)[Math.min(5,list.length)>>1]
   low=Math.min(low,now);if(best===null||better(now,best))best=now
   const all=list.map(o=>o.deg).sort((a,b)=>a-b),cut=Math.floor(all.length/12),still=all.at(-1-cut)-all[cut]<=CALM
   // Standing at rest is not the end of a movement.
   const there=Math.abs(now-best)<=CALM&&(m.less?time-first>1200:now-low>=MOVED)
   since=still&&there?since??time:null
   const share=since===null?0:Math.min(1,(time-since)/HOLD),was=done
   done||=share>=1
   return {best,share,done:done&&!was}
  }
 }
}
// ---- Patients. plan: joints and sides to follow; visits: one a day, results: {m,s,deg,help,hand}
export const day=(date=new Date())=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`
const stamp=d=>{const [y,m,n]=d.split('-').map(Number);return Date.UTC(y,m-1,n)/864e5}
export const daysBetween=(a,b)=>stamp(b)-stamp(a)
export const showDay=d=>d.split('-').reverse().join('/')
export const spell=n=>n<14?n+' ngày':n<70?Math.round(n/7)+' tuần':Math.round(n/30.4)+' tháng'
export const affected=p=>p.side==='both'?['l','r']:[p.side]
// All results of one movement and side, oldest first. help: with or without somebody helping.
export function series(p,m,s,help=false){
 return p.visits.flatMap(v=>v.results.filter(r=>r.m===m&&r.s===s&&!!r.help===help).map(r=>({date:v.date,...r}))).sort((a,b)=>a.date<b.date?-1:1)
}
// What to measure today, ordered so that the person turns as little as possible. The healthy side is needed once.
export function steps(p){
 const sick=affected(p),out=[]
 for(const j of joints)if(p.joints.includes(j.id))for(const view of ['front','side'])for(const s of [...sick,...['l','r'].filter(s=>!sick.includes(s))])
  for(const m of motions)if(m.joint===j.id&&m.view===view){
   if(!sick.includes(s)&&(!p.compare||series(p,m.id,s).length))continue
   out.push({m,s})
  }
 return out
}
export function record(p,date,result){
 let v=p.visits.find(v=>v.date===date)
 if(!v){v={date,note:'',results:[]};p.visits.push(v);p.visits.sort((a,b)=>a.date<b.date?-1:1)}
 v.results=v.results.filter(r=>!(r.m===result.m&&r.s===result.s&&!!r.help===!!result.help));v.results.push(result)
 return v
}
// One movement in words: where it stands, how it changed and what is missing.
export function summary(p,m,s){
 const own=series(p,m.id,s),list=own.length?own:series(p,m.id,s,true),last=list.at(-1)
 if(!last)return null
 const before=list.at(-2),first=list[0],sound=p.side!=='both'&&series(p,m.id,other(s)).at(-1)
 const step=before?last.deg-before.deg:0,better=m.less?-step:step,sure=Math.abs(step)>=ERROR
 const lines=[]
 if(before&&!sure)lines.push(step?`Lệch ${Math.abs(step)}° so với lần trước (${showDay(before.date)}), còn trong sai số đo.`:`Bằng lần trước (${showDay(before.date)}).`)
 if(list.length>2){const all=last.deg-first.deg,good=m.less?-all:all;if(Math.abs(all)>=ERROR)lines.push(`Từ lần đầu ${good>0?'cải thiện':'giảm'} ${Math.abs(all)}° trong ${spell(daysBetween(first.date,last.date))}.`)}
 const gap=m.less?last.deg:m.normal-last.deg
 lines.push(gap<=(m.less?5:0)?'Trong tầm bình thường.':m.less?`Còn thiếu ${gap}° để thẳng hẳn.`:`Còn ${gap}° tới mức bình thường ${m.normal}°.`)
 if(sound){const d=m.less?last.deg-sound.deg:sound.deg-last.deg;if(d>=ERROR)lines.push(`Kém bên ${sideName[other(s)]} ${d}°.`)}
 return {deg:last.deg,help:!!last.help,date:last.date,step,trend:!before||!sure?'':better>0?'up':'down',before:before?.date,text:lines.join(' ')}
}
// Accepts only what this page wrote itself, whatever else a file holds.
const isDay=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(stamp(d)),text=(t,n)=>typeof t==='string'?t.slice(0,n):''
export function clean(list){
 if(!Array.isArray(list))return []
 return list.filter(p=>p&&typeof p.id==='string'&&p.id&&typeof p.code==='string'&&p.code.trim()&&Array.isArray(p.visits)).map(p=>({
  id:p.id.slice(0,60),code:p.code.trim().slice(0,60),since:isDay(p.since)?p.since:'',side:['l','r','both'].includes(p.side)?p.side:'r',compare:!!p.compare,
  joints:joints.map(j=>j.id).filter(j=>p.joints?.includes?.(j)),
  visits:p.visits.filter(v=>v&&isDay(v.date)&&Array.isArray(v.results)).map(v=>({date:v.date,note:text(v.note,500),
   results:v.results.filter(r=>r&&motionOf(r.m)&&(r.s==='l'||r.s==='r')&&Number.isFinite(r.deg)&&r.deg>=0&&r.deg<=180).map(r=>({m:r.m,s:r.s,deg:Math.round(r.deg),help:!!r.help,hand:!!r.hand}))})).sort((a,b)=>a.date<b.date?-1:1),
  // The exercises of exercise.js belong to the same patient, so copies and deleting take them along.
  ...(p.plan?{plan:cleanPlan(p.plan)}:{}),...(p.sessions?{sessions:cleanSessions(p.sessions)}:{})
 }))
}
// Adds a saved copy to what is here. What is already here is never overwritten.
export function merge(here,coming){
 const out=clean(here)
 for(const p of clean(coming)){
  const own=out.find(o=>o.id===p.id)
  if(!own){out.push(p);continue}
  for(const v of p.visits){
   const mine=own.visits.find(o=>o.date===v.date)
   if(!mine){own.visits.push(v);continue}
   mine.note||=v.note
   for(const r of v.results)if(!mine.results.some(o=>o.m===r.m&&o.s===r.s&&o.help===r.help))mine.results.push(r)
  }
  own.visits.sort((a,b)=>a.date<b.date?-1:1)
  if(!own.plan?.length&&p.plan)own.plan=p.plan
  if(p.sessions)own.sessions=mergeSessions(own.sessions||[],p.sessions)
 }
 return out
}
