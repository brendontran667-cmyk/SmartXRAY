import catalog from './catalog.js'
import fingerBones from './bones.js'
import {indexName,fold} from './lookup.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const regions={
 shoulder:'Dây chằng và đĩa khớp vai',elbow:'Dây chằng khuỷu',wrist:'Dây chằng cổ tay',pelvic:'Dây chằng hông',knee:'Dây chằng gối',cartilage:'Sụn chêm gối',ankle:'Dây chằng cổ chân và bàn chân',
 cuff:'Cơ sâu vùng vai',handM:'Cơ bàn tay',footM:'Cơ bàn chân',
 head:'Hộp sọ',brain:'Não',face:'Cơ mặt',neck:'Đốt sống cổ',chest:'Lồng ngực và cột sống',hip:'Khung chậu',
 arm:'Cánh tay',fore:'Cẳng tay',hand:'Bàn tay',thigh:'Đùi',leg:'Cẳng chân',foot:'Bàn chân',
 organs:'Nội tạng',core:'Cơ thân mình',back:'Cơ lưng, cổ và mông',armM:'Cơ cánh tay',foreM:'Cơ cẳng tay',thighM:'Cơ đùi',legM:'Cơ cẳng chân'
}
const bone='head neck chest hip arm fore hand thigh leg foot'
const ligaments='shoulder elbow wrist pelvic knee cartilage ankle'
const muscle='cuff handM footM face core back armM foreM thighM legM'
const views=[
 ['Toàn thân',bone+' brain organs '+ligaments],['Bộ xương',bone],['Cơ và xương',bone+' '+muscle+' '+ligaments],
 ['Đầu và cổ','head neck face brain'],['Thân và chậu','chest hip organs core back'],
 ['Tay và bàn tay','arm fore hand armM foreM cuff handM shoulder elbow wrist'],['Chi trên','arm fore hand armM foreM cuff handM shoulder elbow wrist'],
 ['Chân và bàn chân','hip thigh leg foot thighM legM footM pelvic knee cartilage ankle'],['Chi dưới','hip thigh leg foot thighM legM footM pelvic knee cartilage ankle'],
 ['Cột sống và lưng','head neck chest hip back'],['Ngực và bụng','chest organs core back'],
 ['Dây chằng và sụn',ligaments],['Khớp gối','thigh leg knee cartilage'],['Bàn tay và cổ tay','hand handM wrist'],['Bàn chân và cổ chân','foot footM ankle'],['Hệ cơ',muscle]
]
async function readLOD(){
 const res=await fetch('./full-ar.bin?v=2')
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
 const res=await fetch('./full.bin?v=2')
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
const binding={shoulder:'arm',elbow:'fore',wrist:'hand',pelvic:'thigh',knee:'leg',cartilage:'leg',ankle:'foot'}
export function headTransform(root,left,right,nose){
 const center=left.clone().lerp(right,.5)
 const earLine=left.clone().sub(right)
 const bodyScale=new V().setFromMatrixColumn(root,1).length()
 if(earLine.length()<bodyScale*30)return root.clone()
 const scale=T.MathUtils.clamp(earLine.length()/145,bodyScale*.72,bodyScale*1.34)
 const x=earLine.normalize()
 const y=new V().setFromMatrixColumn(root,1).normalize()
 const z=nose?nose.clone().sub(center):new V().setFromMatrixColumn(root,2)
 z.addScaledVector(x,-z.dot(x))
 if(z.length()<.001||z.z<=0)z.crossVectors(y,x)
 z.normalize()
 const up=new V().crossVectors(x,z).normalize()
 if(up.dot(y)<.25)return root.clone()
 const orientation=new M().makeBasis(x,up,z).scale(new V(scale,scale,scale))
 return orientation.setPosition(center).multiply(new M().makeTranslation(0,-302,12))
}
function articulate(mesh,root,points,base,dt){
 const {key,right}=mesh.userData
 const segment=joints[binding[key]||key.replace(/M$/,'')]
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
  mat.copy(headTransform(root,points[7],points[8],points[0]))
 }
 const gain=mesh.visible?1-Math.exp(-dt/34):1
 for(let i=0;i<16;i++)mesh.matrix.elements[i]+=(mat.elements[i]-mesh.matrix.elements[i])*gain
 mesh.matrixWorldNeedsUpdate=true
 return base.visible
}

 // The atlas supplies the carpals; the 19 individually sampled long bones
 // are driven by the 21 hand landmarks, independently of body pose.
 function handBoneEnd(name){
  const order=['first','second','third','fourth','fifth'].findIndex(n=>name.toLowerCase().includes(n))
  if(order<0)return null
  if(/metacarpal/i.test(name))return order===0?2:4*order+1
  if(!/phalanx/i.test(name))return null
  const joint=/proximal/i.test(name)?1:/middle/i.test(name)?2:3
  return order===0?(joint===1?3:4):4*order+1+joint
 }
 function createArticulatedHand(T,bones){
  const group=new T.Group(),V=T.Vector3,M=T.Matrix4
  const parts=bones.map(([end,start,pos,indices,length])=>{
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   geo.setAttribute('ao',new T.Float32BufferAttribute(new Float32Array(pos.length/3).fill(1),1))
   geo.setIndex(indices);geo.computeVertexNormals()
   const mesh=new T.Mesh(geo);mesh.visible=false;mesh.renderOrder=2
   group.add(mesh)
   return {mesh,end,start,length}
  })
  function update(data,material,selected){
   group.visible=!!data&&!!material
   if(!group.visible)return false
   const pts=data.points,wrist=pts[0],middle=pts[9]
   const lateral=pts[17].clone().sub(pts[5]),up=middle.clone().sub(wrist)
   const width=lateral.length(),height=up.length()
   if(width<2||height<2){group.visible=false;return false}
   lateral.normalize();up.normalize()
   const normal=new V().crossVectors(lateral,up).normalize()
   if(normal.lengthSq()<.5){group.visible=false;return false}
   const unit=.55*height/94+.45*width/68
   let count=0
   for(const {mesh,end,start,length} of parts){
    mesh.visible=selected===null||selected===end
    if(!mesh.visible)continue
    const A=pts[start].clone(),B=pts[end].clone()
    // Start non-thumb metacarpals at the distal carpal row, spread across the palm.
    if(start===0)A.lerp(B,.16).addScaledVector(B.clone().sub(middle),.23)
    if([4,8,12,16,20].includes(end))B.lerp(A,.09)
    const d=B.clone().sub(A),len=d.length()
    if(!Number.isFinite(len)||len<1){mesh.visible=false;continue}
    const y=d.normalize(),x=lateral.clone().addScaledVector(y,-lateral.dot(y))
    if(x.lengthSq()<.005)x.crossVectors(y,normal)
    if(x.lengthSq()<.005){mesh.visible=false;continue}
    x.normalize()
    const z=new V().crossVectors(x,y).normalize()
    mesh.material=material
    mesh.position.copy(A).lerp(B,.5)
    mesh.quaternion.setFromRotationMatrix(new M().makeBasis(x,y,z))
    const segmentScale=len/length
    const thickness=Math.max(unit*.60,Math.min(unit*1.28,segmentScale))
    mesh.scale.set(thickness*.93,segmentScale*.96,thickness*.93)
    count++
   }
   group.visible=count>0
   return group.visible
  }
  return {group,update,hide(){group.visible=false}}
 }

export function wholeBody(head,torso,material,update,warp){
 const scene=new T.Scene(),group=new T.Group(),ar=new T.Scene()
 scene.add(group)
 const controls=document.querySelector('#whole'),menu=document.querySelector('#wholeView')
 const checks={},entries=[]
 const find=document.querySelector('#findPart'),matches=document.querySelector('#matchPart')
 function clear(){find.value='';matches.hidden=true;matches.replaceChildren()}
 find.oninput=()=>{
  const words=fold(find.value.trim()).split(/\s+/)
  matches.hidden=!find.value.trim()
  matches.replaceChildren(new Option('Chọn kết quả…',''))
  entries.forEach(({text,name},i)=>{if(words.every(w=>text.includes(w)))matches.add(new Option(name,String(i)))})
  if(matches.options.length===1)matches.options[0].text='Không tìm thấy cấu trúc'
 }
 matches.oninput=()=>{
  if(!matches.value)return
  const entry=entries[+matches.value]
  menu.value='-1'
  document.querySelector('#netSolo').checked=false
  document.querySelectorAll('#networks input').forEach(i=>i.checked=false)
  document.querySelector('#bodySide').value=''
  for(const [k,input] of Object.entries(checks))input.checked=k===entry.mesh.userData.key
 }
 function register(mesh,labels,parts,low){
  let start=0,offset=0
  labels.forEach((name,i)=>{
   const count=parts[i].index.count,small=low[i].index.count
   const text=indexName(name+' '+mesh.name)
   entries.push({mesh,name:name.replace(/\.l$/,' (T)').replace(/\.r$/,' (P)'),text,start,count,offset,small})
   start+=count;offset+=small
  })
 }
 function choose(keys){
  clear()
  for(const [k,input] of Object.entries(checks))input.checked=keys.split(' ').includes(k)
 }
 views.forEach(([title],i)=>menu.add(new Option(title,i)))
 menu.oninput=()=>choose(views[Number(menu.value)][1])
 const anatomyList=document.createElement('details');anatomyList.id='anatomyList';anatomyList.innerHTML='<summary>Danh sách cấu trúc chi tiết</summary>';controls.append(anatomyList)
 for(const [key,title] of Object.entries(regions)){
  const row=document.createElement('div')
  row.className='part'
  row.innerHTML='<label>'+title+'<input type="checkbox"></label><button>Xem riêng</button>'
  checks[key]=row.querySelector('input')
  checks[key].oninput=()=>{clear();menu.value='-1'}
  row.querySelector('button').onclick=()=>{menu.value='-1';choose(key);update()}
  anatomyList.append(row)
 }
 function add(mesh,key,side='',light=mesh.geometry){
  mesh.userData={key,side,right:side==='r'}
  mesh.name=regions[key]+(side?side==='r'?' phải':' trái':'')
  group.add(mesh)
  const copy=mesh.clone()
  if(['core','chest','hip','organs','back','cuff','neck'].includes(key))warp.attach(copy)
  copy.geometry=light
  copy.matrixAutoUpdate=false;copy.visible=false
  ar.add(copy)
 }
 async function load(){
  const [sets,lod]=await Promise.all([limbs(),readLOD().catch(()=>g=>g)])
  for(const [name,parts] of sets){
   const [key,side]=name.split('.'),m=material.clone()
   m.uniforms.tissueType.value=muscle.split(' ').includes(key)?2:binding[key]?3:0
   if(binding[key])m.side=T.DoubleSide
   const geo=mergeGeometries(parts)
   const low=parts.map(lod),small=mergeGeometries(low)
   for(const [name,attr] of Object.entries(geo.attributes))small.setAttribute(name,attr)
   add(new T.Mesh(geo,m),key,side,small)
   register(group.children.at(-1),catalog[name],parts,low)
  }
  for(const [i,key] of ['head','brain','face'].entries()){
   const geo=mergeGeometries(head.children.filter(m=>m.userData.layer===i).map(m=>m.geometry))
   geo.translate(0,330,0)
   const m=material.clone()
   m.uniforms.tissueType.value=i
   add(new T.Mesh(geo,m),key)
   const parts=head.children.filter(o=>o.userData.layer===i)
   register(group.children.at(-1),parts.map(o=>o.name),parts.map(o=>o.geometry),parts.map(o=>o.geometry))
  }
  for(const source of torso.children){
   const i=source.userData.layer,m=source.clone()
   m.material=m.material.clone()
   add(m,[0,8,9,10].includes(i)?'chest':[7,15,16,17].includes(i)?'core':'organs','',lod(m.geometry))
   m.name=source.name
   register(m,[m.name],[m.geometry],[ar.children.at(-1).geometry])
  }
 }
 function sync(x,alpha,light){
  const box=new T.Box3()
  const kneeView=menu.value==='8'
  const side=document.querySelector('#bodySide').value
  const picked=matches.value?entries[+matches.value]:null
  for(const [i,m] of group.children.entries()){
   const single=picked?.mesh===m
   if(m.geometry.drawRange.count!==Infinity||single){
    m.geometry.setDrawRange(single?picked.start:0,single?picked.count:Infinity)
    ar.children[i].geometry.setDrawRange(single?picked.offset:0,single?picked.small:Infinity)
   }
   const key=m.userData.key
   m.visible=(!picked||single)&&checks[key].checked&&(!side||!m.userData.side||m.userData.side===side)
   const u=m.material.uniforms,isBone=bone.split(' ').includes(key),isMuscle=muscle.split(' ').includes(key)
   if(!['chest','core','organs'].includes(key))u.ink.value.set(isBone?(x?'#b6e5ff':'#f3e6ce'):isMuscle?'#bf5445':'#ef91a6')
   if(binding[key])u.ink.value.set(key==='cartilage'?'#60ccdb':'#f3bf65')
   u.x.value=x;u.brightness.value=light;u.strength.value=alpha*(isMuscle?.56:1)
   m.material.depthWrite=!x
   m.renderOrder=binding[key]?4:isMuscle?3:isBone?2:1
   if(!m.visible)continue
   if(!m.geometry.boundingBox)m.geometry.computeBoundingBox()
   if(single){
    const g=m.geometry,v=new V()
    for(let j=picked.start;j<picked.start+picked.count;j++)box.expandByPoint(v.fromBufferAttribute(g.attributes.position,g.index.getX(j)))
   }else box.union(m.geometry.boundingBox)
  }
  if(kneeView){
   const cx=side==='l'?82:side==='r'?-82:0
   box.setFromCenterAndSize(new V(cx,-836,-25),new V(side?158:320,side?188:320,155))
  }
  if(!box.isEmpty()){
   const size=box.getSize(new V())
   group.scale.setScalar(220/Math.max(size.x,size.y,size.z))
   group.position.copy(box.getCenter(new V())).multiplyScalar(-group.scale.x)
  }
 }
 let handRig=null
 const anchor=new T.Group()
 anchor.matrixAutoUpdate=false
 function track(lm,point,root,r,cam,dt,net,offset,partial,handData){
  handRig?.hide()
  const picked=matches.value?entries[+matches.value]:null
  let rigVisible=false
  const points=root?lm.map(p=>p.visibility>.32?point(p):null):[]
  if(root){
   const z=points[11]&&points[12]?(points[11].z+points[12].z)/2:points.find(Boolean)?.z||0
   for(const p of points)if(p){
    p.x+=offset.x;p.y+=offset.y;p.z=(p.z-z)*.42
   }
  }
  const poses=new Map()
  anchor.userData.poses=poses
  group.children.forEach((base,i)=>{
   const m=ar.children[i]
   m.renderOrder=base.renderOrder
   const {key,side}=m.userData
   let valid=!!root
   if(partial==='hand')valid=valid&&['hand','handM','wrist'].includes(key)&&!!side
   if(partial&&['head','brain','face'].includes(key))valid=!!(points[7]&&points[8])
   if(partial==='local'&&!side&&!['head','brain','face'].includes(key))valid=false
   if(partial==='upper'&&key==='hip'||partial==='lower'&&key==='neck')valid=false
   const tracked=valid&&(partial==='hand'?(handData?.side===side&&(m.matrix.copy(root),m.matrixWorldNeedsUpdate=true,true)):articulate(m,root,points,{visible:true},dt))
   m.visible=!!tracked&&base.visible
   if(key==='hand'){
    const single=picked?.mesh===base
    if(partial==='hand'&&tracked){
     const selected=single?handBoneEnd(picked.name):null
     if(base.visible&&!handRig){handRig=createArticulatedHand(T,fingerBones);ar.add(handRig.group)}
     if(base.visible&&handRig&&(!single||selected!==null))rigVisible=handRig.update(handData,base.material,selected)
     // Retain eight carpal meshes; never draw the rigid duplicate long bones.
     if(single){m.geometry.setDrawRange(picked.offset,picked.small);m.visible=m.visible&&selected===null}
     else{const carpal=entries.filter(e=>e.mesh===base&&handBoneEnd(e.name)===null);m.geometry.setDrawRange(0,carpal.reduce((sum,e)=>sum+e.small,0))}
    }else if(partial!=='hand')m.geometry.setDrawRange(single?picked.offset:0,single?picked.small:Infinity)
   }
   if(tracked)poses.set(key+(side?'.'+side:''),m.matrix)
  })
  if(root){anchor.matrix.copy(root);anchor.matrixWorldNeedsUpdate=true}
  net.render(r,ar,cam,anchor,!!root)
  return rigVisible||group.children.some((_,i)=>ar.children[i].visible)
 }
 let ready
 return {scene,group,track,sync,reset(){document.querySelector('#bodySide').value='';menu.value='0';choose(views[0][1])},load:()=>ready??=load().catch(e=>{group.clear();ar.clear();ready=null;throw e})}
}
