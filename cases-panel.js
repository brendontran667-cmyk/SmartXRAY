// Clinical scenarios in the camera view: the list to pick from and the card of the one that runs.
import {cases,groups} from './cases.js'
import {named} from './names.js'
import {setFocus,setCrack,onFocusEnd} from './focus.js'
import {showCard,closeTool,moveCard} from './toolbar.js'
import {settings,setLayers,setSide,openRegion,regionName} from './trauma.js'
import {fold} from './lookup.js'
import {setWound} from './wound.js'
import {closeLens} from './lens-view.js'
import {drawPatient,patientFocus,patientSight,patientClosed} from './explain.js'
import {patient as told} from './patient.js'
const $=s=>document.querySelector(s)
const byId=new Map(cases.map(c=>[c.id,c]))
export const casesPanel=`<style>
 #caseFind{width:100%;box-sizing:border-box;height:38px;padding:8px 11px;border:1px solid #bdefff45;border-radius:10px;background:#030d1f80;color:inherit;font:inherit;cursor:text}
 #mystery{width:100%;margin:9px 0 4px;padding:9px;border-radius:10px;color:#052230;background:#8be6f4;font-weight:600}
 .cases summary{padding:9px 0;cursor:pointer;font-weight:600;border-top:1px solid #fff3}.cases i{font-style:normal;opacity:.7}.cases summary i{font-weight:400}
 .cases button{display:block;width:100%;padding:8px 10px;margin:0 0 4px;border-radius:9px;text-align:left;background:#ffffff0d}
 .cases button i,.case .aka{display:block;font-size:12px;opacity:.72}.cases .none{font-size:13px;opacity:.8}
 .case h3{margin:14px 0 4px;font-size:13px;color:#8be6f4}.case ul{margin:0;padding-left:18px}.case .pick{margin:0 0 8px}
 .case .key{display:flex;gap:7px;margin:0 0 5px}.case .key i{flex:none;width:11px;height:11px;margin-top:5px;border-radius:50%;background:var(--c)}
 .case .answers button{display:block;width:100%;margin:5px 0;padding:8px 10px;border:1px solid #bdefff45;border-radius:9px;text-align:left}
 .case .answers .right{background:#1f8a5b;border-color:#7be8bf}.case .answers .wrong{background:#8c2f38;border-color:#ff9a9a}
 .case .more{padding:0;color:#8be6f4;text-decoration:underline}.case .small{font-size:12px;opacity:.75;margin-top:14px}.case a{color:#8be6f4}
 </style>
 <input type="search" id="caseFind" aria-label="Tìm tình huống">
 <button id="mystery">Ca bí ẩn: đoán chẩn đoán</button>
 <div id="caseGroups">${groups.map(([id,name])=>{const list=cases.filter(c=>c.group===id);return `<details class="cases" data-group="${id}"><summary>${name} <i>${list.length}</i></summary>${list.map(c=>`<button data-case="${c.id}">${c.title}${c.aka?`<i>${c.aka}</i>`:''}</button>`).join('')}</details>`}).join('')}</div>
 <p class="cases" id="caseNone" hidden>Vùng này không có tình huống nào khớp.</p>`

let running=null
// A scenario belongs to the region that shows its effect and to the one with the injury.
const belongs=(c,i=settings.index)=>c.region===i||c.at===i
// The list holds only the scenarios of the region in view, narrowed by the search. Called when the region changes.
let index=[]
export function listCases(){
 const wanted=fold($('#caseFind').value.trim()).split(/\s+/).filter(Boolean)
 const found=new Set(index.filter(([c,t])=>belongs(c)&&wanted.every(w=>t.includes(w))).map(([c])=>c.id))
 for(const d of document.querySelectorAll('#caseGroups details')){
  let n=0
  for(const b of d.querySelectorAll('button')){b.hidden=!found.has(b.dataset.case);if(!b.hidden)n++}
  d.hidden=!n;d.open=true;d.querySelector('i').textContent=n
 }
 $('#caseNone').hidden=found.size>0
}
export function casesOf(i){
 $('#caseFind').value='';$('#caseFind').placeholder='Tìm trong vùng '+regionName(i)
 listCases()
}
export const words=c=>fold([c.title,c.aka,c.story,c.numb,...c.signs,...c.test,...[...c.hurt,...c.weak].map(vi)].join(' '))
export const vi=n=>named(n)?.[0]||n
// Which structures to light and how, for focus.js.
export function focusOf(c,side){
 const list=[],add=(names,role)=>{for(const name of names)if(!list.some(f=>f.name===name))list.push(side?{name,side,role}:{name,role})}
 add(c.hurt,'injured');add(c.weak,'weak')
 return list
}
export function wireCases(){
 index=cases.map(c=>[c,words(c)])
 for(const b of document.querySelectorAll('[data-case]'))b.onclick=()=>start(byId.get(b.dataset.case))
 $('#caseFind').oninput=e=>{e.stopPropagation();listCases()}
 $('#mystery').onclick=()=>{
  // Only from the region in view; no scenario twice in a row.
  const pool=cases.filter(c=>belongs(c)&&c!==running?.c)
  start(pool[Math.floor(Math.random()*pool.length)],true)
 }
 // A tap on the model shows the card of that structure in the same place. Afterwards the scenario returns.
 onFocusEnd(()=>{
  if(!running?.covered)return
  if(settings.index<0){running=null;return}
  running.covered=false;show()
 })
}
// The same scenario for a patient: one side, the place of the injury first, everyday words. See explain.js.
export function startPatient(id,side){start(byId.get(id),false,side)}
export const startCase=id=>start(byId.get(id))
// An unknown case of one region, or of any (-1).
export function startMystery(region){
 const pool=cases.filter(c=>region<0||belongs(c,region))
 start(pool[Math.floor(Math.random()*pool.length)],true,undefined,region)
}
export const runningPatient=()=>running?.patient?running:null
function start(c,secret=false,patientSide,region=-1){
 const layers=running?.layers||settings.enabled.map((on,i)=>on?i:-1).filter(i=>i>=0)
 running={c,secret,side:patientSide||'',patient:patientSide!==undefined,step:0,healthy:false,layers,order:shuffle(c.ask.slice(1,5))}
 if(secret){
  // The other answers come from the same region too, those of the same kind first.
  const place=settings.index>=0?settings.index:region>=0?region:c.region
  const others=shuffle(cases.filter(o=>o!==c&&belongs(o,place)))
  running.guess=shuffle([c,...others.filter(o=>o.group===c.group),...others.filter(o=>o.group!==c.group)].slice(0,4))
 }
 // The lens would hide what the scenario shows.
 closeLens()
 // Only bones as a base: focus.js brings in what the scenario is about, and flesh would hide it.
 setLayers([0])
 closeTool()
 const place=c.at??c.region
 if(running.patient?settings.index!==place:!belongs(c))openRegion(running.patient?place:c.region)
 show()
}
function shuffle(list){
 list=list.slice()
 for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]]}
 return list
}
function light(){
 const {c,side,patient,healthy}=running,secret=running.secret||healthy
 setSide(running.secret?'':side)
 setFocus(patient?patientFocus(running):secret?null:focusOf(c,side))
 setCrack(secret?null:c.own||c.spot.slice(1),c.cut,c.reach)
 // The card moves over when it would lie on every place of the injury.
 setWound(secret?null:{spot:c.spot,own:c.own,side,sight:patient&&settings.index===(c.at??c.region)?patientSight:null,placed:list=>moveCard(list.every(p=>innerWidth>660?p.x<350:p.y>innerHeight*.64-90))})
}
function show(){
 const mine=running,body=mine.patient?drawPatient(mine,redraw):draw()
 showCard(mine.secret?'Ca bí ẩn':mine.patient?told[mine.c.id][0]:mine.c.title,body,()=>{
  if(running!==mine)return
  // Still open: another card took the place.
  if(!$('#card').hidden){if(mine.redraw)return;mine.covered=true;setCrack(null);setWound(null);return}
  running=null
  setSide('');setFocus(null);setCrack(null);setWound(null)
  if(settings.index>=0)setLayers(mine.layers)
  if(mine.patient)patientClosed()
 })
 light()
}
function redraw(){running.redraw=true;const top=$('#card').scrollTop;show();$('#card').scrollTop=top;running.redraw=false}
export const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e}
const bullets=list=>{const u=el('ul');u.append(...list.map(t=>el('li',t)));return u}
export function choice(label,options,current,pick){
 const box=el('div','','pick');box.setAttribute('role','group');box.setAttribute('aria-label',label)
 for(const [value,name] of options){
  const b=el('button',name);b.classList.toggle('selected',value===current);b.setAttribute('aria-pressed',value===current)
  b.onclick=()=>pick(value);box.append(b)
 }
 return box
}
// Names of the structures of one colour. Long lists are cut until asked for.
export function key(color,title,names){
 const row=el('p','','key'),dot=el('i'),text=el('span'),all=[...new Set(names.map(vi))]
 dot.style.setProperty('--c',color)
 const write=n=>{
  text.replaceChildren(el('b',title+': '),all.slice(0,n).join(', '))
  if(n<all.length){const b=el('button',`và ${all.length-n} cấu trúc nữa`,'more');b.onclick=()=>write(all.length);text.append(' ',b)}
 }
 write(all.length>5?4:all.length)
 row.append(dot,text)
 return row
}
function answers(options,right,done,chosen){
 const box=el('div','','answers')
 for(const [value,name] of options){
  const b=el('button',name)
  if(chosen!==undefined){b.disabled=true;if(value===right)b.classList.add('right');else if(value===chosen)b.classList.add('wrong')}
  else b.onclick=()=>done(value)
  box.append(b)
 }
 return box
}
function draw(){
 const {c,secret,guess,side}=running,box=el('div','','case'),h=t=>el('h3',t)
 if(secret){
  box.append(el('p',c.story),h('Dấu hiệu khi khám'),bullets(c.signs))
  if(c.numb)box.append(h('Cảm giác'),el('p',c.numb))
  box.append(h('Chẩn đoán của bạn?'),answers(guess.map(o=>[o.id,o.title]),c.id,id=>{running.secret=false;running.guessed=id;show()}))
  return box
 }
 if(c.aka)box.append(el('p',c.aka,'aka'))
 if(running.guessed){
  const ok=running.guessed===c.id
  box.append(el('p',ok?'Bạn đoán đúng.':'Chưa đúng. Bạn chọn: '+byId.get(running.guessed).title+'.'))
 }
 box.append(el('p',c.story))
 if(c.at!==undefined)box.append(choice('Vùng xem',[[c.region,'Ảnh hưởng: '+regionName(c.region)],[c.at,'Chỗ tổn thương: '+regionName(c.at)]],settings.index===c.at?c.at:c.region,i=>{if(settings.index!==i)openRegion(i);redraw()}))
 box.append(choice('Bên',[['','Hai bên'],['l','Trái'],['r','Phải']],side,s=>{running.side=s;redraw()}))
 box.append(key('#ff4b4b','Tổn thương',c.hurt))
 const part=new Set(c.part),lost=c.weak.filter(n=>!part.has(n))
 if(lost.length)box.append(key('#8d959b','Mất chức năng',lost))
 if(part.size)box.append(key('#8d959b','Yếu một phần',c.part))
 if(c.numb)box.append(key('#76def3','Cảm giác',[c.numb]))
 if(c.note)box.append(el('p',c.note,'small'))
 box.append(h('Làm thử trước camera'),el('p',c.act),h('Dấu hiệu'),bullets(c.signs),h('Khám'),bullets(c.test))
 const [question,right,,,,why]=c.ask
 box.append(h('Câu hỏi'),el('p',question),answers(running.order.map(t=>[t,t]),right,t=>{running.answer=t;redraw()},running.answer))
 if(running.answer)box.append(el('p',(running.answer===right?'Đúng. ':'Chưa đúng. ')+why))
 box.append(h('Đọc thêm (tiếng Anh)'))
 const links=el('ul')
 for(const [title,url] of c.read){const li=el('li'),a=el('a',title);a.href=url;a.target='_blank';a.rel='noopener';li.append(a);links.append(li)}
 box.append(links,el('p','Tình huống giả định để dạy và học. Nội dung đã được AI đối chiếu với tài liệu y khoa, chưa được bác sĩ duyệt. Không dùng để chẩn đoán hay điều trị.','small'))
 return box
}
