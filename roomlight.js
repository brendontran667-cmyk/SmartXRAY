import * as T from 'three'
import {studio} from './surface.js'
// Follows the light of the room from a tiny copy of the camera picture. It only nudges
// the studio light and moves slowly, so a hand passing the lens causes no flicker.
const linear=v=>(v/255)**2.2
export function roomLight(){
 const base=studio(T),room=studio(T),goal=studio(T),tint=new T.Vector3()
 let time=0
 return {room,
  read(pixels,w,h){
   const sum=[0,0,0],half=[0,0,0,0]
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=4*(y*w+x),c=[linear(pixels[i]),linear(pixels[i+1]),linear(pixels[i+2])]
    const lum=.2126*c[0]+.7152*c[1]+.0722*c[2]
    for(let k=0;k<3;k++)sum[k]+=c[k]/(w*h)
    half[x<w/2?0:1]+=lum;half[y<h/2?2:3]+=lum
   }
   const lum=.2126*sum[0]+.7152*sum[1]+.0722*sum[2]
   if(!(lum>.0005))return
   const share=(a,b)=>(a-b)/(a+b)
   // The picture is shown as a mirror: its left half is on the right of the scene.
   goal[0].copy(base[0]);goal[0].x+=.9*share(half[0],half[1]);goal[0].y+=.35*share(half[2],half[3]);goal[0].normalize()
   tint.set(...sum).divideScalar(lum).lerp(new T.Vector3(1,1,1),.62)
   tint.set(...tint.toArray().map(v=>T.MathUtils.clamp(v,.72,1.3)))
   const level=T.MathUtils.clamp((lum/.2)**.22,.74,1.12)
   for(let i=1;i<4;i++)goal[i].copy(base[i]).multiply(tint).multiplyScalar(level)
  },
  step(now){
   const dt=Math.min(200,now-time);time=now
   const gain=1-Math.exp(-dt/900)
   room.forEach((v,i)=>v.lerp(goal[i],gain))
   room[0].normalize()
   return room
  }
 }
}
