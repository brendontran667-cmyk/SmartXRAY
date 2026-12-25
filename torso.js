import {Vector3,Matrix4} from 'three'
import {inFrame} from './stabilizer.js'
const storageKey='smartxray-torso-v1'
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
export function torsoFit(){
 const panel=document.querySelector('#torsoFit'),canvas=document.querySelector('#model')
 const controls={}
 let preferences={}
 if(!document.querySelector('#welcome'))try{preferences=JSON.parse(localStorage.getItem(storageKey))||{}}catch{}
 const save=()=>{try{localStorage.setItem(storageKey,JSON.stringify(values()))}catch{}}
 function values(){return Object.fromEntries(Object.entries(controls).map(([k,v])=>[k,+v.value]))}
 function set(k,v){
  const input=controls[k]
  input.value=String(Math.round(v))
  input.previousElementSibling.lastChild.value=input.value+'%'
 }
 for(const [k,name,min,max,start] of [
 ['width','Rộng lồng ngực',65,145,100],['height','Dài thân',65,145,100],
 ['dx','Trái / phải',-40,40,0],['dy','Lên / xuống',-40,40,0],['depth','Chiều sâu',55,150,100]
 ]){
  const label=document.createElement('label'),input=document.createElement('input')
  label.htmlFor='torso-'+k;label.innerHTML=name+'<output></output>'
  Object.assign(input,{type:'range',id:label.htmlFor,min,max,defaultValue:String(start)})
  panel.append(label,input);controls[k]=input
  set(k,Number.isFinite(preferences[k])?preferences[k]:start)
  input.oninput=()=>set(k,+input.value);input.onchange=save
 }
 const reset=document.createElement('button')
 reset.textContent='Đặt lại vị trí và kích thước'
 reset.onclick=()=>{for(const [k,input] of Object.entries(controls))set(k,+input.defaultValue);save()}
 panel.append(reset)
 let drag,span=0,length=0
 canvas.addEventListener('pointerdown',e=>{
  if(window.endTrauma||panel.hidden||!span)return
  canvas.setPointerCapture(e.pointerId)
  drag={...values(),id:e.pointerId,x:e.clientX,y:e.clientY}
 })
 canvas.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId||!span||panel.hidden)return
  set('dx',drag.dx+100*(e.clientX-drag.x)/span)
  set('dy',drag.dy+100*(e.clientY-drag.y)/length)
 })
 canvas.addEventListener('lostpointercapture',()=>{if(drag)save();drag=null})
 return {values,measure:(w,h)=>{span=w;length=h}}
}
// Joint centres in the atlas coordinate frame (millimetres), relative to z=1.27 m.
export function fitMatrix([a,b,c,d],v){
 // Monocular depth has a different error scale from screen coordinates.
 for(const p of [a,b,c,d])p.z*=.42
 const top=a.clone().lerp(b,.5),bottom=c.clone().lerp(d,.5)
 const up=top.clone().sub(bottom),across=b.clone().sub(a)
 const hip=d.clone().sub(c)
 const length=up.length(),span=across.length()
 if(length<25||span<20||hip.length()<8)return
 const height=length/523
 const width=clamp(.84*span/345+.16*hip.length()/197,height*.72,height*1.35)
 const side=across.normalize().lerp(hip.normalize(),.14).normalize()
 const y=up.normalize(),z=new Vector3().crossVectors(side,y)
 if(z.length()<.35)return
 z.normalize()
 const horizontal=side.clone().lerp(new Vector3().crossVectors(y,z),.5).normalize()
 const inverse=new Matrix4().makeBasis(horizontal.clone().multiplyScalar(-width),y.clone().multiplyScalar(height),z.clone().multiplyScalar(width)).invert()
 function correction(left,right,span){
  const delta=left.clone().sub(right).applyMatrix4(inverse).divideScalar(span)
  delta.x=clamp(delta.x-1,-.35,.40)
  delta.y=clamp(delta.y,-.45,.45)
  delta.z=clamp(delta.z,-.45,.45)
  return delta
 }
 const shape={shoulders:correction(a,b,344),pelvis:correction(c,d,196)}
 const origin=top.addScaledVector(y,-113*height*v.height/100).addScaledVector(z,4*width*v.depth/100)
 origin.x+=v.dx*span/100;origin.y-=v.dy*length/100
 origin.z=0
 const matrix=new Matrix4().makeBasis(horizontal.multiplyScalar(-width*v.width/100),y.multiplyScalar(height*v.height/100),z.multiplyScalar(width*v.depth/100))
 return {matrix:matrix.setPosition(origin),span,length,shape,offset:{x:v.dx*span/100,y:-v.dy*length/100}}
}

// Offsets per unit of lateral distance in the atlas. Each side of the
// torso follows the measured shoulder and hip axes independently.
export function torsoWarp(){
 const shoulders=new Vector3(),pelvis=new Vector3()
 let initialized=false
 return {
  attach(mesh){
   if(mesh.userData.torsoWarpActive)return
   const source=mesh.material,m=source.clone(),active={value:1}
   mesh.userData.torsoWarpActive=active
   m.uniforms={...source.uniforms,shoulders:{value:shoulders},pelvis:{value:pelvis},torsoWarpActive:active}
   m.vertexShader='uniform vec3 shoulders,pelvis;uniform float torsoWarpActive;'+source.vertexShader.replace('vec4(position,1.)',`vec4(position+torsoWarpActive*position.x*
    mix(pelvis,shoulders,smoothstep(-410.,113.,position.y))*
    (1.-smoothstep(125.,242.,position.y)),1.)`)
   mesh.material=m
  },
  update(shape,dt){
   if(!shape){initialized=false;shoulders.set(0,0,0);pelvis.set(0,0,0);return}
   const gain=initialized?1-Math.exp(-dt/70):1
   shoulders.lerp(shape.shoulders,gain)
   pelvis.lerp(shape.pelvis,gain)
   initialized=true
  }
 }
}

// Infer the reference frame from one visible pair. Never invent distal joints.
export function partialFit(lm,point,v,full,region='',strict=false,preferred=''){
 if(!lm)return
 const torso=[[11,12,344,113],[23,24,196,-410]]
 const upper=[[11,13,285],[12,14,285],[13,15,250],[14,16,250],[15,19,150],[16,20,150]]
 const lower=[[23,25,430],[24,26,430],[25,27,364],[26,28,364],[27,31,165],[28,32,165]]
 const n=region.toLowerCase()
 // Shoulder and hip views need the whole girdle, which only the left-right pair can place.
 const girdle=/^vai$/.test(n)?[torso[0]]:/^hông$/.test(n)?[torso[1]]:[]
 const priority=/cổ chân/.test(n)?lower.slice(4).concat(lower.slice(2,4)):/bàn chân/.test(n)?lower.slice(4):/gối/.test(n)?lower.slice(0,4):/chân|đùi|hông|chi dưới/.test(n)?lower:/khuỷu|cánh tay|cẳng tay|vai|chi trên/.test(n)?upper:[]
 const candidates=/cột sống/.test(n)?torso:strict?girdle.concat(priority):full?priority.concat(torso,upper,lower,[[7,8,145,302]]):torso
 // Stay on the pair already in use. Another pair gives a slightly different scale and
 // rotation, so switching back and forth makes the model jump.
 const pairs=girdle.concat(candidates.filter(p=>p[0]+'-'+p[1]===preferred),candidates)
 for(const [i,j,width,y] of pairs){
  if(![i,j].every(k=>lm[k]?.visibility>.5&&inFrame(lm[k])))continue
  const a=point(lm[i]),b=point(lm[j])
  const axis=b.clone().sub(a);axis.z=0
  if(axis.length()<12)continue
  const span=axis.length(),scale=span/width
  const x=y===undefined?new Vector3(1,0,0):axis.normalize()
  const up=new Vector3(-x.y,x.x,0),center=a.lerp(b,.5)
  // The pair alone reads upside down when the subject faces away from the camera.
  if(y!==undefined){
   const mark=lm[i===23?25:0],lean=mark?.visibility>.5&&inFrame(mark)?up.dot(point(mark).setZ(0).sub(center.clone().setZ(0)))*(i===23?-1:1):0
   if(Math.abs(lean)>.25*span?lean<0:up.y<0)up.negate()
  }
  center.addScaledVector(up,-(y||0)*scale)
  const p=(dx,dy)=>center.clone().addScaledVector(x,dx*scale).addScaledVector(up,dy*scale)
  const result=fitMatrix([p(-172,113),p(172,113),p(-98,-410),p(98,-410)],v)
  if(result)return {...result,pair:i+'-'+j,partial:i===11&&j===12?'upper':i===23&&j===24?'lower':'local'}
 }
}

// Shoulder blade, collarbone and pelvis for the views centred on those joints. With one
// side in view the trunk is assumed upright and hung from that joint. When the elbow or knee
// is outside the picture the bone keeps its atlas resting direction, for these two views only.
export function reanchor(root,points,partial,view,joints){
 const chain=view===0?'arm':view===5?'thigh':null,trunks={chain}
 if(!root||!chain)return trunks
 const [start,end,a,b]=joints[chain]
 for(const [right,side] of ['l','r'].entries()){
  const p=points[start+right]
  if(!p)continue
  const at=v=>new Vector3(right?-v[0]:v[0],v[1],v[2]).applyMatrix4(root)
  const origin=at(a)
  if(!points[end+right])points[end+right]=Object.assign(p.clone().add(at(b)).sub(origin),{fade:p.fade,held:p.held,estimated:true})
  if(partial==='local')trunks[side]=new Matrix4().makeTranslation(p.clone().sub(origin)).multiply(root)
 }
 return trunks
}
