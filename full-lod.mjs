// Keep detail for the interactive model. Precompute lighter indices for pose tracking.
import {MeshoptSimplifier as opt} from 'three/addons/libs/meshopt_simplifier.module.js'
import fs from 'node:fs'
import z from 'node:zlib'
await opt.ready
// Share of the triangles kept. Finely modelled trunk bones can lose more than slim limb parts.
const share=key=>/^(ribs|neck|girdle|chest)(\.|$)/.test(key)?.07:/^(shoulder|elbow|wrist|pelvic|knee|cartilage|ankle)|^(girdle|fore|hand|hip|leg|spine)L/.test(key)?.25:.18
let total=0,kept=0
const out=[]
for(const file of ['full','body']){
 const data=z.gunzipSync(fs.readFileSync('docs/'+file+'.bin'))
 let p=0
 const read=n=>{p+=n;return data.buffer.slice(data.byteOffset+p-n,data.byteOffset+p)}
 while(p<data.length){
  const group=file==='body'?new Uint32Array(read(4))[0]:0
  const [l,n,f]=new Uint32Array(read(12))
  const name=new TextDecoder().decode(read(l)),key=file==='full'?name:{8:'girdle',9:'chest'}[group]||''
  const xyz=Float32Array.from(new Int16Array(read(6*n)))
  const idx=new Uint16Array(read(2*f))
  // Occlusion, and tendon marks for the limbs.
  read(file==='full'?2*n:n)
  let [small]=opt.simplify(idx,xyz,3,Math.min(f,Math.max(90,3*Math.floor(f*share(key)/3))),share(key)<.1?.03:.018)
  if(!small.length)small=idx
  out.push(Buffer.from(new Uint32Array([n,small.length]).buffer),Buffer.from(Uint16Array.from(small).buffer))
  total+=f/3;kept+=small.length/3
 }
}
fs.writeFileSync('docs/full-ar.bin',z.gzipSync(Buffer.concat(out)))
console.log(total,kept)
