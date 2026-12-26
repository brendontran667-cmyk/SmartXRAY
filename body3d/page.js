// Trial page: InstantHMR on the live camera, with its timings. The app itself does not use it.
import * as THREE from 'three'
import {fromDetector,overlap} from './geometry.js'

const $=id=>document.getElementById(id)
const video=$('video'),picture=$('picture'),paint=picture.getContext('2d')
const LINES=[[0,69],[69,5],[69,6],[5,6],[5,7],[7,62],[6,8],[8,41],[5,9],[6,10],[9,10],[9,11],[11,13],[10,12],[12,14],
 [13,17],[13,15],[13,16],[15,17],[16,17],[14,20],[14,18],[14,19],[18,20],[19,20],
 ...[[62,42],[41,21]].flatMap(([wrist,first])=>[0,4,8,12,16].flatMap(k=>[[wrist,first+k+3],[first+k+3,first+k+2],[first+k+2,first+k+1],[first+k+1,first+k]]))]

const renderer=new THREE.WebGLRenderer({canvas:$('overlay'),alpha:true,antialias:true})
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(50,1,.05,50)
scene.add(new THREE.HemisphereLight(0xffffff,0x335577,2.2))
const lamp=new THREE.DirectionalLight(0xffffff,2);lamp.position.set(1,1.5,2);scene.add(lamp)
const skin=new THREE.BufferGeometry(),bones=new THREE.BufferGeometry()
skin.setAttribute('position',new THREE.BufferAttribute(new Float32Array(18439*3),3))
bones.setAttribute('position',new THREE.BufferAttribute(new Float32Array(LINES.length*6),3))
// Depth first, so the far side of the body does not show through the near one.
const hidden=new THREE.Mesh(skin,new THREE.MeshBasicMaterial({colorWrite:false}))
const surface=new THREE.Mesh(skin,new THREE.MeshStandardMaterial({color:0x5fb4ff,roughness:.6,transparent:true,opacity:.6,depthFunc:THREE.LessEqualDepth}))
const lines=new THREE.LineSegments(bones,new THREE.LineBasicMaterial({color:0x7dff9a,depthTest:false,transparent:true}))
hidden.renderOrder=0;surface.renderOrder=1;lines.renderOrder=2
// Bounds would have to be recomputed on every frame.
for(const o of [hidden,surface,lines]){o.frustumCulled=false;scene.add(o)}

let ai,builder,built=false,fresh=false,joints,running=false,busy=false,looking=false,setup=null,person=null,seen=false,lastLook=0,tracked=null,times=[],failure=''

const say=text=>{$('status').textContent=text}
const median=a=>a.length?a.slice().sort((p,q)=>p-q)[a.length>>1]:0

function draw(data){
 const {image,vertices,joints:points,focal}=data,w=image.width,h=image.height
 if(picture.width!==w||picture.height!==h){picture.width=w;picture.height=h;$('stage').style.aspectRatio=w+'/'+h}
 paint.drawImage(image,0,0)
 renderer.domElement.hidden=!vertices
 if(vertices){
  const p=skin.attributes.position,b=bones.attributes.position
  for(let i=0;i<vertices.length;i+=3){p.array[i]=vertices[i];p.array[i+1]=-vertices[i+1];p.array[i+2]=-vertices[i+2]}
  p.needsUpdate=true
  LINES.flat().forEach((j,i)=>{b.array[3*i]=points[3*j];b.array[3*i+1]=-points[3*j+1];b.array[3*i+2]=-points[3*j+2]})
  b.needsUpdate=true
  const view=$('view').value
  hidden.visible=surface.visible=view!=='bones';lines.visible=view!=='skin'
  if(surface.visible)skin.computeVertexNormals()
  camera.fov=2*Math.atan(h/2/focal)*180/Math.PI;camera.aspect=w/h;camera.updateProjectionMatrix()
  const width=$('stage').clientWidth*Math.min(2,devicePixelRatio)
  if(renderer.domElement.width!==Math.round(width))renderer.setSize(Math.round(width),Math.round(width*h/w),false)
  renderer.render(scene,camera)
 }
 image.close()
}

function report(){
 const span=times.length>1?(times.at(-1).at-times[0].at)/1000:0
 return {
  version:2,model:setup?.model,backend:setup?.backend,card:setup?.card,note:setup?.why||undefined,
  picture:picture.width+'x'+picture.height,frames:times.length,fps:span?+((times.length-1)/span).toFixed(1):0,
  ai_ms:Math.round(median(times.map(t=>t.ai))),mesh_ms:Math.round(median(times.map(t=>t.mesh))),
  delay_ms:Math.round(median(times.map(t=>t.delay))),browser:navigator.userAgent}
}

function show(){
 const r=report()
 $('fps').textContent=r.frames>5?r.fps:'…';$('ai').textContent=r.ai_ms+' ms';$('delay').textContent=r.delay_ms+' ms'
 $('verdict').textContent=r.frames<30?'Đang đo…':r.fps>=24?'Đủ mượt để đưa vào app.':r.fps>=12?'Chạy được nhưng còn khựng.':'Quá chậm cho máy này.'
}

async function look(){
 // The app's own joint detector finds the person and notices when nobody is there.
 looking=true;lastLook=performance.now()
 const image=await createImageBitmap(video)
 joints.postMessage({image},[image])
}

// Called for every new camera picture and again whenever the AI is free, so it never waits for the next picture.
async function step(){
 const now=performance.now()
 if(!running||busy||!fresh||video.readyState<2||video.paused)return
 busy=true;fresh=false
 if(!looking&&now-lastLook>(seen?700:150))look().catch(()=>{looking=false})
 const image=await createImageBitmap(video).catch(()=>null)
 if(!image||!running){busy=false;return image?.close()}
 if(!seen){draw({image});busy=false;return}
 // A box that has drifted off the detected person is replaced.
 const correct=person&&(!tracked||overlap(person,tracked)<.35)?person:null
 person=null
 ai.postMessage({image,time:now/1000,person:correct,sent:now},[image])
}

let watching=0
function watch(id=++watching){
 const next=()=>{if(!running||id!==watching)return;fresh=true;step();wait()}
 const wait=()=>video.requestVideoFrameCallback?video.requestVideoFrameCallback(next):requestAnimationFrame(next)
 wait()
}

function answer({data}){
 if(data.free){busy=false;tracked=data.box;return step()}
 if(data.built){built=true;return begin()}
 if(data.progress){
  const {name,done,total}=data.progress
  return say(`Đang tải AI (${name}): ${(done/1e6).toFixed(0)}${total?' / '+(total/1e6).toFixed(0):''} MB. Lần sau không phải tải lại.`)
 }
 if(data.preparing)return say('Đang chuẩn bị AI trên '+(data.preparing==='webgpu'?'card đồ họa…':'CPU…'))
 if(data.ready){setup=data.ready;return begin()}
 if(data.error){busy=false;failure=data.error;return say('Lỗi: '+data.error)}
 if(!data.vertices)busy=false
 if(!running)return data.image?.close()
 draw(data)
 if(!data.vertices)return
 const at=performance.now()
 times.push({at,ai:data.ms.ai,mesh:data.ms.mesh,delay:at-data.sent});if(times.length>150)times.shift()
 show()
}

function found({data}){
 if(data.ready||data.error&&!looking)return
 looking=false
 if(data.error)return
 person=fromDetector(data.points,video.videoWidth,video.videoHeight)
 if(!person&&seen){ai.postMessage({forget:true});tracked=null}
 seen=!!person
 if(running&&setup)$('nobody').hidden=seen
}

function begin(){
 if(!setup||!built)return
 $('device').textContent=(setup.backend==='webgpu'?'Card đồ họa':'CPU')+', bản '+(setup.model==='medium'?'chính xác':'nhẹ')
 say(setup.backend==='cpu'&&setup.why?'Đang dùng CPU vì '+setup.why+'.':'Lùi lại để camera thấy phần cơ thể bạn muốn thử.')
 times=[];tracked=null;seen=false;running=true;busy=false
 document.body.classList.add('running');watch()
}

async function start(source){
 stop();$('camera').disabled=$('file').disabled=true;failure=''
 try{
  if(source){video.srcObject=null;video.src=URL.createObjectURL(source);video.loop=true;$('stage').classList.remove('mirror')}
  else{
   say('Đang mở camera…')
   video.srcObject=await navigator.mediaDevices.getUserMedia({video:{facingMode:$('side').value,width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30}},audio:false})
   $('stage').classList.toggle('mirror',$('side').value==='user')
  }
  await video.play()
  joints??=Object.assign(new Worker('../movenet/worker.js'),{onmessage:found})
  if(!joints.started){joints.started=true;joints.postMessage({kind:'start'})}
  looking=false
  const choice={model:$('model').value,device:$('unit').value},key=JSON.stringify(choice)
  if(ai&&ai.key===key&&setup&&built)return begin()
  ai?.terminate();builder?.terminate();setup=null;built=false
  ai=Object.assign(new Worker('worker.js?v=2'),{key,onmessage:answer,onerror:e=>say('Lỗi: '+(e.message||'không mở được AI'))})
  builder=Object.assign(new Worker('mesh.js?v=2'),{onmessage:answer,onerror:ai.onerror})
  const {port1,port2}=new MessageChannel()
  builder.postMessage({poses:port1},[port1])
  say('Đang chuẩn bị AI…');ai.postMessage({start:choice,meshes:port2},[port2])
 }catch(e){say(e.name==='NotAllowedError'?'Bạn cần cho phép trang dùng camera.':'Lỗi: '+(e.message||e))}
 finally{$('camera').disabled=$('file').disabled=false}
}

function stop(){
 running=false;document.body.classList.remove('running')
 video.pause();video.srcObject?.getTracks().forEach(t=>t.stop())
 $('nobody').hidden=true
}

$('camera').onclick=()=>start()
$('file').onclick=()=>$('chosen').click()
$('chosen').onchange=e=>{if(e.target.files[0])start(e.target.files[0]);e.target.value=''}
$('stop').onclick=()=>{stop();say('Đã dừng. Số đo vẫn còn, bạn có thể sao chép.')}
for(const id of ['model','unit','side'])$(id).onchange=()=>{if(running)start()}
$('copy').onclick=async()=>{
 const text=JSON.stringify({...report(),error:failure||undefined},null,1)
 try{await navigator.clipboard.writeText(text);$('copy').textContent='Đã sao chép'}
 catch{$('result').hidden=false;$('result').textContent=text}
 setTimeout(()=>{$('copy').textContent='Sao chép kết quả'},2000)
}
fetch('faces.bin').then(r=>r.arrayBuffer()).then(b=>{
 // Turning y and z over keeps the triangles' winding.
 skin.setIndex(new THREE.BufferAttribute(new Uint16Array(b),1));$('camera').disabled=$('file').disabled=false
}).catch(()=>say('Không tải được lưới cơ thể. Hãy tải lại trang.'))
