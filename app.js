import {networks} from './network.js'
import {bodyViewer} from './body.js'
import {setupAR} from './ar.js'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'

async function start(){
 const $=s=>document.querySelector(s),canvas=$('#model'),tip=$('#tip')
 const mobile=matchMedia('(max-width:720px)').matches||/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 const r=new T.WebGLRenderer({canvas,alpha:true,antialias:!mobile,powerPreference:mobile?'low-power':'high-performance'})
 r.setPixelRatio(Math.min(devicePixelRatio,mobile?1.25:2))
 const scene=new T.Scene(), cam=new T.PerspectiveCamera(32,1,1,2000)
 cam.position.set(228,26,523)
 const orbit=new OrbitControls(cam,canvas)
 orbit.enablePan=false;orbit.minDistance=160;orbit.maxDistance=950;orbit.autoRotateSpeed=1.2
 const layers=[...document.querySelectorAll('#headLayers input,#labels')]
 const mats=['#a4dcff','#f68da8','#ff785d'].map(col=>new T.ShaderMaterial({
 transparent:true,uniforms:{tissueType:{value:col==="#a4dcff"?0:col==="#ff785d"?2:1},ink:{value:new T.Color(col)},strength:{value:1},brightness:{value:1},x:{value:true}},
 vertexShader:`attribute float ao;varying float shade;varying vec3 N,V,P;
 void main(){P=position;shade=ao;vec4 p=modelViewMatrix*vec4(position,1.);N=normalMatrix*normal;V=-p.xyz;gl_Position=projectionMatrix*p;}`,
 fragmentShader:`varying float shade;varying vec3 N,V,P;uniform float tissueType;uniform vec3 ink;uniform float strength,brightness;uniform bool x;
 void main(){
 vec3 n=normalize(N),v=normalize(V);
 float rim=pow(1.-clamp(dot(n,v),0.,1.),2.);
 float key=max(0.,dot(n,normalize(vec3(-.45,.7,.65))));
 float side=max(0.,dot(n,normalize(vec3(.85,.3,-.35))));
 vec3 color=ink*(.13+.92*key+.36*side)+vec3(.11*pow(key,12.));
 if(!x)color=(color+.13*ink)*(.09+.91*pow(shade,1.12));
 if(x)color+=rim*(ink+.37);
 gl_FragColor=vec4(color*brightness,x?min(1.,strength*(.48+.38*key+1.3*rim)):1.);
 #include <colorspace_fragment>
 }`
 }))
 mats[1].fragmentShader=mats[1].fragmentShader.replace('gl_FragColor=vec4(color*brightness,x?min(1.,strength*(.48+.38*key+1.3*rim)):1.);',`
 float openness=smoothstep(.025,.94,shade);
 vec3 tissue=mix(vec3(.14,.019,.028),ink, .22+.78*openness);
 float soft=clamp(.36+.64*dot(n,normalize(vec3(-.6,.8,.55))),0.,1.);
 float spec=pow(max(0.,dot(n,normalize(v+normalize(vec3(-.45,.7,.65))))),24.);
 color=tissue*(.16+.88*soft+.28*side)*(.28+.79*openness)+vec3(.15,.11,.10)*spec*shade;
 color+=vec3(.6,.24,.24)*rim*(.15+.32*openness);
 if(x)color+=rim*vec3(.46,.23,.55);
 gl_FragColor=vec4(color*brightness,x?clamp(strength*(.22+.42*openness+rim),0.,1.):1.);`)
 // Local-space texture stays attached to the anatomy during rotation.
 for(const material of mats){
  material.fragmentShader=material.fragmentShader.replace('#include <colorspace_fragment>',`
  if(x){
   float density=smoothstep(.08,.93,shade);
   vec3 edgeTint=mix(ink,vec3(.82,.95,1.),.36);
   float edge=pow(1.-clamp(dot(n,v),0.,1.),3.);
   gl_FragColor.rgb=gl_FragColor.rgb*(.58+.42*density)+brightness*edgeTint*edge*.32;
   gl_FragColor.a*=.74+.26*max(edge,density);
  }else{
   vec3 light=normalize(vec3(-.48,.72,.65));
   float gloss=pow(max(dot(n,normalize(light+v)),0.),tissueType>0.?58.:24.);
   float band=sin(dot(P,vec3(.32,.63,.17))+2.*sin(.41*P.x+.22*P.z));
   float vein=sin(1.87*P.x+1.45*P.z+band*1.6+.65*sin(P.y));
   float grain=sin(P.y*4.6+P.x*2.3)*sin(P.z*3.8-P.y*1.6);
   float detailWeight=1.-smoothstep(.48,2.4,length(fwidth(P)));
   float textureGain=tissueType==2.? .12*vein : .033*vein+.028*grain;
   vec3 fill=vec3(.10,.15,.21)*side+vec3(.19,.105,.082)*rim;
   vec3 sheen=vec3(1.,.94,.87)*gloss*(tissueType>0.?.32:.075);
   // Filter fine fibres when they become narrower than a pixel.
   float strand=P.x*2.85+.45*sin(P.y*.23)+.8*sin(P.z*.19)+.22*band;
   float fibres=sin(strand)*.68+.32*sin(strand*2.07);
   float softRim=pow(1.-clamp(dot(n,v),0.,1.),2.5);
   float warm=clamp(dot(n,normalize(vec3(.55,-.45,.4))),0.,1.);
   if(tissueType==2.){
    textureGain=.14*fibres+.055*grain;
    fill+=vec3(.22,.045,.021)*softRim*(.4+warm);
   }else if(tissueType==3.){
    textureGain=.10*fibres;
    sheen+=vec3(.22,.26,.3)*pow(max(dot(n,normalize(light+v)),0.),19.);
   }else if(tissueType==0.){
    textureGain+=.04*grain*band;
    fill+=vec3(.09,.063,.042)*warm;
   }
   vec3 edgeLight=vec3(.19,.29,.38)*softRim*clamp(.55+.45*n.y,0.,1.);
   gl_FragColor.rgb=brightness*(color*(1.+.026*band+textureGain*detailWeight)+(fill+sheen+edgeLight)*(.18+.82*shade));
  }
  #include <colorspace_fragment>`)
 }
 async function loadMesh(target,preview){
 const model=await fetch(preview?'./preview.bin':'./head.bin')
 if(!model.ok)throw Error('head.bin')
 const stream=model.body.pipeThrough(new DecompressionStream('gzip'))
 const raw=await new Response(stream).arrayBuffer(),view=new DataView(raw)
 let p=0
 function read(size){p+=size;return raw.slice(p-size,p)}
 while(p<raw.byteLength){
 const [i,l,n,f]=new Uint32Array(read(16)),name=new TextDecoder().decode(read(l))
 const pos=Float32Array.from(new Int16Array(read(n*6)),a=>a/100)
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.BufferAttribute(pos,3))
 geometry.setIndex(new T.BufferAttribute(n<65536?new Uint16Array(read(f*2)):new Uint32Array(read(f*4)),1))
 geometry.setAttribute('ao',new T.BufferAttribute(i<=1?new Uint8Array(read(n)):new Uint8Array(n).fill(255),1,true))
 if(preview)geometry.setAttribute('normal',new T.BufferAttribute(new Int8Array(read(n*3)),3,true))
 else geometry.computeVertexNormals()
 if(!preview&&target.children.length%16===0)await new Promise(resolve=>setTimeout(resolve,0))
 const mesh=new T.Mesh(geometry,mats[i])
 mesh.name=name;mesh.userData.layer=i;mesh.renderOrder=[2,1,3][i]
 target.add(mesh)
 }
 }
 await loadMesh(scene,true)
 const detail=new T.Scene()
 let high=false,loading,timer,interacting=false
 function settle(){
 clearTimeout(timer)
 timer=setTimeout(async()=>{
 if(interacting||live||body.active||x||orbit.autoRotate)return
 try{
 loading??=loadMesh(detail,false)
 await loading
 if(interacting||live||body.active||x||orbit.autoRotate)return
 high=true;draw()
 }catch(e){console.warn(e)}
 },350)
 }
 function motion(){high=false;draw();if(!orbit.autoRotate)settle()}
 orbit.addEventListener('start',()=>{interacting=true;high=false})
 orbit.addEventListener('end',()=>{interacting=false;settle()})

 const alpha=$('#alpha'),light=$('#light'),spin=$('#spin')
 const body=bodyViewer(mats[0],update,scene)
 const net=networks(body,update)
 const panel=$('#networks').closest('details')
 const home=panel.parentNode,after=panel.nextSibling
 const region=$('#region')
 $('#closeCap').onclick=()=>$('#cap').hidden=true
 document.querySelectorAll('#systems button').forEach((button,i)=>button.onclick=()=>{
  $('#cap').hidden=i!==5
  if(i===5)return
  net.reset()
  $('#wholeView').value=i<3?'0':i===3?'1':'11'
  $('#wholeView').oninput()
  if(i<3){
   panel.open=true
   panel.querySelectorAll('#networks button')[i].click()
  }else update()
 })
 region.disabled=false
 region.onchange=async()=>{
 const full=region.value==='full',torso=region.value==='body'||full
 if(torso){
  region.disabled=$('#camera').disabled=true
  tip.textContent=full?'Đang ghép mô hình toàn thân…':'Đang tải mô hình ngực và bụng…'
  try{await body.load(full)}catch(e){console.error(e);region.value=body.full?'full':body.active?'body':'head';tip.textContent='Không tải được mô hình. Thử lại.';return}
  finally{region.disabled=$('#camera').disabled=false}
 }
 $('#state').hidden=true
 body.full=full;body.active=torso;
 document.body.classList.toggle('whole',full)
 $('#whole').hidden=!full
 if(full)$('#quickNet').append(panel)
 else home.insertBefore(panel,after)
 $('#torsoFit h2').textContent=full?'Căn toàn thân':'Căn ngực và bụng'
 document.body.classList.toggle('torso',torso)
 $('#headLayers').hidden=torso;$('#organs').hidden=!torso||full
 $('#reset').click()

 }
 let x=true
 let live=false,scan
 function draw(){
 if(live)return scan?.draw()
 if($('#busyScreen')?.hidden===false)return
 if(high)detail.children.forEach((m,i)=>m.visible=scene.children[i].visible)
 net.render(r,body.active?body.scene:high?detail:scene,cam,body.active?body.group:scene)
 }
 function update(){
 high=false;settle()
 tip.textContent=''
 net.sync()
 if(body.active)body.sync(x,alpha.value/100,light.value/100)
 for(const mesh of scene.children)mesh.visible=layers[mesh.userData.layer].checked
 for(const [i,m] of mats.entries()){
 m.uniforms.x.value=x;m.uniforms.strength.value=alpha.value/100*(i===1?1.35:1);m.uniforms.brightness.value=light.value/100
 m.uniforms.ink.value.set(x?['#a4dcff','#f68da8','#ff785d'][i]:['#f3e6ce','#ec9992','#c9493d'][i])
 }
 for(const a of [alpha,light])a.previousElementSibling.querySelector('output').value=a.value+'%'
 alpha.disabled=!x
 $('#solid').classList.toggle('on',!x);$('#xray').classList.toggle('on',x)
 draw()
 }
 document.oninput=e=>{
 if(!x&&layers[0].checked&&layers[1].checked)layers[e.target===layers[1]?0:1].checked=false
 update()
 }
 $('#solid').onclick=()=>{x=false;if(layers[0].checked)layers[1].checked=false;update()}
 $('#xray').onclick=()=>{if(!x&&layers[0].checked)layers[1].checked=true;x=true;update()}
 function zoom(scale){cam.position.setLength(T.MathUtils.clamp(cam.position.length()*scale,160,950));orbit.update()}
 $('#minus').onclick=()=>zoom(1.15);$('#plus').onclick=()=>zoom(.87)
 function rotate(on){orbit.autoRotate=on;cancelAnimationFrame(animation);if(on){lastTick=performance.now();animation=requestAnimationFrame(tick)}else settle();spin.classList.toggle('on',on);spin.textContent=on?'Ⅱ Tạm dừng':'↻ Tự xoay'}
 spin.onclick=()=>rotate(!orbit.autoRotate)
 $('#reset').onclick=()=>{net.reset();rotate(false);orbit.reset();if(body.active)body.reset();for(const a of layers)a.checked=a.defaultChecked;alpha.value=65;light.value=100;x=region.value!=='brain'
 if(body.full){cam.position.set(0,0,515);orbit.update()}
 if(!x){layers[0].checked=false;layers[1].checked=true;orbit.target.set(0,19,0);cam.position.set(369,107,140);orbit.update()}
 update()}
 orbit.addEventListener('change',motion)
 let down
 canvas.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY])
 canvas.addEventListener('pointerup',e=>{
 if(live||!layers[3].checked||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return
 const rect=canvas.getBoundingClientRect(),ray=new T.Raycaster()
 ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},cam)
 const hit=net.pick(ray,ray.intersectObjects((body.active?body.group:scene).children.filter(o=>o.visible))[0])
 tip.textContent=hit?hit.object.name.replace(/\.r$/,' (R)').replace(/\.l$/,' (L)'):''
 })
 new ResizeObserver(()=>{
 const w=canvas.clientWidth,h=canvas.clientHeight
 cam.aspect=w/h;cam.fov=Math.max(32,2*Math.atan(.24/cam.aspect)*180/Math.PI);cam.updateProjectionMatrix()
 r.setPixelRatio(Math.min(devicePixelRatio,mobile||live?1.25:2));r.setSize(w,h,false);draw()
 }).observe(canvas)
 update()
 scan=setupAR({net,body,T,scene,canvas,r,mats,orbit,rotate,draw,setLive:on=>{live=on;high=false;if(!on)settle();r.setPixelRatio(Math.min(devicePixelRatio,on?1.25:2))}})
 let lastTick=0
 function tick(now){
 if(!orbit.autoRotate)return
 orbit.update(Math.min((now-lastTick)/1000,.08));lastTick=now
 animation=requestAnimationFrame(tick)
 }
 let animation=0
}
start().catch(e=>{console.error(e);document.querySelector('#tip').textContent='Không tải được mô hình. Hãy kiểm tra WebGL 2 và thử Chrome mới nhất.'})
