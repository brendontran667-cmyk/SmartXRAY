import {wholeBody} from './full.js'
import {label,presets} from './anatomy.js'
import {earCentre,chinPoint,trunkGlide,torsoFit,fitMatrix,torsoWarp,partialFit,acrossTrunk} from './torso.js'
import {bodySizing,upright} from './sizing.js'
import {inFrame} from './stabilizer.js'
import * as T from 'three'
const parts=['Lồng ngực','Tim và mạch lớn','Phổi và khí quản','Gan và túi mật','Dạ dày','Tụy','Lá lách','Cơ hoành','Đai vai','Cột sống và đĩa đệm','Sụn sườn','Mạch thận','Tá tràng và hỗng tràng','Đại tràng và ruột thừa','Thận và niệu quản','Cơ gian sườn','Cơ ngực','Cơ thẳng bụng','Ống mật và ống tụy']
const colors=['#e4d8bb','#be434b','#e68887','#9b4445','#f19a87','#fac375','#994564','#bc6662','#ead8b5','#e7d7bd','#9bcaca','#df4550','#ec9a83','#c57467','#a84447','#b44f48','#bf5046','#c95850','#96b550']
export function bodyViewer(material,update,head){
 const scene=new T.Scene(),group=new T.Group(),controls=document.querySelector('#organs')
 scene.add(group)
 let ready,active=false,full=false
 const warp=torsoWarp()
 const whole=wholeBody(head,group,material,update,warp)
 const system=document.querySelector('#system'),focus=document.querySelector('#structure')
 presets.forEach(([title],i)=>system.add(new Option(title,i)))
 const sections=[]
 function select(ids){
  inputs.forEach((a,j)=>a.checked=ids.includes(j))
  focus.value=''
  system.value=String(presets.findIndex(([,list])=>list.length===ids.length&&list.every(k=>ids.includes(k))))
 }
 system.oninput=()=>select(presets[Number(system.value)][1])
 focus.oninput=()=>{
  const id=focus.value
  if(!id)return select(presets[0][1])
  select([group.children[Number(id)].userData.layer])
  focus.value=id
 }
 const inputs=parts.map((name,i)=>{
  const row=document.createElement('div')
  row.className='part'
  row.innerHTML='<label><i style="--c:'+colors[i]+'"></i>'+name+'<input type="checkbox" checked></label><button title="Xem riêng '+name+'">Xem riêng</button>'
  const section=document.createElement('optgroup')
  section.label=name
  sections.push(section)
  focus.append(section)
  controls.append(row)
  row.querySelector('input').oninput=()=>{focus.value='';system.value='-1'}
  row.querySelector('button').onclick=()=>{select([i]);update()}
  return row.querySelector('input')
 })
 document.querySelector('#all').onclick=()=>{select(inputs.map((_,i)=>i));update()}
 async function load(){
  const response=await fetch('./trauma-body.bin?v=4')
  if(!response.ok)throw Error('body.bin')
  const raw=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  let p=0
  const read=n=>{p+=n;return raw.slice(p-n,p)}
  while(p<raw.byteLength){
   const [i,l,n,f]=new Uint32Array(read(16)),name=new TextDecoder().decode(read(l))
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.BufferAttribute(Float32Array.from(new Int16Array(read(n*6)),a=>a/50),3))
   g.setIndex(new T.BufferAttribute(new Uint16Array(read(f*2)),1))
   g.setAttribute('ao',new T.BufferAttribute(new Uint8Array(read(n)),1,true))
   g.computeVertexNormals()
   const m=material.clone()
   m.uniforms.tissueType.value=[0,8,9,10].includes(i)?0:[7,15,16,17].includes(i)?2:1
   m.side=T.FrontSide
   m.uniforms.ink.value.set(/renal vein|vena cava|pulmonary artery|Pulmonary trunk/.test(name)?'#547cb8':/Intervertebral/.test(name)?'#91b4bf':/Suprarenal/.test(name)?'#f8bc63':/Ureter|Renal pelvis|Pancreatic duct/.test(name)?'#efd7ab':name==='Gallbladder'?'#719c75':/bronchus|Trachea/.test(name)?'#dec1a7':colors[i])
   const mesh=new T.Mesh(g,m)
   mesh.renderOrder=[9,2,5,6,4,1,3,7,9,0,9,3,5,6,2,10,11,11,7][i]
   mesh.userData.source=name;mesh.userData.layer=i;mesh.userData.side=name.match(/\.([lr])$/)?.[1]||'';mesh.name=label(name)
   sections[i].append(new Option(mesh.name,String(group.children.length)))
   group.add(mesh)
  }
 }
 function sync(x,alpha,light){
  if(full)return whole.sync(x,alpha,light)
  const chosen=focus.value?group.children[Number(focus.value)]:null
  const count=inputs.filter(a=>a.checked).length
  const box=new T.Box3()
  for(const m of group.children){
   const i=m.userData.layer,u=m.material.uniforms
   m.visible=inputs[i].checked&&(!chosen||chosen===m)
   if(!m.visible&&!document.querySelector("#networks input:checked"))continue
   u.x.value=x;u.brightness.value=light
   const outer=[0,8,10,15,16,17].includes(i)
   u.strength.value=alpha*(count>1&&outer?.44:1)
   m.material.depthWrite=!x||!outer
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
 const fit=torsoFit(),sizing=bodySizing(),glide=trunkGlide(),trunk={age:0}
 let good=null,goodAge=0
 function track(result,cam,point,r,dt,net){
  let lm=result?.landmarks?.[0]
  const ids=[11,12,23,24]
  // Legs may well be higher than the shoulders, so their views accept any position.
  if(lm&&!/đùi|gối|chân|chi dưới/i.test(window.smartXrayRegionLabel||'')){
   goodAge+=dt
   if(upright(lm,point)){good=lm;goodAge=0}
   else lm=goodAge<700?good:null
  }
  const complete=lm&&ids.every(i=>lm[i].visibility>.62&&inFrame(lm[i]))
  sizing.update(lm,point,result?.outline,dt,result?.closeness)
  warp.neckGirth=sizing.girth.neck;warp.shoulder=sizing.shoulder
  warp.chin=chinPoint(lm,point,sizing.unit)
  lm=sizing.settle(lm,point,dt)
  trunk.age+=dt
  const solution=!result?.localRegion&&complete&&fitMatrix(ids.map(i=>point(lm[i])),fit.values(),sizing.unit)||partialFit(lm,point,fit.values(),full,window.smartXrayRegionLabel||'',!!result?.localRegion,pose.userData.pair,sizing.unit,trunk)
  pose.userData.pair=solution?.pair
  // Views hung from a single joint have no trunk to smooth.
  // A fit to all four corners holds the middle of the trunk in place.
  if(solution&&solution.partial!=='local')glide.apply(solution.matrix,solution.pivot??-148,dt,solution.mode??'corners')
  else glide.reset()
  if(solution){
   trunk.lost=0
   if(solution.partial!=='local')trunk.across=acrossTrunk(solution.matrix)
  }else if((trunk.lost=(trunk.lost||0)+dt)>1000)trunk.across=null
  warp.update(solution?.shape,dt,solution?.matrix,solution&&earCentre(lm,point))
  pose.visible=!!solution
  fit.measure(solution?.span||0,solution?.length||0)
  if(solution){
   const {matrix,span}=solution
   // Points are already filtered. Keep torso and limb anchors on the same frame.
   pose.matrix.copy(matrix)
   pose.matrixWorldNeedsUpdate=true
   if(!solution.partial&&document.querySelector('#guides').checked){
    const canvas=document.querySelector('#expression'),ctx=canvas.getContext('2d')
    const pts=ids.map(i=>point(lm[i]))
    ctx.strokeStyle='#8deaff';ctx.lineWidth=1.5;ctx.fillStyle='#8deaff'
    ctx.beginPath()
    for(const i of [0,1,3,2,0])ctx.lineTo(pts[i].x,canvas.height-pts[i].y)
    ctx.stroke()
    for(const p of pts){ctx.beginPath();ctx.arc(p.x,canvas.height-p.y,4,0,Math.PI*2);ctx.fill()}
   }
   if(!full&&!pose.children.length)for(const m of group.children){const copy=m.clone();warp.attach(copy);pose.add(copy)}
   pose.children.forEach((m,i)=>m.visible=group.children[i].visible)
  }
  pose.userData.found=pose.visible
  pose.userData.torsoWarp=pose.visible?warp:null
  if(full){return whole.track(lm,point,pose.visible?pose.matrix:null,r,cam,dt,net,solution?.offset,solution?.partial,null,result?.details,null,sizing)}
  net.render(r,ar,cam,pose,pose.visible)
  return pose.visible
 }
 function trackHand(hand,side,point,r,cam,dt,net,{fade=1,held=false,elbow=null,memory={},pass}={}){
  if(!hand||hand.length!==21||!hand.every(p=>[p.x,p.y,p.z].every(Number.isFinite))){whole.track([],point,null,r,cam,dt,net,{x:0,y:0},false,null,null,pass);return false}
  const right=side==='r',offset=right?1:0
  const lm=Array.from({length:33},()=>({x:0,y:0,z:0,visibility:0}))
  lm[15+offset]={...hand[0],visibility:1}
  lm[19+offset]={...hand[5],visibility:1}
  const wrist=point(hand[0]),index=point(hand[5]),pinky=point(hand[17])
  for(const p of [index,pinky])p.z=(p.z-wrist.z)*.42
  wrist.z=0
  const across=pinky.clone().sub(index),along=index.clone().sub(wrist),alongLength=along.length()
  if(across.length()<2||alongLength<2){whole.track(lm,point,null,r,cam,dt,net,{x:0,y:0},false,null,null,pass);return false}
  const sy=along.normalize(),sx=across.addScaledVector(sy,-across.dot(sy))
  if(sx.length()<2){whole.track([],point,null,r,cam,dt,net,{x:0,y:0},'hand',null,null,pass);return false}
  sx.normalize();const sz=new T.Vector3().crossVectors(sx,sy).normalize()
  const sign=right?-1:1,a=new T.Vector3(263*sign,-411,17),b=new T.Vector3(305*sign,-544,80)
  // The little finger of the hanging arm lies nearer to the body than the index finger.
  const ly=b.clone().sub(a).normalize(),lx=new T.Vector3(-sign,0,0)
  lx.addScaledVector(ly,-lx.dot(ly)).normalize()
  const lz=new T.Vector3().crossVectors(lx,ly).normalize()
  const scale=.55*point(hand[9]).setZ(0).distanceTo(wrist)/94+.45*index.distanceTo(pinky)/68
  const src=new T.Matrix4().makeBasis(lx,ly,lz),dst=new T.Matrix4().makeBasis(sx.clone().multiplyScalar(scale),sy.clone().multiplyScalar(scale),sz.clone().multiplyScalar(scale))
  const root=dst.multiply(src.invert())
  const translated=new T.Vector3().copy(a).applyMatrix4(root)
  root.elements[12]+=wrist.x-translated.x;root.elements[13]+=wrist.y-translated.y;root.elements[14]+=-translated.z
  const points=hand.map(point),depth=points[0].z
  for(const p of points){p.z=(p.z-depth)*.42;p.fade=fade;p.held=held}
  return whole.track(lm,point,root,r,cam,dt,net,{x:0,y:0},'hand',{points,side,elbow:elbow&&point(elbow),memory},null,pass)
 }
 // Each hand is a separate pass over the shared meshes, so both may even be the same side.
 function trackHands(list,point,r,cam,dt,net){
  const count=Math.max(1,list.length),drawn=[]
  let seen=false
  for(let i=0;i<count;i++){
   const {hand,side,fade,held,elbow,memory}=list[i]||{}
   seen=trackHand(hand,side,point,r,cam,dt,net,{fade,held,elbow,memory,pass:{keep:i>0,last:i===count-1,drawn}})||seen
  }
  return seen
 }
 return {
  get scene(){return full?whole.scene:scene},get group(){return full?whole.group:group},
  sync,track,trackHands,reset:()=>full?whole.reset():select(presets[0][1]),
  get active(){return active},set active(v){active=v},
  get full(){return full},set full(v){full=v},
  async load(includeFull){
   await (ready??=load().catch(e=>{group.clear();sections.forEach(s=>s.replaceChildren());ready=null;throw e}))
   if(includeFull)await whole.load()
  }
 }
}
