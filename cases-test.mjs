// Checks the clinical scenarios against the atlas: every structure exists, every injury lies on it.
import fs from 'node:fs'
import zlib from 'node:zlib'
import catalog from './catalog.js'
import {cases,groups} from './cases.js'
import {muscleOf} from './knowledge.js'
let failed=0
const fail=s=>{failed++;console.log('FAIL',s)}
const points=new Map(),add=(name,p)=>{name=name.replace(/\.l$/,'');if(!points.has(name))points.set(name,[]);points.get(name).push(p)}
// Vessels and nerves come in one piece for each part of the body.
const pieces=[]
const open=f=>zlib.gunzipSync(fs.readFileSync('docs/'+f+'.bin'))
{
 const d=open('full'),seen={}
 for(let p=0;p<d.length;){
  const l=d.readUInt32LE(p),n=d.readUInt32LE(p+4),f=d.readUInt32LE(p+8),set=d.toString('utf8',p+12,p+12+l)
  const at=p+12+l,xyz=new Float32Array(3*n)
  for(let i=0;i<3*n;i++)xyz[i]=d.readInt16LE(at+2*i)/25
  add(catalog[set][seen[set]=(seen[set]??-1)+1],xyz)
  p=at+8*n+2*f
 }
}
{
 const d=open('full-net')
 for(let p=0;p<d.length;){
  const l=d.readUInt32LE(p+4),n=d.readUInt32LE(p+8),f=d.readUInt32LE(p+12),name=d.toString('utf8',p+16,p+16+l).split('|')[1],at=p+16+l
  const xyz=new Float32Array(3*n)
  for(let i=0;i<3*n;i++)xyz[i]=d.readInt16LE(at+2*i)/25
  if(!name.endsWith('.r')){add(name,xyz);pieces.push([d.toString('utf8',p+16,p+16+l).split(/[.|]/)[0],name.replace(/\.l$/,''),xyz])}
  p=at+6*n+2*f
 }
}
{
 const d=open('body')
 for(let p=0;p<d.length;){
  const l=d.readUInt32LE(p+4),n=d.readUInt32LE(p+8),f=d.readUInt32LE(p+12),name=d.toString('utf8',p+16,p+16+l),at=p+16+l
  const xyz=new Float32Array(3*n)
  for(let i=0;i<3*n;i++)xyz[i]=d.readInt16LE(at+2*i)/50
  if(!name.endsWith('.r'))add(name,xyz)
  p=at+7*n+2*f
 }
}
// What each region shows, from the page itself.
const full=fs.readFileSync('full.js','utf8'),trauma=fs.readFileSync('trauma.js','utf8')
const views=new Function(full.slice(full.indexOf("const bone='"),full.indexOf('const ankleJoint'))+full.slice(full.indexOf("const muscle='"),full.indexOf('// Third entry'))+';return views')()
const regions=new Function(trauma.slice(trauma.indexOf('const regions=['),trauma.indexOf('export const regionName'))+';return regions')()
const zones=new Map(),sets=new Map()
for(const [set,list] of Object.entries(catalog))for(const n of list){const k=n.replace(/\.l$/,'');if(!sets.has(k))sets.set(k,[]);sets.get(k).push(set.split('.')[0])}
{const d=open('full-net');for(let p=0;p<d.length;){const l=d.readUInt32LE(p+4),[zone,name]=d.toString('utf8',p+16,p+16+l).split('|'),k=name.replace(/\.l$/,'');if(!zones.has(k))zones.set(k,new Set());zones.get(k).add(zone.split('.')[0]);p+=16+l+6*d.readUInt32LE(p+8)+2*d.readUInt32LE(p+12)}}
// Is this structure drawn in this region, and is that height in view?
function seen(name,region){
 const [,view,area]=regions[region],keys=views[view][1].split(' ')
 if(zones.has(name))return area.split(' ').some(z=>zones.get(name).has(z))
 if(sets.has(name))return sets.get(name).some(k=>keys.includes(k)||k==='ankle'&&keys.includes('footL'))
 return keys.includes(/Clavicle|Scapula/.test(name)?'girdle':/sternum|Xiph/.test(name)?'sternum':/ rib/.test(name)?'ribs':/ L\d/.test(name)?'lumbar':'chest')
}
// A nerve injury may only weaken muscles that knowledge.js, written separately, gives to that nerve or a branch of it.
const branches={'Radial nerve':/radial|interosseous nerve of forearm/i,'Deep branch of radial nerve':/deep branch of radial|posterior interosseous/i,'Median nerve':/median|anterior interosseous/i,'Ulnar nerve':/ulnar/i,'Tibial nerve':/tibial|plantar/i,'Common fibular nerve':/fibular/i,'Sciatic nerve':/sciatic|tibial|fibular|plantar/i,'Obturator nerve':/obturator/i}
const supplied=(m,c)=>muscleOf(m)?.nerves.some(n=>c.hurt.some(h=>h===n||branches[h]?.test(n)))
const ids=new Set(),far=[]
for(const c of cases){
 if(ids.has(c.id))fail('id twice: '+c.id);ids.add(c.id)
 if(!groups.some(g=>g[0]===c.group))fail(c.id+' group')
 if(c.group==='nerve')for(const m of [...c.weak,...c.part||[]])if(!supplied(m,c))fail(c.id+': '+m+' does not get its nerve from there but from '+muscleOf(m)?.nerves)
 if(!(c.region>=0&&c.region<=12))fail(c.id+' region')
 for(const k of ['title','story','signs','test','act','ask','read','hurt','weak'])if(!c[k]?.length&&k!=='weak')fail(c.id+' lacks '+k)
 for(const n of [...c.hurt,...c.weak,...c.part||[],c.spot[0]])if(!points.has(n))fail(c.id+': '+n+' is not in the atlas')
 for(const n of c.part||[])if(!c.weak.includes(n))fail(c.id+' part '+n)
 if(c.ask.length!==6||new Set(c.ask).size!==6)fail(c.id+' ask')
 const [name,x,y,z]=c.spot,where=c.at??c.region,span=views[regions[where][1]][2]
 if(!seen(name,where))fail(c.id+': '+name+' is not drawn in '+regions[where][0])
 if(span&&!zones.has(name)&&(y<span[0]||y>span[1]))fail(c.id+': the injury is outside '+regions[where][0])
 if(c.weak.length&&!c.weak.some(n=>seen(n,c.region)))fail(c.id+': no weak muscle is drawn in '+regions[c.region][0])
 let best=1e9,b
 const drawn=zones.has(name)?pieces.filter(q=>q[1]===name&&regions[where][2].split(' ').includes(q[0])).map(q=>q[2]):points.get(name)||[]
 for(const a of drawn)for(let i=0;i<a.length;i+=3){const d=Math.hypot(a[i]-x,a[i+1]-y,a[i+2]-z);if(d<best){best=d;b=[a[i],a[i+1],a[i+2]].map(v=>+v.toFixed(0))}}
 if(best>12)far.push(`${c.id}: ${name} is ${best.toFixed(0)} mm away, nearest ${b}`)
}
for(const f of far)fail(f)
console.log(cases.length+' scenarios, '+groups.map(([g,t])=>t+' '+cases.filter(c=>c.group===g).length).join(', '))
if(failed)process.exit(1)
