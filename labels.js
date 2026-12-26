// Names next to the model in the camera view. A small hidden picture, drawn a few times per
// second, tells which structure is really in sight at every spot. The labels then hold on to
// points of the meshes, which are followed in every frame.
import {free} from './toolbar.js'
import {settings,HAND,WRIST,MUSCLE,TENDON,LIGAMENT} from './trauma.js'
import {named} from './names.js'
import marks from './landmarks.js'
import {skinned} from './full.js'
import {cover} from './snapshot.js'
import {register,roleOf,dimmed} from './focus.js'
import {placed,apart} from './shape.js'
import {drawWound} from './wound.js'
import {lens,circle} from './lens.js'
import {readLens} from './lens-view.js'
import * as T from 'three'
const V=T.Vector3
// Line colour by layer, in the order of the layers in trauma.js. The last one is for joints.
const tints=['#f3e6ce','#ff8a72','#ff5a5a','#69adff','#ffcf58','#ffed94','#fe7194','#dfe6ea','#f3bf65','#76def3']
const JOINT=9
// The parts each region is about. Neighbours that only give context come later.
const own=['arm girdle armM cuff pecs trap lat scap shoulder girdleL','arm armM shoulder elbow','arm fore armM foreM elbow foreL','fore foreM foreL elbow wrist','',
 'hip thigh sacrum glute hipM thighM pelvic hipL','thigh thighM pelvic knee','thigh leg thighM legM knee cartilage legL','leg legM legL','leg foot ankle legL','neck chest lumbar sacrum deep spineL hipL',
 'fore hand foreM wrist','foot footM footL'].map(s=>s.split(' '))
const things=[null]
// Remembers which vertices of a mesh belong to which structure. Costs nothing until labels are on.
export function structures(mesh,sources,counts,layer,key=''){
 let first=0
 mesh.userData.structures=sources.map((source,i)=>{
  const [name,rank]=named(source)||[],t={id:things.length,source,name,rank,layer,key,mesh,first,count:counts[i],samples:null}
  first+=counts[i]
  things.push(t);register(t)
  return t
 })
}
// Where a point of a mesh is drawn: the same steps as in its vertex shader.
const b=new V()
export function place(mesh,p,vertex=-1){
 const u=mesh.material.uniforms,g=mesh.geometry.attributes
 if(vertex>=0)p.fromBufferAttribute(g.position,vertex)
 if(u.torsoWarpActive?.value)mesh.userData.bend?.(p,vertex)
 if(vertex>=0&&u.handSkinActive?.value>.5&&g.handJoint)skinned(mesh,vertex,p)
 return p.applyMatrix4(mesh.matrixWorld)
}
// Points spread evenly over the surface of a structure.
function sample(t){
 const p=t.mesh.geometry.attributes.position,fibre=t.layer===MUSCLE&&t.mesh.geometry.attributes.fibre
 const step=Math.max(1,Math.floor(t.count/700)),pool=[]
 for(let i=t.first;i<t.first+t.count;i+=step)pool.push(i)
 const far=new Float32Array(pool.length).fill(Infinity),out=[]
 let next=0
 for(let k=0;k<Math.min(64,pool.length);k++){
  const v=pool[next],x=p.getX(v),y=p.getY(v),z=p.getZ(v)
  out.push({vertex:v,tendon:!!fibre&&fibre.getW(v)%256<64,y})
  let best=-1
  for(let i=0;i<pool.length;i++){
   const j=pool[i],d=(p.getX(j)-x)**2+(p.getY(j)-y)**2+(p.getZ(j)-z)**2
   if(d<far[i])far[i]=d
   if(far[i]>best){best=far[i];next=i}
  }
  if(best<=0)break
 }
 // The source counts the ligament below the kneecap as tendon of the thigh muscles.
 t.samples=/^(Vastus|Rectus femoris)/.test(t.source)?out.filter(s=>!s.tendon||s.y>KNEECAP):out
 const right=/\.r$/.test(t.source),normal=t.mesh.geometry.attributes.normal
 t.marks=(marks[t.source.replace(/\.r$/,'.l')]||[]).map(([name,rank,x,y,z,hole])=>{
  const at=new V(right?-x:x,y,z),out=new V()
  // The landmarks are points of the male atlas.
  if(!apart(t.key))placed(at)
  // Which way the bone faces there: flat bones are so thin that depth cannot tell their two sides apart.
  for(let i=t.first;i<t.first+t.count;i++)if((p.getX(i)-at.x)**2+(p.getY(i)-at.y)**2+(p.getZ(i)-at.z)**2<9)out.add(b.fromBufferAttribute(normal,i))
  return {name,rank,at,hole,off:out.length()>1e-3?at.clone().addScaledVector(out.normalize(),3):null}
 })
}
const KNEECAP=-805
// After a change between the male and the female shape every point is looked up again.
export function resample(){
 for(const t of things)if(t)t.samples=null
 clearLabels()
}

// ---- The hidden picture: number of the structure and its depth, for every spot.
// small: the X-ray lens in the hidden picture. tall: height of one of its tiles.
const mode={value:0},least={value:0},small={value:new T.Vector4()},tall={value:1},covers=new WeakMap()
export function number(mesh){
 const g=mesh.geometry
 if(!g.attributes.structure){
  const ids=mesh.userData.structureIds??=(()=>{
   const list=new Float32Array(g.attributes.position.count)
   for(const t of mesh.userData.structures)list.fill(t.id,t.first,t.first+t.count)
   return new T.BufferAttribute(list,1)
  })()
  g.setAttribute('structure',ids)
 }
}
function idMaterial(source){
 let m=covers.get(source)
 if(!m){
  const tissue=!!source.uniforms.tissueType,cut=source.fragmentShader.includes('above>.98')
  m=new T.ShaderMaterial({
   vertexShader:'varying float number;\n'+source.vertexShader.replace('void main(){','void main(){number=structure;'),
   fragmentShader:`varying float number,role,tier;uniform float only,focusOn,ghost,least,tall;uniform vec4 small;uniform vec2 peel,outside;${cut?'varying float above;':''}
   ${tissue?'varying vec3 P;varying vec4 F;uniform vec3 span;uniform vec2 parts;uniform float tissueType;':''}
   void main(){
    // What the focus hides has no name and cannot be tapped.
    if(focusOn>.5&&focusOn<1.5&&role<.5&&ghost<least)discard;
    ${cut?'if(above>.5)discard;':''}
    bool out_=small.z>0.&&distance(vec2(gl_FragCoord.x,mod(gl_FragCoord.y,tall)),small.xy)>small.z;
    if(out_&&(small.w<.5||max(outside.x,outside.y)<.5))discard;
    // At the same place as in the picture, or half way through a layer that is dissolving.
    if(small.z>0.&&!out_&&tier>.5&&peel.x-tier>.5&&!(focusOn>.5&&focusOn<1.5&&role>.5))discard;
    ${tissue?`
    float shade=floor(F.w/256.+.002),belly=(F.w-256.*shade)/127.;
    if(shade<3.5&&(P.y<span.x+12.||P.y>span.y-12.||abs(P.x)<span.z+8.))discard;
    if(tissueType==2.&&(belly<.5?parts.y*(out_?outside.y:1.):parts.x*(out_?outside.x:1.))<.05)discard;
    // Thin sheets of ligament are see-through and hide nothing.
    bool sheet=tissueType==3.&&shade==1.;
    if(only==1.&&sheet||only==2.&&!sheet||sheet&&!gl_FrontFacing)discard;`:''}
    float id=floor(number+.5),z=floor(gl_FragCoord.z*65535.);
    gl_FragColor=vec4(mod(id,256.),floor(id/256.),mod(z,256.),floor(z/256.))/255.;
   }`
  })
  m.uniforms={...source.uniforms,only:mode,least,small,tall}
  covers.set(source,m)
 }
 m.side=source.side
 return m
}
let target=null,pending=false,last=0,pause=350,epoch=0
const SCALE=3
// limit: 2 leaves out all that is faded by the focus, 0.5 only what it hides.
// spot: centre and reach in small pixels, when only that part will be read.
function paint(r,ar,net,cam,limit,spot){
 const xray=document.querySelector('#xray').classList.contains('on')
 const w=Math.max(16,Math.round(cam.right/SCALE)),h=Math.max(16,Math.round(cam.top/SCALE))
 // Opaque parts hide each other. See-through ones get a picture per layer.
 const tiles=new Map([['solid',[]]]),meshes=[],put=(key,m,only)=>{if(!tiles.has(key))tiles.set(key,[]);tiles.get(key).push([m,only])}
 const visit=root=>root?.traverseVisible(m=>{
  const list=m.isMesh&&m.userData.structures,u=m.material?.uniforms
  if(!list||u.sideFade?.value<.5)return
  const layer=list[0].layer,level=u.tissueType?(layer===MUSCLE?Math.max(u.parts.value.x,u.parts.value.y):u.layerAlpha.value):u.opacityLevel.value
  const solid=!xray&&level>.9
  meshes.push(m)
  if(solid)put('solid',m,layer===LIGAMENT?1:0)
  if(!solid)put(layer,m,0)
  else if(layer===LIGAMENT)put(layer,m,2)
  m.userData.tile=solid?'solid':layer
 })
 if(!net.solo)visit(ar)
 visit(net.scene)
 if(!meshes.length)return null
 least.value=limit;tall.value=h
 small.value.copy(circle);small.value.x/=r.getPixelRatio()*SCALE;small.value.y/=r.getPixelRatio()*SCALE;small.value.z/=r.getPixelRatio()*SCALE
 const order=[...tiles.keys()]
 if(!target)target=new T.WebGLRenderTarget(w,h,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false})
 if(target.width!==w||target.height!==h*order.length)target.setSize(w,h*order.length)
 const clear=r.getClearColor(new T.Color()),alpha=r.getClearAlpha(),auto=r.autoClear,held=meshes.map(m=>m.material)
 const roots=[!net.solo&&ar,net.scene].filter(Boolean)
 for(const m of meshes){number(m);m.material=idMaterial(m.material)}
 try{
  r.setClearColor(0,0);r.autoClear=false
  target.scissorTest=true;target.viewport.set(0,0,w,h*order.length);target.scissor.set(0,0,w,h*order.length)
  r.setRenderTarget(target);r.clear()
  order.forEach((key,i)=>{
   target.viewport.set(0,i*h,w,h);if(spot)target.scissor.set(Math.max(0,spot[0]-spot[2]),i*h+Math.max(0,spot[1]-spot[2]),2*spot[2]+1,Math.min(h-Math.max(0,spot[1]-spot[2]),2*spot[2]+1));else target.scissor.set(0,i*h,w,h)
   r.setRenderTarget(target)
   for(const only of [0,1,2]){
    const chosen=new Set(tiles.get(key).filter(e=>e[1]===only).map(e=>e[0]))
    if(!chosen.size)continue
    mode.value=only
    for(const m of meshes)m.visible=chosen.has(m)
    for(const root of roots)r.render(root,cam)
   }
  })
 }finally{
  meshes.forEach((m,i)=>{m.material=held[i];m.visible=true})
  r.setRenderTarget(null);r.setClearColor(clear,alpha);r.autoClear=auto
 }
 return {w,h,order,meshes}
}
function look(r,ar,net,cam,unit){
 const started=performance.now(),picture=paint(r,ar,net,cam,2)
 if(!picture){digest(null,[],[],{});return}
 const {w,h,order,meshes}=picture
 // Where the points are in this very frame. The picture itself arrives a little later.
 const points=[],p=new V(),b1=new V()
 const add=(t,item)=>{p.project(cam);points.push({t,...item,x:(p.x+1)/2*w,y:(p.y+1)/2*h,z:(p.z+1)/2*65535})}
 for(const m of meshes)for(const t of m.userData.structures){
  if(!t.name||dimmed()&&!roleOf(t.id))continue
  if(!t.samples)sample(t)
  for(const s of t.samples){place(m,p,s.vertex);add(t,s)}
  // A card is about whole structures, not about every spot on them.
  if(settings.labels)for(const mark of t.marks){
   if(mark.off&&!mark.hole&&place(m,b1.copy(mark.off)).z-place(m,p.copy(mark.at)).z<-.75*unit)continue
   place(m,p.copy(mark.at));add(t,{mark})
  }
 }
 const pixels=new Uint8Array(4*w*h*order.length),id=epoch,view={w,h,order,depth:65535*unit/(cam.far-cam.near)}
 pending=true
 const done=()=>{pending=false;if(id===epoch)digest(pixels,points,meshes,view)}
 r.readRenderTargetPixelsAsync(target,0,0,w,h*order.length,pixels).then(done).catch(e=>{pending=false;console.warn(e)})
 // On a slow device look less often instead of holding up the picture.
 pause=Math.min(1500,Math.max(350,25*(performance.now()-started)))
}

// ---- Which names are in sight, and the best spot to point at.
let sight=new Map(),box=null,check=null
function digest(pixels,points,meshes,{w,h,order,depth}){
 const found=new Map(),area=new Map()
 let lo=Infinity,hi=-Infinity
 if(pixels){
  for(let i=0,n=w*h*order.length;i<n;i++){
   const id=pixels[4*i]+256*pixels[4*i+1]
   if(!id)continue
   area.set(id,(area.get(id)||0)+1)
   const x=i%w
   if(x<lo)lo=x;if(x>hi)hi=x
  }
 }
 for(const {t,vertex,tendon,mark,x,y,z} of points){
  const size=area.get(t.id)
  if(!size||x<2||y<2||x>=w-2||y>=h-2)continue
  // The sheets of the ligament layer have a picture of their own.
  const tile=t.mesh.userData.tile,rows=[order.indexOf(tile)]
  if(t.layer===LIGAMENT&&tile==='solid'&&order.includes(LIGAMENT))rows.push(order.indexOf(LIGAMENT))
  const px=Math.floor(x),py=Math.floor(y),near=(mark?6:9)*depth,at=(row,i,j)=>4*((row*h+j)*w+i)
  const front=at(0,px,py),deep=pixels[front+2]+256*pixels[front+3],solid=pixels[front]+pixels[front+1]>0,covered=solid&&deep<z-2.5*depth
  // A point in front of everything that was drawn is a point in the wrong place.
  if(check&&(tile==='solid')){const c=check[t.key||'net']??=[0,0];c[1]++;let ok=false;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){const k=at(0,px+i,py+j);ok||=pixels[k]+pixels[k+1]>0&&pixels[k+2]+256*pixels[k+3]<z+near}if(!ok)c[0]++}
  let seen=false,score=0
  if(mark?.hole)seen=!covered,score=20
  else for(const row of rows){
   if(row&&covered)continue
   for(let i=-1;i<2&&!seen;i++)for(let j=-1;j<2&&!seen;j++){
    const k=at(row,px+i,py+j)
    seen=pixels[k]+256*pixels[k+1]===t.id&&Math.abs(pixels[k+2]+256*pixels[k+3]-z)<near
   }
   if(!seen)continue
   for(let i=-4;i<5;i++)for(let j=-4;j<5;j++){
    if(px+i<0||px+i>=w||py+j<0||py+j>=h)continue
    const k=at(row,px+i,py+j)
    if(pixels[k]+256*pixels[k+1]===t.id)score++
   }
   break
  }
  if(!seen)continue
  let {name,rank,layer}=mark||t,tint=t.layer
  if(mark)layer=tint=t.layer===MUSCLE?TENDON:t.layer
  // With the flesh switched off only the edge of the tendon is left there. A card or a scenario is about the
  // muscle as a whole and says so.
  const whole=dimmed()&&roleOf(t.id)>0&&t.key!=='handT'
  if(!mark&&t.layer===MUSCLE&&!whole&&(tendon||!settings.enabled[MUSCLE]&&!lens.on)&&!/^(Gân|Dải)/.test(name)){name='Gân '+name[0].toLowerCase()+name.slice(1);layer=tint=TENDON;rank++}
  if(t.key==='cartilage')tint=JOINT
  // A sliver between other parts is no use for learning a name.
  if(!mark&&(t.key?score<(t.layer===MUSCLE?24:8)||size<(t.layer===MUSCLE?40:12):score<3))continue
  const key=name+'|'+t.id,known=found.get(key)
  const spot={vertex:mark?-1:vertex,at:mark?.at,score,x:x*SCALE,y:y*SCALE}
  if(!known)found.set(key,{name,rank:rank+(own[settings.index][0]&&t.key&&!own[settings.index].includes(t.key)?2:0),layer,tint,t,mark:!!mark,area:mark?0:size,spots:[spot],best:spot})
  else{known.spots.push(spot);if(score>known.best.score)known.best=spot}
 }
 // With flesh and tendon of a muscle both in sight, one name is enough.
 const next=new Map(),flesh=new Set([...found.values()].filter(c=>c.layer===MUSCLE).map(c=>c.name))
 for(const c of found.values()){
  if(c.layer===TENDON&&!c.mark&&flesh.has(c.t.name))continue
  const was=sight.get(c.name)
  if(!next.has(c.name))next.set(c.name,{...c,copies:[],times:(was?.times||0)+1})
  const e=next.get(c.name)
  e.copies.push(c);e.rank=Math.min(e.rank,c.rank);e.area=Math.max(e.area,c.area)
 }
 sight=next
 box=lo<=hi?{lo:lo*SCALE,hi:(hi+1)*SCALE}:null
 fresh=true
}

// ---- What is shown.
const shown=new Map()
let fresh=false,edges=null,middle=null,before=0
const root$=()=>document.querySelector('#notes')
export function clearLabels(){
 epoch++;pending=false;last=0;sight=new Map();box=edges=middle=null;fresh=false
 shown.clear();root$()?.replaceChildren()
}
function drop(name){shown.get(name).el.remove();shown.delete(name)}
// Screen position of the point a label holds on to.
const p=new V()
function anchor(e,cam,rear){
 if(e.fixed)p.copy(e.fixed)
 else if(e.spot.vertex>=0)place(e.t.mesh,p,e.spot.vertex)
 else place(e.t.mesh,p.copy(e.spot.at))
 return {x:rear?cam.right-p.x:p.x,y:cam.top-p.y,raw:p.x,up:p.y}
}
const inside=(x,y)=>!cover.circles.length||cover.circles.some(c=>c.fade>.5&&Math.hypot(x-c.x,y-c.y)<.86*c.radius)
function choose(cam,area,joints){
 const {rear,top,bottom,right,rows}=area
 // As many points to the left as to the right.
 const xs=[...sight.values()].flatMap(e=>e.copies.map(c=>c.best.x)).sort((a,b)=>a-b),half=xs.length?xs[xs.length>>1]:cam.right/2
 if(middle===null||Math.abs(half-middle)>45)middle=half
 const usable=s=>{const y=cam.top-s.y,x=rear?cam.right-s.x:s.x;return x>4&&x<right-4&&y>top-10&&y<bottom+10&&inside(s.x,y)}
 const load=[0,0],picked=new Map(),now=performance.now()
 const sideOf=x=>(rear?cam.right-x:x)<(rear?cam.right-middle:middle)?0:1
 function take(name,e,copies){
  const old=shown.get(name)
  let best=null
  for(const c of copies){
   const same=old?.t===c.t,spots=c.spots?.filter(usable)
   if(spots&&!spots.length)continue
   // Stay on the same point for as long as it can be seen.
   const held=same&&spots?.find(s=>s.vertex===old.spot.vertex&&s.at===old.spot.at&&s.score>2)
   const spot=held||spots?.reduce((a,b)=>b.score>a.score?b:a)
   let side=sideOf(c.fixed?c.fixed.x:spot.x)
   if(old&&(same||c.fixed)&&Math.abs((c.fixed||spot).x-middle)<50)side=old.side
   if(load[side]>=rows){
    if(load[1-side]>=rows||Math.abs((c.fixed||spot).x-middle)>140)continue
    side=1-side
   }
   const worth=(same?1e6:0)+(old&&!same?-1:0)+(rows-load[side])*50+Math.min(400,c.area||0)*.1
   if(!best||worth>best.worth)best={worth,c,spot,side}
  }
  if(!best)return false
  load[best.side]++
  picked.set(name,{...best,e})
  return true
 }
 for(const [at,title] of joints)if(!picked.has(title)&&usable(at))take(title,{tint:JOINT},joints.filter(j=>j[1]===title&&usable(j[0])).map(j=>({fixed:j[0]})))
 // Every layer that is switched on gets its share of the room.
 const layers=new Map()
 for(const [name,e] of sight){
  if(e.times<2&&!shown.has(name))continue
  if(!layers.has(e.layer))layers.set(e.layer,[])
  layers.get(e.layer).push([name,e])
 }
 const value=([name,e])=>e.rank-(shown.has(name)?.6:0)-Math.min(.5,e.area/3000)-(e.mark?.15:0)
 for(const list of layers.values())list.sort((a,b)=>value(a)-value(b))
 const queues=[...layers.values()]
 while(queues.some(q=>q.length)&&load[0]+load[1]<2*rows)for(const q of queues)while(q.length){const [name,e]=q.shift();if(take(name,e,e.copies))break}
 for(const [name,old] of shown){
  if(picked.has(name)){old.seen=now;continue}
  // A name that is briefly out of sight stays for a moment instead of blinking.
  const room=load[old.side]<rows
  if(old.fixed||!room||now-old.seen>900||!sight.has(name)&&!box)drop(name)
  else load[old.side]++
 }
 for(const [name,{c,spot,side,e}] of picked){
  let s=shown.get(name)
  if(!s){
   const el=root$().appendChild(document.createElement('span'))
   el.append(document.createTextNode(name),document.createElement('i'))
   el.style.setProperty('--tint',tints[e.tint])
   s={el,name,w:el.offsetWidth,h:el.offsetHeight,seen:now,side}
   if(s.w>cam.right*.62){el.remove();continue}
   shown.set(name,s)
  }else if(!c.fixed&&(s.t!==c.t||s.spot!==spot)&&s.x!==undefined&&(s.t!==c.t||s.spot.vertex!==spot.vertex||s.spot.at!==spot.at)){
   // Let the tip of the line glide to the new point.
   const from=anchor(s,cam,rear),to=anchor({t:c.t,spot},cam,rear)
   s.dx=(s.dx||0)+from.x-to.x;s.dy=(s.dy||0)+from.y-to.y
  }
  s.t=c.t;s.spot=spot;s.fixed=c.fixed;s.side=side
 }
}
// The vertex of a structure closest to a place in the left atlas, in every mesh that has this structure.
// side 'own': the place is in the bone's own coordinates, as for the bones of the hand, which are drawn one by one.
export function pointNear(name,side,x,y,z){
 const both=side==='own'?[name]:[name+'.'+side,...side==='l'?[name]:[]],list=[]
 if(side==='r')x=-x
 for(const t of things){
  if(!t||!both.includes(t.source))continue
  const p=t.mesh.geometry.attributes.position
  let best=Infinity,vertex=-1
  for(let i=t.first;i<t.first+t.count;i++){
   const d=(p.getX(i)-x)**2+(p.getY(i)-y)**2+(p.getZ(i)-z)**2
   if(d<best){best=d;vertex=i}
  }
  if(vertex>=0)list.push({mesh:t.mesh,vertex,far:best})
 }
 return list.length?list.sort((a,b)=>a.far-b.far):null
}
// Where such a point is on the screen now, or null while nothing is drawn there.
export function follow(points,cam,rear){
 // A nerve comes in pieces, one for each part of a limb. Only the piece that holds the place counts.
 const at=points.find(q=>q.far<=points[0].far+400&&shownNow(q.mesh))
 if(!at)return null
 place(at.mesh,p,at.vertex)
 const y=cam.top-p.y
 return p.x<0||p.x>cam.right||y<0||y>cam.top||!inside(p.x,y)?null:{x:rear?cam.right-p.x:p.x,y}
}
function shownNow(mesh){
 for(let m=mesh;m;m=m.parent)if(!m.visible)return false
 return (mesh.material.uniforms?.sideFade?.value??1)>.5
}
// Called after every drawn frame. joints: names with a place on the screen, from frameUI.
export function annotate(r,ar,net,cam,root,joints){
 drawWound(cam,document.body.classList.contains('rear'),root)
 stage={r,ar,net,cam,root}
 readLens(root)
 if(!settings.labels&&!dimmed()||settings.index<0){if(shown.size||sight.size)clearLabels();return}
 if(!settings.labels)joints=[]
 const now=performance.now(),dt=Math.min(200,now-before);before=now
 if(!root)return
 const unit=Math.hypot(root.elements[4],root.elements[5],root.elements[6])
 if(!pending&&now-last>pause){last=now;look(r,ar,net,cam,unit)}
 const narrow=cam.right<620,pitch=narrow?21:26
 const area={rear:document.body.classList.contains('rear'),top:Math.max(narrow?64:72,free.top),bottom:cam.top-Math.max(narrow?66:62,free.bottom+8),left:free.left,right:cam.right-free.right}
 area.rows=Math.max(3,Math.min(narrow?9:15,Math.floor((area.bottom-area.top)/pitch)))
 // Of two hands only the one drawn last is looked at, so its wrist is the one to name.
 if([HAND,WRIST].includes(settings.index)&&box)joints=joints.filter(([at])=>at.x>box.lo-40&&at.x<box.hi+40)
 for(const s of shown.values())if(s.fixed){const j=joints.filter(j=>j[1]===s.name).sort((a,b)=>a[0].distanceTo(s.fixed)-b[0].distanceTo(s.fixed))[0];if(j)s.fixed=j[0]}
 if(fresh){fresh=false;choose(cam,area,joints)}
 layout(cam,area,pitch,dt)
}
function layout(cam,{rear,top,bottom,left,right},pitch,dt){
 const ease=1-Math.exp(-dt/110),columns=[[],[]]
 if(box){
  // Follow the outline of the model, but not every small movement of it.
  const lo=rear?cam.right-box.hi:box.lo,hi=rear?cam.right-box.lo:box.hi,goal=[lo-24,hi+24]
  if(!edges)edges=goal.slice()
  edges=edges.map((x,i)=>{const d=goal[i]-x;return Math.abs(d)<18?x:x+(d-Math.sign(d)*18)*(1-Math.exp(-dt/250))})
 }
 const fade=Math.exp(-dt/90)
 for(const s of shown.values()){
  const q=anchor(s,cam,rear)
  s.dx=(s.dx||0)*fade;s.dy=(s.dy||0)*fade
  s.ax=q.x+s.dx;s.ay=q.y+s.dy
  columns[s.side].push(s)
 }
 for(const [side,list] of columns.entries()){
  list.sort((a,b)=>(a.rank??a.ay)-(b.rank??b.ay))
  const edge=edges?.[side]??(side?right:0)
  for(const s of list)s.x=Math.max(left+6,Math.min(right-s.w-6,side?edge:edge-s.w))
  let blocks=spread(list,top,bottom,pitch)
  for(let k=0;k<list.length&&uncross(list,blocks,pitch,side);k++)blocks=spread(list,top,bottom,pitch)
  let i=0
  for(const block of blocks)for(let k=0;k<block.n;k++,i++){
   const s=list[i],goal=block.top+k*pitch
   s.rank=goal
   // Small drifts are left alone, so the text can be read.
   if(s.y===undefined)s.y=goal
   else if(Math.abs(goal-s.y)>3)s.moving=true
   if(s.moving){s.y+=(goal-s.y)*ease;if(Math.abs(goal-s.y)<.5)s.moving=false}
   const x0=side?0:s.w,y0=s.h/2,dx=s.ax-s.x-x0,dy=s.ay-s.y-y0
   s.el.style.left=s.x.toFixed(1)+'px';s.el.style.top=s.y.toFixed(1)+'px'
   Object.assign(s.el.lastChild.style,{left:x0+'px',top:y0+'px',width:Math.hypot(dx,dy).toFixed(1)+'px',transform:'rotate('+Math.atan2(dy,dx).toFixed(4)+'rad)'})
  }
 }
}
// Heights as close as possible to the points, with one row for each name.
function spread(list,top,bottom,pitch){
 const blocks=[]
 for(const s of list){
  let block={sum:s.ay-s.h/2,n:1}
  for(;;){
   block.top=Math.max(top,Math.min(bottom-block.n*pitch,block.sum/block.n))
   const prev=blocks.at(-1)
   if(!prev||prev.top+prev.n*pitch<=block.top)break
   blocks.pop()
   block={sum:prev.sum+block.sum-prev.n*pitch*block.n,n:prev.n+block.n}
  }
  blocks.push(block)
 }
 return blocks
}
// Swaps neighbours whose lines cross. Returns whether anything changed.
function uncross(list,blocks,pitch,side){
 const rows=blocks.flatMap(b=>Array.from({length:b.n},(_,k)=>b.top+k*pitch))
 const turn=(ax,ay,bx,by,cx,cy)=>(bx-ax)*(cy-ay)-(by-ay)*(cx-ax)
 // How clearly the lines of s, in the upper row, and t cross. Below zero they do not.
 const crossing=(s,t,i)=>{
  const x0=side?s.x:s.x+s.w,x1=side?t.x:t.x+t.w,y0=rows[i-1]+s.h/2,y1=rows[i]+t.h/2
  const a=turn(x0,y0,s.ax,s.ay,x1,y1),b=turn(x0,y0,s.ax,s.ay,t.ax,t.ay),c=turn(x1,y1,t.ax,t.ay,x0,y0),d=turn(x1,y1,t.ax,t.ay,s.ax,s.ay)
  return a*b<0&&c*d<0?Math.min(Math.abs(b)/Math.hypot(s.ax-x0,s.ay-y0),Math.abs(d)/Math.hypot(t.ax-x1,t.ay-y1)):-1
 }
 let changed=false
 for(let i=1;i<list.length;i++){
  const s=list[i-1],t=list[i]
  // Lines that barely touch are left alone, and so are names of different length whose lines cross
  // in either order. Otherwise two names would keep trading places.
  if(crossing(s,t,i)>6&&crossing(t,s,i)<0){list[i-1]=t;list[i]=s;i++;changed=true}
 }
 return changed
}
// The structure under a finger or the mouse, or null. Thin vessels and nerves may be missed by a little.
let stage=null
export function pick(x,y){
 const spots=around(x,y)
 if(!spots)return null
 const {r}=stage
 for(const s of spots)r.readRenderTargetPixels(target,s.x0,s.from,s.wide,s.high,s.pixels)
 return nearest(spots)
}
// The same without waiting for the graphics chip, for something that is asked again and again.
// exact: a cord counts only right at the spot, not also beside it.
export async function probe(x,y,exact){
 const spots=around(x,y)
 if(!spots)return null
 const {r}=stage
 await Promise.all(spots.map(s=>r.readRenderTargetPixelsAsync(target,s.x0,s.from,s.wide,s.high,s.pixels)))
 return nearest(spots,exact)
}
// Draws the hidden picture and tells which parts of it to read, one for each tile.
function around(x,y,R=4){
 if(!stage?.root)return null
 const {r,ar,net,cam}=stage
 if(document.body.classList.contains('rear'))x=cam.right-x
 if(!inside(x,y))return null
 const cx=Math.floor(x/SCALE),cy=Math.floor((cam.top-y)/SCALE),picture=paint(r,ar,net,cam,.5,[cx,cy,R])
 if(!picture)return null
 const {w,h,order}=picture,spots=[]
 order.forEach((tile,row)=>{
  const x0=Math.max(0,cx-R),y0=Math.max(0,cy-R),wide=Math.min(w,cx+R+1)-x0,high=Math.min(h,cy+R+1)-y0
  if(wide>0&&high>0)spots.push({tile,x0,y0,wide,high,from:row*h+y0,cx,cy,pixels:new Uint8Array(4*wide*high)})
 })
 return spots
}
function nearest(spots,exact=false){
 // In the X-ray look everything shows at once, so a cord must be hit more exactly there.
 const reach=exact||document.querySelector('#xray').classList.contains('on')?1.2:2.3,lines=[],faces=[]
 for(const {tile,x0,y0,wide,high,cx,cy,pixels} of spots)for(let j=0;j<high;j++)for(let i=0;i<wide;i++){
  const k=4*(j*wide+i),t=things[pixels[k]+256*pixels[k+1]]
  if(!t?.name)continue
  const far=Math.hypot(x0+i-cx,y0+j-cy),z=pixels[k+2]+256*pixels[k+3],cord=t.layer>1&&t.layer<7
  if(cord&&far<=reach)lines.push([far,z,t])
  if(far<=4)faces.push([far+(tile==='solid'||t.layer===MUSCLE?0:.5),z,t])
 }
 const best=(lines.length?lines:faces).sort((a,b)=>a[0]-b[0]||a[1]-b[1])[0]
 return best?.[2]||null
}
// A point of the model to hold on to, as close as possible to a place on the screen: a vertex and how far the
// place lies from it, in pixels.
export function grip(x,y,reach){
 const spots=around(x,y,Math.ceil(reach/SCALE))
 if(!spots)return null
 const {r,cam}=stage
 let best=null
 for(const s of spots){
  r.readRenderTargetPixels(target,s.x0,s.from,s.wide,s.high,s.pixels)
  for(let j=0;j<s.high;j++)for(let i=0;i<s.wide;i++){
   const t=things[s.pixels[4*(j*s.wide+i)]+256*s.pixels[4*(j*s.wide+i)+1]],far=Math.hypot(s.x0+i-s.cx,s.y0+j-s.cy)
   if(t&&far*SCALE<=reach&&(!best||far<best.far))best={t,far,x:(s.x0+i+.5)*SCALE,y:(s.y0+j+.5)*SCALE}
  }
 }
 if(!best)return null
 const {t}=best,list=[],q=new V()
 let least=Infinity
 for(let i=t.first;i<t.first+t.count;i++){
  place(t.mesh,q,i)
  const d=Math.hypot(q.x-best.x,q.y-best.y)
  least=Math.min(least,d);list.push([d,q.z,i])
 }
 // Of the vertices that near, the one in front.
 const vertex=list.filter(e=>e[0]<=least+5).sort((a,b)=>b[1]-a[1])[0][2]
 place(t.mesh,q,vertex)
 return {mesh:t.mesh,vertex,point:q,dx:(document.body.classList.contains('rear')?cam.right-x:x)-q.x,dy:y-(cam.top-q.y)}
}
// For tests: names in the last hidden picture, names shown, and how many points of each part
// lay in front of everything drawn, which means that place() and the shaders disagree.
globalThis.smartXrayLabels=()=>{const was=check;check={};return {sight:[...sight.values()].map(e=>[e.name,e.rank,e.area]),shown:[...shown.values()].map(s=>({name:s.name,x:s.x,y:s.y,ax:s.ax,ay:s.ay,point:s.fixed?'joint':s.t.mesh.id+':'+(s.spot.vertex??-1)})),wrong:was}}
