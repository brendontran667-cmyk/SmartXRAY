// "Bài tập": the doctor picks exercises for a patient, sets the dose, prints them and lets the patient do them
// here. The camera counts where a joint angle tells a repetition; everything else is counted by tapping or by a
// clock. The exercises are in exercises.js, the drawings in exercise-figure.js, the counting in exercise-math.js.
import {exercises,byId,groups,goals,sources,rules,rulesFrom} from './exercises.js'
import {still,film} from './exercise-figure.js'
import {look,counter,regionOf,motionOf,item,limits,between,goalLimits,todo,doseText,sideText} from './exercise-math.js'
import {patients,keep,onOther} from './range-store.js'
import {day,showDay} from './range-math.js'
import {draw} from './range.js'
import {watch} from './frames.js'
import {openHome,setClinic} from './clinic.js'
import {settings,setLayers,openRegion,setSide} from './trauma.js'
import {showStrip,hideStrip} from './toolbar.js'
import {say,beep,hush,soundButton} from './sound.js'
import {muscleById} from './knowledge.js'
import {fold} from './lookup.js'
const $=s=>document.querySelector(s)
const el=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids.flat().filter(k=>k!=null&&k!==false));return e}
const attr=(e,o)=>{for(const [k,v] of Object.entries(o))e.setAttribute(k,v);return e}
const button=(text,onclick,className='')=>el('button',{type:'button',textContent:text,onclick,className})
const named=(b,name)=>attr(b,{'aria-label':name})
const list=(items,tag='ul')=>el(tag,{},items.map(textContent=>el('li',{textContent})))
export const exercisePart={
 id:'exercise',name:'Bài tập',
 icon:'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12',
 home:'<div id="exercise"></div>',
 wire(){
  document.body.insertAdjacentHTML('beforeend','<svg id="exerciseDraw"></svg>')
  onOther(()=>{if(!run)library()})
  library()
 },
 // Leaving the camera pauses an unfinished exercise. Going on without a camera closes it too, on purpose.
 closed(){if(run?.camera&&!run.leaving){stopCamera();pause()}}
}
const show=(...kids)=>{$('#exercise').replaceChildren(...kids.flat().filter(Boolean))}
const top=()=>scrollTo(0,0)

// ---- For whom. Without a patient the plan is a draft that is gone when the page is closed.
let chosen='',draft=[],trouble=''
const who=()=>patients().find(p=>p.id===chosen)
const plan=()=>who()?.plan||(chosen&&who()?[]:draft)
function savePlan(next){
 const p=who()
 if(!p){draft=next;return}
 p.plan=next;write()
}
function write(list){
 trouble=keep(list)?'':'Trình duyệt không cho lưu. Đơn bài tập sẽ mất khi đóng trang. Hãy tắt chế độ ẩn danh hoặc xóa bớt dữ liệu.'
}
const warning=()=>trouble&&el('p',{className:'bad',role:'alert',textContent:trouble})
function change(id,side){
 const now=plan(),old=now.find(o=>o.id===id)
 if(!old)savePlan([...now,item(id,side)])
 // The other side as well makes both, the same one again takes it out.
 else if(!side||old.side===side)savePlan(now.filter(o=>o!==old))
 else savePlan(now.map(o=>o!==old?o:{...o,side:old.side==='both'?(side==='l'?'r':'l'):'both'}))
}
const mirror=(ex,side)=>(side==='l')!==!!ex.art.left&&!!side&&side!=='both'
const figure=(ex,side)=>el('div',{className:'still',innerHTML:still(ex,{mirror:mirror(ex,side)})})

// ---- The library
const filter={region:-1,goal:'',camera:false,text:''}
const index=exercises.map(e=>({e,name:fold(e.name),all:fold([e.name,groups[e.region],goals[e.goal],e.pos,e.gear,...e.steps,...e.muscles.map(m=>muscleById(m)?.name)].join(' '))}))
function found(){
 const words=fold(filter.text.trim()).split(/\s+/).filter(Boolean)
 return index.filter(({e,all})=>(filter.region<0||e.region===filter.region)&&(!filter.goal||e.goal===filter.goal)&&(!filter.camera||e.cam)&&words.every(w=>all.includes(w)))
  .sort((a,b)=>words.length?words.every(w=>b.name.includes(w))-words.every(w=>a.name.includes(w)):0).map(o=>o.e)
}
// Buttons that put an exercise into the plan, for a side where there is one.
function adders(ex,after){
 const old=plan().find(o=>o.id===ex.id),box=el('div',{className:'add'})
 const one=(text,side)=>{const on=!!old&&(!side||old.side===side||old.side==='both');box.append(named(attr(button((on?'✓ ':'')+text,()=>{change(ex.id,side);after()}),{'aria-pressed':on}),(on?'Bỏ khỏi đơn: ':'Thêm vào đơn: ')+ex.name+(side?', '+sideText(side):'')))}
 if(ex.one){one('Trái','l');one('Phải','r')}else one(old?'Trong đơn':'Thêm vào đơn','')
 return box
}
function patientBar(after){
 const pick=attr(el('select',{onchange:()=>{chosen=pick.value;after()}}),{'aria-label':'Kê bài tập cho'})
 pick.append(new Option('Chưa chọn bệnh nhân',''),...patients().map(p=>new Option(p.code,p.id)));pick.value=who()?chosen:''
 return el('div',{className:'for'},el('label',{},el('span',{textContent:'Kê cho'}),pick),button('Thêm bệnh nhân',()=>newPatient(after)))
}
function library(){
 const grid=el('div',{className:'grid'}),count=attr(el('p',{className:'count'}),{role:'status'}),basket=el('div',{className:'basket'})
 const fill=()=>{
  const now=found()
  count.textContent=now.length===exercises.length?`${now.length} bài tập`:`${now.length} trong ${exercises.length} bài tập`
  grid.replaceChildren(...now.map(card))
  const n=plan().length
  basket.hidden=!n
  basket.replaceChildren(el('span',{},el('b',{textContent:`${n} bài`}),who()?' trong đơn của '+who().code:' trong đơn nháp'),button('Xem đơn',()=>sheet(),'main'))
 }
 const card=ex=>{
  const open=button('',()=>detail(ex),'open'),box=el('div',{className:'card'},open)
  open.append(figure(ex),el('b',{textContent:ex.name}),el('small',{},goals[ex.goal],ex.cam&&el('i',{textContent:'Camera đếm'})))
  let add=adders(ex,again);box.append(add)
  // Only this card changes, so that the page does not jump.
  function again(){const next=adders(ex,again);add.replaceWith(next);add=next;const n=plan().length;const b=basket;fillBasket(b,n)}
  box.dataset.exercise=ex.id
  return box
 }
 const fillBasket=(b,n)=>{b.hidden=!n;b.firstChild?.replaceChildren(el('b',{textContent:`${n} bài`}),who()?' trong đơn của '+who().code:' trong đơn nháp')}
 const chips=(name,options,key,none)=>{
  const box=attr(el('div',{className:'chips'}),{role:'group','aria-label':name})
  const paint=()=>box.replaceChildren(...options.map(([v,text])=>{const on=filter[key]===v,b=attr(button(text,()=>{filter[key]=on?none:v;paint();fill()},on?'selected':''),{'aria-pressed':on});return b}))
  paint();return box
 }
 const find=attr(el('input',{type:'search',value:filter.text,placeholder:'Tìm bài tập, ví dụ: con lắc, cơ đùi, nằm ngửa',autocomplete:'off',oninput:()=>{filter.text=find.value;fill()}}),{'aria-label':'Tìm bài tập'})
 show(warning(),el('div',{className:'bar'},el('h2',{textContent:'Bài tập phục hồi chức năng'}),patientBar(library)),
  find,chips('Vùng cơ thể',groups.map((g,i)=>[i,g]),'region',-1),
  el('div',{className:'more'},chips('Mục tiêu',Object.entries(goals),'goal',''),chips('Cách đếm',[[true,'Camera đếm được']],'camera',false)),
  count,grid,basket,about())
 fill()
}
function about(){
 return el('details',{},el('summary',{textContent:'Nội dung này từ đâu và dùng thế nào?'}),
  el('p',{textContent:'50 bài do AI chọn, soạn và dịch từ các chương trình tập công khai của Hội Phẫu thuật Chỉnh hình Hoa Kỳ (AAOS), các bệnh viện công ở Anh và Kaiser Permanente. Mỗi bài có đường dẫn tới nguồn. Phần lưu ý khi chấn thương hoặc sau mổ là kiến thức chung, không có trong nguồn.'}),
  el('p',{textContent:'Chưa có bác sĩ nào duyệt nội dung này. App không tự kê bài: bác sĩ hoặc kỹ thuật viên chọn bài, số lần và mức độ cho từng người. Khi nguồn cho một khoảng, liều ban đầu lấy ở giữa.'}),
  el('p',{textContent:'Đơn bài tập và các buổi tập nằm chung với dữ liệu đo tầm vận động, chỉ trong trình duyệt của máy này, không có mật khẩu. Nút Lưu bản sao ở mục Đo tầm vận động lưu luôn cả phần này.'}))
}
function newPatient(after){
 const code=el('input',{maxLength:60,placeholder:'Ví dụ BN-012',autocomplete:'off'}),note=el('p',{className:'bad',role:'alert'})
 const go=()=>{
  if(!code.value.trim()){note.textContent='Hãy ghi mã bệnh nhân.';return}
  const p={id:crypto.randomUUID?.()||Date.now()+'-'+Math.random(),code:code.value.trim(),since:'',side:'r',compare:true,joints:[],visits:[]}
  // What was put together before the patient was entered was meant for them.
  if(!who()&&draft.length){p.plan=draft;draft=[]}
  write([...patients(),p]);chosen=p.id;after()
 }
 show(el('div',{className:'bar'},button('‹ Quay lại',after),el('h2',{textContent:'Bệnh nhân mới'})),
  el('form',{onsubmit:e=>{e.preventDefault();go()}},el('label',{},el('span',{textContent:'Mã bệnh nhân'}),code),
   el('p',{textContent:'Nên dùng mã thay cho họ tên, vì ai mở máy này cũng xem được. Bệnh nhân này cũng hiện trong mục Đo tầm vận động.'}),
   note,el('button',{type:'submit',className:'main',textContent:'Lưu và tiếp tục'})))
 top();code.focus({preventScroll:true})
}

// ---- One exercise
const link=([title,url])=>attr(el('a',{textContent:title,href:url,target:'_blank'}),{rel:'noopener'})
function detail(ex,back=library){
 const at=scrollY,old=plan().find(o=>o.id===ex.id)
 let add=adders(ex,again)
 function again(){const n=adders(ex,again);add.replaceWith(n);add=n}
 const section=(title,...kids)=>[el('h3',{textContent:title}),...kids]
 const trySide=side=>()=>start([{...item(ex.id,side),...(old||{}),side,n:0}],true)
 show(el('div',{className:'bar'},button('‹ Quay lại',()=>{back();if(back===library)scrollTo(0,at)}),el('h2',{textContent:ex.name})),
  el('div',{className:'detail'},
   el('div',{className:'left'},film(ex,{mirror:mirror(ex,old?.side)}).box,
    el('h3',{textContent:ex.one?'Thêm vào đơn cho bên':'Đơn bài tập'}),add,
    el('h3',{textContent:'Tập thử'}),el('div',{className:'row'},ex.one?[button('Bên trái',trySide('l')),button('Bên phải',trySide('r'))]:button('Tập thử',trySide('')))),
   el('div',{className:'text'},
    el('p',{className:'tags'},[groups[ex.region],goals[ex.goal],ex.cam&&'Camera đếm'].filter(Boolean).map(textContent=>el('span',{textContent}))),
    el('p',{},el('b',{textContent:'Tư thế: '}),ex.pos+'.',ex.gear&&[el('br'),el('b',{textContent:'Dụng cụ: '}),ex.gear+'.']),
    section('Cách tập',list(ex.steps,'ol')),
    section('Hay làm sai',list(ex.wrong)),
    el('div',{className:'care'},el('h3',{textContent:'Lưu ý trước khi kê'}),el('p',{textContent:ex.care})),
    section('Liều gợi ý',el('p',{textContent:doseText(item(ex.id,ex.one?'r':''))+'.'}),el('p',{className:'faint',textContent:(ex.own?'Số này do AI đề xuất. Nguồn: ':'Nguồn: ')+ex.said+'.'})),
    ex.cam&&section('Camera đếm thế nào',el('p',{textContent:`${ex.cam.view==='side'?'Đứng hoặc ngồi nghiêng, bên tập hướng về camera':'Đứng quay mặt về camera'}. Một lần được tính khi góc tới ${ex.cam.to}° rồi trở về. Bác sĩ chỉnh được góc đích trong đơn, con số ban đầu do AI đề xuất.`})),
    ex.muscles.length>0&&section('Cơ chính',el('p',{textContent:ex.muscles.map(m=>muscleById(m).name).join(', ')+'.'})),
    section('Nguồn',el('p',{},ex.src.flatMap((s,i)=>[i>0&&el('br'),link(sources[s])]))),
    el('p',{className:'faint',textContent:'Nội dung do AI soạn theo nguồn, chưa được bác sĩ duyệt.'}))))
 top()
}

// ---- The plan of one patient, which is also what is printed
function sheet(){
 const p=who(),now=plan()
 const update=(o,more)=>{Object.assign(o,more);savePlan(plan())}
 const units={sets:'Số hiệp',reps:'Số lần',hold:'Giữ (giây)',times:'Lượt mỗi ngày',days:'Ngày mỗi tuần'}
 const row=(o,i)=>{
  const ex=byId.get(o.id),said=el('p',{className:'dose',textContent:doseText(o)+'.'})
  const stepper=(name,key,range,by=1)=>{
   const value=el('output',{textContent:o[key]}),set=d=>()=>{update(o,{[key]:between(o[key]+d,range)});value.textContent=o[key];said.textContent=doseText(o)+'.'}
   return attr(el('div',{className:'step'},el('span',{textContent:name}),named(button('−',set(-by)),name+' bớt'),value,named(button('+',set(by)),name+' thêm')),{role:'group','aria-label':name})
  }
  const move=d=>()=>{const l=plan().slice();l.splice(i+d,0,...l.splice(i,1));savePlan(l);sheet()}
  return el('div',{className:'card item'},figure(ex,o.side),
   el('div',{},el('h3',{},`${i+1}. ${ex.name}`,o.side&&el('em',{textContent:sideText(o.side)})),said,
    el('div',{className:'onpaper'},list(ex.steps,'ol'),el('p',{},el('b',{textContent:'Tránh: '}),ex.wrong.join(' ')),o.note&&el('p',{},el('b',{textContent:'Dặn thêm: '}),o.note)),
    el('details',{},el('summary',{textContent:'Chỉnh liều và lời dặn'}),
     el('div',{className:'steppers'},Object.entries(units).map(([k,n])=>stepper(n,k,limits[k],k==='hold'?5:1)),ex.cam&&stepper('Góc đích (độ)','to',goalLimits(ex.cam),5)),
     ex.one&&attr(el('div',{className:'picks'},[['l','Trái'],['r','Phải'],['both','Hai bên']].map(([v,t])=>attr(button(t,()=>{update(o,{side:v});sheet()}),{'aria-pressed':o.side===v}))),{role:'group','aria-label':'Bên tập'}),
     attr(el('input',{value:o.note,maxLength:300,placeholder:'Lời dặn cho bệnh nhân',onchange:e=>{update(o,{note:e.target.value.trim()});sheet()}}),{'aria-label':'Lời dặn cho '+ex.name})),
    el('p',{className:'caution'},el('b',{textContent:'Bác sĩ lưu ý: '}),ex.care)),
   el('div',{className:'tools'},i>0&&named(button('↑',move(-1)),'Đưa lên: '+ex.name),i<now.length-1&&named(button('↓',move(1)),'Đưa xuống: '+ex.name),named(button('✕',()=>{savePlan(plan().filter(q=>q!==o));sheet()}),'Bỏ khỏi đơn: '+ex.name)))
 }
 const used=[...new Set(now.flatMap(o=>byId.get(o.id).src))]
 show(warning(),
  el('div',{className:'bar'},button('‹ Thư viện bài tập',library),el('h2',{textContent:p?'Đơn bài tập của '+p.code:'Đơn bài tập nháp'}),now.length>0&&button('Bắt đầu tập',()=>start(todo(plan())),'main')),
  el('p',{className:'onpaper',textContent:`Ngày ${showDay(day())}`}),
  !p&&el('div',{className:'notice'},el('p',{textContent:'Đơn nháp mất khi đóng trang. Chọn hoặc thêm bệnh nhân để lưu.'}),
   el('div',{className:'row'},patients().length>0&&(()=>{const s=attr(el('select',{onchange:()=>{
    const q=patients().find(q=>q.id===s.value);if(!q)return
    // Kept exercises of that patient stay; only new ones come in.
    q.plan=[...(q.plan||[]),...draft.filter(o=>!q.plan?.some(x=>x.id===o.id))];draft=[];chosen=q.id;write();sheet()}}),{'aria-label':'Lưu đơn cho'});s.append(new Option('Lưu cho bệnh nhân…',''),...patients().map(q=>new Option(q.code,q.id)));return s})(),button('Thêm bệnh nhân',()=>newPatient(sheet)))),
  now.length?el('div',{className:'items'},now.map(row)):el('p',{textContent:'Chưa có bài nào trong đơn.'}),
  now.length>0&&el('div',{className:'rules'},el('h3',{textContent:'Dặn bệnh nhân'}),list([rules.ok,rules.less,rules.stop,rules.now]),el('p',{className:'faint'},'Mốc 3 giờ: ',link(rulesFrom),'.')),
  now.length>0&&el('p',{className:'onpaper small',textContent:'Hướng dẫn do AI soạn theo: '+used.map(s=>sources[s][0]).join('; ')+'. Bác sĩ hoặc kỹ thuật viên đã chọn bài và liều.'}),
  now.length>0&&el('div',{className:'row foot'},button('In hoặc lưu PDF',()=>print())),
  p?.sessions?.length>0&&history(p))
 top()
}
function history(p){
 const line=d=>`${byId.get(d.id).name}${d.side?' '+sideText(d.side):''}: ${d.reps} lần${d.by==='camera'?' (camera đếm)':''}`
 return el('section',{className:'past'},el('h3',{textContent:'Các buổi tập'}),el('div',{className:'wide'},el('table',{},
  el('thead',{},el('tr',{},['Ngày','Đã tập','Đau sau tập',''].map(textContent=>el('th',{textContent})))),
  el('tbody',{},p.sessions.slice().reverse().map(s=>el('tr',{},el('th',{textContent:showDay(s.date)}),el('td',{},s.done.map(d=>el('div',{textContent:line(d)}))),el('td',{textContent:s.pain===null?'–':s.pain+'/10'}),el('td',{},sure('Xóa',()=>{p=who();p.sessions=p.sessions.filter(o=>o.at!==s.at);write();sheet()})))))) ))
}
// A second tap within a few seconds confirms.
function sure(text,done){
 let timer
 const b=button(text,()=>{
  if(timer){clearTimeout(timer);done();return}
  b.textContent='Bấm lần nữa';timer=setTimeout(()=>{timer=null;b.textContent=text},4000)
 })
 return b
}

// ---- Doing the exercises, one after the other
let run=null
// trial: only trying one, nothing is kept.
function start(steps,trial=false){
 run={steps,trial,i:0,done:[],patient:chosen}
 setClinic(true);next()
}
const current=()=>run.steps[run.i]
function next(){
 const o=current()
 if(!o)return finish()
 run.set=1;run.reps=0;run.total=0;run.by='hand'
 byId.get(o.id).cam&&!run.noCamera?withCamera(o):byHand(o)
}
// Keeps what was done of the exercise that ends here.
function close(){
 const o=current()
 stopClock()
 if(run.total)run.done.push({id:o.id,side:o.side,sets:run.set-1+(run.reps?1:0),reps:run.total,by:run.by})
 run.i++;next()
}
function repeated(){
 const o=current()
 run.reps++;run.total++
 if(run.reps<o.reps){beep();return 'rep'}
 beep(1175)
 if(run.set>=o.sets){run.set++;run.reps=0;return 'end'}
 run.set++;run.reps=0
 return 'set'
}
const progress=o=>`Hiệp ${Math.min(run.set,o.sets)}/${o.sets}`
const heading=o=>byId.get(o.id).name+(o.side?', '+sideText(o.side):'')
const place=()=>run.steps.length>1?`Bài ${run.i+1}/${run.steps.length}`:''

// Without a camera: the film, a large number to tap, and a clock for what has to be held.
let clock=null
function stopClock(){clearInterval(clock);clock=null}
function byHand(o){
 const ex=byId.get(o.id),count=attr(el('strong'),{'aria-live':'polite'}),state=el('p',{className:'state'}),bar=el('i')
 const paint=()=>{count.textContent=`${run.reps}/${o.reps}`;state.textContent=progress(o)}
 const tick=()=>{const r=repeated();if(r==='end'){close();return true}paint();if(r==='set'){state.textContent=`Nghỉ một chút, rồi tập hiệp ${run.set}/${o.sets}`;return true}}
 const begin=o.hold?button('Bắt đầu giữ',()=>{
  if(clock){stopClock();begin.textContent='Bắt đầu giữ';bar.style.width='0';paint();return}
  // Hold and let go in turn, until the set is done.
  let phase='ready',since=performance.now()
  begin.textContent='Tạm dừng';state.textContent='Chuẩn bị…'
  clock=setInterval(()=>{
   if(!$('#exercise').contains(count)){stopClock();return}
   const rest=o.hold>=15?10:3,s=(performance.now()-since)/1000,length=phase==='hold'?o.hold:rest,left=Math.ceil(length-s)
   state.textContent=`${phase==='hold'?'Giữ':phase==='rest'?'Thả lỏng':'Chuẩn bị'}: ${Math.max(0,left)} giây`
   bar.style.width=phase==='hold'?Math.min(100,100*s/length)+'%':'0'
   if(s<length)return
   since=performance.now()
   if(phase!=='hold'){phase='hold';beep(660);say('Giữ');return}
   phase='rest';say('Thả lỏng')
   if(tick()&&run&&current()===o){stopClock();begin.textContent='Bắt đầu giữ';bar.style.width='0'}
  },100)
 },'main'):button('Xong 1 lần',()=>{tick()},'main')
 show(el('div',{className:'bar'},el('h2',{textContent:heading(o)}),el('small',{textContent:place()})),
  el('div',{className:'doing'},film(ex,{mirror:mirror(ex,o.side)}).box,
   el('div',{},el('div',{className:'fill'},bar),count,state,
    el('div',{className:'row'},begin,o.hold>0&&button('Tính 1 lần',()=>{tick()}),button('Xong hiệp này',()=>{run.total+=o.reps-run.reps-1;run.reps=o.reps-1;stopClock();if(o.hold)begin.textContent='Bắt đầu giữ';tick()})),
    list(ex.steps,'ol'),o.note&&el('p',{},el('b',{textContent:'Lời dặn: '}),o.note),el('p',{className:'faint',textContent:rules.stop}),
    el('div',{className:'row'},button(run.i+1<run.steps.length?'Sang bài tiếp':'Kết thúc bài này',close),soundButton(()=>say(ex.steps[0])),button('Dừng buổi tập',finish)))))
 paint();top()
}

// With the camera
function withCamera(o){
 const ex=byId.get(o.id),cam=ex.cam,side=o.side||'r',region=regionOf[cam.joint]
 run.camera=true;run.by='camera';run.count=counter({from:cam.from,to:o.to??cam.to,hold:o.hold});run.side=side;run.said='';run.spoken=0
 document.body.classList.add('training')
 // The knee is shown low in the picture, so the bar goes to the top of a phone.
 document.body.classList.toggle('low',cam.joint==='goi'||cam.joint==='hong')
 setLayers([0])
 if(settings.index!==region)openRegion(region)
 setSide(side)
 const ui=run.ui={count:attr(el('strong'),{'aria-live':'polite'}),deg:el('b',{textContent:'–'}),coach:attr(el('p',{textContent:'Đang mở camera…'}),{'aria-live':'polite'}),set:el('small'),fill:el('i')}
 const stand=cam.view==='side'?`${/ngoi/.test(o.id)&&o.id!=='ngoi-xom-nua'?'Ngồi':'Đứng'} nghiêng, ${o.side?sideText(side):'một bên người'} hướng về camera`:'Đứng quay mặt về camera'
 showStrip(el('div',{id:'exerciseBar'},el('div',{className:'fill'},ui.fill),
  el('div',{className:'head'},ui.count,el('div',{},el('h2',{textContent:heading(o)}),ui.coach,el('small',{},'Góc ',ui.deg,` / đích ${o.to??cam.to}° · `,ui.set,place()&&' · '+place()))),
  el('p',{className:'todo'},el('b',{textContent:stand+'. '}),ex.steps.at(1)),
  el('div',{className:'row'},button('Tính 1 lần',()=>counted(o)),button(run.i+1<run.steps.length?'Bài tiếp':'Xong bài',()=>leaveCamera(close)),button('Không dùng camera',()=>{run.noCamera=true;leaveCamera(()=>{run.by='hand';byHand(o)})}),soundButton(()=>say(stand)),button('Dừng',()=>leaveCamera(finish)))))
 paintCamera(o);say(stand)
 watch.frame=onFrame
}
function paintCamera(o){run.ui.count.textContent=`${run.reps}/${o.reps}`;run.ui.set.textContent=progress(o)}
function counted(o){
 const r=repeated()
 if(r==='end'){leaveCamera(close);return}
 paintCamera(o)
 if(r==='set'){run.pause=performance.now()+2500;run.ui.coach.textContent=`Xong một hiệp. Nghỉ, rồi tập hiệp ${run.set}/${o.sets}`;say('Xong một hiệp. Nghỉ một chút')}
}
const other=s=>s==='l'?'r':'l'
function onFrame(points,picture,screen,time){
 if(!run?.camera)return
 const o=current(),cam=byId.get(o.id).cam,w=picture.width,h=picture.height,ui=run.ui
 let r=look(cam,run.side,points,w,h)
 // For an exercise of both legs either side may be turned to the camera.
 if(!o.side){
  const q=look(cam,other(run.side),points,w,h)
  if(q.points&&(!r.points||r.view===false&&q.view!==false)){run.side=other(run.side);setSide(run.side);r=q}
 }
 const put=(e,t)=>{if(e.textContent!==t)e.textContent=t}
 if(!r.points){$('#exerciseDraw').replaceChildren();put(ui.deg,'–');put(ui.coach,r.hint);ui.fill.style.width='0';return}
 $('#exerciseBar').classList.add('seen')
 draw($('#exerciseDraw'),motionOf(cam),r.points.map(p=>screen({x:p.x/w,y:p.y/h})),r.deg)
 put(ui.deg,r.deg+'°')
 // From the wrong side the angle in the picture is not the angle of the joint, so nothing is counted.
 if(r.view===false){put(ui.coach,r.hint);ui.fill.style.width='0';if(run.said!==r.hint&&time-run.spoken>5000){run.said=r.hint;run.spoken=time;say(r.hint)}return}
 const s=run.count.push(r.deg,time)
 ui.fill.style.width=100*(s.holding&&o.hold?s.held:s.share)+'%';ui.fill.classList.toggle('holding',s.holding)
 if(s.news){counted(o);return}
 if(run.pause>performance.now())return
 put(ui.coach,s.holding&&o.hold?`Giữ: ${Math.ceil(o.hold*(1-s.held))} giây`:!s.resting?'Tốt. Trở về từ từ':s.said==='low'?'Lần vừa rồi chưa tới góc đích':s.said==='short'?'Lần vừa rồi giữ chưa đủ lâu':r.lean?`Thân đang nghiêng ${r.lean}°, giữ thẳng lưng`:s.share>.4?'Tiếp tục…':'Sẵn sàng. Bắt đầu động tác')
}
function stopCamera(){
 watch.frame=null;run.camera=false
 document.body.classList.remove('training','low')
 $('#exerciseDraw').replaceChildren();hideStrip();hush();setSide('')
}
// The next exercise may need the camera as well: then it stays open.
function leaveCamera(then){
 const o=run.steps[run.i+1],stays=then===close&&o&&byId.get(o.id).cam&&!run.noCamera
 watch.frame=null
 if(!stays){run.leaving=true;openHome('exercise');stopCamera();run.leaving=false}
 then()
}
function pause(){
 const o=current()
 show(el('div',{className:'bar'},el('h2',{textContent:'Đang tạm dừng'})),el('p',{textContent:`${heading(o)}: ${progress(o)}, đã làm ${run.reps}/${o.reps} lần.`}),
  el('div',{className:'row'},button('Tập tiếp với camera',()=>{const {set,reps,total}=run;withCamera(o);Object.assign(run,{set,reps,total});paintCamera(o)},'main'),button('Tập tiếp, không dùng camera',()=>{run.noCamera=true;byHand(o)}),button('Kết thúc buổi tập',finish)))
}
function finish(){
 stopClock();hush()
 const o=current()
 if(o&&run.total)run.done.push({id:o.id,side:o.side,sets:run.set-1+(run.reps?1:0),reps:run.total,by:run.by})
 const {done,trial,steps,patient}=run,p=patients().find(p=>p.id===patient)
 run=null
 if(trial)return detail(byId.get(steps[0].id))
 if(!done.length)return sheet()
 let pain=null
 const scale=attr(el('div',{className:'pain'}),{role:'group','aria-label':'Mức đau từ 0 đến 10'}),paint=()=>scale.replaceChildren(...Array.from({length:11},(_,i)=>attr(button(String(i),()=>{pain=i;paint()}),{'aria-pressed':pain===i})))
 paint()
 show(el('div',{className:'bar'},el('h2',{textContent:'Xong buổi tập'})),
  list(done.map(d=>`${heading(d)}: ${d.reps} lần`)),
  el('h3',{textContent:'Bây giờ đau bao nhiêu? 0 là không đau, 10 là đau nhất'}),scale,
  el('p',{className:'faint',textContent:rules.less}),
  el('div',{className:'row'},button(p?'Lưu buổi tập':'Xong',()=>{
   const q=patients().find(x=>x.id===patient)
   if(q){q.sessions=[...(q.sessions||[]),{at:Date.now(),date:day(),pain,done}];write()}
   sheet()
  },'main'),p&&button('Không lưu',sheet)))
 top()
}
