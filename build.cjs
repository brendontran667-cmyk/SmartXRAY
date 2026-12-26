const fs=require('fs'),read=f=>fs.readFileSync(f,'utf8')
const code=require('esbuild').buildSync({entryPoints:['app.js'],external:['./vision_bundle.mjs'],bundle:true,minify:true,write:false}).outputFiles[0].text
fs.writeFileSync('docs/index.html',read('template.html').replace('LICENSE_TEXT',()=>read('License.txt')).replace('APP_SCRIPT',()=>code))
require('esbuild').buildSync({entryPoints:['movenet.js'],bundle:true,minify:true,legalComments:'eof',define:{'process.env.NODE_ENV':'"production"'},outfile:'docs/movenet/worker.js'})
fs.writeFileSync('docs/head.bin',Buffer.from(read('data.js').split('"')[1],'base64'))
// Precompute a compact preview with normals sampled from the detailed surfaces.
const T=require('three'),z=require('node:zlib')
function reader(file){
 const data=z.gunzipSync(fs.readFileSync(file));let p=0
 return {more:()=>p<data.length,take:n=>{p+=n;return data.buffer.slice(data.byteOffset+p-n,data.byteOffset+p)}}
}
const head=reader('docs/head.bin'),lod=reader('docs/ar.bin'),out=[]
while(head.more()){
 const [i,l,n,f]=new Uint32Array(head.take(16)),name=head.take(l)
 const xyz=new Int16Array(head.take(n*6)),Index=n<65536?Uint16Array:Uint32Array
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geo.setIndex(new T.BufferAttribute(new Index(head.take(f*Index.BYTES_PER_ELEMENT)),1))
 geo.computeVertexNormals()
 const shade=i<2?new Uint8Array(head.take(n)):null
 const count=new Uint32Array(lod.take(4))[0],old=new Index(lod.take(count*Index.BYTES_PER_ELEMENT))
 const ids=[...new Set(old)],map=new Uint32Array(n)
 ids.forEach((id,j)=>map[id]=j)
 const vertex=a=>ids.flatMap(j=>[a[j*3],a[j*3+1],a[j*3+2]])
 out.push(new Uint32Array([i,l,ids.length,count]),new Uint8Array(name),new Int16Array(vertex(xyz)),(ids.length<65536?Uint16Array:Uint32Array).from(old,k=>map[k]))
 if(shade)out.push(Uint8Array.from(ids,k=>shade[k]))
 out.push(Int8Array.from(vertex(geo.attributes.normal.array),v=>Math.round(127*v)))
}
fs.writeFileSync('docs/preview.bin',z.gzipSync(Buffer.concat(out.map(a=>Buffer.from(a.buffer)))))

// Keep the trauma atlas and its matching AR indices in the same source order.
{
 const unpack=file=>z.gunzipSync(fs.readFileSync('docs/'+file+'.bin'))
 const body=unpack('body'),limbs=unpack('full'),lod=unpack('full-ar')
 const trunk=[],index=[]
 let cursor=0
 function takeLOD(n,keep){
  if(lod.readUInt32LE(cursor)!==n)throw Error('Trauma LOD mismatch')
  const end=cursor+8+2*lod.readUInt32LE(cursor+4)
  if(keep)index.push(lod.subarray(cursor,end))
  cursor=end
 }
 for(let p=0;p<limbs.length;){
  const n=limbs.readUInt32LE(p+4)
  takeLOD(n,true)
  p+=12+limbs.readUInt32LE(p)+8*n+2*limbs.readUInt32LE(p+8)
 }
 for(let p=0;p<body.length;){
  const keep=[8,9].includes(body.readUInt32LE(p))||/sternum|Xiphoid/.test(body.toString('utf8',p+16,p+16+body.readUInt32LE(p+4)))&&body.readUInt32LE(p)===0,n=body.readUInt32LE(p+8)
  const end=p+16+body.readUInt32LE(p+4)+7*n+2*body.readUInt32LE(p+12)
  if(keep)trunk.push(body.subarray(p,end))
  takeLOD(n,keep)
  p=end
 }
 for(const [name,data] of [['trauma-body',trunk],['trauma-ar',index]])
  fs.writeFileSync('docs/'+name+'.bin',z.gzipSync(Buffer.concat(data)))
}

// The separate trial page for InstantHMR.
for(const name of ['page','worker','mesh'])require('esbuild').buildSync({entryPoints:['body3d/'+name+'.js'],bundle:true,minify:true,legalComments:'eof',format:'iife',define:{'import.meta.url':'self.location.href'},outfile:'docs/thu-ai-3d/'+name+'.js'})
for(const type of ['mjs','wasm'])fs.copyFileSync('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.'+type,'docs/thu-ai-3d/ort-wasm-simd-threaded.asyncify.'+type)
