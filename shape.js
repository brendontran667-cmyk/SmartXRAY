// Female shape of the pelvis and what is attached to it. docs/female.bin holds, on a grid in
// atlas mm, how far each point of the male atlas moves. One smooth field moves bones, muscles,
// ligaments, vessels and nerves together, so they stay joined. Made by female/pelvis.py.
const FILE='./female.bin?v=1'
export function readField(buffer){
 const n=new Uint32Array(buffer,0,3),[x,y,z,step,unit]=new Float32Array(buffer,12,5)
 const data=new Int16Array(buffer.slice(32)),[a,b,c]=n
 if(data.length!==3*a*b*c)throw Error('female.bin')
 // Stored as differences along the last axis.
 for(let i=0;i<data.length;i++)if(i%c)data[i]+=data[i-1]
 const size=a*b*c
 // Adds the shift of one point to out. The left side is stored, the right mirrors it.
 return function(px,py,pz,out){
  const right=px<0
  const u=((right?-px:px)-x)/step,v=(py-y)/step,w=(pz-z)/step
  if(!(u>=0&&v>=0&&w>=0&&u<=a-1&&v<=b-1&&w<=c-1)){out[0]=out[1]=out[2]=0;return out}
  const i=Math.min(a-2,u|0),j=Math.min(b-2,v|0),k=Math.min(c-2,w|0),f=u-i,g=v-j,h=w-k
  const at=(i*b+j)*c+k,far=b*c
  for(let axis=0;axis<3;axis++){
   const o=axis*size+at,mix=q=>(data[q]*(1-h)+data[q+1]*h)*(1-g)+(data[q+c]*(1-h)+data[q+c+1]*h)*g
   out[axis]=(mix(o)*(1-f)+mix(o+far)*f)*unit
  }
  if(right)out[0]=-out[0]
  return out
 }
}
// Normals of the moved surface, only where it moved.
function normals(position,index,before,moved){
 const n=new Float32Array(position.length)
 for(let i=0;i<index.length;i+=3){
  const a=3*index[i],b=3*index[i+1],c=3*index[i+2]
  if(!moved[a/3]&&!moved[b/3]&&!moved[c/3])continue
  const ux=position[b]-position[a],uy=position[b+1]-position[a+1],uz=position[b+2]-position[a+2]
  const vx=position[c]-position[a],vy=position[c+1]-position[a+1],vz=position[c+2]-position[a+2]
  const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx
  for(const o of [a,b,c]){n[o]+=x;n[o+1]+=y;n[o+2]+=z}
 }
 for(let i=0;i<moved.length;i++){
  const o=3*i,l=Math.hypot(n[o],n[o+1],n[o+2])
  if(moved[i]&&l>0){n[o]/=l;n[o+1]/=l;n[o+2]/=l}
  else for(let k=0;k<3;k++)n[o+k]=before[o+k]
 }
 return n
}
// Both shapes of one surface. Null when it lies outside the field.
export function reshape(field,position,normal,index){
 const next=position.slice(),moved=new Uint8Array(position.length/3),d=[0,0,0]
 let any=false
 for(let i=0;i<position.length;i+=3){
  field(position[i],position[i+1],position[i+2],d)
  if(Math.abs(d[0])+Math.abs(d[1])+Math.abs(d[2])<.05)continue
  next[i]+=d[0];next[i+1]+=d[1];next[i+2]+=d[2];moved[i/3]=1;any=true
 }
 return any?{position:next,normal:normals(next,index,normal,moved)}:null
}
let field=null,loading=null,female=false,wanted=false
const surfaces=new Map()
const load=()=>loading??=fetch(FILE).then(async res=>{
 if(!res.ok)throw Error(FILE)
 field=readField(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
}).catch(e=>{loading=null;throw e})
function dress(entry){
 const {position,normal,index,geometries}=entry
 if(female&&!entry.shapes){
  const male={position:position.array.slice(),normal:normal.array.slice()}
  entry.shapes={male,female:reshape(field,male.position,male.normal,index.array)}
 }
 const shape=entry.shapes?.female&&entry.shapes[female?'female':'male']
 if(!shape||entry.worn===shape)return
 // In place, because the light, full and tendon versions of a mesh share these attributes.
 position.array.set(shape.position);normal.array.set(shape.normal)
 position.needsUpdate=normal.needsUpdate=true;entry.worn=shape
 for(const g of geometries)g.boundingBox=g.boundingSphere=null
}
// The arms hang beside the pelvis in the atlas but belong to another part of the body.
export const apart=key=>/^(arm|fore|hand|cuff|elbow|wrist|shoulder|girdle|pecs|trap|scap|neck|head|face|brain)/.test(key||'')
// Take in the meshes below a scene. index gives all triangles where a mesh draws only some.
export function shaped(...scenes){
 for(const scene of scenes)scene.traverse(mesh=>{
  const g=mesh.geometry
  if(apart(mesh.userData.key||mesh.userData.zone)||!g?.attributes.position||!g.attributes.normal||!g.index)return
  const key=g.attributes.position
  let entry=surfaces.get(key)
  if(!entry)surfaces.set(key,entry={position:key,normal:g.attributes.normal,index:mesh.userData.full||g.index,geometries:new Set()})
  for(const own of [g,...(mesh.levels||[])])entry.geometries.add(own)
  if(female)dress(entry)
 })
}
export async function wear(next){
 wanted=next
 if(next)await load()
 // Another choice may have come while the file was loading.
 if(next!==wanted)return
 female=next
 for(const entry of surfaces.values())dress(entry)
}
// A single atlas point, such as a landmark, in the shape that is shown. Changes p.
export function placed(p){
 if(!female)return p
 const [x,y,z]=field(p.x,p.y,p.z,[0,0,0])
 p.x+=x;p.y+=y;p.z+=z
 return p
}
