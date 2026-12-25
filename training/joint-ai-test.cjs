const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const code=fs.readFileSync(path.join(__dirname,'../ar.js'),'utf8')
const start=code.indexOf('function localJointSpec'),end=code.indexOf('function createLocalJointTracker')
const {spec,gate,decode,flow,cascade,roi}=new Function(code.slice(start,end)+';return {spec:localJointSpec,gate:specialistGate,decode:specialistDecode,flow:jointFlow,cascade:cascadeDecode,roi:jointROI}')()
const metrics={left:150,right:150,negatives:150,pck5:.94,recallLeft:.91,recallRight:.90,precision:.97,falsePositiveRate:.02}
for(const region of ['khuỷu','gối','cổ chân','bàn chân']){
 const s=spec(region),n=s.ids.length,entry={region:s.kind,status:'technical-validated',layout:'side-heatmaps-v1',inputSize:192,heatmapSize:48,points:n,file:s.kind+'.onnx',sha256:'a'.repeat(64),threshold:.75,metrics:{val:metrics,test:metrics}}
 assert(gate(entry,s));assert(!gate(null,s));assert(!gate({...entry,metrics:{val:metrics,test:{...metrics,pck5:.50}}},s))
 const data=new Float32Array(2*n*48*48),coords=[[13,13],[23,24],[34,30],[26,35]],map={x:0,y:0,w:192,h:192,iw:640,ih:640}
 for(let i=0;i<n;i++){const [x,y]=coords[i];data[i*2304+y*48+x]=.92}
 assert.equal(decode(data,s,map,.75).landmarks[0].filter(p=>p.visibility>.75).length,n)
 assert.equal(decode(data,s,map,.95),null);assert.equal(decode(new Float32Array(data.length),s,map,.75),null)
 data.set(data.slice(0,n*2304),n*2304);assert.equal(decode(data,s,map,.75),null)
 assert(decode(data,s,map,.75,'r').landmarks[0][s.ids[0]+1].visibility>.75)
 const neutral=data.slice(0,n*2304);assert(gate({...entry,layout:'region-heatmaps-v2'},s))
 assert.equal(decode(neutral,s,map,.75,'',true),null)
 assert.equal(decode(neutral,s,map,.75,'r',true).landmarks[0].filter(p=>p.visibility>.75).length,n)
}
console.log('Four synthetic heatmap decoder and manifest gate tests passed; no learned accuracy measured.')

const w=160,h=120,g=new Uint8Array(w*h);let seed=123;for(let i=0;i<g.length;i++){seed=(seed*1664525+1013904223)>>>0;g[i]=seed>>>24}
const b=new Uint8Array(g.length);for(let y=4;y<h;y++)for(let x=7;x<w;x++)b[y*w+x]=g[(y-4)*w+x-7]
const points=[{x:35/w,y:40/h,z:0},{x:76/w,y:60/h,z:0},{x:110/w,y:82/h,z:0}]
const moved=flow({w,h,gray:g},{w,h,gray:b},points)
moved.forEach((p,i)=>{assert(Math.abs((p.x-points[i].x)*w-7)<1e-6);assert(Math.abs((p.y-points[i].y)*h-4)<1e-6)})
console.log('Side-neutral decoder and optimized flow passed.')

const sp=spec('gối'), mp={x:0,y:0,w:192,h:192,iw:640,ih:640}
const coord=Float32Array.from([.30,.25,.50,.48,.65,.76])
assert(cascade([.9],coord,sp,mp,.75,'l'))
assert.equal(cascade([.5],coord,sp,mp,.75,'l'),null)
assert.equal(cascade([.9],coord,sp,mp,.75,''),null)
assert.equal(cascade([.9],[NaN,.25,.5,.48,.65,.76],sp,mp,.75,'l'),null)
const p=cascade([.9],coord,sp,mp,.75,'l').landmarks[0].filter(x=>x.visibility>0)
assert.equal(roi(p,640,640),null) // large subject: use full frame
const ref=roi([{x:.35,y:.35},{x:.5,y:.5},{x:.65,y:.65}],640,480)
assert(ref.x>=0&&ref.y>=0&&ref.x+ref.w<=640&&ref.y+ref.h<=480)
const cm={region:'knee',status:'technical-validated',layout:'region-cascade-v3',inputSize:192,points:3,file:'knee.onnx',sha256:'a'.repeat(64),threshold:.75,metrics:{val:metrics,test:metrics}}
assert(!gate(cm,sp));assert(!gate({...cm,realCloseup:{subjects:30,subjectDisjoint:true,sessionDisjoint:true,metrics:{val:metrics,test:metrics}}},sp))
assert(gate({...cm,rigRegistrationValidated:true,realCloseup:{subjects:30,subjectDisjoint:true,sessionDisjoint:true,metrics:{val:metrics,test:metrics}},deviceTest:{ios:{passed:true},android:{passed:true}}},sp))
console.log('Cascade decoder, ROI, real-closeup release gate and device gate passed.')
