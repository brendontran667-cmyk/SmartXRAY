import {MeshoptSimplifier as opt} from 'three/addons/libs/meshopt_simplifier.module.js'
import fs from 'node:fs'
import z from 'node:zlib'
await opt.ready
const data=z.gunzipSync(Buffer.from(fs.readFileSync('data.js','utf8').split('"')[1],'base64'))
let offset=0,original=0,reduced=0
const read=n=>{offset+=n;return data.buffer.slice(data.byteOffset+offset-n,data.byteOffset+offset)}
const buffers=[]
while(offset<data.length){
 const [layer,l,n,f]=new Uint32Array(read(16))
 read(l)
 const pos=Float32Array.from(new Int16Array(read(6*n)),v=>v/100)
 const indices=n<65536?new Uint16Array(read(2*f)):new Uint32Array(read(4*f))
 if(layer===0)read(n)
 const [out]=opt.simplify(indices,pos,3,3*Math.floor(f*(layer===1 ? .065 : .125)/3),.024)
 buffers.push(Buffer.from(new Uint32Array([out.length]).buffer),Buffer.from(out.buffer,out.byteOffset,out.byteLength))
 original+=f/3;reduced+=out.length/3
}
console.log(original,reduced)
fs.writeFileSync('docs/ar.bin',z.gzipSync(Buffer.concat(buffers)))
