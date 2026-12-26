// The forearm in the wrist view: its direction from the skin, from the elbow, and when neither is in sight.
import assert from 'node:assert/strict'
import * as T from 'three'
import fs from 'node:fs'
import {forearmAngle,forearmNet} from './forearm.js'
import {forearmPose,handJointFrames} from './full.js'
import bones from './bones.js'
import {handTracker} from './stabilizer.js'
const deg=a=>a*180/Math.PI
// A hand of 188 pixels pointing up, with an arm of 60 mm that leaves the wrist at an angle.
{
 const pts=Array.from({length:21},()=>({x:300,y:200}))
 Object.assign(pts,{0:{x:300,y:300},5:{x:350,y:120},9:{x:300,y:112},13:{x:260,y:120},17:{x:214,y:135}})
 const scene=(angle,{sleeve=false,wall=false,edge=1e9}={})=>(x,y)=>{
  if(y>edge)return null
  const skin=[196+x%7,146+y%5,122],t=angle*Math.PI/180,dx=x-300,dy=y-300
  if(wall||y<=310&&x>205&&x<360)return skin
  const along=-dx*Math.sin(t)+dy*Math.cos(t),aside=dx*Math.cos(t)+dy*Math.sin(t)
  return along>0&&Math.abs(aside)<60?(sleeve&&along>30?[70,80,140]:skin):[120,130,135]
 }
 const read=(...a)=>{const v=forearmAngle(pts,scene(...a));return v===null?null:deg(v)-90}
 for(const angle of [-35,-15,0,20,40])assert(Math.abs(read(angle)-angle)<6,`arm at ${angle} read as ${read(angle)}`)
 // Nothing is better than a guess.
 assert.equal(read(0,{sleeve:true}),null);assert.equal(read(0,{wall:true}),null);assert.equal(read(0,{edge:380}),null)
}
{
 const rest={wrist:new T.Vector3(263,-411,17),joints:[{A:new T.Vector3(222,-169,-30)}]},root=new T.Matrix4()
 const way=m=>{const d=rest.joints[0].A.clone().applyMatrix4(m).sub(rest.wrist.clone().applyMatrix4(m));return deg(Math.atan2(d.x,d.y))}
 const middle=new T.Vector3(263,-505,17),at=a=>new T.Vector3(263+248*Math.sin(a*Math.PI/180),-411+248*Math.cos(a*Math.PI/180),0)
 const pose=elbow=>forearmPose(root,rest,elbow,middle,{},16)
 for(const a of [-40,0,35])assert(Math.abs(way(pose(at(a)))-a)<1,'forearm does not point at the elbow')
 for(const m of [pose(null),pose(at(170)),pose(at(20).multiplyScalar(3))])assert(Math.abs(way(m))<1,'an impossible elbow bends the wrist')
 // The wrist itself never moves, and the bone keeps its size.
 const m=pose(at(35))
 assert(rest.wrist.clone().applyMatrix4(m).distanceTo(rest.wrist)<1e-6);assert(Math.abs(m.determinant()-1)<1e-6)
 // One detection more or less does not make it jump.
 const state={};forearmPose(root,rest,at(30),middle,state,16);assert.equal(state.known,1)
 assert(Math.abs(way(forearmPose(root,rest,null,middle,state,16))-30)<3)
 // Without a direction the forearm fades out within a second and a half, but not at once.
 assert(state.known>.9)
 for(let t=0;t<1500;t+=16)forearmPose(root,rest,null,middle,state,16)
 assert(state.known<.05)
 for(let t=0;t<800;t+=16)forearmPose(root,rest,at(30),middle,state,16)
 assert(state.known>.95)
 const fresh={};forearmPose(root,rest,at(170),middle,fresh,16);assert.equal(fresh.known,0,'an elbow that cannot be is no direction')
}
{
 const hand=Array.from({length:21},(_,i)=>({x:.5+(i%4)*.02,y:.6-(i>>2)*.03,z:0})),h=handTracker()
 const body=score=>{const l=Array.from({length:17},()=>({x:0,y:0,score:0}));l[9]={x:.5,y:.6,score:.8};l[7]={x:.6,y:.9,score};return l}
 const feed=(from,to,score,guess)=>{for(let t=from;t<to;t+=33)h.observe({landmarks:[hand],handednesses:[[{categoryName:'Left',score:.9}]]},t,640,480,body(score),[guess]);return h.sample(to)[0].elbow}
 const read=feed(0,600,.8,{x:.2,y:1.2,z:0,visibility:.8})
 assert(Math.abs(read.x-.2)<.01&&Math.abs(read.y-1.2)<.01,'the direction read at the wrist comes first')
 const seen=feed(600,2400,.8,null)
 assert(Math.abs(seen.x-.6)<.02&&Math.abs(seen.y-.9)<.02,'then an elbow in sight')
 assert.equal(feed(2400,4000,.1,null),null)
}
// Metacarpals begin at the wrist bones, wherever the detector puts the base of the thumb.
{
 const points=Array.from({length:21},(_,i)=>new T.Vector3(i?(i-1>>2)*20-40:0,i?90+(i-1)%4*25:0,0)),carpus=new T.Matrix4().makeTranslation(3,4,5)
 const rest={joints:bones.map((_,i)=>({A:new T.Vector3(i,20,0)}))}
 for(const shift of [0,30]){
  points[1].x=-40-shift
  const frames=handJointFrames(T,bones,{points},rest,carpus)
  bones.forEach(([end],i)=>{if(end%4===1&&end>1||end===2)assert(frames[i].A.distanceTo(new T.Vector3(i+3,24,5))<1e-9,'a metacarpal left the wrist')})
  assert(frames[bones.findIndex(b=>b[0]===2)].B.equals(points[2]),'the thumb still ends at its joint')
 }
}
// The network follows the forearm of a simple drawing.
{
 const file=fs.readFileSync('docs/forearm.bin'),net=forearmNet(file.buffer.slice(file.byteOffset,file.byteOffset+file.length))
 // A hand pointing up, and a plain forearm of the same colour that turns to either side.
 const hand=new Float32Array(63);[[0,0],[-.25,-.2],[-.45,-.45],[-.55,-.7],[-.6,-.95],[-.25,-.95],[-.3,-1.35],[-.32,-1.6],[-.33,-1.8],[0,-.94],[0,-1.4],[0,-1.7],[0,-1.9],[.2,-.88],[.22,-1.3],[.24,-1.55],[.25,-1.75],[.4,-.78],[.45,-1.05],[.48,-1.2],[.5,-1.4]].forEach(([x,y],i)=>hand.set([x,y,0],3*i))
 const turn=angle=>{
  const x=new Float32Array(3*64*64),t=angle*Math.PI/180
  for(let r=0;r<64;r++)for(let c=0;c<64;c++){
   const mx=(c-31.5)*4.375,my=(r-31.5)*4.375,along=-mx*Math.sin(t)+my*Math.cos(t),aside=mx*Math.cos(t)+my*Math.sin(t)
   const skin=along>0?Math.abs(aside)<30:my<=5&&my>-100&&Math.abs(mx)<42||my<=-100&&my>-180&&Math.abs(mx)<38
   ;(skin?[-.05,.15,.55]:[-.6,-.6,-.6]).forEach((v,i)=>{x[i*4096+r*64+c]=v})
  }
  return net(x,hand)
 }
 for(const angle of [-40,-20,0,20,40]){const {turn:t,sure}=turn(angle);assert(Math.abs(deg(t)-angle)<12&&sure>.5,`network reads ${angle} as ${deg(t)}, sure ${sure}`)}
}
console.log('ok')
