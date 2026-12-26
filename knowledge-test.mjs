// Every muscle of the atlas has an entry, and every structure an entry names is in the atlas.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import catalog from './catalog.js'
import {muscles,muscleOf,plain} from './knowledge.js'
import {named} from './names.js'
import marks from './landmarks.js'
const atlas=new Set(Object.values(catalog).flat().map(plain)),nerves=new Set(),arteries=new Set()
{
 const d=gunzipSync(readFileSync('docs/full-net.bin'))
 for(let p=0;p<d.length;){
  const [kind,l,n,c]=[0,4,8,12].map(k=>d.readUInt32LE(p+k)),name=plain(d.toString('utf8',p+16,p+16+l).split('|')[1])
  ;({0:arteries,2:nerves})[kind]?.add(name)
  p+=16+l+6*n+2*c
 }
 const b=gunzipSync(readFileSync('docs/trauma-body.bin'))
 for(let p=0;p<b.length;){const l=b.readUInt32LE(p+4);atlas.add(plain(b.toString('utf8',p+16,p+16+l)));p+=16+l+7*b.readUInt32LE(p+8)+2*b.readUInt32LE(p+12)}
}
const wrong=[],seen=new Set()
for(const m of muscles){
 for(const h of m.heads){if(!atlas.has(h))wrong.push(m.id+' head '+h);if(seen.has(h))wrong.push('twice '+h);seen.add(h)}
 for(const k of ['from','to'])for(const s of m[k])if(!atlas.has(s))wrong.push(m.id+' '+k+' '+s)
 for(const s of m.nerves)if(!nerves.has(s))wrong.push(m.id+' nerve '+s)
 for(const s of m.arteries)if(!arteries.has(s))wrong.push(m.id+' artery '+s)
 for(const s of [...m.from,...m.to,...m.nerves,...m.arteries])if(!named(s))wrong.push(m.id+' no Vietnamese name: '+s)
 for(const k of ['origin','insertion','action'])if(!m[k])wrong.push(m.id+' '+k+' is empty')
}
const muscular='abs armM cuff deep foreM glute hipM lat legM pecs neckM scap thighM trap handM handT footM'.split(' ')
for(const [set,names] of Object.entries(catalog))if(muscular.includes(set.split('.')[0]))for(const n of names)if(!muscleOf(n))wrong.push('no entry: '+n)
assert.deepEqual(wrong,[])
assert.equal(new Set(muscles.map(m=>m.id)).size,muscles.length)
// The sacral canal opens downwards, above the apex and in the midline.
const sacral=name=>marks.Sacrum.find(m=>m[0]===name).slice(2),hiatus=sacral('Khe cùng'),apex=sacral('Đỉnh xương cùng'),horn=sacral('Sừng cùng')
assert(Math.abs(hiatus[0])<3&&Math.abs(hiatus[1]-horn[1])<8&&hiatus[1]>apex[1]&&Math.abs(apex[0])<3)
console.log('OK',muscles.length,'muscles')
