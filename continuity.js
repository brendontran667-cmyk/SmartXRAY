import {smoothPose} from './motion.js'
import {smoothHands} from './tracking.js'

// State lives only for the current camera session. Never refresh timestamps on misses.
const grace=170
const valid=p=>p&&[p.x,p.y,p.z].every(Number.isFinite)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1
export function continuity(){
 let last=[],seen=[],palm,side,handTime=-Infinity
 return {
  pose(raw,now,dt,w,h){
   const next=Array.from({length:33},(_,i)=>{
    const p=raw?.[i],old=last[i],recent=old?.visibility>0&&now-seen[i]<=grace
    const confidence=Math.min(p?.visibility??0,p?.presence??1)
    if(valid(p)&&confidence>=(recent ? .4 : .55)){
     seen[i]=now
     // Keep torso anchors on the same fit path while confidence fluctuates.
     return {...p,visibility:Math.max(.65,confidence)}
    }
    if(recent&&(!p||valid(p)||!p.visibility))return old
    return {x:0,y:0,z:0,visibility:0}
   })
   last=smoothPose(next,last,dt,w,h)
   return last.some(p=>p.visibility)?last:null
  },
  hand(result,now,dt){
   if(now-handTime>grace)palm=null
   let best=-1,distance=Infinity
   const hands=result?.landmarks||[]
   hands.forEach((pts,i)=>{
    if(pts.length!==21||!pts.every(valid))return
    const d=palm?Math.hypot(pts[9].x-palm[9].x,pts[9].y-palm[9].y):0
    if(d<distance&&d<.26){best=i;distance=d}
   })
   if(best>=0){
    const label=(result.handednesses||result.handedness)?.[best]
    if(!palm)side=/left/i.test(label?.[0]?.categoryName||label?.categoryName)?'l':'r'
    palm=smoothHands(palm?[palm]:[],[hands[best]],dt)[0]
    handTime=now
   }
   return {hand:palm,side}
  }
 }
}
