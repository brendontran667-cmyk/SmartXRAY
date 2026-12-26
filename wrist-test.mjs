// The forearm in the wrist view: its direction from the skin, from the elbow, and when neither is in sight.
import assert from 'node:assert/strict'
import * as T from 'three'
import {forearmAngle} from './forearm.js'
import {forearmPose} from './full.js'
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
 const seen=feed(0,600,.8,{x:.2,y:1.2,z:0,visibility:.8})
 assert(Math.abs(seen.x-.6)<.01&&Math.abs(seen.y-.9)<.01,'an elbow in sight comes first')
 const guess=feed(600,2400,.1,{x:.45,y:1.3,z:0,visibility:.8})
 assert(Math.abs(guess.x-.45)<.02&&Math.abs(guess.y-1.3)<.02,'then the skin')
 assert.equal(feed(2400,4000,.1,null),null)
}
console.log('ok')
