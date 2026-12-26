// Switches for the working body, and what is measured next to what is only modelled.
import {motion,keepMotion} from './living.js'
export const motionPanel=`<style>#motion p{margin:8px 0 0;font-size:12px;line-height:1.45;opacity:.8}#motion output{display:block;white-space:pre-line}</style>
 <div class="tune" id="motion"><label>Cơ thể hoạt động theo cử động<input type="checkbox" data-motion="on"></label>
 <label>Tô sáng cơ đang làm việc<input type="checkbox" data-motion="glow"></label>
 <label>Máu chảy và tín hiệu thần kinh<input type="checkbox" data-motion="flow"></label>
 <p><b>Đo từ camera</b><output id="measured">Chưa thấy khớp nào.</output></p>
 <p><b>Mô phỏng</b><output id="modelled"></output></p>
 <p>Camera không đo được lực cơ, dòng máu hay tín hiệu thần kinh. Phần mô phỏng tính từ góc khớp và số liệu giải phẫu đã công bố, không dùng để chẩn đoán. Nhịp nở của mạch được phóng đại, tín hiệu thần kinh chạy chậm hơn thật khoảng 100 lần để nhìn thấy được.</p></div>`
let box=null,last=0
export function wireMotion(){
 box=document.querySelector('#motion')
 for(const input of box.querySelectorAll('input')){
  const key=input.dataset.motion
  input.checked=motion[key]
  input.oninput=e=>{e.stopPropagation();motion[key]=input.checked;keepMotion();show()}
 }
 show()
}
function show(){for(const k of ['glow','flow'])box.querySelector(`[data-motion=${k}]`).disabled=!motion.on}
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
