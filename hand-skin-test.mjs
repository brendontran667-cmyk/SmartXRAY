// The skin of the hand without any bend: every vertex lies at the weighted mean of what the bones make of it.
import assert from 'node:assert/strict'
import * as T from 'three'
import {applyHandDeformation,skinned} from './full.js'
const wrist=new T.Vector3(263,-411,17),palm=new T.Vector3(255,-470,30)
const joints=Array.from({length:19},(_,i)=>{const A=new T.Vector3(225+15*(i%5),-420-22*(i>>2),20);return {A,B:A.clone().add(new T.Vector3(0,-20,2))}})
const rest={wrist,palm,unit:wrist.distanceTo(palm),joints}
// A stretched, turned palette as a camera gives it, each bone a little different.
const matrices=Array.from({length:20},(_,i)=>new T.Matrix4().makeRotationZ(.05*i).scale(new T.Vector3(.7,.8,.75)).setPosition(-90+i,-60-i,20))
const at=[];for(let i=0;i<600;i++)at.push(215+(i*37)%90,-410-(i*53)%110,5+(i*17)%45)
const geometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(at,3))
const mesh=new T.Mesh(geometry,new T.ShaderMaterial({vertexShader:'void main(){gl_Position=vec4(position,1.);}'}))
applyHandDeformation(T,mesh,{rest,matrices})
for(const b of mesh.userData.handSkin.uniforms.bendAt.value)assert.equal(b.w,0,'A hand has no limb joint to bend')
const {handJoint,handWeight}=geometry.attributes
let worst=0
for(let v=0;v<at.length/3;v++){
 const p=new T.Vector3().fromBufferAttribute(geometry.attributes.position,v),mean=new T.Vector3()
 for(let k=0;k<4;k++)mean.addScaledVector(p.clone().applyMatrix4(matrices[handJoint.getComponent(v,k)]),handWeight.getComponent(v,k))
 worst=Math.max(worst,skinned(mesh,v,p).distanceTo(mean))
}
assert(worst<.01,'Off by '+worst.toFixed(1)+' mm')
console.log('OK')
