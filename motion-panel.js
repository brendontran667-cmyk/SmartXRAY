// Switches for the working body, and what is measured next to what is only modelled.
import {motion,keepMotion} from './living.js'
import {follower,readings,sentence,showTint,fingerBend,wristBend,watched} from './movement.js'
import {colors} from './focus.js'
import {readout} from './toolbar.js'
import {settings} from './trauma.js'
export const motionPanel=`<style>#motion p{margin:8px 0 0;font-size:12px;line-height:1.45;opacity:.8}#motion output{display:block;white-space:pre-line}</style>
 <div class="tune" id="explain"><label>Giải thích cử động<input type="checkbox" data-motion="explain"></label>
 <label>Tô màu cơ chủ vận và đối vận<input type="checkbox" data-motion="tint"></label>
 <div id="movement" class="facts"><p>Cử động trước camera để xem tên động tác, góc khớp và các cơ tham gia.</p></div></div>
 <div class="tune" id="motion"><label>Cơ thể hoạt động theo cử động<input type="checkbox" data-motion="on"></label>
 <label>Tô sáng cơ đang làm việc<input type="checkbox" data-motion="glow"></label>
 <label>Máu chảy và tín hiệu thần kinh<input type="checkbox" data-motion="flow"></label>
 <p><b>Đo từ camera</b><output id="measured">Chưa thấy khớp nào.</output></p>
 <p><b>Mô phỏng</b><output id="modelled"></output></p>
 <p>Camera không đo được lực cơ, dòng máu hay tín hiệu thần kinh. Phần mô phỏng tính từ góc khớp và số liệu giải phẫu đã công bố, không dùng để chẩn đoán. Nhịp nở của mạch được phóng đại, tín hiệu thần kinh chạy chậm hơn thật khoảng 100 lần để nhìn thấy được.</p></div>`
let box=null,last=0
export function wireMotion(){
 box=document.querySelector('#motion')
 for(const input of document.querySelectorAll('[data-motion]')){
  const key=input.dataset.motion
  input.checked=motion[key]
  input.oninput=e=>{e.stopPropagation();motion[key]=input.checked;keepMotion();show()}
 }
 show()
}
function show(){
 document.querySelector('[data-motion=tint]').disabled=!motion.explain
 for(const k of ['glow','flow'])box.querySelector(`[data-motion=${k}]`).disabled=!motion.on}
const deg=x=>Math.round(x*180/Math.PI),NAMES={e:'Khuỷu gập',k:'Gối gập'}
// Written a few times a second at most, and only while it can be read.
export function tell({rate,limbs},seen){
 const now=performance.now()
 if(!box?.offsetParent||now-last<400)return
 last=now
 const lines=[]
 for(const side of ['l','r'])for(const chain of ['arm','thigh']){
  const limb=limbs[chain+'.'+side]
  if(!limb)continue
  const {at,raised}=limb,arm=chain==='arm',joint=arm?'e':'k',who=side==='l'?'trái':'phải',row=[]
  if(raised!==undefined)row.push((arm?'tay nâng ':'đùi nâng ')+deg(raised)+'°')
  if(at[joint]!==undefined)row.push(NAMES[joint].toLowerCase()+' '+Math.max(0,deg(at[joint]))+'°')
  if(row.length)lines.push((arm?'Tay ':'Chân ')+who+': '+row.join(', '))
 }
 box.querySelector('#measured').textContent=seen&&lines.length?lines.join('\n'):'Chưa thấy khớp nào.'
 box.querySelector('#modelled').textContent=motion.on?'Nhịp tim ước tính '+Math.round(rate)+' lần/phút, tăng khi cử động nhiều.':'Đang tắt.'
}

// ---- The movement being made: one line on the screen, the whole explanation in this panel.
const follow=follower()
let region=-1,wrote=0,hands={},planes={},touched=false
try{touched=!!localStorage.getItem('tapped')}catch{}
const HINT='Chạm vào cơ, xương, mạch máu hoặc thần kinh để xem thẻ kiến thức'
const make=(tag,text,role)=>{
 const e=document.createElement(tag)
 if(role){const i=document.createElement('i');i.className='dot';i.style.background=colors[role];e.append(i)}
 e.append(text)
 return e
}
function describe(s){
 const target=document.querySelector('#movement')
 if(!s){target.replaceChildren(make('p',watched[settings.index]?'Cử động trước camera để xem tên động tác, góc khớp và các cơ tham gia.':'Vùng này chưa đo được góc khớp nên chưa giải thích cử động.'));return}
 const t=sentence(s),bar=make('div',''),fill=make('span','')
 bar.className='reach';fill.style.width=100*Math.min(1,t.share)+'%';bar.append(fill)
 const parts=[make('h3',t.title),make('p',t.angle),bar]
 if(t.over)parts.push(make('p',t.over))
 parts.push(make('dt','Cơ chủ vận','agonist'),make('dd',t.agonists),make('dt','Cơ đối vận','antagonist'),make('dd',t.antagonists))
 if(t.work)parts.push(make('dt','Kiểu co cơ (mô phỏng)'),make('dd',t.work))
 target.replaceChildren(...parts)
}
// limbs: from living.js. hand: one hand in the views of the hand. last: no other hand follows in this picture.
export function explain({limbs,hand,seen,last}){
 if(hand){
  const mine=hands[hand.side]={c:fingerBend(hand.points)}
  if(hand.forearm)Object.assign(mine,wristBend(hand.root,hand.forearm,hand.rest,hand.side==='r'))
 }
 if(!last)return
 settings.hands=Object.keys(hands)
 const now=performance.now(),letters=watched[settings.index]||'',values={},loads={}
 if(region!==settings.index){region=settings.index;follow.reset();planes={};wrote=0}
 for(const side of ['l','r']){
  const own=hands[side]||{...limbs['arm.'+side]&&readings(limbs['arm.'+side],true,planes,'arm.'+side),...limbs['thigh.'+side]&&readings(limbs['thigh.'+side],false,planes,'thigh.'+side)}
  for(const j of letters)if(own[j]!==undefined){
   values[side+'.'+j]=own[j]
   loads[side+'.'+j]=limbs[('hokd'.includes(j)?'thigh.':'arm.')+side]?.load[j]
  }
 }
 hands={}
 const said=follow.step(values,loads,now)
 if(now-wrote<250)return
 wrote=now
 const clinic=document.body.classList.contains('clinic'),s=motion.explain&&seen&&!clinic?said:null
 if(!touched)try{touched=!!localStorage.getItem('tapped')}catch{}
 // In the clinic the line belongs to whatever the doctor has open.
 if(!clinic)readout(s?sentence(s).line:seen&&!touched?HINT:'')
 showTint(s,motion.tint)
 if(document.querySelector('#explain').offsetParent)describe(s)
}
