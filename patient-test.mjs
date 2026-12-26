// Checks the texts for patients: every scenario has one, short enough for the card and in everyday words.
import {cases} from './cases.js'
import {patient,steps,common,middle,short} from './patient.js'
let failed=0
const fail=s=>{failed++;console.log('FAIL',s)}
const hard=/lồi cầu|chỏm|bám tận|nguyên ủy|gan tay|gan chân|mặt gan|sấp|vẹo|dạng vai|khép vai|nội khoa|bảo tồn|hoại tử|thiếu cân|di lệch|phản xạ|nghiệm pháp|chèn ép khoang|dị cảm|thuyên tắc|(^|[^\p{L}])(bạn|bác|cháu|quay|trụ|mác|chày)([^\p{L}]|$)/iu
const ids=new Set(cases.map(c=>c.id)),names=new Set()
for(const id of ids)if(!patient[id])fail(id+' has no text for patients')
for(const [id,t] of Object.entries(patient)){
 if(!ids.has(id))fail(id+' is not a scenario')
 if(t.length!==steps.length+1||t.some(s=>!s?.trim()))fail(id+' is not complete')
 if(names.has(t[0]))fail(id+': name twice');names.add(t[0])
 if(t[0].length>52)fail(id+': name of '+t[0].length)
 t.slice(1).forEach((s,i)=>{
  if(s.length>215)fail(`${id} ${steps[i][0]}: ${s.length} characters`)
  if(!/[.!?]$/.test(s))fail(`${id} ${steps[i][0]}: no full stop`)
  for(const one of s.split(/[.:] /))if(one.split(' ').length>32)fail(`${id} ${steps[i][0]}: long sentence: ${one}`)
 })
 // "bác sĩ" is fine, "bác" alone is a form of address.
 for(const s of t){const m=s.replace(/bác sĩ/gi,'').match(hard);if(m)fail(`${id}: "${m[0].trim()}" in: ${s}`)}
}
for(const id of [...common,...middle,...Object.keys(short)])if(!ids.has(id))fail('unknown '+id)
console.log(Object.keys(patient).length+' texts, longest '+Math.max(...Object.values(patient).flatMap(t=>t.slice(1).map(s=>s.length))))
if(failed)process.exit(1)
