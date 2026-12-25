import {similarity} from './motion.js'
// Manual registration works independently of pose and face inference.
export function scanner({T,canvas,scene,body,net,r,video,jointImage,jointFlow}){
 const $=s=>document.querySelector(s)
 const camera=new T.OrthographicCamera(-1,1,1,-1,-5000,5000)
 const ring=$('#ring'),points=new Map()
 const zoom=$('#scanZoom'),size=$('#scanSize'),angle=$('#scanAngle'),opacity=$('#scanOpacity')
 let active=false,x=.5,y=.5,lx=.5,ly=.5,queued=false
 const clamp=n=>Math.min(1,Math.max(0,n))
 const pin=$('#pinScan'),status=$('#state')
 const sampleCanvas=document.createElement("canvas")
 let generation=0,reference=null
 function release(message='Quét tự do · Căn thủ công'){
  generation++;reference=null;pin.checked=false
  if(active)status.textContent=message
 }
 function follow(id){
  if(!active||id!==generation)return
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h||!video.videoWidth)return release()
  const frame=jointImage(video,sampleCanvas),scale=Math.max(w/frame.w,h/frame.h)
  const W=frame.w*scale,H=frame.h*scale,sign=$('#scanFacing').value==='user'?-1:1
  const pixel=(u,v)=>({x:Math.round((.5+(u-.5)*w/W*sign)*frame.w),y:Math.round((.5+(v-.5)*h/H)*frame.h)})
  const project=p=>[.5+sign*(p.x-frame.w/2)*scale/w,.5+(p.y-frame.h/2)*scale/h]
  if(points.size)reference=null
  if(!reference||reference.w!==w||reference.h!==h){
   const focus=ring.hidden?pixel(.5,.5):pixel(lx,ly)
   const grid=[]
   for(const dx of [-14,0,14])for(const dy of [-14,0,14])grid.push({x:focus.x+dx,y:focus.y+dy})
   reference={frame,w,h,grid,focus,origin:pixel(x,y),lens:pixel(lx,ly),zoom:+zoom.value,angle:+angle.value}
   status.textContent='Đang tìm chi tiết để bám…'
  }else{
   const ref=reference
   const next=jointFlow(ref.frame,frame,ref.grid.map(p=>({x:p.x/frame.w,y:p.y/frame.h,z:0})))
   const fit=similarity(ref.grid,next.map(p=>p&&({x:p.x*frame.w,y:p.y*frame.h})))
   if(!fit)return release('Mất dấu · Đã dừng bám, hãy căn lại')
   const target=fit.map(ref.focus)
   if(target.x<8||target.x>frame.w-8||target.y<8||target.y>frame.h-8)return release('Vùng bám ra ngoài khung · Căn lại')
   const origin=project(fit.map(ref.origin)),lensPos=project(fit.map(ref.lens))
   const angleValue=ref.angle+sign*fit.turn*180/Math.PI
   const change=Math.hypot((origin[0]-x)*w,(origin[1]-y)*h)>.65||Math.abs(angleValue-angle.value)>.7||Math.abs(ref.zoom*fit.scale-zoom.value)>1
   if(change){
    ;[x,y]=origin;[lx,ly]=lensPos
    zoom.value=ref.zoom*fit.scale;angle.value=((angleValue+540)%360)-180
    draw()
   }
   if(Math.hypot(target.x-ref.focus.x,target.y-ref.focus.y)>5||Math.abs(fit.turn)>.09||Math.abs(fit.scale-1)>.07){
    const grid=ref.grid.map(p=>fit.map(p)).map(p=>({x:Math.round(p.x),y:Math.round(p.y)}))
    reference={frame,w,h,grid,focus:target,origin:fit.map(ref.origin),lens:fit.map(ref.lens),zoom:+zoom.value,angle:+angle.value}
   }
   if(!status.textContent.startsWith("Đang bám"))status.textContent='Đang bám vùng ảnh · Ước tính 2D'
  }
  const tick=()=>follow(id)
  if(video.requestVideoFrameCallback)video.requestVideoFrameCallback(tick)
  else requestAnimationFrame(tick)
 }
 pin.oninput=()=>{if(pin.checked){reference=null;follow(++generation)}else release()}
 for(const input of [zoom,angle])input.oninput=()=>{reference=null}
 function lens(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  const radius=Math.min(w,h)*size.value/200
  ring.hidden=!active||!$('#scanLens').checked
  Object.assign(ring.style,{left:lx*w+'px',top:ly*h+'px',width:2*radius+'px',height:2*radius+'px'})
  canvas.style.maskImage=ring.hidden?'none':`radial-gradient(circle at ${lx*w}px ${ly*h}px,black ${radius*.89}px,transparent ${radius}px)`
  canvas.style.opacity=opacity.value/100
 }
 function paint(){
  queued=false
  if(!active)return
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  const scale=Math.min(w,h)*.88*zoom.value/22000
  camera.left=-w*x/scale;camera.right=w*(1-x)/scale
  camera.top=h*y/scale;camera.bottom=-h*(1-y)/scale
  camera.rotation.z=T.MathUtils.degToRad(+angle.value)
  camera.updateProjectionMatrix()
  // The anatomical left is screen left in the selfie preview.
  const selfie=$('#scanFacing').value==='user'
  const base=body.active?body.scene:scene
  const originals=[]
  if(body.full)for(const mesh of body.group.children){
   if(!mesh.scanGeometry)continue
   originals.push([mesh,mesh.geometry])
   mesh.geometry=mesh.scanGeometry
  }
  if(selfie)base.scale.x*=-1
  lens()
  try{net.render(r,base,camera,body.active?body.group:scene)}
  finally{
   if(selfie)base.scale.x*=-1
   for(const [mesh,geometry] of originals)mesh.geometry=geometry
  }
 }
 function draw(){
  if(active&&!queued){queued=true;requestAnimationFrame(paint)}
 }
 function reset(){
  release()
  x=y=lx=ly=.5;zoom.value=100;angle.value=0;size.value=55;opacity.value=74
  draw()
 }
 function locate(e){
  const b=canvas.getBoundingClientRect()
  return {x:e.clientX-b.left,y:e.clientY-b.top,w:b.width,h:b.height}
 }
 function place(p){
  lx=clamp(p.x/p.w);ly=clamp(p.y/p.h);lens()
 }
 const distance=()=>{const [a,b]=points.values();return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}
 canvas.addEventListener('pointerdown',e=>{
  if(!active)return
  reference=null
  canvas.setPointerCapture(e.pointerId)
  const p=locate(e);points.set(e.pointerId,p)
  if($('#scanLens').checked&&points.size===1)place(p)
 })
 canvas.addEventListener('pointermove',e=>{
  const old=points.get(e.pointerId)
  if(!active||!old)return
  const p=locate(e),before=points.size===2?distance():0
  points.set(e.pointerId,p)
  if(before)zoom.value=+zoom.value*distance()/before
  else if($('#scanLens').checked)return place(p)
  else{x+=(p.x-old.x)/p.w;y+=(p.y-old.y)/p.h}
  draw()
 })
 for(const k of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(k,e=>points.delete(e.pointerId))
 canvas.addEventListener('wheel',e=>{
  if(!active)return
  e.preventDefault();reference=null;zoom.value*=Math.exp(-e.deltaY*.001);draw()
 },{passive:false})
 $('#scanReset').onclick=reset
 $('#scanLens').oninput=()=>{$('#lensControl').hidden=!$('#scanLens').checked;lens()}
 return {draw,start(){active=true;reset()},stop(){active=false;release();points.clear()}}
}
