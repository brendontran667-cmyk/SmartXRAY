// Which structures stand out in the camera view, and what happens to the rest. Every structure of the atlas
// has a number (labels.js); a small texture gives the role of each number to the shaders of bones, muscles,
// ligaments, vessels and nerves.
//  setFocus([{name:'Radius',side:'l',role:'injured'}],{dim:true})   names as in the atlas, without a side
//  setFocus(null)                                                   back to normal
import {Vector3,Vector4,DataTexture,RedFormat,UnsignedByteType,NearestFilter,GreaterDepth,LessEqualDepth} from 'three'
import {settings,MUSCLE,TENDON} from './layers.js'
import {plain,sideOf} from './knowledge.js'
import {lens,tierOf,lensUniforms,lensFragment,share as shareLens} from './lens.js'
export const roles=['','chosen','related','origin','insertion','agonist','antagonist','injured','weak','context']
// Colour and strength of the tint of each role. Also used by the cards, so that text and picture agree.
export const colors={related:'#ffd27a',origin:'#ff7d66',insertion:'#5aa8ff',agonist:'#ffa23d',antagonist:'#5aa8ff',injured:'#ff2a2a',weak:'#8b9199'}
const share={related:0,origin:.42,insertion:.42,agonist:.5,antagonist:.5,injured:.72,weak:.85}
// data: the role of each structure. cells: the same for the shaders, plus 16 times its depth for the lens.
const SIZE=64,data=new Uint8Array(SIZE*SIZE),cells=new Uint8Array(SIZE*SIZE)
const nothing=new DataTexture(new Uint8Array(SIZE*SIZE),SIZE,SIZE,RedFormat,UnsignedByteType)
nothing.minFilter=nothing.magFilter=NearestFilter;nothing.unpackAlignment=1;nothing.needsUpdate=true
const map=new DataTexture(cells,SIZE,SIZE,RedFormat,UnsignedByteType)
map.minFilter=map.magFilter=NearestFilter;map.unpackAlignment=1;map.needsUpdate=true
// A break line on injured bones: a place in atlas mm of the left side with its reach, and the direction across the line.
const NO_CRACK=new Vector4(0,0,0,0),crackAt=new Vector4(0,0,0,0),crackAxis=new Vector3(0,1,0)
export function setCrack(at,axis,reach=45){
 if(!at||!axis){crackAt.set(0,0,0,0);return}
 crackAt.set(...at,reach);crackAxis.fromArray(axis).normalize()
}
// stage: 0 everything, 1 what stands out, 2 the rest, 3 vessels and nerves behind something
export const focusUniforms=()=>({focusMap:{value:map},focusOn:{value:0},stage:{value:0},ghost:{value:1},faint:{value:.17},crack:{value:NO_CRACK},crackAxis:{value:crackAxis},...lensUniforms()})
const linear=hex=>[1,3,5].map(i=>((parseInt(hex.slice(i,i+2),16)/255)**2.2).toFixed(3)+',').join('')
export const focusVertex=`attribute float structure;uniform highp sampler2D focusMap;uniform float focusOn;uniform vec4 lens;varying float role,tier;
 float roleOf(){
  tier=0.;
  if(focusOn<.5&&lens.z<=0.)return 0.;
  int i=int(structure+.5);
  float cell=floor(texelFetch(focusMap,ivec2(i%${SIZE},i/${SIZE}),0).r*255.+.5);
  tier=floor(cell/16.);
  return focusOn>.5?cell-16.*tier:0.;
 }
 `
export const focusFragment=`varying float role,tier;${lensFragment}uniform float focusOn,stage,ghost,faint;uniform vec4 crack;uniform vec3 crackAxis;
 vec4 roleTint(){${roles.map((r,i)=>share[r]?`if(role>${i-.5}&&role<${i+.5})return vec4(${linear(colors[r])}${share[r].toFixed(2)});`:'').join('')}return vec4(0.);}
 bool elsewhere(){
  if(stage>.5&&(stage>1.5&&stage<2.5?role>.5:role<.5))return true;
  if(lens.z<=0.)return false;
  if(!within(gl_FragCoord.xy))return lens.w<.5||max(outside.x,outside.y)<.5;
  // What a card is about stays in sight at every depth.
  float gone=focusOn>.5&&focusOn<1.5&&role>.5||tier<.5?0.:peel.x-tier;
  return gone>0.&&(gone>.98||textureLod(surfaceVolume,P/75.,0.).a<mix(.12,.88,gone));
 }
 // Works on finished colours. Keeps light and shade and changes the hue.
 vec4 stress(vec4 c){
  if(role>.5){
   vec4 t=roleTint();vec3 hue=pow(t.rgb,vec3(.4545));
   c.rgb=mix(c.rgb,hue*(.22+1.15*dot(c.rgb,vec3(.3,.5,.2))),t.a);
   if(focusOn<1.5){if(role<2.5)c.rgb=min(c.rgb*1.12+.02,1.);c.a=mix(c.a,1.,.5*step(c.a,.98)*step(.05,c.a));}
  }
  if(stage>1.5&&stage<2.5)c=vec4(mix(c.rgb,vec3(.62,.70,.76),.55),c.a*ghost*faint);
  if(stage>2.5)c.a*=role<1.5?.8:.38;
  return c;
 }
 `
export const isInjured='(role>6.5&&role<7.5)'
export const isWeak='(role>7.5&&role<8.5)'

const known=[],names=new Map()
let main=null,tint=null,active=null
// Layers that are shown for the sake of the focus although they are switched off.
export const needs=new Set()
let refresh=()=>{},ended=[]
export const onNeeds=fn=>{refresh=fn}
export const onFocusEnd=fn=>{ended.push(fn)}
export const endFocus=()=>{for(const fn of ended)fn()}
export const dimmed=()=>!!active?.dim
export const roleOf=id=>data[id]
export const isLit=mesh=>mesh.userData.structures?.some(t=>data[t.id])
export const hasRest=mesh=>mesh.userData.structures?.some(t=>!data[t.id])
function give(t){
 const list=active?.by.get(plain(t.source)),side=sideOf(t.source)
 const role=list?.find(e=>!e.side||!side||e.side===side)?.role
 data[t.id]=role?roles.indexOf(role):0
 cells[t.id]=data[t.id]+16*tierOf(plain(t.source),t.layer)
}
// Called by labels.js for every structure, also for those that are loaded later.
export function register(t){
 if(t.id>=data.length)throw Error('Too many structures')
 known.push(t)
 const name=plain(t.source)
 if(!names.has(name))names.set(name,t.layer)
 give(t);map.needsUpdate=true
 if(active?.by.has(name)&&!counting){counting=true;queueMicrotask(recount)}
}
function layersOf(name){
 if(/nerve|plexus|ganglia|sympathetic/i.test(name))return [4,5]
 if(/arter|aort|brachiocephalic trunk/i.test(name))return [2]
 if(/vein|vena|venous/i.test(name))return [3]
 const layer=names.get(name)
 return layer===undefined?[]:layer===MUSCLE?[MUSCLE,TENDON]:[layer]
}
const sign=f=>f?f.dim+JSON.stringify(f.list):''
// Layers are known once their structures are loaded, which can be after a scenario was opened.
let counting=false
function recount(){
 counting=false
 const before=[...needs].join()
 needs.clear()
 if(active?.dim)for(const e of active.list)if(e.role)for(const i of layersOf(e.name))needs.add(i)
 if([...needs].join()!==before)refresh()
}
function apply(){
 const next=main||tint
 if(sign(next)===sign(active)){active=next;return}
 active=next
 for(const t of known)give(t)
 map.needsUpdate=true
 recount()
}
const pack=(list,dim)=>{
 if(!list?.length)return null
 const by=new Map()
 for(const e of list){if(!by.has(e.name))by.set(e.name,[]);by.get(e.name).push(e)}
 return {list,dim,by}
}
export function setFocus(list,{dim=true}={}){main=pack(list,dim);apply()}
// Colours without fading anything, for the muscles of a movement. Anything set by setFocus goes first.
export function setTint(list){tint=pack(list,false);apply()}

const each=(root,fn)=>root&&root.traverseVisible(m=>{if(m.isMesh&&m.userData.structures&&m.material.uniforms?.stage)fn(m,m.material.uniforms)})
let was=false
// Before every picture. number gives the meshes their structure numbers.
// hand: side of the hand that is drawn on its own, if any. The bones of both hands go by one name, so on the hand
// that is not meant nothing stands out.
export function prepare(roots,number,hand){
 const on=active?active.dim?1:2:0
 if(!on&&!was&&!lens.on)return
 was=!!on||lens.on
 const other=hand&&settings.side&&hand!==settings.side
 for(const root of roots)each(root,(m,u)=>{
  if(on||lens.on)number(m)
  const layer=m.userData.structures[0].layer
  shareLens(u)
  // Outside the lens only what is switched on under Lớp: flesh and tendon of a muscle, else the layer itself.
  const tendon=m.userData.key==='handT'
  if(layer===MUSCLE)u.outside.value.set(+(settings.enabled[MUSCLE]&&!tendon),+settings.enabled[TENDON])
  else u.outside.value.setScalar(+settings.enabled[layer])
  u.focusMap.value=other&&on?nothing:map;u.focusOn.value=on;u.stage.value=0
  // The bones stay readable as a map, also in front of a bright room.
  u.faint.value=layer===0?.45:.17
  u.crack.value=crackAt;u.crackAxis.value=crackAxis
  u.ghost.value=lens.on||settings.enabled[tendon?TENDON:layer]?1:0
 })
}
// What stands out is drawn first, as solid as ever. The rest follows as one thin veil, also in front of it.
export function drawFocus(r,base,cords,cam){
 const all=[],held=[]
 for(const root of [base,cords])each(root,(m,u)=>{all.push([m,u,isLit(m),u.ghost.value>0&&hasRest(m),root===cords]);const {depthWrite,colorWrite,depthFunc}=m.material;held.push([m,{depthWrite,colorWrite,depthFunc}])})
 const pass=(stage,pick,look)=>{
  let any=false
  for(const [m,u,...rest] of all){m.visible=pick(...rest);any||=m.visible;u.stage.value=stage;Object.assign(m.material,look)}
  if(!any)return
  r.render(base,cam)
  if(cords)r.render(cords,cam)
 }
 try{
  pass(1,lit=>lit,{depthWrite:true})
  if(cords)pass(3,(lit,rest,cord)=>lit&&cord,{depthWrite:false,depthFunc:GreaterDepth})
  pass(2,(lit,rest)=>rest,{depthWrite:true,colorWrite:false,depthFunc:LessEqualDepth})
  pass(2,(lit,rest)=>rest,{depthWrite:false,colorWrite:true})
 }finally{
  for(const [m,look] of held){m.visible=true;m.material.uniforms.stage.value=0;Object.assign(m.material,look)}
 }
}
