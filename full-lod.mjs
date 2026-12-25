// Keep detail for the interactive model. Precompute lighter indices for pose tracking.
import {MeshoptSimplifier as opt} from 'three/addons/libs/meshopt_simplifier.module.js'
import fs from 'node:fs'
import z from 'node:zlib'
await opt.ready
let total=0,kept=0
const out=[]
for(const file of ['full','body']){
 const data=z.gunzipSync(fs.readFileSync('docs/'+file+'.bin'))
 let p=0
 const read=n=>{p+=n;return data.buffer.slice(data.byteOffset+p-n,data.byteOffset+p)}
 while(p<data.length){
  if(file==='body')read(4)
  const [l,n,f]=new Uint32Array(read(12))
  read(l)
  const xyz=Float32Array.from(new Int16Array(read(6*n)))
  const idx=new Uint16Array(read(2*f))
  read(n)
  let [small]=opt.simplify(idx,xyz,3,Math.max(90,3*Math.floor(f*.18/3)),.018)
  if(!small.length)small=idx
  out.push(Buffer.from(new Uint32Array([n,small.length]).buffer),Buffer.from(Uint16Array.from(small).buffer))
  total+=f/3;kept+=small.length/3
 }
}
fs.writeFileSync('docs/full-ar.bin',z.gzipSync(Buffer.concat(out)))
console.log(total,kept)
