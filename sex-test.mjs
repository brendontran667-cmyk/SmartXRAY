import assert from 'node:assert/strict'
import fs from 'node:fs'
import z from 'node:zlib'
import {ballot,chooser} from './sex.js'
import {faceBox} from './facebox.js'
import {readField,reshape,apart} from './shape.js'
// Votes
{
 const run=list=>{const b=ballot();for(const [i,p] of list.entries()){const r=b.add(p);if(r)return {...r,after:i+1}}return null}
 assert.equal(run(Array(9).fill(.95)).sex,'male')
 assert.equal(run(Array(9).fill(.04)).sex,'female')
 assert.ok(run(Array(9).fill(.999)).after>=4,'one sure picture is not enough')
 assert.equal(run([.99,.05,.05,.05,.05,.05,.05,.05]).sex,'female','a single wrong picture is outvoted')
 assert.equal(run(Array(20).fill(.52)).sex,null,'undecided faces give no answer')
 assert.equal(run([NaN,NaN,NaN,NaN,NaN]),null)
}
// Choice, guess and a change of person
{
 let kept='auto';const c=chooser(()=>kept,v=>kept=v)
 let t=1000
 const show=p=>{for(let i=0;i<20;i++){t+=500;c.person(true,t);if(c.due(t))c.hear(p,t)}}
 assert.equal(c.state.sex,'male','the original atlas until somebody is seen')
 show(.05);assert.equal(c.state.sex,'female')
 assert.equal(c.due(t+=5000),false,'one decision per person')
 c.choose('male');assert.equal(c.state.sex,'male');assert.equal(kept,'male');assert.equal(c.due(t+=5000),false)
 c.choose('auto');assert.equal(c.state.sex,'female')
 // A short gap is the same person, a long one may be somebody else.
 c.person(false,t+=1000);c.person(false,t+=1000);show(.95);assert.equal(c.state.sex,'female')
 c.person(false,t+=1000);c.person(false,t+=6000);assert.equal(c.state.sex,'female','no flicker while waiting')
 show(.95);assert.equal(c.state.sex,'male')
 const d=chooser(()=>'female',()=>{});assert.equal(d.state.sex,'female');assert.equal(d.due(1e5),false)
}
// Face crop
{
 const face=(cx,cy,e,turn=0,tilt=0)=>[[0,.9],[.5,0],[-.5,0],[1.1,.2],[-1.1,.2]].map(([x,y],i)=>{x+=i?0:turn;return {x:cx+e*(x*Math.cos(tilt)-y*Math.sin(tilt)),y:cy+e*(x*Math.sin(tilt)+y*Math.cos(tilt)),score:.8}})
 const box=faceBox(face(.5,.3,.05),1000,1000)
 assert.ok(Math.abs(box.x-500)<2&&box.y>300&&box.y<345&&box.side>150&&box.side<260&&Math.abs(box.angle)<1e-6)
 assert.ok(Math.abs(faceBox(face(.5,.3,.05,0,.3),1000,1000).angle-.3)<.01)
 assert.equal(faceBox(face(.5,.3,.05,.7),1000,1000),null,'turned away')
 assert.equal(faceBox(face(.5,.3,.004),1000,1000),null,'too small')
 assert.equal(faceBox(face(.5,.3,-.05),1000,1000),null,'from behind')
 assert.equal(faceBox(face(.5,.3,.05).map((p,i)=>i===1?{...p,score:.1}:p),1000,1000),null)
}
// Female shape on the real data
{
 const raw=z.gunzipSync(fs.readFileSync('docs/female.bin')),field=readField(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length))
 const at=(...p)=>field(...p,[0,0,0])
 for(const p of [[172,113,-25],[222,-169,-30],[0,200,-40],[82,-837,-25],[91,-1200,-36],[263,-411,17]])assert.ok(Math.hypot(...at(...p))<.6,'moved '+p)
 // The surface of the hip joint as a whole. Single points move apart, since her joint is smaller.
 const joint=side=>{const sum=[0,0,0];let n=0;for(let a=0;a<12;a++)for(let b=1;b<8;b++){const u=a*Math.PI/6,v=b*Math.PI/8,d=at(side*(82.3+24*Math.sin(v)*Math.cos(u)),-409.8+24*Math.cos(v),-4+24*Math.sin(v)*Math.sin(u));d.forEach((q,i)=>sum[i]+=q);n++}return sum.map(q=>q/n)}
 const [x,y,w]=joint(1),[X,Y,W]=joint(-1)
 assert.ok(x>4&&x<9&&Math.hypot(y,w)<1.5,'hip joint only moves outwards '+[x,y,w])
 assert.ok(Math.abs(x+X)<1e-6&&Math.abs(y-Y)<1e-6&&Math.abs(w-W)<1e-6)
 const data=z.gunzipSync(fs.readFileSync('docs/full.bin'));let p=0,seen={}
 while(p<data.length){
  const l=data.readUInt32LE(p),n=data.readUInt32LE(p+4),f=data.readUInt32LE(p+8),name=data.toString('utf8',p+12,p+12+l);p+=12+l
  const pos=Float32Array.from({length:3*n},(_,i)=>data.readInt16LE(p+2*i)/25);p+=6*n
  const index=Uint16Array.from({length:f},(_,i)=>data.readUInt16LE(p+2*i));p+=2*f+2*n
  const normal=new Float32Array(3*n).fill(.5),out=reshape(field,pos,normal,index),key=name.split('.')[0]
  seen[key]||=!!out
  if(!out||apart(key))continue
  assert.ok(out.position.every(Number.isFinite)&&out.normal.every(Number.isFinite))
  // No triangle of a bone turns inside out or collapses.
  if(['hip','thigh'].includes(key)){
   let flipped=0
   for(let i=0;i<f;i+=3){
    const cross=a=>{const [q,r,s]=[0,1,2].map(k=>3*index[i+k]),u=[0,1,2].map(k=>a[r+k]-a[q+k]),v=[0,1,2].map(k=>a[s+k]-a[q+k]);return [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]}
    const a=cross(pos),b=cross(out.position);if(a[0]*b[0]+a[1]*b[1]+a[2]*b[2]<0)flipped++
   }
   assert.ok(flipped<f/3*.002,name+' '+flipped)
  }
 }
 assert.ok(seen.hip&&seen.sacrum&&seen.thigh&&seen.glute&&seen.hipL)
 for(const key of ['leg','foot','footM'])assert.ok(!seen[key],key)
 for(const key of ['arm','foreM','hand','cuff'])assert.ok(apart(key),key)
 for(const key of ['hip','hipM','hipL','thigh','glute','lat','deep','lumbar','core'])assert.ok(!apart(key),key)
}
console.log('sex ok')
