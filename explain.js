// Explaining a condition to a patient: the doctor picks it with the side in one tap, the injury appears on the
// patient's own body, and a card with large type tells in four steps what it is. The texts are in patient.js,
// everything about the structures comes from cases.js.
import {patient,steps,middle} from './patient.js'
import {startPatient,runningPatient,focusOf,choice,el} from './cases-panel.js'
import {settings,regionName,openRegion} from './trauma.js'
import {openTool,readout} from './toolbar.js'
import {setClinic,inClinic} from './clinic.js'
import {finder,finderFrame} from './finder.js'
const sides=[['l','Trái'],['r','Phải']],sideName={l:'bên trái',r:'bên phải'}
const NOTE='Lời giải thích do AI soạn, chưa được bác sĩ duyệt. Hãy đọc trước khi dùng với bệnh nhân.'
const frame=finderFrame('Tìm bệnh, ví dụ: chóp xoay, ACL, tê ngón út','',NOTE)
const finders=[]
const recent=()=>{try{return JSON.parse(localStorage.getItem('recent-conditions')||'[]').filter(id=>patient[id])}catch{return []}}
function remember(id){try{localStorage.setItem('recent-conditions',JSON.stringify([id,...recent().filter(x=>x!==id)].slice(0,6)))}catch{}}
const options={recent,second:c=>patient[c.id][0],
 pick:c=>middle.includes(c.id)?[['Mở','',()=>explain(c.id,'')]]:sides.map(([side,label])=>[label,sideName[side],()=>explain(c.id,side)])}
function explain(id,side){
 setClinic(true);remember(id)
 startPatient(id,side)
 for(const f of finders)f.clear()
}
export const explainPart={id:'explain',name:'Giải thích bệnh',tool:'Chọn bệnh',icon:'M4 5h16v11h-9l-5 4v-4H4zM8 9h8M8 12h5',home:frame,panel:frame,
 wire(){for(const s of ['#clinic-explain','#tool-explain'])finders.push(finder(document.querySelector(s),options))},
 // The next condition is most often one of the same region.
 opened(i){if(finders[1]){finders[1].region=i;finders[1].clear()}}
}
// ---- The card for the patient
// What the picture shows at each step. Weak muscles only come in where the text speaks of them.
export function patientFocus({c,side,step,healthy}){
 const list=focusOf(c,side)
 // The place of the injury is shown at every step, also when it is a muscle that lost its strength.
 for(const e of list)if(e.name===c.spot[0])e.role='injured'
 if(healthy)return list.filter(e=>e.role==='injured').map(e=>({...e,role:'chosen'}))
 return steps[step][0]==='why'?list:list.filter(e=>e.role==='injured')
}
// The chosen side is not in the picture: better a word than an empty screen, and never the ring on the other side.
export function patientSight(shown){const r=runningPatient();readout(shown||!r?'':`Cho camera thấy ${regionName(settings.index).toLowerCase()} ${sideName[r.side]}`)}
export function patientClosed(){readout('');if(inClinic()&&settings.index>=0)openTool('explain')}
export function drawPatient(running,redraw){
 readout('')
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
