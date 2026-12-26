// Prepares docs/living.bin from the atlas: what every muscle, ligament, vessel and nerve needs to move.
// Run after full.bin or full-net.bin has changed: node living-data.mjs
//  - muscles: course and belly, as one vector away from the course and one along it for each vertex
//  - ligaments: which bone holds each end
//  - forearm: how far each vertex follows the radius when it turns about the ulna
//  - vessels and nerves: distance from the heart or the spinal cord, along the network
import fs from 'node:fs'
import z from 'node:zlib'
import catalog from './catalog.js'
const V={sub:(a,b)=>a.map((x,k)=>x-b[k]),dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len:a=>Math.hypot(...a),unit:a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)}}
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
const words=s=>s.split(' ')
function readParts(){
 const d=z.gunzipSync(fs.readFileSync('docs/full.bin')),count={},parts=[]
 for(let p=0;p<d.length;){
  const [l,n,f]=[0,4,8].map(k=>d.readUInt32LE(p+k)),set=d.toString('utf8',p+12,p+12+l);p+=12+l
  const xyz=[];for(let i=0;i<n;i++)xyz.push([0,2,4].map(k=>d.readInt16LE(p+6*i+k)/25))
  p+=6*n+2*f+n
  count[set]??=0;parts.push({set,index:count[set],label:catalog[set][count[set]++],xyz,marks:d.subarray(p,p+n)});p+=n
 }
 return parts
}
// Grid over a cloud of points for nearest-neighbour questions.
function cloud(points,cell=6){
 const grid=new Map(),key=(a,b,c)=>(a+512)*1048576+(b+512)*1024+c+512,at=p=>p.map(x=>Math.floor(x/cell))
 points.forEach((p,i)=>{const k=key(...at(p));grid.get(k)?.push(i)||grid.set(k,[i])})
 return (p,limit=60)=>{
  const [a,b,c]=at(p);let best=limit*limit,found=-1
  for(let r=0;r<=Math.ceil(limit/cell);r++){
   if(found>=0&&(r-1)*cell>Math.sqrt(best))break
   for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)for(let k=-r;k<=r;k++){
    if(Math.max(Math.abs(i),Math.abs(j),Math.abs(k))!==r)continue
    for(const q of grid.get(key(a+i,b+j,c+k))||[]){const o=points[q],e=(o[0]-p[0])**2+(o[1]-p[1])**2+(o[2]-p[2])**2;if(e<best){best=e;found=q}}
   }
  }
  return [Math.sqrt(best),found]
 }
}
const parts=readParts(),part=label=>parts.find(p=>p.label===label+'.l'),bone=label=>cloud(part(label).xyz)
const near={humerus:bone('Humerus'),ulna:bone('Ulna'),radius:bone('Radius'),femur:bone('Femur'),tibia:bone('Tibia'),fibula:bone('Fibula'),patella:bone('Patella')}
// Bones that turn with the arm or thigh are 0, forearm (ulna) or shin 1, kneecap or radius 3, trunk 19.
const TRUNK=19
const girdle=cloud(parts.filter(p=>/^(Scapula|Clavicle|Hip bone)/.test(p.label)).flatMap(p=>p.xyz).concat(readTrunk()))
function readTrunk(){
 // The shoulder blade is stored with the trunk.
 const d=z.gunzipSync(fs.readFileSync('docs/body.bin')),out=[]
 for(let p=0;p<d.length;){
  const [i,l,n,f]=[0,4,8,12].map(k=>d.readUInt32LE(p+k)),name=d.toString('utf8',p+16,p+16+l);p+=16+l
  if(/scapula|clavicle/i.test(name)&&!/\.r$/.test(name))for(let j=0;j<n;j++){const q=[0,2,4].map(k=>d.readInt16LE(p+6*j+k)/50);if(q[0]>(/clavicle/i.test(name)?110:0))out.push(q)}
  p+=7*n+2*f
 }
 return out
}
const least=(...names)=>p=>Math.min(...names.map(k=>near[k](p)[0]))
const ends={humerus:[0,near.humerus],ulna:[1,near.ulna],shin:[1,p=>[least('tibia','fibula')(p)]],tibia:[1,near.tibia],femur:[0,near.femur],patella:[3,near.patella],radius:[3,near.radius],girdle:[TRUNK,girdle]}
const HELD=[
 [/Annular|Quadrate ligament/,'elbow','ulna'],[/collateral/i,'elbow','humerus','ulna'],
 [/Anterior cruciate|Posterior cruciate|tibial collateral|Fibular collateral|Oblique popliteal|Arcuate popliteal/,'knee','femur','shin'],
 [/Meniscopatellar/,'knee','tibia','patella'],[/./,'knee','tibia'],[/./,'cartilage','tibia'],[/./,'legL','tibia'],
 [/Interosseous/,'foreL','ulna','radius'],[/Transverse humeral/,'shoulder','humerus'],[/./,'shoulder','girdle','humerus'],
 [/Zona/,'pelvic','girdle','femur'],[/./,'pelvic','girdle','femur']
]
const byte=x=>Math.max(-127,Math.min(127,Math.round(x))),head=[],blobs=[];let size=0
const put=a=>{const b=Buffer.from(a.buffer,a.byteOffset,a.byteLength);blobs.push(b);size+=b.length;return size-b.length}
const mean=list=>[0,1,2].map(k=>list.reduce((s,p)=>s+p[k],0)/list.length)
function longest(xyz){
 const c=mean(xyz),m=[[0,0,0],[0,0,0],[0,0,0]]
 for(const p of xyz){const d=V.sub(p,c);for(let i=0;i<3;i++)for(let j=0;j<3;j++)m[i][j]+=d[i]*d[j]}
 let axis=[.1,-.9,.1];for(let i=0;i<40;i++)axis=V.unit(m.map(r=>V.dot(r,axis)))
 return axis
}
function hold({label,set,xyz}){
 const key=set.split('.')[0],row=HELD.find(([test,where])=>where===key&&test.test(label))
 if(!row)return null
 const [a,b]=row.slice(2).map(k=>ends[k])
 if(!b)return {slots:[a[0],a[0]]}
 const da=xyz.map(p=>a[1](p)[0]),db=xyz.map(p=>b[1](p)[0]),share=new Uint8Array(xyz.length)
 const touching=(own,other)=>{const m=xyz.map((_,i)=>own[i]-Math.min(other[i],8)*.5),low=[...m].sort((p,q)=>p-q)[Math.floor(m.length*.12)];return xyz.filter((_,i)=>m[i]<=low+.01)}
 if(!/Interosseous|Menisco/.test(label)){
  // A band turns from one bone to the other along its length, so that every cross-section stays whole.
  let axis=longest(xyz);const c=mean(xyz),at=xyz.map(p=>V.dot(V.sub(p,c),axis)),lo=Math.min(...at),hi=Math.max(...at)
  let s=at.map(x=>(x-lo)/(hi-lo||1));const pull=(f)=>xyz.reduce((n,_,i)=>n+(f(s[i])?da[i]-db[i]:0),0)
  if(pull(x=>x<.25)>pull(x=>x>.75))s=s.map(x=>1-x)
  s.forEach((x,i)=>share[i]=Math.round(255*smooth(.12,.88,x)))
  return {slots:[a[0],b[0]],share:put(share),ends:[mean(xyz.filter((_,i)=>s[i]<.12)),mean(xyz.filter((_,i)=>s[i]>.88))].map(p=>p.map(x=>+x.toFixed(1)))}
 }
 const A=touching(da,db),B=touching(db,da),na=cloud(A),nb=cloud(B)
 xyz.forEach((p,i)=>{const u=na(p,200)[0],v=nb(p,200)[0];share[i]=Math.round(255*(u+v?u/(u+v):.5))})
 return {slots:[a[0],b[0]],share:put(share),ends:[mean(A),mean(B)].map(p=>p.map(x=>+x.toFixed(1)))}
}
// Direction of the fibres where the long axis of the shape is not it. Same list as in surface.js.
const course=[[/latissimus/i,[-.6,-.8,-.1]],[/sternocostal head|Abdominal part of pec/i,[1,.25,-.2]],[/clavicular head/i,[1,-.6,-.2]],[/Pectoralis minor/i,[.5,.8,-.3]],[/subscapularis|infraspinatus|supraspinatus/i,[1,.3,.3]],[/teres/i,[1,.6,.2]],[/pronator quadratus|quadratus femoris/i,[1,0,0]],[/supinator/i,[-.5,-.8,.3]],[/gluteus maximus/i,[.7,-.7,.1]],[/gluteus medius|gluteus minimus/i,[.25,-1,0]],[/iliacus/i,[-.2,-1,.25]],[/obturator|piriformis|gemellus/i,[1,-.2,-.2]]]
const BINS=20
function muscle({label,xyz,marks}){
 const c=mean(xyz);let axis=longest(xyz)
 const known=course.find(([t])=>t.test(label));if(known)axis=V.unit(known[1])
 // From the origin near the trunk to the insertion away from it.
 else if(axis[1]>0)axis=axis.map(x=>-x)
 const t=xyz.map(p=>V.dot(V.sub(p,c),axis)),lo=Math.min(...t),hi=Math.max(...t),step=(hi-lo)/BINS
 let path=Array.from({length:BINS},(_,j)=>{const own=xyz.filter((_,i)=>Math.min(BINS-1,Math.floor((t[i]-lo)/step))===j);return own.length?mean(own):null})
 path=path.map((q,j)=>q||path.slice(j).find(Boolean)||path.slice(0,j).reverse().find(Boolean))
 for(let r=0;r<(known?6:2);r++)path=path.map((q,j)=>q.map((x,k)=>.5*x+.25*(path[Math.max(0,j-1)][k]+path[Math.min(BINS-1,j+1)][k])))
 const gristle=path.map((_,j)=>{let a=0,b=0;xyz.forEach((_,i)=>{if(Math.min(BINS-1,Math.floor((t[i]-lo)/step))===j){a+=marks[i]>110?1:0;b++}});return b?a/b:1})
 const along=[0];for(let j=1;j<BINS;j++)along.push(along[j-1]+V.len(V.sub(path[j],path[j-1])))
 const flesh=gristle.map((g,j)=>g<.6?j:-1).filter(j=>j>=0),plain=!flesh.length
 const from=plain?0:along[flesh[0]],to=plain?along[BINS-1]:along[flesh.at(-1)],whole=along[BINS-1],belly=Math.max(1,to-from),tendon=whole-to
 const A=new Int8Array(3*xyz.length),B=new Int8Array(3*xyz.length)
 xyz.forEach((p,i)=>{
  const f=Math.max(0,Math.min(BINS-1.001,(t[i]-lo)/step-.5)),j=Math.floor(f),w=f-j,s=along[j]+w*(along[j+1]-along[j])
  const centre=path[j].map((x,k)=>x+w*(path[j+1][k]-x)),tangent=V.unit(V.sub(path[Math.min(BINS-1,j+2)],path[Math.max(0,j-1)]))
  let away=V.sub(p,centre);const over=V.dot(away,tangent);away=away.map((x,k)=>x-over*tangent[k])
  const full=plain?0:smooth(from-.02*belly,from+.3*belly,s)*(1-smooth(to-.3*belly,to+.02*belly,s))
  // Shortening adds up along the belly and pulls the tendon; at the bone nothing moves.
  const run=Math.max(0,Math.min(1,(s-from)/belly))
  const pull=tendon>25?run*(1-smooth(to+.35*tendon,whole-2,s)):Math.sin(Math.PI*run)*.5
  for(let k=0;k<3;k++){A[3*i+k]=byte(2*away[k]*full);B[3*i+k]=byte(-127*tangent[k]*pull)}
 })
 return {A:put(A),B:put(B),belly:Math.round(plain?0:belly),reach:Math.round(tendon>25?.45*tendon:.25*belly)}
}
// The ulna stays when the hand turns, the radius goes round it, and what lies between follows in part.
const twist=p=>{
 const u=near.ulna(p,90)[0]+1,r=near.radius(p,90)[0]+1,own=u*u/(u*u+r*r)
 return smooth(-172,-215,p[1])*(own+(1-own)*smooth(-350,-405,p[1]))
}
const inFore=words('foreM')
// Trapezius, serratus and rhomboids run from the trunk to the shoulder blade and are carried along by it.
const scapula=readTrunk(),blade=cloud(scapula)
// Serratus passes under the blade and holds it by its inner border only: every 6 mm of height the point
// nearest to the spine.
const border=cloud([...scapula.filter(p=>p[1]<125).reduce((m,p)=>{const k=Math.floor(p[1]/6);if(!(m.get(k)?.[0]<p[0]))m.set(k,p);return m},new Map()).values()])
const carried=(label,q)=>{const [d]=/^Serratus/.test(label)?border(q,110):blade(q,60);return /^Serratus/.test(label)?1-smooth(4,100,d):1-smooth(4,48,d)}
// Teres major runs free from the lower corner of the blade to the humerus, like a rope. BLADE and ARM are
// the places in the palette for a straight course, see full.js.
const BLADE=18,ARM=17
function rope({xyz}){
 const c=mean(xyz),axis=longest(xyz),at=xyz.map(p=>V.dot(V.sub(p,c),axis)),lo=Math.min(...at),hi=Math.max(...at)
 const up=axis[0]>0
 return {slots:[BLADE,ARM],share:put(Uint8Array.from(at,x=>{const s=(x-lo)/(hi-lo);return Math.round(255*smooth(.04,.96,up?s:1-s))}))}
}
for(const p of parts){
 const key=p.set.split('.')[0],info={set:p.set,index:p.index,n:p.xyz.length}
 if(words('armM foreM thighM legM glute pecs lat cuff hipM').includes(key))Object.assign(info,muscle(p),/^Teres major/.test(p.label)?rope(p):null)
 else if(words('trap scap').includes(key))info.grip=put(Uint8Array.from(p.xyz,q=>Math.round(255*carried(p.label,q))))
 else{const h=hold(p);if(!h)continue;Object.assign(info,h)}
 if(inFore.includes(key))info.twist=put(Uint8Array.from(p.xyz,q=>Math.round(127*(1-twist(q)))))
 if(key==='thighM'){
  const centre=[84,-826,8],cap=p.xyz.map(q=>1-smooth(23,46,V.len(V.sub(q,centre))))
  if(cap.some(Boolean)&&/femoris muscle|Vastus/.test(p.label))info.cap=put(Uint8Array.from(cap,x=>Math.round(255*x)))
 }
 head.push(info)
}
// Network.
const net=[]
{
 const d=z.gunzipSync(fs.readFileSync('docs/full-net.bin'))
 for(let p=0;p<d.length;){
  const [i,l,n,f]=[0,4,8,12].map(k=>d.readUInt32LE(p+k)),name=d.toString('utf8',p+16,p+16+l);p+=16+l
  const xyz=[];for(let j=0;j<n;j++)xyz.push([0,2,4].map(k=>d.readInt16LE(p+6*j+k)/25));p+=6*n
  const tri=[];for(let j=0;j<f;j++)tri.push(d.readUInt16LE(p+2*j));p+=2*f
  net.push({i,name,xyz,tri})
 }
}
const ROOT=[/\|(Thoracic aorta|Ascending aorta|Arch of aorta|Pulmonary trunk)/i,/\|(Superior vena cava|Inferior vena cava|(Left|Right) (superior|inferior) pulmonary vein)/i,/spinal cord|horn of|medulla|pons|\|(Olfactory|Optic|Oculomotor|Trochlear|Trigeminal|Abducens|Facial|Vestibulocochlear|Glossopharyngeal|Vagus|Accessory|Hypoglossal) nerve|nerve root|Roots of|root of/i]
const START=[[0,75,10],[-15,60,15],null]
const flow=[]
for(const system of [0,1,2]){
 const own=net.filter(s=>s.i===system),points=[],links=[],owner=[]
 own.forEach((s,k)=>{
  s.start=points.length;s.xyz.forEach(p=>{points.push(p);links.push([]);owner.push(k)})
  for(let j=0;j<s.tri.length;j+=3)for(const [a,b] of [[0,1],[1,2],[2,0]]){const u=s.start+s.tri[j+a],v=s.start+s.tri[j+b],w=V.len(V.sub(points[u],points[v]));links[u].push(v,w);links[v].push(u,w)}
 })
 const key=p=>p.map(x=>Math.floor(x/4)).join(),grid=new Map()
 points.forEach((p,i)=>{const k=key(p);grid.get(k)?.push(i)||grid.set(k,[i])})
 points.forEach((p,i)=>{const [a,b,c]=p.map(x=>Math.floor(x/4));for(let x=-1;x<2;x++)for(let y=-1;y<2;y++)for(let q=-1;q<2;q++)for(const j of grid.get([a+x,b+y,c+q].join())||[])if(owner[j]!==owner[i]){const w=V.len(V.sub(points[j],p));if(w<4)links[i].push(j,1+2*w)}
  // The same point is often stored more than once.
  for(const j of grid.get([a,b,c].join()))if(j!==i&&owner[j]===owner[i]&&V.len(V.sub(points[j],p))<.05)links[i].push(j,0)})
 const far=new Float64Array(points.length).fill(Infinity),heap=[]
 const push=(d,i)=>{let k=heap.length;heap.push([d,i]);while(k){const q=k-1>>1;if(heap[q][0]<=heap[k][0])break;[heap[q],heap[k]]=[heap[k],heap[q]];k=q}}
 const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let k=0;for(;;){let c=2*k+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++;if(heap[k][0]<=heap[c][0])break;[heap[k],heap[c]]=[heap[c],heap[k]];k=c}}return top}
 const run=()=>{while(heap.length){const [d,i]=pop();if(d>far[i])continue;const l=links[i];for(let k=0;k<l.length;k+=2)if(d+l[k+1]<far[l[k]]){far[l[k]]=d+l[k+1];push(far[l[k]],l[k])}}}
 own.forEach(s=>{if(ROOT[system].test(s.name)||system===2&&/^head\|/.test(s.name)&&/\(/.test(s.name))s.xyz.forEach((p,j)=>{const d=START[system]?V.len(V.sub(p,START[system])):Math.hypot(p[0],0)*.5;far[s.start+j]=d;push(d,s.start+j)})})
 run()
 // What touches nothing is joined to the nearest part that has been reached, the closest first.
 let joined=0,widest=0
 for(;;){
  const lost=[],done=[];points.forEach((p,i)=>(far[i]===Infinity?lost:done).push(i))
  if(!lost.length)break
  const ask=cloud(done.map(i=>points[i]),12);let best=[Infinity]
  const step=Math.max(1,Math.floor(lost.length/6000)),all=[]
  for(let k=0;k<lost.length;k+=step){const [d,j]=ask(points[lost[k]],Math.min(400,1e9));if(j>=0)all.push([d,lost[k],done[j]])}
  all.sort((a,b)=>a[0]-b[0]);best=all[0]
  // Everything about as near as the nearest goes in one round.
  for(const [d,i,j] of all){if(d>best[0]+3)break;if(far[i]===Infinity){far[i]=far[j]+d;push(far[i],i);joined++;widest=Math.max(widest,d)}}
  run()
 }
 console.log(['arteries','veins','nerves'][system],points.length,'furthest',far.reduce((a,b)=>Math.max(a,b),0).toFixed(0),'mm; joined over a gap',joined,'widest',widest.toFixed(0))
 for(const s of own)s.far=far.subarray(s.start,s.start+s.xyz.length)
}
// Vessels and nerves that pass from the trunk into a limb. Their last stretch in the trunk bends over to the
// limb, so that nothing tears at the cut between the two meshes, near x = 150 at the arm and y = -410 at the thigh.
const TO_ARM=/Ulnar nerve|humeral|Radial nerve|Median nerve|rachial cutaneous|Cephalic|Brachial artery|Basilic|Axillary|cord of brachial|division of .* brachial/,TO_LEG=/Femoral (artery|vein|nerve)|circumflex femoral|Sciatic|femoral cutaneous/
const follow=(zone,name,[x,y])=>{
 x=Math.abs(x)
 if(zone==='core')return TO_ARM.test(name)?smooth(92,150,x)*smooth(-120,-60,y):TO_LEG.test(name)?smooth(-325,-408,y):0
 return zone.startsWith('arm.')?+(y>-100):zone.startsWith('thigh.')&&TO_LEG.test(name)?+(y>-490):0
}
const distance=new Uint16Array(net.reduce((n,s)=>n+s.xyz.length,0)),radius=new Uint8Array(distance.length),turned=new Uint8Array(distance.length),reach=new Uint8Array(distance.length)
let q=0
for(const s of net){
 // Half the size across the tube: area over length of its surface.
 let area=0,long=Math.max(...s.far)-Math.min(...s.far)
 for(let j=0;j<s.tri.length;j+=3){const [a,b,c]=[0,1,2].map(k=>s.xyz[s.tri[j+k]]),u=V.sub(b,a),v=V.sub(c,a);area+=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2}
 const r=Math.max(.3,Math.min(8,area/(2*Math.PI*Math.max(long,4))))
 const [zone,title]=s.name.split('|')
 s.xyz.forEach((p,j)=>{reach[q]=Math.round(255*follow(zone,title,p));distance[q]=Math.min(65535,Math.round(16*s.far[j]));radius[q]=Math.round(30*r);turned[q]=/^fore\./.test(s.name)?Math.round(127*(1-twist([Math.abs(p[0]),p[1],p[2]]))):127;q++})
}
size=Math.ceil(size/4)*4;blobs.push(Buffer.alloc(size-blobs.reduce((n,b)=>n+b.length,0)))
// Differences of neighbouring values pack much better. Low and high bytes apart.
const delta=distance.map((v,i)=>v-(i?distance[i-1]:0)&65535)
const network={n:distance.length,low:put(Uint8Array.from(delta,v=>v&255)),high:put(Uint8Array.from(delta,v=>v>>8)),radius:put(radius),twist:put(turned),reach:put(reach)}
const text=Buffer.from(JSON.stringify({parts:head,network})),length=Buffer.alloc(4);length.writeUInt32LE(text.length)
const file=z.gzipSync(Buffer.concat([length,text,...blobs]),{level:9});fs.writeFileSync('docs/living.bin',file);console.log('living.bin',file.length)
