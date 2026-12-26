// Explaining a condition to a patient: the doctor picks it with the side in one tap, the injury appears on the
// patient's own body, and a card with large type tells in four steps what it is. The texts are in patient.js,
// everything about the structures comes from cases.js.
import {cases} from './cases.js'
import {patient,steps,common,middle,short} from './patient.js'
import {startPatient,runningPatient,words,focusOf,choice,el} from './cases-panel.js'
import {settings,cards,regionName,openRegion} from './trauma.js'
import {openTool} from './toolbar.js'
import {setClinic,inClinic} from './clinic.js'
import {fold} from './lookup.js'
const byId=new Map(cases.map(c=>[c.id,c]))
const sides=[['l','Trái'],['r','Phải']],sideName={l:'bên trái',r:'bên phải'}
const NOTE='Lời giải thích do AI soạn, chưa được bác sĩ duyệt. Hãy đọc trước khi dùng với bệnh nhân.'
const frame=`<div class="finder"><input type="search" aria-label="Tìm bệnh" placeholder="Tìm bệnh, ví dụ: chóp xoay, ACL, tê ngón út" autocomplete="off">
 <div class="chips" role="group" aria-label="Vùng cơ thể"></div><h2></h2><div class="found"></div><p class="none" hidden>Không tìm thấy bệnh này. Thử một từ khác, hoặc chọn vùng cơ thể.</p><p class="note">${NOTE}</p></div>`
const finders=[]
const recent=()=>{try{return JSON.parse(localStorage.getItem('recent-conditions')||'[]').filter(id=>byId.has(id))}catch{return []}}
function remember(id){try{localStorage.setItem('recent-conditions',JSON.stringify([id,...recent().filter(x=>x!==id)].slice(0,6)))}catch{}}
let index=null
// Words that start with what was typed count more than those that merely contain it, the names more than the rest.
function search(text){
 index??=cases.map(c=>{const name=fold([c.title,c.aka,patient[c.id][0],short[c.id],c.id].join(' '));return {c,name,all:name+' '+words(c)+' '+fold([regionName(c.region),patient[c.id][1]].join(' '))}})
 const wanted=fold(text).split(/\s+/).filter(Boolean),phrase=wanted.join(' ')
 return index.map(e=>{
  if(!wanted.every(w=>e.all.includes(w)))return null
  return {c:e.c,score:(e.name.includes(phrase)?8:0)+wanted.reduce((n,w)=>n+((' '+e.name).includes(' '+w)?3:e.name.includes(w)?1:0),0)}
 }).filter(Boolean).sort((a,b)=>b.score-a.score).map(e=>e.c)
}
function row(c){
 const box=el('div','','condition'),name=el('button','','name'),pick=el('div','','sides')
 name.append(el('b',c.title),el('span',patient[c.id][0]))
 const go=(label,side)=>{const b=el('button',label);b.setAttribute('aria-label',c.title+(side?', '+sideName[side]:''));b.onclick=()=>explain(c.id,side);pick.append(b)}
 const single=middle.includes(c.id)
 if(single)go('Mở','')
 else for(const [side,label] of sides)go(label,side)
 // The side is the one thing that must be chosen, so a tap on the name points to it.
 name.onclick=()=>{if(single)return explain(c.id,'');box.classList.remove('choose');void box.offsetWidth;box.classList.add('choose')}
 box.dataset.condition=c.id
 box.append(name,pick)
 return box
}
const rank=c=>(common.indexOf(c.id)+1)||99
const inRegion=i=>cases.filter(c=>c.region===i||c.at===i).sort((a,b)=>rank(a)-rank(b))
function finder(root){
 const input=root.querySelector('input'),chips=root.querySelector('.chips'),me={region:-1}
 for(const i of cards){
  const b=el('button',regionName(i));b.dataset.region=i
  b.onclick=()=>{input.value='';me.region=me.region===i?-1:i;me.list()}
  chips.append(b)
 }
 me.list=()=>{
  const text=input.value.trim(),last=recent()
  // Typing looks everywhere; a doctor who types a name should not have to know what is chosen above.
  if(text)me.region=-1
  const found=text?search(text):me.region>=0?inRegion(me.region):[...last,...common.filter(id=>!last.includes(id))].slice(0,8).map(id=>byId.get(id))
  for(const b of chips.children){const on=+b.dataset.region===me.region;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',on)}
  root.querySelector('h2').textContent=text?`${found.length} bệnh khớp`:me.region>=0?`${regionName(me.region)}: ${found.length} bệnh`:last.length?'Gần đây và hay gặp':'Hay gặp'
  root.querySelector('.found').replaceChildren(...found.map(row))
  root.querySelector('.none').hidden=found.length>0
 }
 input.oninput=e=>{e.stopPropagation();me.list()}
 me.clear=()=>{input.value='';me.list()}
 me.list()
 return me
}
function explain(id,side){
 setClinic(true);remember(id)
 startPatient(id,side)
 for(const f of finders)f.clear()
}
export const explainPart={id:'explain',name:'Giải thích bệnh',tool:'Chọn bệnh',icon:'M4 5h16v11h-9l-5 4v-4H4zM8 9h8M8 12h5',home:frame,panel:frame,
 wire(){for(const s of ['#clinic-explain','#tool-explain'])finders.push(finder(document.querySelector(s)))},
 // The next condition is most often one of the same region.
 opened(i){if(finders[1]){finders[1].region=i;finders[1].clear()}}
}
// ---- The card for the patient
// What the picture shows at each step. Weak muscles only come in where the text speaks of them.
export function patientFocus({c,side,step,healthy}){
 const list=focusOf(c,side)
 if(healthy)return list.filter(e=>e.role==='injured').map(e=>({...e,role:'chosen'}))
 return steps[step][0]==='why'?list:list.filter(e=>e.role==='injured')
}
export function patientClosed(){if(inClinic()&&settings.index>=0)openTool('explain')}
export function drawPatient(running,redraw){
 const {c,side,step,healthy}=running,text=patient[c.id],box=el('div','','told')
 const go=n=>{running.step=n;redraw()}
 const tabs=el('div','','steps');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Các bước giải thích')
 steps.forEach(([id,name],n)=>{
  const b=el('button',name);b.setAttribute('role','tab');b.setAttribute('aria-selected',n===step);b.tabIndex=n===step?0:-1;b.dataset.step=id
  b.onclick=()=>go(n)
  b.onkeydown=e=>{const k={ArrowRight:step+1,ArrowLeft:step-1}[e.key];if(k===undefined||k<0||k>=steps.length)return;e.preventDefault();go(k);document.querySelector('.told [aria-selected=true]').focus()}
  tabs.append(b)
 })
 const say=el('p',text[step+1],'say');say.classList.toggle('alarm',steps[step][0]==='now')
 box.append(tabs,say)
 if(steps[step][0]==='why'&&c.weak.length&&!healthy){
  const p=el('p','','key'),dot=el('i');dot.style.setProperty('--c','#8d959b');p.append(dot,el('span','Màu xám: cơ bị yếu theo'));box.append(p)
  if(c.at!==undefined){
   const other=settings.index===c.at?c.region:c.at,b=el('button',(other===c.at?'Xem chỗ tổn thương: ':'Xem phần bị ảnh hưởng: ')+regionName(other),'jump')
   b.onclick=()=>{openRegion(other);redraw()}
   box.append(b)
  }
 }
 const row=el('div','','compare')
 row.append(choice('So sánh',[[false,'Khi bị bệnh'],[true,'Bình thường']],healthy,v=>{running.healthy=v;redraw()}))
 if(side)row.append(choice('Bên',sides,side,s=>{running.side=s;redraw()}))
 box.append(row,el('p',c.title+(side?', '+sideName[side]:'')+'. Hình giải phẫu minh họa chung, không phải hình chụp bên trong cơ thể người bệnh.','small'))
 return box
}
export {runningPatient}
