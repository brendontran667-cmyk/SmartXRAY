// Names of movements, the muscles behind them and how steady the explanation is.
import assert from 'node:assert/strict'
import {movements,watched} from './movements.js'
import {muscleById} from './knowledge.js'
import {armsOf} from './living.js'
import {follower,readings,sentence,fingerBend,wristBend} from './movement.js'
import {Vector3,Matrix4} from 'three'
// Every muscle exists and pulls to the side it is listed for in the lever arms of the working body.
for(const [j,m] of Object.entries(movements))for(const [side,sign] of [[m.plus,1],[m.minus,-1]])for(const ref of side.muscles){
 const [id,part]=ref.split('|'),muscle=muscleById(id)
 assert(muscle&&(!part||muscle.heads.includes(part)),ref)
 const arms=(part?[part]:muscle.heads).map(h=>armsOf(h)?.[j]).filter(Boolean)
 for(const a of arms)assert.equal(Math.sign(a),sign,`${ref} pulls the other way at ${j}`)
}
for(const letters of watched)for(const j of letters)assert(movements[j],j)
// A run of angles at 12 pictures a second, with shaking. Returns what was said at each picture.
function run(id,angle,{load=0,shake=1.5,also={}}={}){
 const f=follower(),out=[];let seed=7
 const noise=()=>{seed=seed*16807%2147483647;return (seed/2147483647-.5)*2*shake}
 for(let t=0;t<6000;t+=83)out.push(f.step({[id]:angle(t)+noise(),...also},{[id]:load},t))
 return out
}
const ramp=(a,b)=>t=>t<1000?a:t>3000?b:a+(b-a)*(t-1000)/2000
const names=l=>[...new Set(l.filter(Boolean).map(s=>s.moving?s.movement.name:'giữ'))]
let r=run('r.e',ramp(5,120),{load:2})
assert.deepEqual(names(r),['Gấp khuỷu','giữ']);assert.equal(r[5],null);assert.equal(r.at(-1).degrees,120);assert.equal(r.at(-1).effort,'static')
assert.match(sentence(r[25]).line,/^Gấp khuỷu phải \d+° \(bình thường tới 150°\)\nChủ vận: cơ cánh tay, cơ nhị đầu/)
// Letting the forearm down is the work of the flexors, pushing it straight that of triceps.
r=run('l.e',ramp(120,5),{load:2})
let down=r.find(s=>s?.moving);assert.equal(down.movement.name,'Duỗi khuỷu');assert.equal(down.effort,'eccentric');assert.equal(down.agonists,movements.e.plus)
down=run('l.e',ramp(120,5),{load:-2}).find(s=>s?.moving);assert.equal(down.effort,'concentric');assert.equal(down.agonists,movements.e.minus)
// Squatting: the knee bends while quadriceps brakes.
assert.equal(run('l.k',ramp(5,90),{load:-60}).find(s=>s?.moving).agonists,movements.k.minus)
// Shaking alone is no movement.
assert(run('r.e',()=>4,{shake:3}).every(s=>!s));assert(names(run('r.e',()=>90,{shake:3})).every(n=>n==='giữ'))
// Two joints: the one that moves more is explained, without switching to and fro.
{
 const f=follower(),said=[]
 for(let t=0;t<4000;t+=83)said.push(f.step({'r.e':ramp(5,120)(t),'r.a':ramp(8,22)(t)},{},t)?.joint)
 assert.deepEqual([...new Set(said.filter(Boolean))],['e'])
}
// An arm hanging a little in front or behind says nothing. Raised, the movement is counted from where it began,
// also when the plane becomes clear only on the way up.
{
 const f=follower(),said=[],sway=follower()
 for(let t=0;t<4000;t+=83){const x=Math.min(90,15+t/20);said.push(f.step({[x<32?'l.f':'l.a']:x},{},t));assert.equal(sway.step({'l.f':22*Math.sin(t/400)},{},t),null)}
 const first=said.find(Boolean);assert.equal(first.joint,'a');assert(first.degrees<=50)
}
// The arm: sideways and forwards by the plane it is raised in, kept when it comes down.
{
 const planes={},R=Math.PI/180,read=(f,a)=>readings({at:{f:f*R,a:a*R},raised:Math.hypot(f,a)*R},true,planes,'x')
 assert.deepEqual(Object.keys(read(3,8)),['a']);assert(Math.abs(read(80,20).f-Math.hypot(80,20))<1e-6)
 assert.deepEqual(Object.keys(read(2,9)),['f']);assert(read(-40,5).f<-40)
}
// Hands: a straight and a bent finger, a wrist bent towards the palm and the thumb, for both sides.
{
 const p=Array.from({length:21},()=>new Vector3())
 for(const k of [5,9,13,17]){p[k].set(k,50,0);p[k+1].set(k,80,0);p[k+2].set(k,80,20)}
 assert(Math.abs(fingerBend(p)-90)<1e-6)
 const rest={wrist:new Vector3(0,0,0),elbow:new Vector3(0,240,0),knuckle:new Vector3(0,-90,0)},left=new Matrix4()
 // Seen from the side: x of the hand points to the camera.
 const profile=new Matrix4().makeRotationY(Math.PI/2),tilt=new Matrix4().makeRotationX(.5)
 for(const right of [false,true]){
  const w=wristBend(profile,profile.clone().multiply(tilt),rest,right);assert(Math.abs(w.w-.5*180/Math.PI)<1e-4&&w.v===undefined)
  const v=wristBend(left,new Matrix4().makeRotationZ(right?.3:-.3),rest,right);assert(Math.abs(v.v-.3*180/Math.PI)<1e-4&&v.w===undefined)
 }
}
console.log('OK')
