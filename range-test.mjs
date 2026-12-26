import assert from 'node:assert/strict'
import {motionOf,degrees,read,holder,steps,series,summary,record,clean,merge,daysBetween,ERROR} from './range-math.js'
const W=1280,H=720,rad=Math.PI/180
// A person made of sticks, in pixels. turn: 0 face on, 90 with the right side towards the camera.
function person({turn=0,arm=0,plane='side',elbow=0,knee=0}={}){
 const t=turn*rad,X=v=>[v[0]*Math.cos(t)+v[2]*Math.sin(t),v[1]]
 // Body axes: x to the person's left, y down, z to the front. Face on, the person's left is on the right.
 const lm=Array(33).fill(null),put=(i,v)=>{const [x,y]=X(v);lm[i]={x:(640+x)/W,y:(150+y)/H,visibility:1}}
 for(const [i,s] of [[0,1],[1,-1]]){
  put(11+i,[70*s,0,0]);put(23+i,[45*s,190,0])
  const a=arm*rad,up=plane==='side'?[0,Math.cos(a),Math.sin(a)]:[s*Math.sin(a),Math.cos(a),0]
  const e=[70*s+110*up[0],110*up[1],110*up[2]];put(13+i,e)
  const b=(arm+elbow)*rad;put(15+i,plane==='side'?[e[0],e[1]+95*Math.cos(b),e[2]+95*Math.sin(b)]:[e[0]+95*up[0],e[1]+95*up[1],e[2]])
  put(25+i,[45*s,340,0]);const k=knee*rad;put(27+i,[45*s,340+150*Math.cos(k),-150*Math.sin(k)])
 }
 put(0,[0,-60,40])
 return lm
}
const near=(a,b,e=1)=>assert(Math.abs(a-b)<=e,a+' is not '+b)
const [gap,dang,duoi,goi,khuyu]=['vai-gap','vai-dang','vai-duoi','goi-gap','khuyu-gap'].map(motionOf)
for(const a of [20,90,140,175]){
 near(read(gap,'r',person({turn:90,arm:a}),W,H).deg,a);near(read(gap,'l',person({turn:-90,arm:a}),W,H).deg,a)
 near(read(dang,'r',person({arm:a,plane:'front'}),W,H).deg,a);near(read(dang,'l',person({arm:a,plane:'front'}),W,H).deg,a)
}
for(const a of [0,45,130]){near(read(goi,'r',person({turn:90,knee:a}),W,H).deg,a);near(read(khuyu,'r',person({turn:90,elbow:a}),W,H).deg,a)}
// The wrong view, the wrong side and the wrong direction are noticed.
let r=read(gap,'r',person({arm:90}),W,H);assert.equal(r.view,false);assert.match(r.hint,/nghiêng, bên phải/)
r=read(gap,'l',person({turn:90,arm:90}),W,H);assert.equal(r.view,false);assert.match(r.hint,/bên trái gần/)
r=read(dang,'r',person({turn:90,arm:90}),W,H);assert.equal(r.view,false)
r=read(duoi,'r',person({turn:90,arm:40}),W,H);assert(r.wrong)
r=read(duoi,'r',person({turn:90,arm:-40}),W,H);assert(!r.wrong&&r.view);near(r.deg,40)
r=read(gap,'r',person({turn:90,arm:-40}),W,H);assert(r.wrong)
r=read(gap,'l',person({turn:-90,arm:60}),W,H);assert(!r.wrong&&r.view)
// 30 degrees off the right view costs up to 5 degrees.
for(const a of [30,60,90,120,150])near(read(gap,'r',person({turn:65,arm:a}),W,H).deg,a,5)
const half=person({turn:90});half[26]=null;r=read(goi,'r',half,W,H);assert(!r.points);assert.match(r.hint,/gối phải/)
// Holding: only at the end of the movement, only once.
function run(m,angle,ms=9000){const h=holder(m),at=[];for(let t=0;t<ms;t+=33){const o=h.push(angle(t)+Math.sin(t)*2,t);if(o.done)at.push([t,o.best])}return at}
assert.equal(run(goi,()=>5).length,0)
let hit=run(goi,t=>Math.min(100,t/30));assert.equal(hit.length,1);assert(hit[0][0]>3000&&hit[0][0]<5200,hit);near(hit[0][1],100,3)
assert.equal(run(goi,t=>50+45*Math.sin(t/900)).length,0)
hit=run(motionOf('goi-duoi'),t=>Math.max(12,60-t/30));assert.equal(hit.length,1);near(hit[0][1],12,3)
// Visits.
const p={id:'a',code:'BN1',since:'2026-11-01',side:'r',compare:true,joints:['goi'],visits:[]}
assert.deepEqual(steps(p).map(s=>s.m.id+s.s),['goi-duoir','goi-gapr','goi-duoil','goi-gapl'])
record(p,'2026-11-10',{m:'goi-gap',s:'r',deg:60});record(p,'2026-11-10',{m:'goi-gap',s:'l',deg:138});record(p,'2026-11-10',{m:'goi-gap',s:'r',deg:62})
assert.equal(p.visits.length,1);assert.equal(series(p,'goi-gap','r').length,1)
assert.deepEqual(steps(p).map(s=>s.m.id+s.s),['goi-duoir','goi-gapr','goi-duoil'])
record(p,'2026-11-24',{m:'goi-gap',s:'r',deg:66});let s=summary(p,goi,'r');assert.equal(s.trend,'');assert.match(s.text,/sai số/)
record(p,'2026-12-08',{m:'goi-gap',s:'r',deg:66+ERROR+9});s=summary(p,goi,'r');assert.equal(s.trend,'up');assert.equal(s.step,19);assert.match(s.text,/^Từ lần đầu cải thiện 23° trong 4 tuần.*Còn 50°.*Kém bên trái 53°/)
record(p,'2026-12-08',{m:'goi-gap',s:'r',deg:110,help:true});assert.equal(summary(p,goi,'r').deg,85)
record(p,'2026-11-10',{m:'goi-duoi',s:'r',deg:25});record(p,'2026-12-08',{m:'goi-duoi',s:'r',deg:10})
s=summary(p,motionOf('goi-duoi'),'r');assert.equal(s.trend,'up');assert.match(s.text,/thiếu 10°/)
assert.equal(daysBetween('2026-02-27','2026-03-02'),3)
// Copies.
assert.deepEqual(clean(JSON.parse(JSON.stringify([p])))[0].visits.length,3)
assert.deepEqual(clean([{id:'x'},null,5,{id:'y',code:'<b>',visits:[{date:'x',results:[]},{date:'2026-01-01',results:[{m:'goi-gap',s:'r',deg:'9'},{m:'nope',s:'r',deg:9}]}]}]),[{id:'y',code:'<b>',since:'',side:'r',compare:false,joints:[],visits:[{date:'2026-01-01',note:'',results:[]}]}])
const old=JSON.parse(JSON.stringify([p]));old[0].visits[0].results[0].deg=1;old[0].visits.push({date:'2026-12-20',note:'x',results:[]})
const both=merge([p],old);assert.equal(both[0].visits.length,4);assert.equal(both[0].visits[0].results.find(r=>r.s==='r'&&r.m==='goi-gap').deg,62)
console.log('OK')
