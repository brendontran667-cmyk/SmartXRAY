import {settings} from './trauma.js'
import {fold,indexName} from './lookup.js'
import {applyHandDeformation,sideFade} from './full.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const systems=['Động mạch','Tĩnh mạch','Thần kinh','Dây thần kinh','Mao mạch']
const colors=['#ff4545','#429aff','#ffcf58','#ffed94','#fe7194']
async function load(area){
 const response=await fetch('./'+area+'-net.bin')
 if(!response.ok)throw Error(area)
 const raw=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const scene=new T.Scene(),sets=new Map()
 let p=0
 function read(n){p+=n;return raw.slice(p-n,p)}
 while(p<raw.byteLength){
  let [i,l,n,count]=new Uint32Array(read(16))
  const rawName=new TextDecoder().decode(read(l))
  const [zone,name]=area==='full'?rawName.split('|'):['core',rawName]
  if(i===2&&!/branch|ramus|rami|cutaneous|digital|plexus|gangli/i.test(name))i=3
  const key=i+zone
  if(!sets.has(key))sets.set(key,{i,zone,list:[],names:[],count:0})
  const set=sets.get(key)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(Float32Array.from(new Int16Array(read(n*6)),v=>v/(area==='full'?25:100)),3))
  geometry.setIndex(new T.BufferAttribute(new Uint16Array(read(count*2)),1))
  geometry.computeVertexNormals()
  // Illustrative microvascular loops on sampled arterial surfaces, in atlas mm.
  if(i===0&&area==='full'&&zone!=='head'){
   const k='4'+zone
   if(!sets.has(k))sets.set(k,{i:4,zone,list:[],names:[],count:0})
   const cap=sets.get(k),verts=[],faces=[]
   const pos=geometry.attributes.position,normal=geometry.attributes.normal
   for(let j=0;j<n;j+=Math.max(60,Math.ceil(n/18))){
    const a=new T.Vector3().fromBufferAttribute(pos,j),out=new T.Vector3().fromBufferAttribute(normal,j)
    const x=out.clone().cross(new T.Vector3(0,1,0)).normalize()
    if(x.lengthSq()<.5)continue
    const y=out.clone().cross(x)
    for(let b=0;b<3;b++){
     let index=verts.length/3
     for(let q=0;q<=10;q++){
      const t=q*Math.PI/10
      const pt=a.clone().addScaledVector(out,(5+b)*Math.sin(t)).addScaledVector(x,1.6*Math.cos(t)+2*b-2)
      for(const d of [-.22,.22])verts.push(...pt.clone().addScaledVector(y,d).toArray())
      if(q)faces.push(index-2,index-1,index,index,index-1,index+1)
      index+=2
     }
    }
   }
   if(faces.length){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(faces);g.computeVertexNormals()
    cap.list.push(g);cap.count+=faces.length/3;cap.names.push({name,text:indexName(name),end:cap.count})
   }
  }
  set.list.push(geometry)
  set.count+=count/3
  set.names.push({end:set.count,name,text:indexName(name)})
 }
 for(const {i,zone,list,names} of sets.values()){
  if(!list.length)continue
  const material=new T.ShaderMaterial({
   side:T.DoubleSide,transparent:true,forceSinglePass:true,
   uniforms:{color:{value:new T.Color(colors[i])},opacityLevel:{value:1},sideFade:{value:1},light:{value:1}},
   vertexShader:`varying vec3 N;
   void main(){N=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec3 N;uniform vec3 color;uniform float opacityLevel,sideFade,light;
   void main(){
    vec3 n=normalize(N);if(n.z<0.)n=-n;
    float d=max(dot(n,normalize(vec3(-.4,.65,.7))),0.);
    float s=pow(max(dot(n,normalize(vec3(-.25,.35,1.))),0.),22.);
    gl_FragColor=vec4((color*(.26+.82*d)+vec3(.28*s))*light,opacityLevel*sideFade);
    #include <colorspace_fragment>
   }`
  })
  const mesh=new T.Mesh(mergeGeometries(list),material)
  mesh.userData.full=mesh.geometry.index;mesh.userData.names=names;mesh.userData.system=i;mesh.userData.zone=zone;mesh.matrixAutoUpdate=false;mesh.name=systems[i];scene.add(mesh)
 }
 scene.matrixAutoUpdate=false
 return scene
}
export function networks(body,update){
 const $=s=>document.querySelector(s),panel=$('#networks'),info=$('#netInfo')
 const cache={}
 const search=document.createElement('input')
 search.type='search';search.placeholder='Tìm Việt / Anh · đùi, cảnh, sciatic…'
 search.setAttribute('aria-label','Tìm mạch và thần kinh')
 search.style.cssText='width:100%;height:36px;border:1px solid #314058;border-radius:8px;background:#091220;color:white;padding:8px;cursor:text'
 const list=document.createElement('select')
 list.setAttribute('aria-label','Chọn cấu trúc')
 panel.after(search,list)
 search.hidden=list.hidden=true
 let activeList=''
 function clearSearch(){search.value='';list.value='';activeList=''}

 search.oninput=()=>{list.value=''}
 const keys=systems.map((name,i)=>{
  const row=document.createElement('div');row.className='part'
  row.innerHTML='<label><i style="--c:'+colors[i]+'"></i>'+name+'<input type="checkbox"></label><button>Xem riêng</button>'
  panel.append(row)
  row.querySelector('button').onclick=()=>{
   clearSearch();keys.forEach((a,j)=>a.checked=i===j)
   solo.checked=true;update()
  }
  return row.querySelector('input')
 })
 const solo=$('#netSolo'),alpha=$('#netAlpha')
 let current=null,version=0
 function reset(){
  $('#netRegion').value=''
  clearSearch();search.hidden=list.hidden=true;solo.checked=false;keys.forEach(a=>a.checked=false);alpha.value=90
  version++;current=null;info.textContent=''
 }
 function sync(){
  const id=++version
  alpha.previousElementSibling.querySelector('output').value=alpha.value+'%'
  if(!keys.some(a=>a.checked)){clearSearch();search.hidden=list.hidden=true;solo.checked=false;current=null;info.textContent='';return}
  const area=body.full?'full':body.active?'torso':'head'
  const configure=scene=>{
   current=scene
   search.hidden=list.hidden=false
   const words=fold(search.value.trim()).split(/\s+/)
   const side=body.full?$('#bodySide').value:''
   const region=body.full?$('#netRegion').value:''
   const signature=area+keys.map(k=>+k.checked).join('')+side+region+words.join(' ')
   const match=(m,item)=>keys[m.userData.system].checked&&words.every(w=>item.text.includes(w))&&
    (!side||!m.userData.zone.includes('.')||m.userData.zone.endsWith(side))&&
    (!region||region.split(' ').includes(m.userData.zone.split('.')[0]))
   const found=new Set()
   for(const m of scene.children)for(const item of m.userData.names)if(match(m,item))found.add(item.name)
   if(activeList!==signature){
    activeList=signature
    list.replaceChildren(new Option('Tất cả kết quả',''))
    for(const name of [...found].sort())list.add(new Option(name.replace(/\.r$/,' (P)').replace(/\.l$/,' (T)'),name))
   }
   const count=list.value?1:found.size
   scene.children.forEach(m=>{
    const u=m.userData,g=m.geometry
    const chosen=u.names.filter(item=>match(m,item)&&(!list.value||list.value===item.name))
    m.visible=u.enabled=chosen.length>0
    if(u.filter!==signature+'|'+list.value){
     u.filter=signature+'|'+list.value
     if(chosen.length===u.names.length){g.setIndex(u.full);u.lookup=u.names}
     else if(chosen.length){
      const indices=[],lookup=[],keep=new Set(chosen)
      let start=0
      for(const item of u.names){
       if(keep.has(item)){
        for(let t=start*3;t<item.end*3;t++)indices.push(u.full.array[t])
        lookup.push({name:item.name,end:indices.length/3})
       }
       start=item.end
      }
      g.setIndex(indices);u.lookup=lookup
     }
    }
    m.material.uniforms.opacityLevel.value=settings.opacity[u.system+2]*($('#xray').classList.contains('on')?+$('#alpha').value/100:1)
    m.material.depthWrite=false
    m.material.uniforms.light.value=$('#light').value/100
   })
   info.textContent=count+' cấu trúc · '+(solo.checked?'Đang ẩn các lớp nền':'Màu theo loại cấu trúc')
  }
  if(cache[area]?.isScene)return configure(cache[area])
  current=null;info.textContent='Đang tải chi tiết…'
  cache[area]??=load(area)
  cache[area].then(scene=>{
   cache[area]=scene
   if(id===version)update()
  }).catch(()=>{delete cache[area];if(id===version)info.textContent='Lỗi tải. Tắt rồi bật lại lớp để thử lại.'})
 }
 // keep draws over the previous pass instead of starting a new picture.
 function render(r,base,cam,anchor,visible=true,keep=false){
  if(keep){r.autoClear=false;r.clearDepth()}
  try{paint(r,base,cam,anchor,visible,keep)}finally{r.autoClear=true}
 }
 function paint(r,base,cam,anchor,visible,keep){
  if(!current||!visible){r.render(base,cam);return}
  if(solo.checked){if(!keep)r.clear()}
  else r.render(base,cam)
  anchor.updateWorldMatrix(true,false)
  const poses=anchor.userData.poses
  if(poses)current.matrix.identity()
  else current.matrix.copy(anchor.matrixWorld)
  current.matrixWorldNeedsUpdate=true
  for(const m of current.children){
   const pose=poses?.get(m.userData.zone)
   m.visible=m.userData.enabled&&(!poses||!!pose)
   if(pose)m.matrix.copy(pose)
   else m.matrix.identity()
   m.matrixWorldNeedsUpdate=true
   const skin=anchor.userData.handWarp,limb=anchor.userData.limbWarps?.get(m.userData.zone)
   if(m.userData.zone.startsWith('hand.')&&anchor.userData.handWarpRequired&&!skin)m.visible=false
   const activeSkin=m.visible?(limb||(m.userData.zone==='hand.'+skin?.side?skin:null)):null
   if(limb&&m.visible){m.matrix.copy(anchor.matrix);m.matrixWorldNeedsUpdate=true}
   applyHandDeformation(T,m,activeSkin)
   m.material.uniforms.sideFade.value=sideFade(anchor.userData.sideFade,...m.userData.zone.split('.'))
   if(m.userData.zone==='core'&&anchor.userData.torsoWarp)anchor.userData.torsoWarp.attach(m)
   if(m.userData.torsoWarpActive)m.userData.torsoWarpActive.value=anchor.userData.torsoWarp?1:0
  }
  r.autoClear=false
  if(solo.checked||$('#xray').classList.contains('on'))r.clearDepth()
  r.render(current,cam)
  r.autoClear=true
 }
 function pick(ray,base){
  if(!current)return base
  const hit=ray.intersectObjects(current.children.filter(m=>m.visible))[0]
  if(!solo.checked&&base&&(!hit||(!$('#xray').classList.contains('on')&&base.distance<hit.distance)))return base
  if(hit){
   const m=hit.object
   return {object:{name:m.name+' · '+m.userData.lookup.find(a=>hit.faceIndex<a.end).name}}
  }
 }
 return {sync,render,reset,pick,get solo(){return !!current&&solo.checked}}
}
