import {settings,frameUI,WRIST,MUSCLE,TENDON,LIGAMENT} from './trauma.js'
import {structures,annotate,resample} from './labels.js'
import {fingerName} from './names.js'
import {faceFit,matchHands} from './detail-fit.js'
import {inFrame} from './stabilizer.js'
import catalog from './catalog.js'
import fingerBones from './bones.js'
import {indexName,fold} from './lookup.js'
import {reanchor,SHOULDER_OUT} from './torso.js'
import {grain,FINGER,SHEET,isSheet,outline} from './surface.js'
import {shaped,wear} from './shape.js'
import {bodySex} from './sex.js'
import {PIVOT,HINGE,KNUCKLES,side3,spin3,hingeRoll,forearmTurn,radiusTurn,forearmLine,patellaTurn,jointBend,limbMemory,linear,bladeTurn,aboutShoulder} from './kinematics.js'
import {readLiving,dress,life,motion} from './living.js'
import {tell,explain} from './motion-panel.js'
import {needs} from './focus.js'
import {lens} from './lens.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const regions={
 shoulder:'Dây chằng khớp vai',girdleL:'Dây chằng đai vai',foreL:'Màng gian cốt cẳng tay',handL:'Dây chằng bàn tay',hipL:'Dây chằng khung chậu',legL:'Màng gian cốt cẳng chân',spineL:'Dây chằng cột sống',elbow:'Dây chằng khuỷu',wrist:'Dây chằng cổ tay',pelvic:'Dây chằng hông',knee:'Dây chằng gối',cartilage:'Sụn chêm gối',ankle:'Dây chằng cổ chân',footL:'Dây chằng bàn chân',
 girdle:'Đai vai',sacrum:'Xương cùng và cụt',pecs:'Cơ ngực',sternum:'Xương ức',trap:'Cơ thang',glute:'Cơ mông',
 cuff:'Cơ sâu vùng vai',handM:'Cơ bàn tay',footM:'Cơ bàn chân',
 head:'Hộp sọ',brain:'Não',face:'Cơ mặt',neck:'Đốt sống cổ',chest:'Đốt sống ngực',lumbar:'Đốt sống thắt lưng',ribs:'Xương sườn và sụn sườn',hip:'Khung chậu',
 arm:'Cánh tay',fore:'Cẳng tay',hand:'Bàn tay',thigh:'Đùi',leg:'Cẳng chân',foot:'Bàn chân',
 organs:'Nội tạng',core:'Cơ thân mình',deep:'Cơ sâu cạnh cột sống',lat:'Cơ lưng rộng',scap:'Cơ răng trước, cơ trám, cơ nâng vai',neckM:'Cơ cổ',abs:'Cơ thành bụng',hipM:'Cơ thắt lưng chậu và cơ sâu vùng hông',handT:'Gân gấp và gân duỗi bàn tay',armM:'Cơ cánh tay',foreM:'Cơ cẳng tay',thighM:'Cơ đùi',legM:'Cơ cẳng chân'
}
const bone='head neck chest lumbar ribs girdle sternum hip sacrum arm fore hand thigh leg foot'
const ligaments='shoulder girdleL elbow foreL wrist handL pelvic hipL knee legL ankle footL spineL'
// The source keeps one group for both. These six run from the leg to the foot, the rest within the foot.
const ankleJoint=/^(\w+ talofibular|Calcaneofibular|Tibio\w+|Posterior tibiotalar) /
const among=(list,key)=>list.split(' ').includes(key)
const muscle='pecs trap glute cuff handM handT footM face core deep lat scap neckM abs hipM armM foreM thighM legM'
const views=[
 ['Toàn thân',bone+' brain organs cartilage '+ligaments],['Bộ xương',bone],['Cơ và xương',bone+' '+muscle+' cartilage '+ligaments],
 ['Đầu và cổ','head neck face brain'],['Thân và chậu','chest lumbar ribs girdle sternum hip sacrum organs core pecs trap lat scap abs glute'],
 ['Tay và bàn tay','arm fore hand armM foreM cuff handM shoulder girdleL elbow foreL wrist handL'],['Chi trên','arm fore hand armM foreM cuff handM shoulder girdleL elbow foreL wrist handL'],
 ['Chân và bàn chân','hip thigh leg foot thighM legM footM pelvic hipL knee cartilage legL ankle footL'],['Chi dưới','hip thigh leg foot thighM legM footM pelvic hipL knee cartilage legL ankle footL'],
 ['Cột sống và lưng','neck chest lumbar sacrum hip deep spineL hipL'],['Ngực và bụng','chest ribs girdle sternum organs core pecs trap abs'],
 ['Dây chằng và sụn',ligaments+' cartilage'],['Khớp gối','thigh leg thighM legM knee cartilage legL'],['Bàn tay','hand handM handT handL',[-1e4,-392,-100]],['Cổ chân','leg foot legM footM ankle footL legL'],['Hệ cơ',muscle],
 ["Cánh tay","girdle arm fore armM shoulder girdleL elbow",[-215,175,95]],["Cẳng tay","arm fore hand foreM elbow foreL wrist",[-462,-118,-100]],["Khớp khuỷu","arm fore armM foreM elbow foreL"],["Vai","neck chest arm armM cuff shoulder girdleL girdle sternum ribs pecs trap lat scap neckM",[-1e4,232,-100]],["Đùi","hip thigh leg thighM pelvic hipL knee cartilage",[-905,-300,-100]],["Cẳng chân","thigh leg foot legM knee cartilage legL ankle",[-1400,-790,-100]],["Khớp hông","lumbar hip sacrum thigh thighM glute hipM pelvic hipL"],["Bàn chân","foot footM legM footL",[-1e4,-1145,-100]],
 ["Cổ tay","fore hand foreM handM foreL wrist",[-510,-285,-100]]
]
// Third entry: lowest and highest point shown, and distance from the midline, in atlas mm.
const everywhere=[-1e4,1e4,-100]
async function unpack(file){
 const res=await fetch(file)
 if(!res.ok)throw Error(file)
 return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
function withIndex(T,attributes,indices){
 const g=new T.BufferGeometry()
 for(const [name,attr] of Object.entries(attributes))g.setAttribute(name,attr)
 return g.setIndex(new T.BufferAttribute(indices,1))
}
async function readLOD(){
 const data=await unpack('./trauma-ar.bin?v=5')
 let p=0
 return g=>{
  const view=new DataView(data,p)
  const count=view.getUint32(4,true)
  if(view.getUint32(0,true)!==g.attributes.position.count)throw Error('Invalid LOD')
  const indices=new Uint16Array(data,p+8,count)
  p+=8+2*count
  return withIndex(T,g.attributes,indices)
 }
}
// Meshes that carry the data of living.bin.
const LIVE='armM foreM thighM legM glute pecs lat cuff hipM elbow knee cartilage foreL legL shoulder pelvic'
const muscular=key=>among(muscle,key)
async function limbs(){
 const [data,living]=await Promise.all([unpack('./full.bin?v=5'),readLiving(unpack).catch(e=>{console.warn(e)})])
 let p=0
 const read=n=>{p+=n;return data.slice(p-n,p)},sets=new Map()
 while(p<data.byteLength){
  const [l,n,f]=new Uint32Array(read(12)),name=new TextDecoder().decode(read(l))
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(Float32Array.from(new Int16Array(read(6*n)),v=>v/25),3))
  g.setIndex(new T.BufferAttribute(new Uint16Array(read(f*2)),1))
  g.setAttribute('ao',new T.BufferAttribute(new Uint8Array(read(n)),1,true))
  if(!sets.has(name))sets.set(name,[])
  const parts=sets.get(name),label=catalog[name][parts.length]
  g.computeVertexNormals()
  const key=name.split('.')[0],marks=new Uint8Array(read(n)),sheet=among(ligaments,key)&&isSheet(label)
  grain(T,g,muscular(key),sheet?outline(g):marks,label,sheet?SHEET:among(ligaments,key)?0:parts.length*3%4)
  const info=living?.parts.get(name+'/'+parts.length)
  g.info=info
  if(living&&among(LIVE,key))dress(g,info,parts.length)
  if(['trap','scap'].includes(key))g.setAttribute('grip',new T.BufferAttribute(info?.grip||new Uint8Array(n),1,true))
  parts.push(g)
 }
 return sets
}
// The file holds the left side only. The atlas is an exact mirror image.
function mirror(attributes,...indices){
 const flip=attr=>{const a=attr.array.slice();for(let i=0;i<a.length;i+=3)a[i]=-a[i];return new T.BufferAttribute(a,3)}
 const own={...attributes,position:flip(attributes.position),normal:flip(attributes.normal)}
 for(const k of ['flexA','flexB'])if(own[k]){const a=own[k].array.slice();for(let i=0;i<a.length;i+=4)a[i]=-a[i];own[k]=new T.BufferAttribute(a,4,own[k].normalized)}
 return indices.map(index=>{
  const a=index.array.slice()
  for(let i=0;i<a.length;i+=3){const k=a[i];a[i]=a[i+1];a[i+1]=k}
  return withIndex(T,own,a)
 })
}
// Joint centres in the same atlas frame as fitMatrix, left side in mm.
const joints={
 arm:[11,13,[172,113,-25],[222,-169,-30]],fore:[13,15,[222,-169,-30],[263,-411,17]],
 hand:[15,19,[263,-411,17],[305,-544,80]],
 thigh:[23,25,[98,-410,-22],[82,-837,-25]],leg:[25,27,[82,-837,-25],[91,-1200,-36]],
 foot:[27,31,[91,-1200,-36],[94,-1251,120]]
}
// Tips of the outer toes, with skin.
const BIG_TOE=[80,-1253,140],SMALL_TOE=[143,-1257,92]
// Estimated depth is exaggerated, so only this share of it is used.
const DEPTH=.42
const MOVES=()=>motion.on,FLAT=new T.Matrix3()
const V=T.Vector3,M=T.Matrix4
const binding={foreL:'fore',handL:'hand',legL:'leg',shoulder:'arm',elbow:'fore',wrist:'hand',pelvic:'thigh',knee:'leg',cartilage:'leg',ankle:'foot',footL:'foot'}
// Muscles that cross a joint follow the limb at one end and the trunk at the other.
const crossing={cuff:'arm',pecs:'arm',lat:'arm',glute:'thigh',hipM:'thigh',handT:'hand'}
// Only the tendon follows the arm. The chest wall lies beside the resting humerus,
// so weighting by distance would drag the whole muscle along when the arm is raised.
const tendon=x=>T.MathUtils.smoothstep(Math.abs(x),140,185)
// The muscles on the shoulder blade stay on it; only their insertions turn with the arm.
const insertion=x=>T.MathUtils.smoothstep(Math.abs(x),135,178)
// Hip muscles belong to the pelvis and spine down to the hip joint, then to the thigh bone.
const trochanter=(x,y)=>Math.max(T.MathUtils.smoothstep(-y,405,455),T.MathUtils.smoothstep(Math.abs(x),105,145)*T.MathUtils.smoothstep(-y,330,390))
// The broad back muscle lies on the ribs up to the armpit; only its tendon turns with the arm.
const armpit=(x,y)=>T.MathUtils.smoothstep(Math.abs(x),140,180)*T.MathUtils.smoothstep(y,-60,35)
const attachment={pecs:tendon,lat:armpit,cuff:insertion,hipM:trochanter}
export function headTransform(root,left,right,nose){
 const center=left.clone().lerp(right,.5)
 const earLine=left.clone().sub(right)
 const bodyScale=new V().setFromMatrixColumn(root,1).length()
 if(earLine.length()<bodyScale*30)return root.clone()
 const scale=T.MathUtils.clamp(earLine.length()/145,bodyScale*.72,bodyScale*1.34)
 const x=earLine.normalize()
 const y=new V().setFromMatrixColumn(root,1).normalize()
 const z=nose?nose.clone().sub(center):new V().setFromMatrixColumn(root,2)
 z.addScaledVector(x,-z.dot(x))
 if(z.length()<.001||z.z<=0)z.crossVectors(y,x)
 z.normalize()
 const up=new V().crossVectors(x,z).normalize()
 if(up.dot(y)<.25)return root.clone()
 const orientation=new M().makeBasis(x,up,z).scale(new V(scale,scale,scale))
 return orientation.setPosition(center).multiply(new M().makeTranslation(0,-302,12))
}
function articulate(mesh,root,points,base,dt){
 const {key,right}=mesh.userData
 const segment=joints[binding[key]||key.replace(/M$/,'')]
 const mat=root.clone()
 if(segment){
  const [start,end,a,b]=segment
  const from=points[start+Number(right)],to=points[end+Number(right)]
  if(!from||!to)return false
  const rest=([x,y,z])=>new V(right?-x:x,y,z).applyMatrix4(root)
  const origin=rest(a),axis=rest(b).sub(origin),dest=to.clone().sub(from)
  if(dest.length()<1||axis.length()<1)return false
  const scale=T.MathUtils.clamp(dest.length()/axis.length(),.15,1.8)
  axis.normalize()
  // Stretch along the bone only, then rotate to the tracked joint vector.
  const stretch=new M()
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)stretch.elements[i+4*j]+=(scale-1)*axis.getComponent(i)*axis.getComponent(j)
  const rotation=new M().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(axis,dest.normalize()))
  mat.premultiply(new M().makeTranslation(origin.negate())).premultiply(stretch).premultiply(rotation).premultiply(new M().makeTranslation(from))
 }else if(['head','face','brain'].includes(key)&&points[7]&&points[8]){
  mat.copy(headTransform(root,points[7],points[8],points[0]))
 }
 const gain=mesh.visible?1-Math.exp(-dt/34):1
 for(let i=0;i<16;i++)mesh.matrix.elements[i]+=(mat.elements[i]-mesh.matrix.elements[i])*gain
 mesh.matrixWorldNeedsUpdate=true
 return base.visible
}

 // The atlas supplies the carpals; the 19 individually sampled long bones
 // are driven by the 21 hand landmarks, independently of body pose.
 function handBoneEnd(name){
  const order=['first','second','third','fourth','fifth'].findIndex(n=>name.toLowerCase().includes(n))
  if(order<0)return null
  if(/metacarpal/i.test(name))return order===0?2:4*order+1
  if(!/phalanx/i.test(name))return null
  const joint=/proximal/i.test(name)?1:/middle/i.test(name)?2:3
  return order===0?(joint===1?3:4):4*order+1+joint
 }
 function createArticulatedHand(T,bones){
  const group=new T.Group(),V=T.Vector3,M=T.Matrix4
  const parts=bones.map(([end,start,pos,indices,length])=>{
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   geo.setAttribute('ao',new T.Float32BufferAttribute(new Float32Array(pos.length/3).fill(1),1))
   geo.setIndex(indices);geo.computeVertexNormals();grain(T,geo,false,null,'',FINGER)
   const mesh=new T.Mesh(geo);mesh.visible=false;mesh.renderOrder=2
   structures(mesh,[fingerName(end)],[pos.length/3],0,'hand')
   group.add(mesh)
   return {mesh,end,start,length}
  })

  function update(data,material,selected){
   const frames=data.frames||handJointFrames(T,bones,data)
   group.visible=!!frames&&!!material
   if(!group.visible)return false
   let count=0
   for(let i=0;i<parts.length;i++){
    const {mesh,end}=parts[i],frame=frames[i]
    mesh.visible=!!frame&&(selected===null||selected===end||!!selected.has?.(end))
    if(!mesh.visible)continue
    const {A,B,x,y,z,segmentScale,thickness}=frame
    mesh.material=material
    mesh.position.copy(A).lerp(B,.5)
    mesh.quaternion.setFromRotationMatrix(new M().makeBasis(x,y,z))
    mesh.scale.set(thickness,segmentScale*.96,thickness)
    count++
   }
   group.visible=count>0
   return group.visible
  }
  return {group,update,hide(){group.visible=false}}
 }


 // One joint frame is used by the bone render and by the soft-tissue palette.
 // rest and carpus, the atlas hand and the place of its wrist bones, tell where the metacarpals begin.
 export function handJointFrames(T,bones,data,rest,carpus){
  const V=T.Vector3,pts=data.points,wrist=pts[0],middle=pts[9]
  const lateral=pts[17].clone().sub(pts[5]),up=middle.clone().sub(wrist)
  const width=lateral.length(),height=up.length()
  if(width<2||height<2)return null
  lateral.normalize();up.normalize()
  const normal=new V().crossVectors(lateral,up).normalize()
  if(normal.lengthSq()<.5)return null
  const unit=.55*height/94+.45*width/68
  return bones.map(([end,start,,,length],i)=>{
   const A=pts[start].clone(),B=pts[end].clone()
   // The detector marks the base of the thumb at the skin, away from the trapezium that carries it, and
   // knows no base of the others. A metacarpal hardly moves at its base, so it stays on the wrist bones.
   if(rest&&carpus&&METACARPALS.has(end))A.copy(rest.joints[i].A).applyMatrix4(carpus)
   else if(start===0)A.lerp(B,.16).addScaledVector(B.clone().sub(middle),.23)
   if([4,8,12,16,20].includes(end))B.lerp(A,.09)
   const d=B.clone().sub(A),len=d.length()
   if(!Number.isFinite(len)||len<1)return null
   const y=d.normalize(),x=lateral.clone().addScaledVector(y,-lateral.dot(y))
   if(x.lengthSq()<.005)x.crossVectors(y,normal)
   if(x.lengthSq()<.005)return null
   x.normalize()
   const z=new V().crossVectors(x,y).normalize(),segmentScale=len/length
   const thickness=Math.max(unit*.60,Math.min(unit*1.28,segmentScale))*.93
   return {end,A,B,x,y,z,len,thickness,segmentScale}
  })
 }
 function buildHandRest(T,bones,side,labels,parts){
  const V=T.Vector3,M=T.Matrix4,centers=new Map(),geos=new Map()
  const wrist=new V(side==='r'?-263:263,-411,17)
  labels.forEach((name,i)=>{
   const end=handBoneEnd(name)
   if(end===null)return
   const attr=parts[i].attributes.position,c=new V(),v=new V()
   for(let j=0;j<attr.count;j++)c.add(v.fromBufferAttribute(attr,j))
   c.divideScalar(Math.max(1,attr.count));centers.set(end,c);geos.set(end,attr)
  })
  if(centers.size!==bones.length)return null
  const lateral=centers.get(17).clone().sub(centers.get(5)).normalize()
  const joints=bones.map(([end,start])=>{
   const c=centers.get(end),attr=geos.get(end),prev=centers.get(start)||wrist
   const outward=c.clone().sub(prev).normalize(),axis=outward.clone(),v=new V()
   // Principal direction of each original atlas bone (not a generic hand).
   for(let iter=0;iter<8;iter++){
    const next=new V(),step=Math.max(1,Math.floor(attr.count/384))
    for(let j=0;j<attr.count;j+=step){v.fromBufferAttribute(attr,j).sub(c);next.addScaledVector(v,v.dot(axis))}
    if(next.lengthSq()<1e-8)break
    axis.copy(next.normalize())
   }
   if(axis.dot(outward)<0)axis.negate()
   let lo=Infinity,hi=-Infinity
   for(let j=0;j<attr.count;j++){const d=v.fromBufferAttribute(attr,j).sub(c).dot(axis);lo=Math.min(lo,d);hi=Math.max(hi,d)}
   const A=c.clone().addScaledVector(axis,lo),B=c.clone().addScaledVector(axis,hi),length=hi-lo
   const x=lateral.clone().addScaledVector(axis,-lateral.dot(axis))
   if(x.lengthSq()<.001)x.crossVectors(axis,new V(0,0,1))
   if(x.lengthSq()<.001)x.crossVectors(axis,new V(0,1,0))
   x.normalize()
   const z=new V().crossVectors(x,axis).normalize()
   const inverse=new M().makeBasis(x,axis,z).setPosition(A.clone().lerp(B,.5)).invert()
   return {A,B,length,inverse}
  })
  if(joints.some(j=>!Number.isFinite(j.length)||j.length<.01))return null
  const palm=centers.get(5).clone().add(centers.get(9)).add(centers.get(13)).add(centers.get(17)).multiplyScalar(.25)
  const unit=Math.max(12,wrist.distanceTo(palm))
  return {joints,wrist,palm,unit}
 }
 function handPalette(T,rest,frames,root,previous){
  if(!rest||!frames)return null
  const M=T.Matrix4,V=T.Vector3,local=root.clone().invert()
  const matrices=previous?.length===20?previous:Array.from({length:20},()=>new M())
  for(let i=0;i<19;i++){
   const frame=frames[i],joint=rest.joints[i]
   if(!frame){matrices[i].identity();continue}
   const {A,B,x,y,z,len,thickness}=frame
   // Identical axes and joint endpoints to the bone rig, expressed in atlas-local space.
   matrices[i].copy(local).multiply(new M().makeBasis(x.clone().multiplyScalar(thickness),y.clone().multiplyScalar(len*.96/joint.length),z.clone().multiplyScalar(thickness)).setPosition(A.clone().lerp(B,.5))).multiply(joint.inverse)
  }
  matrices[19].identity()
  return matrices
 }
 // The wrist view bends between forearm, carpus and metacarpals. It leaves the fingers out, so the
 // forearm may use the place of a fingertip in the palette.
 const METACARPALS=new Set([2,5,9,13,17]),FOREARM=18
 function wristRest(rest,bones){
  const elbow=new V(Math.sign(rest.wrist.x)*joints.fore[2][0],joints.fore[2][1],joints.fore[2][2])
  const segments=rest.joints.map(({A,B},slot)=>({A,B,slot})).filter((_,i)=>METACARPALS.has(bones[i][0]))
  return {...rest,joints:[...segments,{A:elbow,B:rest.wrist.clone(),slot:FOREARM}]}
 }
 // Turns the forearm around the wrist, from its place in the atlas towards the elbow in the picture.
 // Without an elbow, or with one that cannot belong to this hand, the forearm slowly returns to a
 // straight wrist, in line with the middle finger's metacarpal. state.known, from 0 to 1, tells how far
 // the direction can be trusted: that guess is wrong for every second hand, so little of it is drawn.
 export function forearmPose(root,rest,elbow,middle,state,dt){
  const at=p=>p.clone().applyMatrix4(root),wrist=at(rest.wrist),straight=at(rest.joints.at(-1).A).sub(wrist)
  const full=straight.length(),goal=new T.Quaternion()
  const seen=[elbow,wrist.clone().lerp(middle,-2.6)].findIndex(place=>{
   if(!place||full<1)return false
   const d=place.clone().sub(wrist).setZ(0),flat=d.length()/full
   // What is missing on screen points towards or away from the camera, on the side the hand suggests.
   const lean=T.MathUtils.clamp(straight.z/(.2*full),-1,1)
   d.z=full*(1-T.MathUtils.smoothstep(flat,.8,.95))*Math.sqrt(Math.max(0,1-flat*flat))*lean
   const from=straight.clone().normalize(),long=d.length()/full,angle=from.angleTo(d.normalize())
   // No forearm is that long next to its hand and no wrist bends that far: the elbow is somebody else's.
   if(flat>1.7||angle>1.9)return false
   goal.setFromUnitVectors(from,d).slerp(new T.Quaternion(),1-T.MathUtils.smoothstep(long,.25,.5))
   return true
  })
  const known=seen===0?1:0,fresh=state.known===undefined||dt>400
  state.known=fresh?known:state.known+(known-state.known)*(1-Math.exp(-dt/(known?160:350)))
  // The bend is kept in the frame of the hand, which may turn quickly.
  const hand=new T.Quaternion().setFromRotationMatrix(new M().extractRotation(root)),bend=hand.clone().invert().multiply(goal).multiply(hand)
  if(!state.bend||dt>400)state.bend=bend
  else state.bend.slerp(bend,1-Math.exp(-dt/(seen?350:70)))
  const turn=hand.clone().multiply(state.bend).multiply(hand.clone().invert())
  return new M().makeTranslation(wrist).multiply(new M().makeRotationFromQuaternion(turn)).multiply(new M().makeTranslation(wrist.clone().negate())).multiply(root)
 }
 // Upper limit of the wrist view: with an unknown direction only the joint surfaces of radius and ulna stay.
 const WRIST_TOP=[-368,-285]
 // hold: weights prepared for this mesh, for parts that belong to a certain bone. See prepare in living.js.
 function bindHandWeights(T,geometry,rest,rigid,hold){
  const attr=geometry.attributes.position,indices=new Float32Array(attr.count*4),weights=new Float32Array(attr.count*4)
  const segments=rest.joints.concat([{A:rest.wrist,B:rest.palm,slot:19}]).map(({A,B,slot},i)=>{const dx=B.x-A.x,dy=B.y-A.y,dz=B.z-A.z;return {slot:slot??i,x:A.x,y:A.y,z:A.z,dx,dy,dz,den:Math.max(1e-8,dx*dx+dy*dy+dz*dz)}})
  const sigma=rest.sigma||Math.max(4,rest.unit*.12),variance=2*sigma*sigma,best=new Float64Array(4),ids=new Uint8Array(4)
  for(let k=0;k<attr.count;k++){
   if(hold?.slots[2*k]<255){
    const w=hold.share[k]
    indices[k*4]=hold.slots[2*k];indices[k*4+1]=hold.slots[2*k+1];weights[k*4]=1-w;weights[k*4+1]=w
    continue
   }
   if(typeof rigid==='function'){const w=rigid(attr.getX(k),attr.getY(k));indices[k*4+1]=19;weights[k*4]=w;weights[k*4+1]=1-w;continue}
   if(rigid){indices[k*4]=19;weights[k*4]=1;continue}
   const x=attr.getX(k),y=attr.getY(k),z=attr.getZ(k);best.fill(Infinity);ids.fill(19)
   for(let j=0;j<segments.length;j++){
    const s=segments[j],a=x-s.x,b=y-s.y,c=z-s.z,t=Math.max(0,Math.min(1,(a*s.dx+b*s.dy+c*s.dz)/s.den))
    const d=(a-t*s.dx)**2+(b-t*s.dy)**2+(c-t*s.dz)**2
    for(let i=0;i<4;i++)if(d<best[i]){for(let v=3;v>i;v--){best[v]=best[v-1];ids[v]=ids[v-1]}best[i]=d;ids[i]=s.slot;break}
   }
   let total=0
   for(let i=0;i<4;i++){const w=Math.exp(-(best[i]-best[0])/variance);indices[k*4+i]=ids[i];weights[k*4+i]=w;total+=w}
   // Tendon around the kneecap goes with it. The fourth place is never needed for anything near.
   const cap=hold?.cap[k]||0
   if(cap)total-=weights[k*4+3]
   for(let i=0;i<4;i++)weights[k*4+i]*=(1-cap)/total
   if(cap){indices[k*4+3]=EXTRA;weights[k*4+3]=cap}
  }
  geometry.setAttribute('handJoint',new T.BufferAttribute(indices,4))
  geometry.setAttribute('handWeight',new T.BufferAttribute(weights,4))
 }
 // A plain new Vector4 has 1 as its last value, which would mean a full bend.
 const NO_BEND=[0,1,2].map(()=>new T.Vector4(0,0,0,0)),NO_AXIS=[0,1,2].map(()=>new T.Vector3(1,0,0)),SAME=new T.Matrix3()
 export const DRIVES=32
 // Place in the palette of the kneecap or the radius.
 const EXTRA=3
 // Upper bone and trunk (or shoulder blade) for a muscle that pulls in a straight line, see rope in living-data.mjs.
 const STRAIGHT=17
 const REST_DRIVE=new Float32Array(4*DRIVES).map((_,i)=>i%4?0:1)
 // Steps for one vertex. skinned in this file does the same in JavaScript for the labels, so change both.
 //  1. pull: the belly of a muscle thickens and slides along its own course (flexA, flexB, drive).
 //  2. the forearm turns about the ulna, by the share in flexB.w.
 //  3. weighted mean of the bone matrices, then bends gives back what the mean loses at a bent joint.
 const SKIN=`attribute vec4 handJoint,handWeight,flexA,flexB;
 uniform float handSkinActive;uniform mat4 handMatrices[20];
 uniform vec4 turn,bendAt[3],drive[${DRIVES}];uniform vec3 turnAt,bendAxis[3];uniform mat3 bendIn,bendOut;
 vec3 turned(vec3 v,float a){float c=cos(a);return v*c+cross(turn.xyz,v)*sin(a)+turn.xyz*dot(turn.xyz,v)*(1.-c);}
 vec3 skinPlace,skinNormal;
 void skin(vec3 p,vec3 n){
  skinPlace=p;skinNormal=n;
  if(handSkinActive<.5)return;
  vec4 pull=drive[int(flexA.w+.5)];
  p+=flexA.xyz*(pull.x-1.)*.5+flexB.xyz*pull.y;
  vec3 q=p,m=n;
  float a=turn.w*(1.-flexB.w);
  if(abs(a)>.001){q=turnAt+turned(p-turnAt,a);m=turned(n,a);}
  vec3 sum=vec3(0.),cap=vec3(0.);skinNormal=vec3(0.);
  float at[4]=float[4](0.,0.,0.,0.),own=0.;
  for(int i=0;i<4;i++){
   float w=handWeight[i];
   if(w<=0.)continue;
   int j=int(handJoint[i]);
   bool fore=j==1;
   vec3 v=w*(handMatrices[j]*vec4(fore?q:p,1.)).xyz;
   skinNormal+=w*(mat3(handMatrices[j])*(fore?m:n));
   if(j==${EXTRA}&&bendAt[0].w+bendAt[1].w+bendAt[2].w>0.){cap+=v;own+=w;}
   else{sum+=v;if(j<3)at[j+1]+=w;else if(j==19)at[0]+=w;}
  }
  if(own<.999&&own>0.)sum/=1.-own;
  for(int i=0;i<3;i++){
   float both=at[i]+at[i+1];
   if(bendAt[i].w<.01||both<.02)continue;
   float w=at[i+1]/both,k=1./sqrt(1.-w*(1.-w)*2.*bendAt[i].w)-1.;
   vec3 d=bendIn*(sum-bendAt[i].xyz);
   d-=bendAxis[i]*dot(d,bendAxis[i]);
   // Fades out along the bone, where the mean loses nothing that matters.
   sum+=bendOut*d*k*both;
  }
  skinPlace=own>0.?sum*(1.-own)+cap:sum;
 }
 `
const p1=new T.Vector3(),p2=new T.Vector3(),p3=new T.Vector3(),p4=new T.Vector3()
// The same as skin in the shader above. Changes p, the place of that vertex before skinning.
export function skinned(mesh,vertex,p){
 const g=mesh.geometry.attributes,s=mesh.userData.handSkin.uniforms,joint=g.handJoint,weight=g.handWeight
 if(g.flexA){
  const i=4*Math.round(g.flexA.getW(vertex)),d=s.drive.value
  p.addScaledVector(p1.fromBufferAttribute(g.flexA,vertex),(d[i]-1)/2).addScaledVector(p1.fromBufferAttribute(g.flexB,vertex),d[i+1])
 }
 const line=s.turn.value,a=line.w*(1-(g.flexB?g.flexB.getW(vertex):1)),q=p2.copy(p)
 if(Math.abs(a)>.001)q.sub(s.turnAt.value).applyAxisAngle(p1.set(line.x,line.y,line.z),a).add(s.turnAt.value)
 const at=[0,0,0,0],sum=p3.set(0,0,0),cap=p4.set(0,0,0),bends=s.bendAt.value,any=bends[0].w+bends[1].w+bends[2].w>0
 let own=0
 for(let i=0;i<4;i++){
  const w=weight.getComponent(vertex,i),j=joint.getComponent(vertex,i)
  if(!(w>0))continue
  p1.copy(j===1?q:p).applyMatrix4(s.handMatrices.value[j])
  if(j===EXTRA&&any){cap.addScaledVector(p1,w);own+=w}
  else{sum.addScaledVector(p1,w);if(j<3)at[j+1]+=w;else if(j===19)at[0]+=w}
 }
 if(own<.999&&own>0)sum.divideScalar(1-own)
 for(let i=0;i<3;i++){
  const both=at[i]+at[i+1]
  if(bends[i].w<.01||both<.02)continue
  const w=at[i+1]/both,k=1/Math.sqrt(1-w*(1-w)*2*bends[i].w)-1,axis=s.bendAxis.value[i]
  p1.copy(sum).sub(p2.set(bends[i].x,bends[i].y,bends[i].z)).applyMatrix3(s.bendIn.value)
  p1.addScaledVector(axis,-p1.dot(axis)).applyMatrix3(s.bendOut.value)
  sum.addScaledVector(p1,k*both)
 }
 return p.copy(own>0?sum.multiplyScalar(1-own).add(cap):sum)
}
export function applyHandDeformation(T,mesh,skin,rigid=false){
  if(!skin){if(mesh.userData.handSkin)mesh.userData.handSkin.enabled.value=0;return}
  let state=mesh.userData.handSkin
  if(!state){
   // Clone only the material; keep the existing layer opacity/color uniforms shared.
   const original=mesh.material,material=original.clone()
   const uniforms={handSkinActive:{value:1},handMatrices:{value:skin.matrices},turn:{value:new T.Vector4()},turnAt:{value:new T.Vector3()},bendAt:{value:NO_BEND},bendAxis:{value:NO_AXIS},bendIn:{value:SAME},bendOut:{value:SAME},drive:{value:mesh.userData.drive||REST_DRIVE}}
   state={enabled:uniforms.handSkinActive,matrices:uniforms.handMatrices,uniforms,rest:null,rigid}
   material.uniforms={...original.uniforms,...uniforms}
   material.vertexShader=SKIN+material.vertexShader
    .replace(/void main\s*\(\s*\)\s*\{/, 'void main(){skin(position,normal);')
    .replace(/vec4\(position,\s*1\.\)/g,'vec4(skinPlace,1.)')
    .replace(/normalMatrix\s*\*\s*normal/g,'normalMatrix*skinNormal')
    .replace('live=vec2(0.)','live=handSkinActive>.5?drive[int(flexA.w+.5)].zw:vec2(0.)')
   mesh.material=material;mesh.userData.handSkin=state;mesh.frustumCulled=false
  }
  if(state.rest!==skin.rest||state.rigid!==rigid){bindHandWeights(T,mesh.geometry,skin.rest,rigid,skin.limb&&mesh.userData.hold);state.rest=skin.rest;state.rigid=rigid}
  const u=state.uniforms,line=skin.turn
  u.turn.value.set(...line?[line.axis.x,line.axis.y,line.axis.z,line.angle]:[0,1,0,0])
  if(line)u.turnAt.value.copy(line.at)
  u.bendAt.value=skin.bends?.map(b=>b.at)||NO_BEND;u.bendAxis.value=skin.bends?.map(b=>b.axis)||NO_AXIS
  u.bendIn.value=skin.bendIn||SAME;u.bendOut.value=skin.bendOut||SAME
  u.drive.value=skin.limb&&mesh.userData.drive||REST_DRIVE
  state.matrices.value=skin.matrices;state.enabled.value=1
 }


 // One rigid transform per visible anatomical segment, shared by every layer.
 // roll turns the bone about its own length, see hingeRoll.
 function limbSegment(T,spec,side,base,points,heelRest,unit,parent,from,to,roll=0){
  const V=T.Vector3,M=T.Matrix4,Q=T.Quaternion,offset=side==='r'?1:0
  const [start,end,a,b]=spec
  if(!from||!to)return null
  const rest=p=>new V(offset?-p[0]:p[0],p[1],p[2])
  const origin=rest(a),axis=rest(b).sub(origin).applyMatrix4(base),dest=to.clone().sub(from)
  // With both edges of the toes known in depth, the foot has a direction and a tilt of its own.
  const small=start===27&&points[33+offset]
  let toes=null
  if(small){
   const tip=rest(BIG_TOE).add(rest(SMALL_TOE)).multiplyScalar(.5).sub(origin).applyMatrix4(base)
   const mid=to.clone().add(small).multiplyScalar(.5).sub(from),wide=small.clone().sub(to)
   mid.z/=DEPTH;wide.z/=DEPTH
   // After a jump the points settle one by one. Until they form a foot again, go by the big toe.
   const spread=wide.length()/mid.length(),size=mid.length()/unit/tip.length()
   if(spread>.25&&spread<.75&&size>.6&&size<1.5&&Math.abs(mid.dot(wide))<.75*mid.length()*wide.length()){toes=wide;axis.copy(tip);dest.copy(mid)}
  }
  // A bone keeps its length. What is missing on screen points towards or away from the camera.
  const full=.97*unit*axis.length(),flat=Math.hypot(dest.x,dest.y)
  // People's limbs differ from the atlas by several percent. Reading that as a tilt would
  // turn a hanging arm by 25 degrees, so only a clear shortening counts.
  const tilted=1-T.MathUtils.smoothstep(flat/full,.8,.95)
  const depth=tilted*Math.sqrt(Math.max(0,full*full-flat*flat)),lean=T.MathUtils.clamp(dest.z/(.2*full),-1,1)
  if(!toes)dest.z=depth*lean
  const length=unit*axis.length(),target=dest.length(),resting=axis.clone().transformDirection(base.clone().invert())
  if(length<1e-5||target<2||!Number.isFinite(target/length))return null
  const scale=target/length
  if(scale<.08||scale>6)return null
  const y=axis.normalize(),next=dest.normalize()
  // The shortest turn from the resting pose is undefined for a raised arm or a fully bent
  // elbow. Going through the parent bone, or sideways for the shoulder, avoids the jump.
  let spin
  if(parent){
   const carried=y.clone().applyQuaternion(parent)
   spin=new Q().setFromUnitVectors(carried,next).multiply(parent)
  }else if(start===11){
   const out=new V(offset?-1:1,0,0).applyMatrix4(base).normalize()
   spin=new Q().setFromUnitVectors(out,next).multiply(new Q().setFromUnitVectors(y,out))
  }else spin=new Q().setFromUnitVectors(y,next)
  if(roll)spin.premultiply(new Q().setFromAxisAngle(next,roll))
  let turn=new M().makeRotationFromQuaternion(spin)
  // Ankle + toe determine the long axis; the detected heel supplies the roll.
  const heel=points[29+offset]
  if(start===27&&(toes||heel&&heelRest)){
   const u=(toes?rest(SMALL_TOE).sub(rest(BIG_TOE)):heelRest.clone().sub(origin)).applyMatrix4(base),v=toes||heel.clone().sub(from)
   u.addScaledVector(y,-u.dot(y));v.addScaledVector(next,-v.dot(next))
   if(u.length()>2&&v.length()>2*unit){
    u.normalize();v.normalize()
    turn=new M().makeBasis(v,next,new V().crossVectors(v,next).normalize()).multiply(new M().makeBasis(u,y,new V().crossVectors(u,y).normalize()).invert())
   }
  }
  // Somebody looking down at a foot sees the shin upside down. The shortest turn from the resting pose is
  // undefined there, but the shin faces the viewer and the way the toes point, about halfway if they differ.
  const ankle=points[27+offset],tip=points[31+offset],outer=points[33+offset]
  if(start===25&&!parent&&next.y>.2&&ankle&&tip&&outer){
   const u=rest(BIG_TOE).add(rest(SMALL_TOE)).multiplyScalar(.5).sub(rest(b)).applyMatrix4(base),v=tip.clone().add(outer).multiplyScalar(.5).sub(ankle)
   v.z/=DEPTH;u.addScaledVector(y,-u.dot(y)).normalize();v.addScaledVector(next,-v.dot(next)).normalize()
   const facing=new V(0,0,1).addScaledVector(next,-next.z)
   if(facing.length()>.3)v.add(facing.normalize()).normalize()
   turn=new M().makeBasis(v,next,new V().crossVectors(v,next)).multiply(new M().makeBasis(u,y,new V().crossVectors(u,y)).invert())
  }
  // Same thickness on every side of the bone; only the length follows the joints.
  const place=thick=>{
   const size=new M().makeScale(thick,thick,thick)
   for(let i=0;i<3;i++)for(let j=0;j<3;j++)size.elements[i+4*j]+=(scale-thick)*y.getComponent(i)*y.getComponent(j)
   return new M().makeTranslation(origin.negate()).premultiply(base).premultiply(size.premultiply(new M().makeScale(unit,unit,unit))).premultiply(turn).premultiply(new M().makeTranslation(from))
  }
  return {place:thick=>{const m=place(thick);origin.negate();return m},spin,next,rest:resting}
 }
 // Orientation of the trunk without its proportions. Limbs must not inherit a trunk
 // that is wider than it is deep, or they flatten as they turn.
 function limbBase(T,root){
  const V=T.Vector3,x=new V(),y=new V(),z=new V()
  root.extractBasis(x,y,z)
  y.normalize();x.addScaledVector(y,-x.dot(y)).normalize()
  const w=new V().crossVectors(x,y)
  if(w.dot(z)<0)w.negate()
  return new T.Matrix4().makeBasis(x,y,w)
 }
 function createLimbRests(T,specs){
  const V=T.Vector3,rests={}
  for(const side of ['l','r'])for(const chain of [['arm','fore','hand'],['thigh','leg','foot']]){
   const p=a=>side3(a,side==='r')
   // Skin is shared out along the lines between the true joint centres.
   const line=chain[0]==='arm'?[PIVOT.shoulder,PIVOT.elbow,PIVOT.wrist,specs.hand[3]]:[PIVOT.hip,[76,-822,-32],PIVOT.ankle,specs.foot[3]]
   const joints=chain.map((key,slot)=>({A:p(line[slot]),B:p(line[slot+1]),slot,key}))
   const wrist=joints[0].A.clone(),palm=new V(0,wrist.y,wrist.z)
   rests[chain[0]+'.'+side]={joints,wrist,palm,unit:joints[0].A.distanceTo(joints[0].B),sigma:chain[0]==='arm'?22:28}
  }
  return rests
 }
 function limbSegmentKey(key,binding){
  return crossing[key]||binding[key]||key.replace(/M$/,'')
 }
 // Bones that are not one rigid piece: the kneecap glides on the thigh bone, the radius turns about the ulna.
 const JOINTED={thigh:label=>/^Patella/.test(label)?3:0,fore:label=>/^Radius/.test(label)?3:1}
 function buildLimbRig(T,specs,root,points,rests,heels,partial,cache,trunks,sizing,{memory,hands={},dt=0,moves=true}={}){
  const poses=new Map(),warps=new Map(),found={}
  if(!root)return {poses,warps,found}
  const local=root.clone().invert(),M=T.Matrix4,V=T.Vector3,Q=T.Quaternion,base=limbBase(T,root)
  const unit=sizing?.unit||new V().setFromMatrixColumn(root,1).length()
  // The picture of a front camera is mirrored, and so is the sense of every turn in it.
  const hand=Math.sign(base.determinant()),bendIn=linear(root),bendOut=bendIn.clone().invert()
  for(const side of ['l','r'])for(const chain of [['arm','fore','hand'],['thigh','leg','foot']]){
   const id=chain[0]+'.'+side,rest=rests[id],right=side==='r',o=Number(right),arm=chain[0]==='arm'
   const mind=memory[id]??=limbMemory()
   const ends=chain.map(key=>[points[specs[key][0]+o],points[specs[key][1]+o]].map(p=>p?.clone()))
   let turn=arm?mind.turn.angle:0,roll=0,segments
   // Later segments of a chain lean on the ones before them.
   const place=()=>{
    let parent=null
    return chain.map((key,i)=>{
     let spec=specs[key],carried=parent
     // The hand sits on the radius, so its middle moves around the ulna.
     if(moves&&key==='fore'&&turn)spec=[spec[0],spec[1],spec[2],side3(side3(spec[3],right).applyMatrix4(radiusTurn(turn,right)).toArray(),right).toArray()]
     if(moves&&key==='hand'&&turn&&segments?.[1]&&parent)carried=new Q().setFromAxisAngle(segments[1].next,turn*hand*(right?-1:1)).multiply(parent)
     const segment=limbSegment(T,spec,side,base,points,heels[side],unit,carried,ends[i][0],ends[i][1],i?0:roll)
     parent=segment?.spin||parent
     return segment
    })
   }
   segments=place()
   if(moves&&segments[0]&&segments[1]){
    const hinge=spin3(arm?HINGE.elbow:HINGE.knee,right).applyMatrix4(base).applyQuaternion(segments[0].spin)
    roll=hingeRoll(mind,segments[0].next,segments[1].next,hinge,hand,dt,!arm)
    segments=place()
   }
   if(moves&&arm&&segments[1]){
    const seen=hands[side]?.points,a=seen?seen[5]:points[19+o],b=seen?seen[17]:points[17+o]
    const palm=a&&b?b.clone().sub(a):null
    if(palm)palm.z/=DEPTH
    const across=side3(KNUCKLES,right).applyMatrix4(base).applyQuaternion(segments[1].spin)
    turn=forearmTurn(mind,segments[1].next,across,palm,hand,right,dt,55*unit)
    segments=place()
   }
   // Neighbouring bones meet in the true centre of their joint. The detector gives one point per joint, and
   // each of the two bones takes half of what is missing.
   if(moves)for(let round=0;round<2;round++){
    let any=false
    for(const i of [0,1]){
     const p=side3(arm?[PIVOT.elbow,PIVOT.wrist][i]:[PIVOT.knee,PIVOT.ankle][i],right)
     if(arm&&i||!segments[i]||!segments[i+1])continue
     const gap=p.clone().applyMatrix4(segments[i].place(1)).sub(p.applyMatrix4(segments[i+1].place(1)))
     if(gap.length()>60*unit)continue
     ends[i][1].addScaledVector(gap,-.5);ends[i+1][0].addScaledVector(gap,.5);any=true
    }
    // The head of the thigh bone stays in its socket.
    if(!arm&&segments[0]&&partial!=='local'&&!round){
     const lever=side3(PIVOT.hip,right).sub(side3(specs.thigh[2],right)).applyMatrix4(base).multiplyScalar(unit)
     ends[0][0].add(lever).sub(lever.applyQuaternion(segments[0].spin));any=true
    }
    if(any)segments=place()
   }
   // Muscles take the measured girth. Bones vary much less between people.
   const frames=chain.map((key,i)=>{
    const segment=segments[i]
    if(!segment)return null
    const girth=sizing?.girth[key]||1
    // Never thicker than the muscles around them, and a little behind, or joints show through.
    const bones=segment.place(Math.min(girth,T.MathUtils.clamp(girth**.4,.88,1.15)))
    bones.elements[14]-=6*unit
    poses.set(key+'.'+side,bones)
    return segment.place(girth)
   })
   if(!frames.some(Boolean))continue
   const matrices=cache[id]??=Array.from({length:20},()=>new M())
   // If an adjacent segment is outside the image, use its closest visible parent
   // for the boundary weights; never display an untracked segment itself.
   for(let i=0;i<3;i++){
    const fallback=frames[i]||frames.reduce((best,m,j)=>m&&(!best||Math.abs(j-i)<Math.abs(best.j-i))?{m,j}:best,null)?.m
    matrices[i].copy(local).multiply(fallback)
   }
   matrices[19].identity()
   const trunk=chain[0]===trunks.chain&&trunks[side]
   if(trunk)matrices[19].copy(local).multiply(trunk)
   else if(partial==='local'||!frames[0])matrices[19].copy(local).multiply(frames.find(Boolean))
   else if(arm&&partial!=='local'&&sizing){
    const {out,lift,push}=sizing.shoulder[side]
    const aside=new T.Vector3(push*unit,0,0).applyMatrix4(local.clone().setPosition(0,0,0))
    matrices[19].makeTranslation((side==='r'?-out:out)+aside.x,.85*lift[3]+aside.y,aside.z)
   }
   // Muscles that come from the shoulder blade turn with it, the broad ones from the ribs and spine do not.
   const plain=matrices[19].clone()
   let blade=null
   if(moves&&arm&&segments[0]){
    blade=bladeTurn(segments[0].next.angleTo(new V(0,-1,0).transformDirection(base)),right)
    matrices[19].multiply(aboutShoulder(blade,right))
   }
   // The same two bones again for what is stretched straight between them: bends leaves these places alone.
   matrices[STRAIGHT].copy(matrices[0]);matrices[STRAIGHT+1].copy(matrices[19])
   const bend=segments[0]&&segments[1]?segments[0].next.angleTo(segments[1].next):0
   const extra=!moves?new M():arm?radiusTurn(turn,right):patellaTurn(bend,right)
   matrices[EXTRA].copy(matrices[1]).multiply(extra)
   const skin={rest,matrices,side,limb:true}
   if(moves){
    const spins=segments.map(s=>s?.spin),still=new Q()
    if(arm&&spins[1])spins[1]=new Q().setFromAxisAngle(segments[1].next,turn*hand*(right?-1:1)).multiply(spins[1])
    // Between trunk and limb, at the elbow or knee, at the wrist or ankle.
    if(blade)still.setFromRotationMatrix(base.clone().multiply(new M().setFromMatrix3(blade)).multiply(base.clone().invert()))
    skin.bends=[[still,spins[0],arm?PIVOT.shoulder:PIVOT.hip,0],[segments[0]?.spin,segments[1]?.spin,arm?PIVOT.elbow:PIVOT.knee,1],[spins[1],spins[2],arm?PIVOT.wrist:PIVOT.ankle,2]].map(([a,b,p,i])=>{
     if(!a||!b||!frames[i]||i&&!frames[i-1])return {at:new T.Vector4(0,0,0,0),axis:new V(1,0,0)}
     const {axis,loss}=jointBend(a,b),at=side3(p,right).applyMatrix4(matrices[i])
     if(i===2&&arm)at.copy(side3(p,right).applyMatrix4(matrices[2]))
     return {at:new T.Vector4(at.x,at.y,at.z,loss),axis}
    })
    skin.bendIn=bendIn;skin.bendOut=bendOut
    if(arm)skin.turn=forearmLine(turn,right)
   }
   found[id]={blade,bend,turn,roll,segments:segments.map(s=>s&&{next:s.next,spin:s.spin,rest:s.rest}),hand,base,right,unit,wrist:arm&&segments[1]?new Q().setFromAxisAngle(segments[1].next,turn*hand*(right?-1:1)).multiply(segments[1].spin):null,ankle:arm?null:ends[1][1],matrices}
   // The chest muscle keeps its origin on the breastbone while the shoulder rises.
   if(arm)warps.set('pecs.'+side,{...skin,matrices:cache['pecs.'+side]=matrices.map((m,i)=>i===19?partial!=='local'?new M():plain:m)})
   if(arm)warps.set('lat.'+side,{...skin,matrices:cache['lat.'+side]=matrices.map((m,i)=>i===19?plain:m)})
   frames.forEach((m,i)=>{if(m)warps.set(chain[i]+'.'+side,skin)})
   for(const key of ['thigh','fore']){
    const own=poses.get(key+'.'+side),next=poses.get('leg.'+side)
    if(!chain.includes(key)||!own)continue
    const list=cache['bone.'+key+'.'+side]??=Array.from({length:20},()=>new M()),at=local.clone().multiply(own)
    for(const i of [0,1,EXTRA])list[i].copy(at)
    if(key==='fore')list[EXTRA].multiply(extra)
    else if(next&&moves)list[EXTRA].copy(local).multiply(next).multiply(extra)
    warps.set('bone.'+key+'.'+side,{rest,matrices:list,side,limb:true})
   }
  }
  return {poses,warps,found}
 }

// Opacity of each side when the trunk is turned. The far shoulder, arm and leg lie behind
// the body, where the camera cannot see them and their detected position is a guess.
const legs=['thigh','leg','foot']
export const sideFade=(fade,zone,side)=>!fade?.[side]?1:legs.includes(zone)?fade[side].thigh:joints[zone]?fade[side].arm:fade[side].trunk
export function farSide(root,points,unit){
 const fade={l:{trunk:1,arm:1,thigh:1},r:{trunk:1,arm:1,thigh:1}}
 if(!root||!unit)return fade
 const x=new V().setFromMatrixColumn(root,0),turn=x.z/x.length()
 const angle=Math.abs(turn),far=turn>0?'r':'l',o=far==='r'?1:0
 // The far half of the chest stays in sight much longer than the arm behind it.
 fade[far].trunk=1-.9*T.MathUtils.smoothstep(angle,.85,.98)
 for(const [key,a,b] of [['arm',11,13],['thigh',23,25]]){
  // A limb held clear of the near one is in plain view.
  const middle=k=>points[a+k]&&points[b+k]?points[a+k].clone().lerp(points[b+k],.7).setZ(0):null
  const p=middle(o),q=middle(1-o)
  let hidden=T.MathUtils.smoothstep(angle,.55,.85),clear=p&&q?T.MathUtils.smoothstep(p.distanceTo(q)/unit,90,170):0
  if(key==='arm'&&p){
   // Outside the outline of the turned trunk, or above the shoulders.
   const v=root.elements,axis=new V(v[4],v[5],0).normalize(),d=p.clone().sub(new V(v[12],v[13],0))
   const height=d.dot(axis)/unit,aside=d.addScaledVector(axis,-d.dot(axis)).length()/unit
   const trunk=Math.hypot(150*Math.sqrt(1-angle*angle),105*angle)
   hidden=T.MathUtils.smoothstep(angle,.2,.45)
   clear=Math.max(T.MathUtils.smoothstep(aside-trunk,-60,-25),T.MathUtils.smoothstep(height,90,150))
  }
  fade[far][key]=1-.9*hidden*(1-clear)
 }
 return fade
}

// Somebody turning quickly passes from one state to the other within two or three pictures.
// Let the far side come and go a little slower than that, or it looks like a flash.
export function easeSides(shown,goal,dt){
 if(!shown||dt>400)return goal
 const k=1-Math.exp(-dt/150)
 for(const side of ['l','r'])for(const key of Object.keys(goal[side])){const was=shown[side][key];goal[side][key]=was+(goal[side][key]-was)*k}
 return goal
}

export function wholeBody(head,torso,material,update,warp){
 const scene=new T.Scene(),group=new T.Group(),ar=new T.Scene()
 scene.add(group)
 const controls=document.querySelector('#whole'),menu=document.querySelector('#wholeView')
 const working={},living=life(),limbs2={fore:'arm',hand:'arm',leg:'thigh',foot:'thigh'}
 const checks={},entries=[],handRest={},handMatrices={},wristRests={},wristMatrices={},limbRests=createLimbRests(T,joints),limbMatrices={},heelRest={}
 const find=document.querySelector('#findPart'),matches=document.querySelector('#matchPart')
 function clear(){find.value='';matches.hidden=true;matches.replaceChildren()}
 find.oninput=()=>{
  const words=fold(find.value.trim()).split(/\s+/)
  matches.hidden=!find.value.trim()
  matches.replaceChildren(new Option('Chọn kết quả…',''))
  entries.forEach(({text,name},i)=>{if(words.every(w=>text.includes(w)))matches.add(new Option(name,String(i)))})
  if(matches.options.length===1)matches.options[0].text='Không tìm thấy cấu trúc'
 }
 matches.oninput=()=>{
  if(!matches.value)return
  const entry=entries[+matches.value]
  menu.value='-1'
  document.querySelector('#netSolo').checked=false
  document.querySelectorAll('#networks input').forEach(i=>i.checked=false)
  document.querySelector('#bodySide').value=''
  for(const [k,input] of Object.entries(checks))input.checked=k===entry.mesh.userData.key
 }
 function register(mesh,labels,parts,low){
  if(mesh.userData.key==='hand')handRest[mesh.userData.side]=buildHandRest(T,fingerBones,mesh.userData.side,labels,parts)
  if(mesh.userData.key==='foot'){const i=labels.findIndex(n=>/calcaneus/i.test(n));if(i>=0){parts[i].computeBoundingBox();heelRest[mesh.userData.side]=parts[i].boundingBox.getCenter(new V())}}
  const {key}=mesh.userData,layer=muscular(key)?MUSCLE:among(ligaments,key)?LIGAMENT:0
  structures(ar.children.at(-1),mesh.userData.source?[mesh.userData.source]:labels,parts.map(p=>p.attributes.position.count),layer,key)
  const copy=ar.children.at(-1),living=parts.map((p,index)=>({info:p.info,label:labels[index],key,index}))
  if(mesh.userData.side&&parts.some(p=>p.info))prepare(copy,living.filter(l=>l.info),parts)
  if(mesh.userData.side&&key in JOINTED){
   const slots=[]
   labels.forEach((name,i)=>{const j=JOINTED[key](name);for(let k=0;k<parts[i].attributes.position.count;k++)slots.push(j,j)})
   ar.children.at(-1).userData.hold={slots:Uint8Array.from(slots),share:new Float32Array(slots.length/2),cap:[]}
  }
  let start=0,offset=0
  labels.forEach((name,i)=>{
   const count=parts[i].index.count,small=low[i].index.count
   const text=indexName(name+' '+mesh.name)
   entries.push({mesh,name:name.replace(/\.l$/,' (T)').replace(/\.r$/,' (P)'),text,start,count,offset,small})
   start+=count;offset+=small
  })
 }
 // What living.js needs of one mesh, and the bones that its ligaments hang on.
 function prepare(copy,list,parts){
  const drive=copy.userData.drive=REST_DRIVE.slice(),zone=limbSegmentKey(copy.userData.key,binding),id=(limbs2[zone]||zone)+'.'+copy.userData.side
  for(const l of list){l.drive=drive;(working[id]??=[]).push(l)}
  const n=parts.reduce((s,p)=>s+p.attributes.position.count,0),slots=new Uint8Array(2*n).fill(255),share=new Float32Array(n),cap=new Float32Array(n)
  let at=0,any=false
  for(const {info,attributes} of parts){
   const count=attributes.position.count
   for(let k=0;k<count;k++){
    if(info?.slots){slots[2*(at+k)]=info.slots[0];slots[2*(at+k)+1]=info.slots[1];share[at+k]=info.share?info.share[k]/255:0;any=true}
    if(info?.cap){cap[at+k]=info.cap[k]/255;any=true}
   }
   at+=count
  }
  if(any)copy.userData.hold={slots,share,cap}
 }
 function choose(keys){
  clear()
  for(const [k,input] of Object.entries(checks))input.checked=keys.split(' ').includes(k)
 }
 views.forEach(([title],i)=>menu.add(new Option(title,i)))
 menu.oninput=()=>choose(views[Number(menu.value)][1])
 const anatomyList=document.createElement('details');anatomyList.id='anatomyList';anatomyList.innerHTML='<summary>Danh sách cấu trúc chi tiết</summary>';controls.append(anatomyList)
 for(const [key,title] of Object.entries(regions)){
  const row=document.createElement('div')
  row.className='part'
  row.innerHTML='<label>'+title+'<input type="checkbox"></label><button>Xem riêng</button>'
  checks[key]=row.querySelector('input')
  checks[key].oninput=()=>{clear();menu.value='-1'}
  row.querySelector('button').onclick=()=>{menu.value='-1';choose(key);update()}
  anatomyList.append(row)
 }
 function add(mesh,key,side='',light=mesh.geometry,blade=false){
  mesh.userData={key,side,right:side==='r'}
  mesh.name=regions[key]+(side?side==='r'?' phải':' trái':'')
  // The camera view shares this material and fades the far side of a turned body.
  mesh.onBeforeRender=()=>{mesh.material.uniforms.sideFade.value=1}
  group.add(mesh)
  const copy=mesh.clone()
  if(['core','chest','lumbar','ribs','girdle','sternum','hip','sacrum','organs','girdleL','hipL','spineL','abs','trap','scap','neckM','deep','neck'].includes(key))warp.attach(copy,blade?'blade':['girdle','girdleL'].includes(key)?'shoulder':['trap','scap','neckM'].includes(key)?'ridge':['hip','sacrum','hipL'].includes(key)?'pelvis':['deep','spineL'].includes(key)?'vessel':'')
  copy.geometry=light
  mesh.scanGeometry=light
  // Same vertices with every triangle, for devices that can draw them.
  const whole=new T.BufferGeometry()
  for(const [name,attr] of Object.entries(mesh.geometry.attributes))whole.setAttribute(name,attr)
  whole.setIndex(mesh.geometry.index)
  copy.levels=[light,whole]
  copy.matrixAutoUpdate=false;copy.visible=false
  ar.add(copy)
 }
 async function load(){
  const [sets,lod]=await Promise.all([limbs(),readLOD().catch(()=>g=>g)])
  const groups=new Map()
  // Simplified indices are stored in file order, so pair them up before regrouping.
  for(const [file,parts] of sets)parts.forEach((part,i)=>{
   const label=catalog[file][i],light=lod(part)
   const put=(name,label,part,light)=>{
    if(!groups.has(name))groups.set(name,{parts:[],low:[],labels:[]})
    const g=groups.get(name)
    g.parts.push(part);g.low.push(light);g.labels.push(label)
   }
   const set=file==='ankle.l'&&!ankleJoint.test(label)?'footL.l':file
   put(set,label,part,light)
   if(set.endsWith('.l')){
    const [other,small]=mirror(part.attributes,part.index,light.index)
    other.info=part.info
    put(set.slice(0,-1)+'r',label.slice(0,-1)+'r',other,small)
   }
  })
  for(const [name,{parts,low,labels}] of groups){
   const [key,side='']=name.split('.'),m=material.clone()
   m.uniforms.tissueType.value=among(muscle,key)?2:among(ligaments,key)||key==='cartilage'?3:0
   if(m.uniforms.tissueType.value===3)m.side=T.DoubleSide
   const geo=mergeGeometries(parts)
   const small=mergeGeometries(low)
   for(const [name,attr] of Object.entries(geo.attributes))small.setAttribute(name,attr)
   add(new T.Mesh(geo,m),key,side,small)
   register(group.children.at(-1),labels,parts,low)
  }
  for(const source of torso.children){
   const {layer:i,side}=source.userData,m=source.clone()
   m.material=m.material.clone()
   if(!m.geometry.attributes.fibre)grain(T,m.geometry,[7,15,16,17].includes(i))
   const key=i===0?'sternum':i===8?'girdle':i===9&&/ L\d|L1$/.test(source.name)?'lumbar':[9,10].includes(i)?'chest':[7,15,17].includes(i)?'core':'organs'
   add(m,key,key==='girdle'?side:'',lod(m.geometry),/^Scapula/.test(source.userData.source))
   m.name=source.name;m.userData.source=source.userData.source
   register(m,[m.name],[m.geometry],[ar.children.at(-1).geometry])
  }
  shaped(group,ar)
 }
 // The lens looks at every layer. Its shader decides what is seen where.
 const strength=i=>settings.enabled[i]?settings.opacity[i]:needs.has(i)||lens.on&&i!==6?1:0
 function sync(x,alpha,light){
  sinews=!strength(MUSCLE)&&strength(TENDON)>0&&!matches.value
  const box=new T.Box3()
  const kneeView=menu.value==='12'
  const side=document.querySelector('#bodySide').value
  const picked=matches.value?entries[+matches.value]:null
  for(const [i,m] of group.children.entries()){
   const single=picked?.mesh===m
   if(m.geometry.drawRange.count!==Infinity||single){
    m.geometry.setDrawRange(single?picked.start:0,single?picked.count:Infinity)
    ar.children[i].geometry.setDrawRange(single?from(picked):0,single?size(picked):Infinity)
   }
   const key=m.userData.key
   m.visible=(!picked||single)&&checks[key].checked&&(!side||!m.userData.side||m.userData.side===side)
   const u=m.material.uniforms,isBone=bone.split(' ').includes(key),isMuscle=among(muscle,key),band=u.tissueType.value===3
   // A muscle carries two layers, its flesh and its tendons.
   const shown=(isMuscle?key==='handT'?[TENDON]:[MUSCLE,TENDON]:[among(ligaments,key)?LIGAMENT:0]).map(strength)
   m.visible=m.visible&&shown.some(Boolean)
   u.layerAlpha.value=Math.min(...shown.filter(Boolean),1)
   if(isMuscle){
    u.parts.value.set(shown.length>1?shown[0]:0,shown.at(-1))
    // With part of it missing, one looks into the open end.
    m.material.side=shown.every(Boolean)?T.FrontSide:T.DoubleSide
   }
   if(band)u.parts.value.x=strength(0)
   u.span.value.fromArray(!picked&&views[menu.value]?.[2]||everywhere)
   if(!['core','organs'].includes(key)&&!/đĩa|intervertebral/i.test(m.name))u.ink.value.set(isBone?(x?'#b6e5ff':'#f3e6ce'):isMuscle?'#a9483d':'#ef91a6')
   if(/đĩa/i.test(m.name))u.ink.value.set(x?'#91b4bf':'#b9c6c4')
   if(band)u.ink.value.set(key==='cartilage'?'#60ccdb':'#f3bf65')
   u.x.value=x;u.brightness.value=light;u.strength.value=alpha*(isMuscle?.42:1)
   m.material.depthWrite=!x&&u.layerAlpha.value===1
   m.renderOrder=band?4:isMuscle?3:isBone?2:1
   if(!m.visible)continue
   if(!m.geometry.boundingBox)m.geometry.computeBoundingBox()
   if(single){
    const g=m.geometry,v=new V()
    for(let j=picked.start;j<picked.start+picked.count;j++)box.expandByPoint(v.fromBufferAttribute(g.attributes.position,g.index.getX(j)))
   }else box.union(m.geometry.boundingBox)
  }
  if(kneeView){
   const cx=side==='l'?82:side==='r'?-82:0
   box.setFromCenterAndSize(new V(cx,-836,-25),new V(side?158:320,side?188:320,155))
  }
  if(!box.isEmpty()){
   const size=box.getSize(new V())
   group.scale.setScalar(220/Math.max(size.x,size.y,size.z))
   group.position.copy(box.getCenter(new V())).multiplyScalar(-group.scale.x)
  }
 }
 const fingerRigs={},limbMinds={}
 let handRig=null
 const anchor=new T.Group()
 anchor.matrixAutoUpdate=false
 let detail=0,sinews=false,current=''
 // Tendons alone need only a small share of the triangles of their muscles.
 function tendons(g){
  if(g.sinews)return g.sinews
  const mark=g.attributes.fibre,index=g.index.array,kept=[]
  for(let i=0;i<index.length;i+=3)if([0,1,2].some(k=>mark.getW(index[i+k])%256<100))kept.push(index[i],index[i+1],index[i+2])
  return g.sinews=withIndex(T,g.attributes,g.attributes.position.count>65535?Uint32Array.from(kept):Uint16Array.from(kept))
 }
 function sharpen(level){
  if(level+'/'+sinews===current)return
  detail=level;current=level+'/'+sinews
  for(const m of ar.children){
   const full=m.levels?.[level],next=full&&sinews&&among(muscle,m.userData.key)?tendons(full):full
   if(!next)continue
   // Skin weights are added while tracking, so carry them over.
   for(const [name,attr] of Object.entries(m.geometry.attributes))next.setAttribute(name,attr)
   m.geometry=next
  }
 }
 const from=e=>detail?e.start:e.offset,size=e=>detail?e.count:e.small
 function track(lm,point,root,r,cam,dt,net,offset,partial,handData,details,pass,sizing){
  sharpen(net.rich?1:0)
  for(const rig of Object.values(fingerRigs))rig.hide()
  handRig?.hide()
  const picked=matches.value?entries[+matches.value]:null
  let rigVisible=false
  const frames=partial==='hand'&&root&&handData?handJointFrames(T,fingerBones,handData,handRest[handData.side],root):null
  if(frames)handData.frames=frames
  const rest=frames&&handRest[handData.side]
  const matrices=rest?handPalette(T,rest,frames,root,handMatrices[handData.side]):null
  if(matrices)handMatrices[handData.side]=matrices
  const skin=matrices?{rest,matrices,side:handData.side}:null
  // The wrist view adds the lower end of the forearm, with one skin for everything that crosses the joint.
  const wrist=skin&&settings.index===WRIST?{side:skin.side,rest:wristRests[skin.side]??=wristRest(rest,fingerBones)}:null
  let forearm=null
  if(wrist){
   forearm=forearmPose(root,wrist.rest,handData.elbow,handData.points[9],handData.memory,dt)
   wrist.matrices=wristMatrices[wrist.side]=matrices.slice()
   wrist.matrices[FOREARM]=root.clone().invert().multiply(forearm)
  }
  anchor.userData.handWarp=skin
  anchor.userData.handWarpRequired=partial==='hand'
  const points=root&&lm?lm.map(p=>p?.visibility>.42&&inFrame(p)?Object.assign(point(p),{fade:p.fade??1,held:!!p.held}):null):[]
  if(root){
   const z=points[11]&&points[12]?(points[11].z+points[12].z)/2:points.find(Boolean)?.z||0
   for(const p of points)if(p){
    p.x+=offset?.x||0;p.y+=offset?.y||0;p.z=(p.z-z)*DEPTH
   }
  }
  // Hip and shoulder joints belong to the trunk, so its fit gives their depth. Estimated depth would push the
  // head of the thigh bone out of its socket and, seen from the side, the near arm into the ribs.
  if(root&&partial!=='hand'&&partial!=='local')for(const [i,end,joint] of [[11,23,joints.arm[2]],[12,23,joints.arm[2]],[23,35,joints.thigh[2]],[24,35,joints.thigh[2]]])if(points[i]){
   const [x,y,z]=joint,gap=new V(i%2?x:-x,y,z).applyMatrix4(root).z-points[i].z
   for(let j=i;j<end;j+=2)if(points[j])points[j].z+=gap
  }
  if(root&&partial!=='hand')sizing?.centre(points,settings.index===0)
  if(root&&partial!=='hand')for(const [i,side] of [[11,'l'],[12,'r']])if(points[i]){
   const {out,lift,push=0}=partial!=='local'&&sizing?.shoulder[side]||{out:SHOULDER_OUT,lift:[0,0,0,0]}
   points[i].x+=push*sizing?.unit||0
   points[i].addScaledVector(new V().setFromMatrixColumn(root,0),i===11?out:-out).addScaledVector(new V().setFromMatrixColumn(root,1),.85*lift[3])
  }
  const project=p=>{const v=point(p);v.x+=offset?.x||0;v.y+=offset?.y||0;return v}
  const face=root&&details&&faceFit(details.face,project,points)
  const hands=root&&details?matchHands(details.hands,project,points):{}
  const trunks=partial==='hand'?{}:reanchor(root,points,partial,settings.index,joints)
  trunks.midline=warp.midline
  const rig=buildLimbRig(T,joints,partial==='hand'?null:root,points,limbRests,heelRest,partial,limbMatrices,trunks,sizing,{memory:limbMinds,hands,dt,moves:MOVES()})
  const poses=rig.poses
  living.step(rig.found,{dt,hands,infos:working,on:MOVES()})
  for(const [id,{matrices,right}] of Object.entries(rig.found))living.bands(working[id],matrices,right)
  living.clock(dt,MOVES())
  warp.limbs(['arm.l','arm.r','thigh.l','thigh.r'].map(id=>MOVES()&&partial!=='local'&&rig.found[id]?.matrices[0]))
  warp.blades(...['l','r'].map(s=>rig.found['arm.'+s]?.blade||FLAT))
  tell(living.state,!!root)
  const bent=rest&&{side:handData.side,points:handData.points,root}
  if(wrist&&handData.memory.known>.9)Object.assign(bent,{forearm,rest:{wrist:wrist.rest.wrist,elbow:wrist.rest.joints.at(-1).A,knuckle:rest.joints[fingerBones.findIndex(b=>b[0]===9)].B}})
  explain({limbs:living.state.limbs,hand:bent,seen:!!root||!!pass?.drawn.length,last:!pass||pass.last})
  if(wrist){for(const key of ['fore.','hand.'])rig.warps.set(key+wrist.side,wrist);poses.set('fore.'+wrist.side,forearm)}
  anchor.userData.poses=poses;anchor.userData.limbWarps=rig.warps
  anchor.userData.torsoWarp=root&&partial!=='local'&&partial!=='hand'?warp:null
  const headPose=face||(root&&points[7]&&points[8]?headTransform(root,points[7],points[8],points[0]):null)
  for(const [side,data] of Object.entries(hands)){
   const rest=handRest[side],zone='hand.'+side,base=poses.get(zone)
   data.frames=handJointFrames(T,fingerBones,data,rest,base)
   if(!data.frames||!base){delete hands[side];continue}
   const palette=handPalette(T,rest,data.frames,root,handMatrices[side])
   if(palette){
    palette[19].copy(root).invert().multiply(base)
    handMatrices[side]=palette
    rig.warps.set(zone,{rest,matrices:palette,side})
   }
  }
  const alone=picked||document.querySelector('#bodySide').value
  const fade=easeSides(root&&anchor.userData.sideFade,farSide(alone||!root||partial==='local'||partial==='hand'?null:root,points,sizing?.unit),dt)
  anchor.userData.sideFade=root?fade:null
  // Vessels and nerves have no limit of their own, so those of the forearm fade as a whole.
  const known=wrist?handData.memory.known:1
  anchor.userData.forearmFade=known
  group.children.forEach((base,i)=>{
   const m=ar.children[i]
   m.renderOrder=base.renderOrder
   m.material.side=base.material.side;m.material.depthWrite=base.material.depthWrite
   const {key,side}=m.userData
   let valid=!!root
   const segment=limbSegmentKey(key,binding),zone=segment+'.'+side
   if(partial==='hand')valid=valid&&['hand','handM','handT','handL','wrist',...wrist?['fore','foreM','foreL']:[]].includes(key)&&!!side
   if(partial&&['head','brain','face'].includes(key))valid=!!headPose
   if(partial==='local'&&!side&&!['head','brain','face'].includes(key))valid=false
   const trunk=trunks[side]
   if(partial==='local'&&side&&!joints[segment]&&!trunk)valid=false
   if(partial==='upper'&&['hip','hipL'].includes(key)||partial==='lower'&&key==='neck')valid=false
   const soft=segment!==key&&!!side&&!!joints[segment],jointed=!!side&&key in JOINTED
   const limbSkin=partial!=='hand'&&jointed?rig.warps.get('bone.'+zone):partial!=='hand'&&soft?['pecs','lat'].includes(key)&&rig.warps.get(key+'.'+side)||rig.warps.get(zone):null
   const transform=partial==='hand'?(handData?.side!==side?null:key==='fore'?forearm:root):joints[segment]&&side?rig.poses.get(zone)||(crossing[key]&&partial!=='local'?root:null):['head','brain','face'].includes(key)?headPose:trunk||root
   const tracked=!!(valid&&transform)
   if(wrist&&!picked)m.material.uniforms.span.value.y=T.MathUtils.lerp(...WRIST_TOP,known)
   m.material.uniforms.sideFade.value=sideFade(fade,['pecs','lat','cuff'].includes(key)?key:segment,side)
   if(tracked){m.matrix.copy(limbSkin?root:transform);m.matrixWorldNeedsUpdate=true}
   m.visible=tracked&&base.visible
   if(key==='hand'){
    const single=picked?.mesh===base
    if(hands[side]&&tracked){
     const selected=single?handBoneEnd(picked.name):null
     if(base.visible&&(!single||selected!==null)){
      const fingers=fingerRigs[side]??=createArticulatedHand(T,fingerBones)
      if(!fingers.group.parent)ar.add(fingers.group)
      rigVisible=fingers.update(hands[side],base.material,selected)||rigVisible
     }
     if(single)m.visible=m.visible&&selected===null
     else m.geometry.setDrawRange(0,entries.filter(e=>e.mesh===base&&handBoneEnd(e.name)===null).reduce((sum,e)=>sum+size(e),0))
    }else if(partial==='hand'&&tracked){
     const selected=single?handBoneEnd(picked.name):null
     if(base.visible&&!handRig){handRig=createArticulatedHand(T,fingerBones);ar.add(handRig.group)}
     if(base.visible&&handRig&&(!single||selected!==null))rigVisible=handRig.update(handData,base.material,wrist&&!single?METACARPALS:selected)
     // Retain eight carpal meshes; never draw the rigid duplicate long bones.
     if(single){m.geometry.setDrawRange(from(picked),size(picked));m.visible=m.visible&&selected===null}
     else{const carpal=entries.filter(e=>e.mesh===base&&handBoneEnd(e.name)===null);m.geometry.setDrawRange(0,carpal.reduce((sum,e)=>sum+size(e),0))}
    }else if(partial!=='hand')m.geometry.setDrawRange(single?from(picked):0,single?size(picked):Infinity)
   }
   if(partial==='hand'&&['handM','handT','handL'].includes(key)&&!skin)m.visible=false
   if(soft||jointed||key==='handM'||key==='wrist'){applyHandDeformation(T,m,tracked&&m.visible?(partial==='hand'?jointed?null:wrist||skin:limbSkin):null,attachment[key]||partial==='hand'&&!wrist&&key==='wrist')}
   if(tracked&&!(jointed&&limbSkin))poses.set(key+(side?'.'+side:''),m.matrix)
  })
  // Vessels and nerves of the trunk have no mesh of their own to take a pose from.
  if(root&&partial!=='hand'){
   const core=partial==='local'?trunks.l||trunks.r:root
   if(core)poses.set('core',core)
  }
  if(details)details.fitted=(face?' · Mặt':'')+(Object.keys(hands).length?' · Bàn tay':'')
  if(root){anchor.matrix.copy(root);anchor.matrixWorldNeedsUpdate=true}
  if(handData)pass?.drawn.push(handData.points)
  const titles=!pass||pass.last?frameUI(points,pass?.drawn,cam,pass?pass.drawn.length:root,trunks):null
  net.render(r,ar,cam,anchor,!!root,pass?.keep)
  if(!pass||pass.last)annotate(r,ar,net,cam,root,titles)
  return rigVisible||group.children.some((_,i)=>ar.children[i].visible)
 }
 let shape='male'
 bodySex.watch(({sex})=>{
  if(sex===shape)return
  shape=sex
  wear(sex==='female').then(()=>{resample();if(group.children.length)update()}).catch(e=>{shape='male';console.warn(e)})
 })
 let ready
 return {scene,group,track,sync,reset(){document.querySelector('#bodySide').value='';menu.value='0';choose(views[0][1])},load:()=>ready??=load().catch(e=>{group.clear();ar.clear();ready=null;throw e})}
}
