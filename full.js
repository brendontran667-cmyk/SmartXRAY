import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const regions={
 head:'Hộp sọ',brain:'Não',face:'Cơ mặt',neck:'Đốt sống cổ',chest:'Lồng ngực và cột sống',hip:'Khung chậu',
 arm:'Cánh tay',fore:'Cẳng tay',hand:'Bàn tay',thigh:'Đùi',leg:'Cẳng chân',foot:'Bàn chân',
 organs:'Nội tạng',core:'Cơ thân mình',back:'Cơ lưng, cổ và mông',armM:'Cơ cánh tay',foreM:'Cơ cẳng tay',thighM:'Cơ đùi',legM:'Cơ cẳng chân'
}
const bone='head neck chest hip arm fore hand thigh leg foot'
const muscle='face core back armM foreM thighM legM'
const views=[
 ['Toàn thân',bone+' brain organs'],['Bộ xương',bone],['Cơ và xương',bone+' '+muscle],
 ['Đầu và cổ','head neck face brain'],['Thân và chậu','chest hip organs core back'],
 ['Tay và bàn tay','arm fore hand armM foreM'],['Chân và bàn chân','hip thigh leg foot thighM legM']
]
async function readLOD(){
 const res=await fetch('./full-ar.bin')
 if(!res.ok)throw Error('full-ar.bin')
 const data=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 let p=0
 return g=>{
  const view=new DataView(data,p)
  const count=view.getUint32(4,true)
  if(view.getUint32(0,true)!==g.attributes.position.count)throw Error('Invalid LOD')
  const indices=new Uint16Array(data,p+8,count)
  p+=8+2*count
  const light=new T.BufferGeometry()
  for(const [name,attr] of Object.entries(g.attributes))light.setAttribute(name,attr)
  light.setIndex(new T.BufferAttribute(indices,1))
  return light
 }
}
async function limbs(){
 const res=await fetch('./full.bin')
 if(!res.ok)throw Error('full.bin')
 const data=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 let p=0
 const read=n=>{p+=n;return data.slice(p-n,p)},sets=new Map()
 while(p<data.byteLength){
  const [l,n,f]=new Uint32Array(read(12)),name=new TextDecoder().decode(read(l))
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(Float32Array.from(new Int16Array(read(6*n)),v=>v/25),3))
  g.setIndex(new T.BufferAttribute(new Uint16Array(read(f*2)),1))
  g.setAttribute('ao',new T.BufferAttribute(new Uint8Array(read(n)),1,true))
  g.computeVertexNormals()
  if(!sets.has(name))sets.set(name,[])
  sets.get(name).push(g)
 }
 return sets
}
// Joint centres in the same atlas frame as fitMatrix, left side in mm.
const joints={
 arm:[11,13,[172,113,-25],[222,-169,-30]],fore:[13,15,[222,-169,-30],[263,-411,17]],
 hand:[15,19,[263,-411,17],[305,-544,80]],
 thigh:[23,25,[98,-410,-22],[82,-837,-25]],leg:[25,27,[82,-837,-25],[91,-1200,-36]],
 foot:[27,31,[91,-1200,-36],[94,-1251,120]]
}
const V=T.Vector3,M=T.Matrix4
function articulate(mesh,root,points,base,dt){
 const {key,right}=mesh.userData
 const segment=joints[key.replace(/M$/,'')]
 const mat=root.clone()
 if(segment){
  const [start,end,a,b]=segment
  const from=points[start+Number(right)],to=points[end+Number(right)]
  if(!from||!to)return false
  const rest=([x,y,z])=>new V(right?-x:x,y,z).applyMatrix4(root)
  const origin=rest(a),axis=rest(b).sub(origin),dest=to.clone().sub(from)
  if(dest.length()<1||axis.length()<1)return false
  const scale=T.MathUtils.clamp(dest.length()/axis.length(),.15,1.8)
  axis.normalize()
  // Stretch along the bone only, then rotate to the tracked joint vector.
  const stretch=new M()
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)stretch.elements[i+4*j]+=(scale-1)*axis.getComponent(i)*axis.getComponent(j)
  const rotation=new M().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(axis,dest.normalize()))
  mat.premultiply(new M().makeTranslation(origin.negate())).premultiply(stretch).premultiply(rotation).premultiply(new M().makeTranslation(from))
 }else if(['head','face','brain'].includes(key)&&points[7]&&points[8]){
  const shift=points[7].clone().lerp(points[8],.5).sub(new V(0,302,-12).applyMatrix4(root))
  mat.premultiply(new M().makeTranslation(shift))
 }
 const gain=mesh.visible?1-Math.exp(-dt/34):1
 for(let i=0;i<16;i++)mesh.matrix.elements[i]+=(mat.elements[i]-mesh.matrix.elements[i])*gain
 mesh.matrixWorldNeedsUpdate=true
 return base.visible
}
export function wholeBody(head,torso,material,update){
 const scene=new T.Scene(),group=new T.Group(),ar=new T.Scene()
 scene.add(group)
 const controls=document.querySelector('#whole'),menu=document.querySelector('#wholeView')
 const checks={}
 function choose(keys){
  for(const [k,input] of Object.entries(checks))input.checked=keys.split(' ').includes(k)
 }
 views.forEach(([title],i)=>menu.add(new Option(title,i)))
 menu.oninput=()=>choose(views[Number(menu.value)][1])
 for(const [key,title] of Object.entries(regions)){
  const row=document.createElement('div')
  row.className='part'
  row.innerHTML='<label>'+title+'<input type="checkbox"></label><button>Xem riêng</button>'
  checks[key]=row.querySelector('input')
  checks[key].oninput=()=>menu.value='-1'
  row.querySelector('button').onclick=()=>{menu.value='-1';choose(key);update()}
  controls.append(row)
 }
 function add(mesh,key,side='',light=mesh.geometry){
  mesh.userData={key,right:side==='r'}
  mesh.name=regions[key]+(side?side==='r'?' phải':' trái':'')
  group.add(mesh)
  const copy=mesh.clone()
  copy.geometry=light
  copy.matrixAutoUpdate=false;copy.visible=false
  ar.add(copy)
 }
 async function load(){
  const [sets,lod]=await Promise.all([limbs(),readLOD().catch(()=>g=>g)])
  for(const [name,parts] of sets){
   const [key,side]=name.split('.'),m=material.clone()
   m.uniforms.tissueType.value=muscle.split(' ').includes(key)?2:0
   const geo=mergeGeometries(parts)
   const small=mergeGeometries(parts.map(lod))
   for(const [name,attr] of Object.entries(geo.attributes))small.setAttribute(name,attr)
   add(new T.Mesh(geo,m),key,side,small)
  }
  for(const [i,key] of ['head','brain','face'].entries()){
   const geo=mergeGeometries(head.children.filter(m=>m.userData.layer===i).map(m=>m.geometry))
   geo.translate(0,330,0)
   const m=material.clone()
   m.uniforms.tissueType.value=i
   add(new T.Mesh(geo,m),key)
  }
  for(const source of torso.children){
   const i=source.userData.layer,m=source.clone()
   m.material=m.material.clone()
   add(m,[0,8,9,10].includes(i)?'chest':[7,15,16,17].includes(i)?'core':'organs','',lod(m.geometry))
   m.name=source.name
  }
 }
 function sync(x,alpha,light){
  const box=new T.Box3()
  for(const m of group.children){
   const key=m.userData.key
   m.visible=checks[key].checked
   const u=m.material.uniforms,isBone=bone.split(' ').includes(key),isMuscle=muscle.split(' ').includes(key)
   if(!['chest','core','organs'].includes(key))u.ink.value.set(isBone?(x?'#b6e5ff':'#f3e6ce'):isMuscle?'#bf5445':'#ef91a6')
   u.x.value=x;u.brightness.value=light;u.strength.value=alpha*(isMuscle?.56:1)
   m.material.depthWrite=!x
   m.renderOrder=isMuscle?3:isBone?2:1
   if(!m.visible)continue
   if(!m.geometry.boundingBox)m.geometry.computeBoundingBox()
   box.union(m.geometry.boundingBox)
  }
  if(!box.isEmpty()){
   const size=box.getSize(new V())
   group.scale.setScalar(220/Math.max(size.x,size.y,size.z))
   group.position.copy(box.getCenter(new V())).multiplyScalar(-group.scale.x)
  }
 }
 const anchor=new T.Group()
 anchor.matrixAutoUpdate=false
 function track(lm,point,root,r,cam,dt,net,offset){
  const points=root?lm.map(p=>p.visibility>.32?point(p):null):[]
  if(root){
   const z=(points[11].z+points[12].z)/2
   for(const p of points)if(p){
    p.x+=offset.x;p.y+=offset.y;p.z=(p.z-z)*.42
   }
  }
  ar.children.forEach((m,i)=>{
   m.renderOrder=group.children[i].renderOrder
   m.visible=!!root&&group.children[i].visible&&articulate(m,root,points,group.children[i],dt)
  })
  if(root){anchor.matrix.copy(root);anchor.matrixWorldNeedsUpdate=true}
  net.render(r,ar,cam,anchor,!!root)
 }
 let ready
 return {scene,group,track,sync,reset(){menu.value='0';choose(views[0][1])},load:()=>ready??=load().catch(e=>{group.clear();ar.clear();ready=null;throw e})}
}
