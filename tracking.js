import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export async function optimize(T,eye){
 const response=await fetch('./ar.bin')
 if(!response.ok)throw Error('No AR geometry')
 const data=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 let offset=0
 const meshes=eye.children.map(m=>{
  const count=new DataView(data).getUint32(offset,true);offset+=4
  const g=m.geometry,bytes=g.index.array.BYTES_PER_ELEMENT
  const index=new g.index.array.constructor(data.slice(offset,offset+count*bytes));offset+=bytes*count
  if(count>g.index.count||index.length!==count)throw Error('AR mesh mismatch')
  const reduced=new T.BufferGeometry()
  // Remove unused vertices before GPU upload, keeping the original smooth normals.
  const map=new Int32Array(g.attributes.position.count).fill(-1), used=[]
  for(let j=0;j<index.length;j++){
   const i=index[j]
   if(i>=map.length)throw Error('Invalid vertex')
   if(map[i]<0){map[i]=used.length;used.push(i)}
   index[j]=map[i]
  }
  for(const [key,attr] of Object.entries(g.attributes)){
   const size=attr.itemSize,array=new attr.array.constructor(size*used.length)
   for(let j=0;j<used.length;j++)for(let c=0;c<size;c++)array[j*size+c]=attr.array[used[j]*size+c]
   reduced.setAttribute(key,new T.BufferAttribute(array,size,attr.normalized))
  }
  reduced.setIndex(new T.BufferAttribute(index,1))
  const copy=m.clone();copy.geometry=reduced;return copy
 })
 if(offset!==data.byteLength)throw Error('AR data incomplete')
 const groups=new Map(),output=[]
 for(const m of meshes){
  if(m.userData.layer===2){output.push(m);continue}
  const key=m.userData.layer===1?'Brain':m.name==='Mandible'||/^Lower /.test(m.name)?'Mandible':'Skull'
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
export async function parallel(){
 const workers=['face','hand'].map(()=>new Worker('./tracker.js'))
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
  await Promise.all(['face','hand'].map((kind,i)=>request(i,{kind})))
  return {close,run:async(frame,time,hands)=>{
   const images=await Promise.all(Array.from({length:hands?2:1},()=>createImageBitmap(frame)))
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
