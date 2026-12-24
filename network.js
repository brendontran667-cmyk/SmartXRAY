import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const systems=['Động mạch','Tĩnh mạch','Dây thần kinh']
const colors=['#ff4545','#429aff','#ffcf58']
async function load(area){
 const response=await fetch('./'+area+'-net.bin')
 if(!response.ok)throw Error(area)
 const raw=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const scene=new T.Scene(),pieces=[[],[],[]],names=[[],[],[]],counts=[0,0,0]
 let p=0
 function read(n){p+=n;return raw.slice(p-n,p)}
 while(p<raw.byteLength){
  const [i,l,n,count]=new Uint32Array(read(16))
  const name=new TextDecoder().decode(read(l))
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(Float32Array.from(new Int16Array(read(n*6)),v=>v/100),3))
  geometry.setIndex(new T.BufferAttribute(new Uint16Array(read(count*2)),1))
  geometry.computeVertexNormals()
  pieces[i].push(geometry)
  counts[i]+=count/3
  names[i].push({end:counts[i],name})
 }
 for(const [i,list] of pieces.entries()){
  const material=new T.ShaderMaterial({
   side:T.DoubleSide,transparent:true,forceSinglePass:true,
   uniforms:{color:{value:new T.Color(colors[i])},opacityLevel:{value:1},light:{value:1}},
   vertexShader:`varying vec3 N;
   void main(){N=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec3 N;uniform vec3 color;uniform float opacityLevel,light;
   void main(){
    vec3 n=normalize(N);if(n.z<0.)n=-n;
    float d=max(dot(n,normalize(vec3(-.4,.65,.7))),0.);
    float s=pow(max(dot(n,normalize(vec3(-.25,.35,1.))),0.),22.);
    gl_FragColor=vec4((color*(.26+.82*d)+vec3(.28*s))*light,opacityLevel);
    #include <colorspace_fragment>
   }`
  })
  const mesh=new T.Mesh(mergeGeometries(list),material)
  mesh.userData.full=mesh.geometry.index;mesh.userData.names=names[i];mesh.name=systems[i];scene.add(mesh)
 }
 scene.matrixAutoUpdate=false
 return scene
}
export function networks(body,update){
 const $=s=>document.querySelector(s),panel=$('#networks'),info=$('#netInfo')
 const cache={}
 const search=document.createElement('input')
 search.type='search';search.placeholder='Tìm tên tiếng Anh, ví dụ facial'
 search.setAttribute('aria-label','Lọc cấu trúc theo tên tiếng Anh')
 search.style.cssText='width:100%;height:36px;border:1px solid #314058;border-radius:8px;background:#091220;color:white;padding:8px;cursor:text'
 const list=document.createElement('select')
 list.setAttribute('aria-label','Chọn cấu trúc')
 panel.after(search,list)
 search.hidden=list.hidden=true
 let activeList=''
 function clearSearch(){search.value='';list.value='';activeList=''}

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
  clearSearch();search.hidden=list.hidden=true;solo.checked=false;keys.forEach(a=>a.checked=false);alpha.value=90
  version++;current=null;info.textContent=''
 }
 function sync(){
  const id=++version
  alpha.previousElementSibling.querySelector('output').value=alpha.value+'%'
  if(!keys.some(a=>a.checked)){clearSearch();search.hidden=list.hidden=true;solo.checked=false;current=null;info.textContent='';return}
  const area=body.active?'torso':'head'
  const configure=scene=>{
   current=scene
   search.hidden=list.hidden=false
   const query=search.value.trim().toLowerCase()
   const signature=area+keys.map(k=>+k.checked).join('')+query
   if(activeList!==signature){
    activeList=signature
    list.replaceChildren(new Option('Tất cả kết quả',''))
    scene.children.forEach((m,i)=>{
     if(keys[i].checked)m.userData.names.forEach(({name},j)=>{
      if(name.toLowerCase().includes(query))list.add(new Option(name.replace(/\.r$/,' (P)').replace(/\.l$/,' (T)'),i+'-'+j))
     })
    })
   }
   let count=0
   scene.children.forEach((m,i)=>{
    m.visible=keys[i].checked
    if(m.visible){
     const g=m.geometry
     if(!query&&!list.value){
      g.setIndex(m.userData.full);m.userData.lookup=m.userData.names
      count+=m.userData.names.length
     }else{
      const indices=[],lookup=[]
      let start=0
      m.userData.names.forEach(({name,end},j)=>{
       if(list.value?list.value===i+'-'+j:name.toLowerCase().includes(query)){
        for(let t=start*3;t<end*3;t++)indices.push(m.userData.full.array[t])
        lookup.push({name,end:indices.length/3})
       }
       start=end
      })
      m.visible=indices.length>0
      if(m.visible)g.setIndex(indices)
      m.userData.lookup=lookup;count+=lookup.length
     }
    }
    m.material.uniforms.opacityLevel.value=alpha.value/100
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
 function render(r,base,cam,anchor,visible=true){
  if(!current||!visible){r.render(base,cam);return}
  if(solo.checked)r.clear()
  else r.render(base,cam)
  anchor.updateWorldMatrix(true,false)
  current.matrix.copy(anchor.matrixWorld);current.matrixWorldNeedsUpdate=true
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
