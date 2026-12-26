// "Đo tầm vận động": patients, their visits with charts, and the guided measuring in front of the camera.
// The numbers come from range-math.js. Every angle is shown on the still picture before it is kept, and its
// three points can be moved, because the detectors are now and then wrong by more than a doctor accepts.
import {joints,motionOf,sideName,degrees,read,holder,steps,record,summary,merge,day,showDay,spell,daysBetween,affected,series,other,ERROR} from './range-math.js'
import {patients,keep,onOther} from './range-store.js'
import {chart,colors} from './range-chart.js'
import {watch} from './frames.js'
import {openHome,setClinic} from './clinic.js'
import {settings,setLayers,setSide,openRegion} from './trauma.js'
import {showStrip,hideStrip} from './toolbar.js'
import {fold} from './lookup.js'
const $=s=>document.querySelector(s)
const el=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids.flat().filter(k=>k!=null&&k!==false));return e}
const button=(text,onclick,className='')=>el('button',{type:'button',textContent:text,onclick,className})
const attr=(e,o)=>{for(const [k,v] of Object.entries(o))e.setAttribute(k,v);return e}
const title=(m,s)=>m.name+' '+sideName[s]
export const range={
 id:'range',name:'Đo tầm vận động',
 icon:'M4 20 18 6M4 20h16M13 20a9 9 0 0 0-2.6-6.4',
 home:'<div id="range"></div>',
 wire(){
  document.body.insertAdjacentHTML('beforeend','<svg id="rangeDraw"></svg><div id="rangeCheck" role="dialog" aria-modal="true" aria-labelledby="rangeCheckTitle" hidden></div>')
  onOther(()=>{if(!run)home()})
  home()
 },
 closed(){if(run){const p=run.p;stop();person(p)}}
}
const show=(...kids)=>$('#range').replaceChildren(...kids.flat().filter(Boolean))
let trouble=''
function save(next){
 const ok=keep(next)
 trouble=ok?'':'Trình duyệt không cho lưu. Số đo sẽ mất khi đóng trang. Hãy tắt chế độ ẩn danh hoặc xóa bớt dữ liệu.'
 return ok
}
const warning=()=>trouble&&el('p',{className:'bad',role:'alert',textContent:trouble})

// ---- List of patients
const lastDay=p=>p.visits.at(-1)?.date||''
function home(){
 const all=patients().slice().sort((a,b)=>lastDay(a)<lastDay(b)?1:-1),list=el('div',{className:'people'})
 const fill=(text='')=>list.replaceChildren(...all.filter(p=>fold(p.code).includes(fold(text.trim()))).map(p=>{
  const b=button('',()=>person(p),'person'),last=lastDay(p)
  b.append(el('b',{textContent:p.code}),el('span',{textContent:about(p)}),el('small',{textContent:last?'Lần đo cuối '+showDay(last)+' · '+p.visits.length+' lần khám':'Chưa đo'}))
  return b
 }))
 fill()
 const find=all.length>5&&attr(el('input',{type:'search',placeholder:'Tìm bệnh nhân',oninput:e=>fill(e.target.value)}),{'aria-label':'Tìm bệnh nhân'})
 show(warning(),
  el('div',{className:'bar'},el('h2',{textContent:'Đo tầm vận động'}),button('Thêm bệnh nhân',()=>form(),'main')),
  !all.length&&el('ol',{className:'how'},['Thêm bệnh nhân và chọn khớp cần theo dõi.','Bấm Đo hôm nay. App nhắc cách đứng và tự chụp khi bệnh nhân giữ yên ở mức tối đa.','Kiểm tra ba điểm trên ảnh, lưu lại. Từ lần khám thứ hai sẽ có biểu đồ tiến triển.'].map(t=>el('li',{textContent:t}))),
  find,list,trust(),copies())
}
const about=p=>joints.filter(j=>p.joints.includes(j.id)).map(j=>j.name).join(', ')+' · '+(p.side==='both'?'hai bên':'bên '+sideName[p.side])
function trust(){
 return el('details',{},el('summary',{textContent:'Số đo này tin được tới đâu?'}),
  el('p',{textContent:`Góc được đọc trên ảnh như đặt thước đo góc lên ảnh. So với khớp do người đánh dấu trên 684 ảnh, AI lệch thường khoảng 4°, nhưng cứ khoảng 8 lần thì có 1 lần lệch hơn 10°. Vì vậy hãy luôn xem lại ba điểm trước khi lưu. Thay đổi dưới ${ERROR}° giữa hai lần khám có thể chỉ là sai số.`}),
  el('p',{textContent:'Chưa so với thước đo góc trên bệnh nhân thật. Không đo được xoay vai, sấp ngửa cẳng tay và duỗi quá mức. Để so sánh được, mỗi lần đo hãy giữ cùng tư thế và cùng khoảng cách camera.'}),
  el('p',{textContent:'Chỉ dùng để học và nghiên cứu, không thay cho việc khám của bác sĩ.'}))
}
function copies(){
 const note=el('p',{role:'status'})
 const file=el('input',{type:'file',accept:'.json,application/json',hidden:true,onchange:async()=>{
  const f=file.files[0];if(!f)return
  try{
   const data=JSON.parse(await f.text()),before=patients().length
   if(data?.kind!=='smartxray-range')throw Error('kind')
   save(merge(patients(),data.patients));home()
   $('#range [role=status]').textContent=`Đã nhập. Thêm ${patients().length-before} bệnh nhân mới.`
   $('#range details:last-of-type').open=true
  }catch(e){console.warn(e);note.textContent='Không đọc được tệp này. Hãy chọn tệp do nút Lưu bản sao tạo ra.'}
 }})
 return el('details',{},el('summary',{textContent:'Dữ liệu và bản sao'}),
  el('p',{textContent:'Dữ liệu chỉ nằm trong trình duyệt của máy này, không có mật khẩu và không gửi đi đâu. Ảnh không được lưu. Xóa dữ liệu trình duyệt sẽ làm mất số đo; Safari và các trình duyệt trên iPhone có thể tự xóa nếu lâu không mở trang. Hãy lưu bản sao đều đặn.'}),
  el('div',{className:'row'},button('Lưu bản sao',()=>{
   const url=URL.createObjectURL(new Blob([JSON.stringify({kind:'smartxray-range',version:1,patients:patients()})],{type:'application/json'}))
   const a=el('a',{href:url,download:`SmartXRAY-tam-van-dong-${day()}.json`});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
  }),button('Nhập bản sao',()=>file.click())),file,note)
}

// ---- New patient, or a change of the plan
function picks(name,options,chosen,many){
 const box=attr(el('div',{className:'picks'}),{role:'group','aria-label':name})
 const draw=()=>box.replaceChildren(...options.map(([v,text])=>attr(button(text,()=>{
  if(many)chosen=chosen.includes(v)?chosen.filter(c=>c!==v):[...chosen,v];else chosen=v
  draw()
 }),{'aria-pressed':many?chosen.includes(v):chosen===v})))
 draw()
 return {box,get value(){return chosen}}
}
function form(p){
 const code=el('input',{value:p?.code||'',maxLength:60,placeholder:'Ví dụ BN-012',autocomplete:'off'}),since=el('input',{type:'date',value:p?.since||'',max:day()})
 const which=picks('Khớp cần theo dõi',joints.map(j=>[j.id,j.name]),p?.joints||[],true),side=picks('Bên bệnh',[['l','Trái'],['r','Phải'],['both','Cả hai']],p?.side||'',false)
 const compare=el('input',{type:'checkbox',checked:p?.compare??true}),note=el('p',{className:'bad',role:'alert'})
 const field=(name,...kids)=>el('div',{className:'field'},el('span',{textContent:name}),kids)
 const go=()=>{
  if(!code.value.trim()||!which.value.length||!side.value){note.textContent=!code.value.trim()?'Hãy ghi mã bệnh nhân.':!which.value.length?'Hãy chọn ít nhất một khớp.':'Hãy chọn bên bệnh.';return}
  const next=p||{id:crypto.randomUUID?.()||Date.now()+'-'+Math.random(),visits:[]}
  Object.assign(next,{code:code.value.trim(),since:since.value,joints:joints.map(j=>j.id).filter(j=>which.value.includes(j)),side:side.value,compare:compare.checked})
  save(p?patients():[...patients(),next]);person(next)
 }
 show(el('div',{className:'bar'},button('‹ Quay lại',()=>p?person(p):home()),el('h2',{textContent:p?'Sửa thông tin':'Bệnh nhân mới'})),
  el('form',{onsubmit:e=>{e.preventDefault();go()}},
   el('label',{className:'field'},el('span',{textContent:'Mã bệnh nhân'}),code,el('small',{textContent:'Nên dùng mã thay cho họ tên, vì ai mở máy này cũng xem được.'})),
   field('Khớp cần theo dõi',which.box),field('Bên bệnh',side.box),
   el('label',{className:'check'},compare,'Đo bên lành một lần để so sánh'),
   el('label',{className:'field'},el('span',{textContent:'Ngày mổ hoặc chấn thương (nếu có)'}),since),
   note,el('button',{type:'submit',className:'main',textContent:p?'Lưu':'Lưu và tiếp tục'})))
 if(!p)code.focus({preventScroll:true})
}

// ---- One patient
function person(p){
 // The list may have been read again since.
 p=patients().find(o=>o.id===p.id)
 if(!p)return home()
 const today=p.visits.find(v=>v.date===day()),plan=steps(p),open=plan.filter(({m,s})=>!today?.results.some(r=>r.m===m.id&&r.s===s))
 const begin=open.length?open:plan,label=!today?.results.length?'Đo hôm nay':open.length?`Đo tiếp (còn ${open.length})`:'Đo lại hôm nay'
 const sick=affected(p),shown=[...new Map(plan.map(o=>[o.m.id,o.m])).values()].sort((a,b)=>a.joint===b.joint?0:joints.findIndex(j=>j.id===a.joint)-joints.findIndex(j=>j.id===b.joint))
 const cards=shown.map(m=>{
  const rows=sick.map(s=>[s,summary(p,m,s)]),known=rows.filter(([,o])=>o)
  if(!known.length)return el('section',{className:'move empty'},el('h3',{textContent:m.name}),el('p',{textContent:'Chưa đo.'}),button('Đo',()=>measure(p,sick.map(s=>({m,s}))),'again'))
  return el('section',{className:'move'},el('h3',{textContent:m.name}),
   button('Đo lại',()=>measure(p,sick.map(s=>({m,s}))),'again'),
   known.map(([s,o])=>el('div',{className:'now'},
    el('strong',{textContent:o.deg+'°'}),
    el('div',{},el('span',{className:'side'},attr(el('i'),{style:'background:'+colors[s]}),'Bên '+sideName[s]+(o.help?', có trợ giúp':'')),
     o.trend&&el('span',{className:'trend '+o.trend,textContent:(o.trend==='up'?'▲ Tốt hơn ':'▼ Kém hơn ')+Math.abs(o.step)+'° so với '+showDay(o.before)}),
     el('p',{textContent:o.text})))),
   chart(p,m)||el('p',{className:'faint',textContent:'Biểu đồ hiện ra từ lần khám thứ hai.'}))
 })
 show(warning(),
  el('div',{className:'bar'},button('‹ Danh sách',home),el('div',{className:'who'},el('h2',{textContent:p.code}),el('small',{textContent:about(p)+(p.since?` · ${spell(Math.max(0,daysBetween(p.since,day())))} sau mổ hoặc chấn thương`:'')})),
   button(label,()=>measure(p,begin),'main')),
  el('div',{className:'moves'},cards),
  p.visits.length>0&&visits(p),
  el('p',{className:'printed',textContent:`Góc ước tính từ ảnh camera bằng SmartXRAY, in ngày ${showDay(day())}. Thay đổi dưới ${ERROR}° có thể chỉ là sai số. Không thay cho thước đo góc hay việc khám của bác sĩ.`}),
  el('div',{className:'row foot'},p.visits.length>0&&button('In hoặc lưu PDF',()=>print()),button('Sửa thông tin',()=>form(p)),sure('Xóa bệnh nhân',()=>{save(patients().filter(o=>o!==p));home()})))
}
// A second tap within a few seconds confirms.
function sure(text,done){
 let timer
 const b=button(text,()=>{
  if(timer){clearTimeout(timer);done();return}
  b.textContent='Bấm lần nữa để xóa hẳn';b.classList.add('bad')
  timer=setTimeout(()=>{timer=null;b.textContent=text;b.classList.remove('bad')},4000)
 })
 return b
}
function visits(p){
 const moves=[...new Set(p.visits.flatMap(v=>v.results.map(r=>r.m+'|'+r.s)))].map(k=>k.split('|')).sort((a,b)=>order(a)-order(b))
 const table=el('table',{},el('thead',{},el('tr',{},el('th',{textContent:'Ngày'}),moves.map(([m,s])=>el('th',{textContent:title(motionOf(m),s)})),el('th',{textContent:'Ghi chú'}),el('th'))),
  el('tbody',{},p.visits.slice().reverse().map(v=>el('tr',{},el('th',{textContent:showDay(v.date)}),
   moves.map(([m,s])=>el('td',{textContent:v.results.filter(r=>r.m===m&&r.s===s).map(r=>r.deg+'°'+(r.help?' (trợ giúp)':'')).join(', ')||'–'})),
   el('td',{},attr(el('input',{value:v.note,maxLength:500,placeholder:'Thêm ghi chú',onchange:e=>{v.note=e.target.value.trim();save()}}),{'aria-label':'Ghi chú ngày '+showDay(v.date)})),
   el('td',{},sure('Xóa',()=>{p.visits.splice(p.visits.indexOf(v),1);save();person(p)}))))))
 return el('section',{className:'visits'},el('h3',{textContent:'Các lần khám'}),el('div',{className:'wide'},table))
}
const all=['vai-dang','vai-gap','vai-duoi','khuyu-duoi','khuyu-gap','goi-duoi','goi-gap'],order=([m,s])=>2*all.indexOf(m)+(s==='l')

// ---- Measuring
let run=null,sound=false
try{sound=localStorage.getItem('range-sound')==='1'}catch{}
const voice=()=>speechSynthesis?.getVoices?.().find(v=>/^vi/i.test(v.lang))
function say(text){
 if(!sound||!globalThis.speechSynthesis)return
 const v=voice();if(!v)return
 speechSynthesis.cancel();speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(text),{voice:v,lang:'vi-VN'}))
}
let audio
function beep(){
 if(!sound)return
 try{
  audio??=new AudioContext();const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime
  o.frequency.value=880;g.gain.setValueAtTime(.2,t);g.gain.exponentialRampToValueAtTime(.001,t+.3);o.connect(g).connect(audio.destination);o.start(t);o.stop(t+.3)
 }catch(e){console.warn(e)}
}
function measure(p,list){
 run={p,list,i:0}
 document.body.classList.add('measuring')
 setClinic(true)
 next()
}
function stop(){
 run=null;watch.frame=null;setSide('')
 document.body.classList.remove('measuring','low')
 $('#rangeCheck').hidden=true;$('#rangeCheck').replaceChildren();$('#rangeDraw').replaceChildren()
 hideStrip();globalThis.speechSynthesis?.cancel()
}
// Leaving the camera ends in range.closed, which shows the patient again.
function finish(){
 const p=run?.p
 openHome('range')
 // Without a camera there was nothing to close.
 if(run){stop();person(p)}
}
function next(){
 const now=run.list[run.i]
 if(!now)return finish()
 const {m,s}=now
 run.hold=holder(m);run.last=null;run.said='';run.spoken=0
 setLayers([0])
 // Close to elbow and knee only one limb is followed: the one the doctor chose.
 setSide(s)
 const region=joints.find(j=>j.id===m.joint).region
 if(settings.index!==region)openRegion(region)
 // The same mode as last time comes first; a value from before today is what the doctor compares with.
 const earlier=series(run.p,m.id,s).filter(r=>r.date<day()).at(-1)
 const ui=run.ui={live:el('strong',{textContent:'–'}),coach:attr(el('p',{textContent:'Đang mở camera…'}),{'aria-live':'polite'}),best:el('span'),fill:el('i')}
 const stand=m.view==='side'?`Đứng nghiêng, bên ${sideName[s]} hướng về camera`:'Đứng quay mặt về camera'
 const loud=attr(button('Âm thanh',()=>{sound=!sound;loud.setAttribute('aria-pressed',sound);try{localStorage.setItem('range-sound',sound?'1':'0')}catch{};if(sound){beep();say(m.how)}}),{'aria-pressed':sound,title:'Tiếng báo khi chụp, đọc to hướng dẫn nếu máy có giọng tiếng Việt'})
 showStrip(el('div',{id:'rangeBar'},el('div',{className:'fill'},ui.fill),
  el('div',{className:'head'},ui.live,el('div',{},el('h2',{},title(m,s),el('small',{textContent:` ${run.i+1}/${run.list.length}`})),ui.coach,el('small',{},earlier&&`Lần trước ${earlier.deg}° `,ui.best))),
  el('p',{className:'todo'},el('b',{textContent:stand+'. '}),m.how+'.'),
  el('div',{className:'row'},button('Chụp góc này',()=>take(),'main'),run.list.length>1&&button('Bỏ qua',()=>{run.i++;next()}),loud,button('Dừng đo',finish))))
 // The bar must not lie on the joint: at the top of a phone for the knee, otherwise at the bottom.
 document.body.classList.toggle('low',m.joint==='goi')
 say(stand+'. '+m.how)
 watch.frame=look
}
function look(points,picture,screen,time){
 if(!run||!$('#rangeCheck').hidden)return
 const {m,s}=run.list[run.i],w=picture.width,h=picture.height,r=read(m,s,points,w,h),ui=run.ui
 run.last={r,picture,w,h}
 const put=(e,t)=>{if(e.textContent!==t)e.textContent=t}
 if(!r.points){
  $('#rangeDraw').replaceChildren();put(ui.live,'–');put(ui.coach,r.hint);ui.fill.style.width='0'
  return
 }
 // The instructions make room for the picture once the person stands in it.
 $('#rangeBar').classList.add('seen')
 draw($('#rangeDraw'),m,r.points.map(p=>screen({x:p.x/w,y:p.y/h})),r.deg)
 put(ui.live,r.deg+'°')
 // Only an angle seen from the right side counts by itself. The button takes any.
 const good=r.view!==false&&!r.wrong,state=good?run.hold.push(r.deg,time):null
 if(state)put(ui.best,`${m.less?'Thẳng nhất':'Cao nhất'} ${state.best}°`)
 ui.fill.style.width=100*(state?.share||0)+'%'
 put(ui.coach,r.hint||(state.share>.15?'Giữ yên…':r.lean?`Thân đang nghiêng ${r.lean}°, có thể đang bù trừ`:r.view===null?'Chưa thấy đủ vai và hông nên không kiểm tra được hướng đứng':m.how))
 if(r.hint&&r.hint!==run.said&&time-run.spoken>4000){run.said=r.hint;run.spoken=time;say(r.hint)}
 if(state?.done)take()
}
// Lines of a goniometer: for elbow and knee the first arm is carried on, because the bend is counted from straight.
const NS='http://www.w3.org/2000/svg',node=(tag,o)=>attr(document.createElementNS(NS,tag),o)
function draw(svg,m,[a,j,b],deg,size=1,number=true){
 const unit=(p,k=1)=>{const x=(p.x-j.x)*k,y=(p.y-j.y)*k,l=Math.hypot(x,y)||1;return {x:x/l,y:y/l,l}}
 const from=unit(a,m.joint==='vai'?1:-1),to=unit(b),R=Math.min(46*size,.6*Math.max(from.l,to.l)),at=(u,r)=>`${(j.x+u.x*r).toFixed(1)} ${(j.y+u.y*r).toFixed(1)}`
 const turn=from.x*to.y-from.y*to.x>0?1:0
 const kids=[node('path',{class:'under',d:`M${a.x} ${a.y}L${j.x} ${j.y}L${b.x} ${b.y}`}),node('path',{class:'arms',d:`M${a.x} ${a.y}L${j.x} ${j.y}L${b.x} ${b.y}`})]
 if(m.joint!=='vai')kids.push(node('path',{class:'on',d:`M${j.x} ${j.y}L${at(from,1.7*R)}`}))
 kids.push(node('path',{class:'arc',d:`M${at(from,R)}A${R} ${R} 0 0 ${turn} ${at(to,R)}`}))
 if(number){
  const x=from.x+to.x,y=from.y+to.y,l=Math.hypot(x,y),u=l>.2?{x:x/l,y:y/l}:{x:from.y,y:-from.x}
  const t=node('text',{x:j.x+u.x*1.75*R,y:j.y+u.y*1.75*R});t.textContent=deg+'°';kids.push(t)
 }
 svg.replaceChildren(...kids)
}

// ---- The still picture, to check before it is kept
function take(){
 const last=run?.last,video=$('video')
 const w=last?.w||video.videoWidth,h=last?.h||video.videoHeight
 if(!w||!h)return
 const {m,s}=run.list[run.i],mirrored=!document.body.classList.contains('rear')
 const found=last?.r.points,flip=p=>({x:mirrored?w-p.x:p.x,y:p.y})
 // Without joints the doctor places the points on the whole picture.
 const points=(found||[{x:.5*w,y:.25*h},{x:.5*w,y:.5*h},{x:.5*w,y:.75*h}]).map(flip)
 let box={x:0,y:0,w,h}
 if(found){
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y),pad=.45*Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys))
  const x=Math.max(0,Math.min(...xs)-pad),y=Math.max(0,Math.min(...ys)-pad)
  box={x,y,w:Math.min(w,Math.max(...xs)+pad)-x,h:Math.min(h,Math.max(...ys)+pad)-y}
  // A point may have been set outside the picture, such as the lower end of the trunk line.
  for(const p of points){p.x=Math.max(box.x,Math.min(box.x+box.w,p.x));p.y=Math.max(box.y,Math.min(box.y+box.h,p.y))}
 }
 const still=el('canvas',{width:Math.round(box.w),height:Math.round(box.h)}),ctx=still.getContext('2d')
 if(mirrored){ctx.translate(w-box.x,-box.y);ctx.scale(-1,1);ctx.drawImage(last?.picture||video,0,0,w,h)}else ctx.drawImage(last?.picture||video,-box.x,-box.y,w,h)
 beep()
 check(m,s,still,points.map(p=>({x:p.x-box.x,y:p.y-box.y})),{found:!!found,view:last?.r.view,hint:last?.r.hint,lean:last?.r.lean})
}
function check(m,s,still,points,{found,view,hint,lean}){
 const W=still.width,H=still.height,svg=node('svg',{viewBox:`0 0 ${W} ${H}`}),loupe=el('canvas',{width:240,height:240,className:'loupe',hidden:true})
 const number=el('strong'),remark=el('p',{className:'remark'}),stage=el('div',{className:'stage'},still,svg)
 attr(stage,{style:`--w:${W};--h:${H}`})
 let moved=!found,help=false
 const names=m.joint==='vai'?['hướng thân','khớp vai','khuỷu']:m.joint==='khuyu'?['vai','khuỷu','cổ tay']:['hông','gối','cổ chân']
 const handles=points.map((p,i)=>{
  const b=attr(button('',null,'handle'),{'aria-label':'Điểm '+names[i]+'. Kéo hoặc dùng phím mũi tên để chỉnh'})
  const set=(x,y)=>{p.x=Math.max(0,Math.min(W,x));p.y=Math.max(0,Math.min(H,y));moved=true;refresh()}
  let grip=null
  b.onpointerdown=e=>{e.preventDefault();b.focus();b.setPointerCapture(e.pointerId);const r=stage.getBoundingClientRect();grip={dx:p.x-(e.clientX-r.left)*W/r.width,dy:p.y-(e.clientY-r.top)*H/r.height};zoom(p)}
  b.onpointermove=e=>{if(!grip)return;const r=stage.getBoundingClientRect();set((e.clientX-r.left)*W/r.width+grip.dx,(e.clientY-r.top)*H/r.height+grip.dy);zoom(p)}
  b.onpointerup=b.onpointercancel=()=>{grip=null;loupe.hidden=true}
  b.onkeydown=e=>{const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(d){e.preventDefault();const k=(e.shiftKey?10:2)*W/1000;set(p.x+d[0]*k,p.y+d[1]*k)}}
  stage.append(b);return b
 })
 // The finger covers the point, so it is shown again, enlarged, in the far corner.
 function zoom(p){
  const c=loupe.getContext('2d'),r=Math.max(W,H)/14
  loupe.hidden=false;loupe.classList.toggle('right',p.x<W/2)
  c.fillStyle='#000';c.fillRect(0,0,240,240);c.drawImage(still,p.x-r,p.y-r,2*r,2*r,0,0,240,240)
  c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.moveTo(120,96);c.lineTo(120,144);c.moveTo(96,120);c.lineTo(144,120);c.stroke()
 }
 stage.append(loupe)
 const deg=()=>degrees(m,points)
 function refresh(){
  handles.forEach((b,i)=>{b.style.left=100*points[i].x/W+'%';b.style.top=100*points[i].y/H+'%'})
  const d=deg();draw(svg,m,points,d,Math.max(W,H)/620,false);number.textContent=d+'°'
  // Compared like with like: with help or without.
  const earlier=series(run.p,m.id,s,help).filter(r=>r.date<day()).at(-1)
  remark.replaceChildren(...[
   !found&&['bad','App không thấy khớp. Hãy đặt ba điểm bằng tay.'],
   found&&view===false&&['bad',`Chưa đứng đúng hướng nên góc có thể sai. ${hint||''}`],
   found&&view===null&&['','Không kiểm tra được hướng đứng vì chưa thấy đủ vai và hông.'],
   lean&&['',`Thân nghiêng ${lean}°. Góc đã tính theo thân, nhưng bệnh nhân có thể đang bù trừ.`],
   d>m.normal+(m.less?90:15)&&['bad',`Vượt xa mức bình thường (${m.normal}°). Kiểm tra lại ba điểm.`],
   earlier&&['',`Lần trước ${earlier.deg}° (${showDay(earlier.date)}).`]
  ].filter(Boolean).map(([c,t])=>el('span',{className:c,textContent:t})))
 }
 const mode=attr(el('div',{className:'picks'}),{role:'group','aria-label':'Cách làm động tác'})
 const modes=()=>mode.replaceChildren(...[[false,'Tự làm'],[true,'Có người trợ giúp']].map(([v,t])=>attr(button(t,()=>{help=v;modes();refresh()}),{'aria-pressed':help===v})))
 modes()
 const box=$('#rangeCheck')
 box.replaceChildren(stage,el('div',{className:'side'},
  el('h2',{id:'rangeCheckTitle',textContent:title(m,s)}),number,
  el('p',{textContent:`Ba điểm phải nằm đúng ${names[0]==='hướng thân'?'giữa khớp vai, dọc cánh tay và dọc thân':'giữa '+names.join(', ')}. Kéo điểm nếu lệch.`}),
  remark,mode,
  el('div',{className:'row'},button('Lưu góc này',()=>{
   record(run.p,day(),{m:m.id,s,deg:deg(),help,hand:moved})
   save();box.hidden=true;run.i++;next()
  },'main'),button('Đo lại',()=>{box.hidden=true;next()}),button('Dừng đo',finish))))
 box.hidden=false;$('#rangeDraw').replaceChildren()
 refresh()
 box.querySelector('.main').focus({preventScroll:true})
}
