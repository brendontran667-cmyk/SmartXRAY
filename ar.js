import bones from './bones.js'
export function setupAR({T,scene,canvas,r,mats,orbit,rotate,draw,setLive}){
 const $=s=>document.querySelector(s),video=$('video'),button=$('#camera'),state=$('#state'),ring=$('#ring'),mode=$('#mode'),fit=$('#fit'),tags=$('#tags')
 const V=T.Vector3,world=new T.Scene(),cam=new T.OrthographicCamera(0,1,1,0,-5000,5000)
 const head=new T.Group(),eye=new T.Group()
 head.add(eye);world.add(head)
 eye.position.set(0,9,-72)
 for(const m of scene.children)eye.add(m.clone())
 const hands=[0,1].map(()=>{
  const group=new T.Group();world.add(group)
  for(const [end,start,pos,indices,length] of bones){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   g.setAttribute('ao',new T.Float32BufferAttribute(Array(pos.length/3).fill(1),1))
   g.setIndex(indices);g.computeVertexNormals()
   const m=new T.Mesh(g,mats[0]);m.userData={end,start,length};m.renderOrder=5;group.add(m)
  }
  return group
 })
 fit.innerHTML='<h2>CĂN CHỈNH CAMERA</h2>'
 const controls={}
 for(const [key,title,min,max,initial] of [
 ['opacity','Độ đậm lớp phủ',10,100,78],['radius','Bán kính vùng soi',10,75,32],['edge','Mờ viền',0,60,15],
 ['size','Kích thước đầu',65,140,100],['width','Chiều rộng',65,140,100],['height','Chiều cao',65,140,100],['depth','Chiều sâu',65,140,100],
 ['dx','Trái / phải',-30,30,0],['dy','Lên / xuống',-30,30,0],['handSize','Độ dày xương tay',50,170,100]]){
 const label=document.createElement('label'),input=document.createElement('input')
 label.htmlFor=key;label.innerHTML=title+'<output></output>'
 Object.assign(input,{type:'range',min,max,defaultValue:String(initial),id:key})
 input.oninput=()=>label.lastChild.value=input.value+'%';input.oninput()
 fit.append(label,input);controls[key]=input
 }
 const val=k=>controls[k].value/100
 const reset=document.createElement('button');reset.textContent='Đặt lại căn chỉnh';fit.append(reset)
 reset.onclick=()=>{for(const i of Object.values(controls)){i.value=i.defaultValue;i.oninput()}drag=[.5,.5]}
 let detectors,session=0,active=false,drag=[.5,.5],last=-1,previous=0
 function move(e){
 if(!active||mode.value!=='drag')return
 const b=canvas.getBoundingClientRect()
 drag=[(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height]
 }
 canvas.addEventListener('pointerdown',e=>{if(active){canvas.setPointerCapture(e.pointerId);move(e)}})
 canvas.addEventListener('pointermove',e=>{if(e.buttons)move(e)})
 async function load(){
 const mp=await import('./vision_bundle.mjs')
 const files=await mp.FilesetResolver.forVisionTasks('./wasm')
 const options=name=>({baseOptions:{modelAssetPath:'./'+name+'.task'},runningMode:'VIDEO'})
 const face=await mp.FaceLandmarker.createFromOptions(files,{...options('face'),outputFacialTransformationMatrixes:true})
 try{return [face,await mp.HandLandmarker.createFromOptions(files,{...options('hand'),numHands:2})]}
 catch(e){face.close();throw e}
 }
 function stop(message=''){
 session++;active=false;setLive(false);orbit.enabled=true
 video.srcObject?.getTracks().forEach(track=>track.stop());video.srcObject=null
 video.hidden=ring.hidden=fit.hidden=$('#ar').hidden=true
 $('article').classList.remove('live');tags.replaceChildren()
 canvas.style.maskImage='';canvas.style.opacity=''
 button.textContent='Bật camera';state.hidden=!message;state.textContent=message
 $('#help').hidden=false;draw()
 }
 button.disabled=false
 button.onclick=async()=>{
 if(active)return stop()
 active=true;const id=++session
 state.hidden=false;state.textContent='Đang chờ quyền camera…';button.textContent='Hủy'
 try{
 if(!navigator.mediaDevices?.getUserMedia)throw Error('HTTPS')
 const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:960},height:{ideal:720}},audio:false})
 if(id!==session)return stream.getTracks().forEach(t=>t.stop())
 video.srcObject=stream
 stream.getVideoTracks()[0].onended=()=>{if(id===session)stop('Camera đã ngắt')}
 await video.play()
 if(id!==session)return
 state.textContent='Đang tải bộ theo dõi đầu và tay…'
 detectors??=load().catch(e=>{detectors=null;throw e})
 const [face,hand]=await detectors
 if(id!==session)return
 rotate(false);orbit.enabled=false;setLive(true)
 video.hidden=fit.hidden=$('#ar').hidden=false;$('#help').hidden=true
 $('article').classList.add('live');button.textContent='Tắt camera'
 head.visible=false;last=-1
 function frame(now){
 if(id!==session)return
 try{
 if(video.readyState>=2&&video.currentTime!==last&&now-previous>40){
 previous=now;last=video.currentTime
 const f=face.detectForVideo(video,now)
 const h=$('#hands').checked||mode.value==='finger'?hand.detectForVideo(video,now).landmarks:[]
 paint(f,h)
 }
 requestAnimationFrame(frame)
 }catch(e){console.error(e);stop('Lỗi theo dõi. Hãy bật lại camera.')}
 }
 requestAnimationFrame(frame)
 }catch(e){if(id!==session)return
 console.error(e)
 stop(e.name==='NotAllowedError'?'Hãy cho phép truy cập camera trong trình duyệt.':!video.srcObject?'Không mở được camera. Kiểm tra thiết bị và HTTPS.':'Không tải được bộ theo dõi. Hãy thử lại trên GitHub Pages.')
 }
 }
 window.addEventListener('pagehide',()=>stop())
 function paint(f,h){
 const w=canvas.clientWidth,H=canvas.clientHeight,vw=video.videoWidth,vh=video.videoHeight
 const scale=Math.max(w/vw,H/vh),W=vw*scale,B=vh*scale
 const point=p=>new V(w/2+(.5-p.x)*W,H/2+(.5-p.y)*B,-p.z*W)
 cam.right=w;cam.top=H;cam.updateProjectionMatrix()
 const lm=f.faceLandmarks[0],matrix=f.facialTransformationMatrixes[0]
 let center=[.5,.5]
 tags.replaceChildren()
 const notes=[]
 if(lm&&matrix){
 const a=point(lm[468]||lm[33]),b=point(lm[473]||lm[263]),mid=a.clone().lerp(b,.5)
 const unit=a.distanceTo(b)/63
 const jaw=point(lm[152]).sub(mid)
 const ratio=T.MathUtils.clamp(jaw.length()/(unit*101),.85,1.27)
 const mirror=new T.Matrix4().makeScale(-1,1,1)
 const rot=new T.Matrix4().fromArray(matrix.data).premultiply(mirror).multiply(mirror)
 const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(rot)).normalize()
 const smooth=head.visible ? .68 : 1
 head.quaternion.slerp(q,smooth)
 const offset=new V(0,-95*unit*ratio,8*unit).applyQuaternion(q)
 const correction=jaw.sub(offset).multiplyScalar(.38).clampLength(0,unit*12)
 head.position.lerp(new V(mid.x+correction.x+unit*150*val('dx'),mid.y+correction.y-unit*200*val('dy'),0),smooth)
 head.scale.lerp(new V(val('width'),val('height')*ratio,val('depth')).multiplyScalar(unit*val('size')),smooth)
 center=[head.position.x/w,1-head.position.y/H]
 eye.children.forEach((m,i)=>m.visible=scene.children[i].visible)
 head.updateMatrixWorld(true)
 for(const [layer,name,x,y,z] of [[0,'Xương trán',-32,28,80],[0,'Hàm dưới',10,-91,77],[1,'Não',16,68,28],[2,'Cơ thái dương',68,10,12]]){
 if(eye.children.some(m=>m.visible&&m.userData.layer===layer))notes.push([name,eye.localToWorld(new V(x,y,z))])
 }
 }
 head.visible=!!(lm&&matrix)
 hands.forEach((group,i)=>{
 group.visible=!!h[i]&&$('#hands').checked
 if(!group.visible)return
 const P=h[i].map(point),unit=P[0].distanceTo(P[9])/92
 for(const m of group.children){
 const {start,end,length}=m.userData
 const a=P[start].clone(),b=P[end]
 if(!start)a.lerp(b,.26).addScaledVector(b.clone().sub(P[9]),.36)
 const d=b.clone().sub(a)
 m.position.copy(a).lerp(b,.5);m.position.z+=350
 m.scale.set(unit*val('handSize'),d.length()*.97/length,unit*val('handSize'))
 m.quaternion.setFromUnitVectors(new V(0,1,0),d.normalize())
 }
 notes.push(['Xương bàn tay',P[9]],['Đốt ngón trỏ',P[7]])
 })
 const finger=mode.value==='finger'
 if(finger&&h.length){const p=point(h[0][8]);center=[p.x/w,1-p.y/H]}
 if(mode.value==='drag')center=drag
 const X=center[0]*w,Y=center[1]*H,R=Math.min(w,H)*val('radius')
 ring.hidden=mode.value==='full'
 Object.assign(ring.style,{left:X+'px',top:Y+'px',width:2*R+'px',height:2*R+'px'})
 canvas.style.maskImage=ring.hidden?'none':'radial-gradient(circle at '+X+'px '+Y+'px,black '+R*(1-val('edge'))+'px, transparent '+R+'px)'
 canvas.style.opacity=val('opacity')
 if($('#labels').checked)for(const [name,p] of notes){
 if(p.x<0||p.x>w||p.y<0||p.y>H||(!ring.hidden&&Math.hypot(p.x-X,H-p.y-Y)>R))continue
 const el=document.createElement('span');el.textContent=name;el.style.left=Math.min(w-112,p.x)+'px';el.style.top=(H-p.y)+'px';tags.append(el)
 }
 state.textContent=finger&&!h.length?'Đưa ngón trỏ vào khung hình':!lm&&!h.length?'Đưa mặt hoặc tay vào khung hình':(lm?'Đã nhận diện mặt':'Chưa thấy mặt')+' · '+h.length+' bàn tay'
 r.render(world,cam)
 }
}
