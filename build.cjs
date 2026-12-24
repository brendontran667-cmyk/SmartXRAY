const fs=require('fs'),read=f=>fs.readFileSync(f,'utf8')
const code=require('esbuild').buildSync({entryPoints:['app.js'],external:['./vision_bundle.mjs'],bundle:true,minify:true,write:false}).outputFiles[0].text
fs.writeFileSync('docs/index.html',read('template.html').replace('LICENSE_TEXT',()=>read('License.txt')).replace('APP_SCRIPT',()=>code))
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
