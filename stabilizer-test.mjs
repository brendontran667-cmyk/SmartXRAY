import assert from 'node:assert/strict'
import {stabilizer,handTracker} from './stabilizer.js'
const W=640,H=480,p=(x,y=.5,visibility=1)=>({x,y,z:0,visibility})
const body=set=>Array.from({length:33},(_,i)=>set[i]||null)
// A weak detection cannot start a track, but keeps an existing one.
{
 const s=stabilizer(33)
 s.observe(body({25:p(.4,.5,.45)}),0,W,H);assert.equal(s.sample(0)[25],null)
 s.observe(body({25:p(.4,.5,.8)}),100,W,H);assert(s.sample(100)[25])
 s.observe(body({25:p(.4,.5,.4)}),200,W,H);assert(!s.sample(200)[25].held)
}
// Short gaps are invisible, long ones fade and then end, also at 4 detections per second.
for(const step of [40,250]){
 const s=stabilizer(33)
 let t=0
 for(;t<3000;t+=step){s.observe(body({25:p(.4)}),t,W,H);s.sample(t)}
 const end=t-step
 assert.equal(s.sample(end+step*1.9)[25].fade,1)
 const fades=[]
 for(let dt=step*2;dt<1300;dt+=20)fades.push(s.sample(end+dt)[25]?.fade??0)
 assert(fades.some(f=>f>.1&&f<.9)&&fades.at(-1)===0)
 assert(fades.every((f,i)=>!i||f<=fades[i-1]))
}
// Noise shrinks at rest, also on a slow device; motion is followed.
for(const step of [50,200]){
 const s=stabilizer(33)
 let seed=5,raw=0,out=0,n=0
 for(let t=0;t<20000;t+=step){
  seed=seed*16807%2147483647
  const e=(seed/2147483647-.5)*.012
  s.observe(body({25:p(.4+e)}),t,W,H)
  const x=s.sample(t)[25].x
  if(t>2000){raw+=e*e;out+=(x-.4)**2;n++}
 }
 assert(Math.sqrt(out/raw)<.75,'noise not reduced at '+step)
 for(let t=20000;t<21000;t+=step)s.observe(body({25:p(.4+(t-20000)*.0003)}),t,W,H)
 assert(Math.abs(s.sample(21000)[25].x-.7)<.05)
}
// One wild landmark is ignored; a real jump is accepted at the second detection.
{
 const s=stabilizer(33)
 for(let t=0;t<500;t+=50){s.observe(body({25:p(.4)}),t,W,H);s.sample(t)}
 s.observe(body({25:p(.8)}),500,W,H);assert(Math.abs(s.sample(500)[25].x-.4)<.01)
 s.observe(body({25:p(.8)}),550,W,H);for(let t=550;t<900;t+=50){s.observe(body({25:p(.8)}),t,W,H);s.sample(t)}
 assert(Math.abs(s.sample(900)[25].x-.8)<.03)
}
// The body detector can miss a person for over half a second. That stays invisible.
{
 const s=stabilizer(33,{sides:true,patience:800})
 let t=0
 for(;t<2000;t+=100){s.observe(body({11:p(.6,.4),12:p(.4,.4)}),t,W,H);s.sample(t)}
 for(const end=t+700;t<end;t+=100){s.observe(null,t,W,H);assert(s.sample(t)[11].fade>.9,'a short miss is visible')}
 for(const end=t+800;t<end;t+=100){s.observe(null,t,W,H);s.sample(t)}
 assert.equal(s.sample(t)[11],null)
}
// Turning back and forth quickly is not a left/right mix-up of the detector.
for(const [dt,period] of [[60,1500],[130,1500],[200,2000]]){
 const s=stabilizer(33,{sides:true,patience:800})
 for(let t=0;t<12000;t+=dt){
  const w=.13*Math.cos(1.92*Math.sin(2*Math.PI*t/period))
  s.observe(body({11:p(.5+w,.35),12:p(.5-w,.35),25:p(.5+w*.6,.75),26:p(.5-w*.6,.75)}),t,W,H)
  const q=s.sample(t)
  if(t>1000&&Math.abs(w)>.04)assert((q[11].x-q[12].x)*w>0&&(q[25].x-q[26].x)*w>0,'sides reversed while turning')
 }
}
// When the whole body moves, noise between joints stays small.
{
 let seed=9
 const noise=()=>((seed=seed*16807%2147483647)/2147483647-.5)*.012
 const s=stabilizer(33),ids=[0,7,8,11,12,13,14,23,24]
 let raw=0,out=0
 for(let t=0;t<8000;t+=60){
  const x=.5+.15*Math.sin(t/400),e=ids.map(noise)
  s.observe(body(Object.fromEntries(ids.map((k,i)=>[k,p(x+i*.02+e[i],.2+i*.07)]))),t,W,H)
  // The picture is shown one detection late, as in ar.js.
  const r=s.sample(Math.max(0,t-60)),then=.5+.15*Math.sin((t-60)/400)
  if(t>2000){raw+=(e[3]-e[4])**2;out+=(r[11].x-r[12].x+.02)**2;assert(Math.abs(r[11].x-then-.06)<.015)}
 }
 assert(Math.sqrt(out/raw)<.6,'joints shake during motion')
}
// Briefly exchanged legs stay on their side; a lasting exchange is followed.
{
 const legs=flip=>body(Object.fromEntries([23,25,27].flatMap((k,i)=>[[k+flip,p(.35,.4+i*.2)],[k+1-flip,p(.6,.4+i*.2)]])))
 const s=stabilizer(33,{sides:true})
 let t=0
 for(;t<500;t+=50){s.observe(legs(0),t,W,H);s.sample(t)}
 for(;t<750;t+=50){s.observe(legs(1),t,W,H);assert(Math.abs(s.sample(t)[25].x-.35)<.02)}
 for(;t<2500;t+=50){s.observe(legs(1),t,W,H);s.sample(t)}
 assert(Math.abs(s.sample(t)[25].x-.6)<.02)
}
// A raised knee that goes down out of the picture is not left hanging where it was.
// A single such detection, or a joint only just outside, changes nothing.
{
 const s=stabilizer(33)
 let t=0
 for(;t<500;t+=50){s.observe(body({25:p(.3,.8)}),t,W,H);s.sample(t)}
 s.observe(body({25:p(.5,1.2,.5)}),t,W,H);assert.equal(s.sample(t)[25].fade,1);t+=50
 for(const end=t+250;t<end;t+=50){s.observe(body({25:p(.3,.8)}),t,W,H);assert.equal(s.sample(t)[25].fade,1)}
 for(const end=t+250;t<end;t+=50){s.observe(body({25:p(.5,1.2,.5)}),t,W,H);s.sample(t)}
 assert.equal(s.sample(t)[25],null)
 // Back in the picture it starts from there.
 for(const end=t+250;t<end;t+=50){s.observe(body({25:p(.5,.95)}),t,W,H);s.sample(t)}
 assert(Math.abs(s.sample(t)[25].x-.5)<.01)
}
// Hand identity and side survive reordering, a wrong label and a cropped fingertip.
{
 const hand=(x,tip=.2)=>Array.from({length:21},(_,i)=>({x,y:i===12?tip:.5+i*.01,z:0}))
 const left=[{categoryName:'Left',score:.9}],right=[{categoryName:'Right',score:.9}]
 const h=handTracker()
 h.observe({landmarks:[hand(.3)],handednesses:[left]},0,W,H);assert.equal(h.sample(0).length,1)
 // A second hand appears and is listed first.
 h.observe({landmarks:[hand(.8),hand(.3)],handednesses:[right,left]},50,W,H)
 let r=h.sample(50)
 assert.deepEqual(r.map(s=>s.side),['l','r'])
 assert(Math.abs(r[0].hand[9].x-.3)<.01&&Math.abs(r[1].hand[9].x-.8)<.01)
 h.observe({landmarks:[hand(.3,-.05)],handednesses:[left]},100,W,H);assert.equal(h.sample(100).length,2)
 // One hand leaves, the other stays.
 let t=150
 for(;t<2500;t+=50){h.observe({landmarks:[hand(.3)],handednesses:[left]},t,W,H);r=h.sample(t)}
 assert.equal(r.length,1);assert.equal(r[0].fade,1)
 h.observe({landmarks:[hand(.3)],handednesses:[right]},t,W,H);assert.equal(h.sample(t)[0].side,'l')
 for(;t<3500;t+=50){h.observe({landmarks:[hand(.3)],handednesses:[right]},t,W,H);r=h.sample(t)}
 assert.equal(r[0].side,'r')
 // The same hand reported twice is one hand.
 h.observe({landmarks:[hand(.3),hand(.305)],handednesses:[right,left]},t,W,H);assert.equal(h.sample(t).length,1)
 h.observe({landmarks:[]},t+50,W,H);assert.equal(h.sample(t+50).length,1)
 assert.equal(h.sample(t+3000).length,0)
}
// Hands that pass each other keep their identity.
{
 const hand=(x,y)=>Array.from({length:21},(_,i)=>({x,y:y+i*.01,z:0}))
 const h=handTracker()
 for(let t=0;t<=2000;t+=50){
  const x=.2+.6*t/2000,list=[hand(x,.3),hand(1-x,.42)]
  h.observe({landmarks:t%100?list:list.reverse()},t,W,H);h.sample(t)
 }
 const [a,b]=h.sample(2000);assert(Math.abs(a.hand[9].x-b.hand[9].x)>.5)
 assert(Math.min(Math.abs(a.hand[0].y-.3),Math.abs(b.hand[0].y-.3))<.02)
}
// A hand waved quickly keeps its shape and stays one hand, seen or blurred out for a moment.
for(const [step,speed] of [[66,1.6],[66,3],[100,2.5]]){
 const shape=Array.from({length:21},(_,i)=>[(i%4)*.02,-(i>>2)*.03]),h=handTracker()
 const where=t=>.5+.33*Math.sin(t/1000*speed*Math.PI)
 for(let t=0;t<9000;t+=step){
  const x=where(t),blurred=t%900>700&&t%900<800
  h.observe({landmarks:blurred?[]:[shape.map(([a,b])=>({x:x+a,y:.6+b,z:0}))],handednesses:blurred?[]:[[{categoryName:'Left',score:.9}]]},t,W,H)
  const shown=h.sample(t-step)
  if(t<500)continue
  assert(shown.length===1,'one waving hand became '+shown.length)
  const p=shown[0].hand
  for(let i=1;i<21;i++)assert(Math.hypot(p[i].x-p[0].x-shape[i][0],p[i].y-p[0].y-shape[i][1])<.01,'fingers stretched')
 }
}
// A quickly raised arm is followed, not mistaken for a wild landmark.
{
 const s=stabilizer(33,{sides:true,patience:800}),step=66
 const arm=t=>{const a=Math.PI/2-2.6*Math.min(1,Math.max(0,(t-1000)/350));return p(.6+.25*Math.cos(a),.4+.25*Math.sin(a))}
 for(let t=0;t<2500;t+=step){
  s.observe(body({11:p(.6,.4),12:p(.4,.4),13:arm(t)}),t,W,H)
  const shown=s.sample(Math.max(0,t-step))[13],true_=arm(t-step)
  if(t>300)assert(Math.hypot(shown.x-true_.x,shown.y-true_.y)<.07,'arm left behind at '+t)
 }
}
// A swung hand is a blur to the hand detector. Its bones go with the wrist that the body
// detector still sees, instead of staying where the hand was seen last.
{
 const shape=Array.from({length:21},(_,i)=>[(i%4)*.02,-(i>>2)*.03]),step=33,name=[[{categoryName:'Left',score:.9}]]
 const where=t=>.3+.4*Math.min(1,Math.max(0,(t-1000)/300))
 const joints=t=>{const l=Array.from({length:17},()=>({x:0,y:0,score:0}));l[9]={x:where(t),y:.62,score:.8};l[7]={x:where(t),y:.85,score:.8};return l}
 const seen=t=>({landmarks:[shape.map(([a,b])=>({x:where(t)+a,y:.6+b,z:0}))],handednesses:name}),none={landmarks:[],handednesses:[]}
 const run=guided=>{
  const h=handTracker();let worst=0,gone=0
  for(let t=0;t<2600;t+=step){
   h.observe(t>1000&&t<1800?none:seen(t),t,W,H,guided?joints(t):undefined)
   const v=t-4*step,shown=v<0?[]:h.sample(v).filter(q=>q.fade>.3)
   if(v<300)continue
   assert(shown.length<2,'a second hand appears');if(!shown.length)gone++
   for(const {hand} of shown)worst=Math.max(worst,Math.abs(hand[0].x-where(v)))
  }
  return {worst,gone}
 }
 const led=run(true),alone=run(false)
 assert(led.gone===0&&led.worst<.05,'the hand is left behind by '+led.worst)
 // Without a wrist to go by it disappears soon, rather than hanging in the air.
 assert(alone.gone>8,'a lost hand stays in the air')
 // A hand seen in a face, away from both wrists, is not a hand.
 const h=handTracker(),two=t=>{const l=joints(t);l[10]={x:.8,y:.8,score:.8};l[8]={x:.8,y:.95,score:.8};return l}
 for(let t=0;t<400;t+=step)h.observe({landmarks:[shape.map(([a,b])=>({x:.55+a,y:.25+b,z:0}))],handednesses:name},t,W,H,two(t))
 assert.equal(h.sample(400).length,0)
}
// During a quick kick the detector puts both legs on the standing one. The kicked leg
// fades where it was, and comes back once it is seen again.
{
 const s=stabilizer(33,{sides:true,patience:800}),step=33,leg=(x,y)=>[p(x,.6),p(x,y)]
 let far=0,fade=1
 for(let t=0;t<3000;t+=step){
  const kick=t>1000&&t<1500,up=t>=900
  const [k1,a1]=leg(.42,.9),[k2,a2]=kick?[p(.425,.6),p(.42,.89)]:up?[p(.62,.45),p(.75,.5)]:leg(.58,.9)
  s.observe(body({23:p(.45,.4),24:p(.55,.4),25:k1,27:a1,26:k2,28:a2}),t,W,H)
  const v=t-4*step;if(v<0)continue
  const q=s.sample(v)
  if(v>1100&&v<1450){if(q[28]?.fade>.3)far=Math.max(far,.75-q[28].x);fade=Math.min(fade,q[28]?.fade??0)}
  if(v>1450)assert(!q[28]||q[28].fade<.3||q[28].x>.6,'the ankle flies across from the other leg')
  if(v>1900)assert(q[28]?.fade===1)
  if(v>300)assert(q[27].fade===1&&Math.abs(q[27].x-.42)<.02)
 }
 assert(far<.12,'the kicked leg jumps onto the other one by '+far);assert(fade<.05)
}
// Somebody steps up to the camera: the ankle leaves below, the knee goes on. A held ankle would tilt the shin.
{
 const s=stabilizer(35,{sides:true,patience:800});let gone=0
 for(let t=0;t<1500;t+=33){
  const y=.8+Math.max(0,t-600)*.0006
  s.observe(body({25:p(.45,y-.3),27:p(.45,y,y>1?Math.max(0,.9-5*(y-1)):.9)}),t,W,H)
  const q=s.sample(t)
  if(q[27]?.fade>.3)assert(Math.abs(q[27].y-q[25].y-.3)<.06,'the ankle stays behind')
  else if(t>900)gone++
 }
 assert(gone>3)
}
console.log('Stabilizer OK')
