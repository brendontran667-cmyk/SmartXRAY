import {torsoFit,fitMatrix} from './torso.js'
import * as T from 'three'
const parts=['Lồng ngực','Tim và mạch lớn','Phổi và khí quản','Gan và túi mật','Dạ dày','Tụy','Lá lách','Cơ hoành']
const colors=['#e4d8bb','#be434b','#e68887','#9b4445','#f19a87','#fac375','#994564','#bc6662']
export function bodyViewer(material,update){
 const scene=new T.Scene(),group=new T.Group(),controls=document.querySelector('#organs')
 scene.add(group)
 let ready,active=false
 const inputs=parts.map((name,i)=>{
  const row=document.createElement('div')
  row.className='part'
  row.innerHTML='<label><i style="--c:'+colors[i]+'"></i>'+name+'<input type="checkbox" checked></label><button title="Xem riêng '+name+'">Xem riêng</button>'
  controls.append(row)
  row.querySelector('button').onclick=()=>{inputs.forEach((a,j)=>a.checked=j===i);update()}
  return row.querySelector('input')
 })
 document.querySelector('#all').onclick=()=>{inputs.forEach(a=>a.checked=true);update()}
 async function load(){
  const response=await fetch('./body.bin')
  if(!response.ok)throw Error('body.bin')
  const raw=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  let p=0
  const read=n=>{p+=n;return raw.slice(p-n,p)}
  while(p<raw.byteLength){
   const [i,l,n,f]=new Uint32Array(read(16)),name=new TextDecoder().decode(read(l))
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.BufferAttribute(Float32Array.from(new Int16Array(read(n*6)),a=>a/100),3))
   g.setIndex(new T.BufferAttribute(new Uint16Array(read(f*2)),1))
   g.setAttribute('ao',new T.BufferAttribute(new Uint8Array(read(n)),1,true))
   g.computeVertexNormals()
   const m=material.clone()
   m.uniforms.tissueType.value=i===0?0:1
   m.side=T.FrontSide
   m.uniforms.ink.value.set(/vena cava|pulmonary artery|Pulmonary trunk/.test(name)?'#547cb8':name==='Gallbladder'?'#719c75':/bronchus|Trachea/.test(name)?'#dec1a7':colors[i])
   const mesh=new T.Mesh(g,m)
   mesh.renderOrder=[9,2,5,6,4,1,3,7][i]
   mesh.userData.layer=i;mesh.name=parts[i]+' · '+name
   group.add(mesh)
  }
 }
 function sync(x,alpha,light){
  const count=inputs.filter(a=>a.checked).length
  const box=new T.Box3()
  for(const m of group.children){
   const i=m.userData.layer,u=m.material.uniforms
   m.visible=inputs[i].checked
   if(!m.visible&&!document.querySelector("#networks input:checked"))continue
   u.x.value=x;u.brightness.value=light
   u.strength.value=alpha*(count>1&&i===0?.44:1)
   m.material.depthWrite=!x||i!==0
   if(!m.geometry.boundingBox)m.geometry.computeBoundingBox()
   box.union(m.geometry.boundingBox)
  }
  if(count){
   const size=box.getSize(new T.Vector3())
   group.scale.setScalar(202/Math.max(size.x,size.y,size.z))
   group.position.copy(box.getCenter(new T.Vector3())).multiplyScalar(-group.scale.x)
  }
 }
 const ar=new T.Scene(),pose=new T.Group()
 ar.add(pose)
 pose.matrixAutoUpdate=false
 const fit=torsoFit()
 function track(result,cam,point,r,dt,net){
  const lm=result.landmarks[0]
  const ids=[11,12,23,24]
  const solution=lm&&ids.every(i=>lm[i].visibility>.45)&&fitMatrix(ids.map(i=>point(lm[i])),fit.values())
  pose.visible=!!solution
  fit.measure(solution?.span||0,solution?.length||0)
  if(solution){
   const {matrix,span}=solution
   const prev=pose.matrix.elements,next=matrix.elements
   const shift=Math.hypot(prev[12]-next[12],prev[13]-next[13])/span
   const gain=pose.userData.found?1-Math.exp(-dt*(.022+shift*.75)):1
   for(let i=0;i<16;i++)prev[i]+=(next[i]-prev[i])*gain
   pose.matrixWorldNeedsUpdate=true
   if(document.querySelector('#guides').checked){
    const canvas=document.querySelector('#expression'),ctx=canvas.getContext('2d')
    const pts=ids.map(i=>point(lm[i]))
    ctx.strokeStyle='#8deaff';ctx.lineWidth=1.5;ctx.fillStyle='#8deaff'
    ctx.beginPath()
    for(const i of [0,1,3,2,0])ctx.lineTo(pts[i].x,canvas.height-pts[i].y)
    ctx.stroke()
    for(const p of pts){ctx.beginPath();ctx.arc(p.x,canvas.height-p.y,4,0,Math.PI*2);ctx.fill()}
   }
   if(!pose.children.length)for(const m of group.children)pose.add(m.clone())
   pose.children.forEach((m,i)=>m.visible=group.children[i].visible)
  }
  pose.userData.found=pose.visible
  net.render(r,ar,cam,pose,pose.visible)
  return pose.visible
 }
 return {scene,group,sync,track,get active(){return active},set active(v){active=v},load:()=>ready??=load().catch(e=>{group.clear();ready=null;throw e})}
}
