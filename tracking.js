import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export async function optimize(T,eye){
 const meshes=eye.children
 const groups=new Map(),output=[]
 for(const m of meshes){
  if(m.userData.layer===2||m.name==='Mandible'){output.push(m);continue}
  const key=m.userData.layer===1?'Brain':/^Lower /.test(m.name)?'Lower teeth':'Skull'
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(m)
 }
 for(const [key,parts] of groups){
  const mesh=parts[0].clone()
  mesh.name=key;mesh.geometry=mergeGeometries(parts.map(m=>m.geometry))
  if(!mesh.geometry)throw Error('Cannot combine AR meshes')
  output.push(mesh)
 }
 eye.clear();eye.add(...output)
}
export async function parallel(kinds=['face','hand']){
 const workers=kinds.map(()=>new Worker('./tracker.js'))
 function request(i,msg){
  const w=workers[i]
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('Tracking timeout')),msg.kind?30000:10000)
   w.onmessage=({data})=>{clearTimeout(timer);data.error?reject(Error(data.error)):resolve(data)}
   w.onerror=e=>{clearTimeout(timer);reject(Error(e.message))}
   w.postMessage(msg,msg.image?[msg.image]:[])
  })
 }
 const close=()=>workers.forEach(w=>w.terminate())
 try{
  await Promise.all(kinds.map((kind,i)=>request(i,{kind})))
  return {close,run:async(frame,time,hands)=>{
   const count=hands?(kinds.includes("face")&&kinds.includes("hand")?2:1):1
   const images=await Promise.all(Array.from({length:count},()=>createImageBitmap(frame)))
   return Promise.all(images.map((image,i)=>request(i,{image,time})))
  }}
 }catch(e){close();throw e}
}
export function smoothHands(previous,current,dt){
 const used=new Set()
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
 return current.map(hand=>{
  const old=previous.filter(h=>!used.has(h)).sort((a,b)=>distance(hand[9],a[9])-distance(hand[9],b[9]))[0]
  if(!old||dt>180||distance(hand[9],old[9])>.17)return hand
  used.add(old)
  const size=Math.max(.03,distance(hand[5],hand[17]),distance(hand[0],hand[9]))
  return hand.map((p,j)=>{
   const a=old[j],motion=distance(a,p)/size
   const k=1-Math.exp(-dt*(.014+motion*.9))
   return {x:a.x+k*(p.x-a.x),y:a.y+k*(p.y-a.y),z:a.z+k*(p.z-a.z)}
  })
 })
}
