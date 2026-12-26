import {bodySex} from './sex.js'
import {bodyAI} from './body3d/source.js'
import {needs,onNeeds} from './focus.js'
import {layers,settings,MUSCLE,TENDON,LIGAMENT} from './layers.js'
export {settings,MUSCLE,TENDON,LIGAMENT}
import {wireCards} from './cards.js'
import {motionPanel,wireMotion} from './motion-panel.js'
import {casesPanel,wireCases,casesOf} from './cases-panel.js'
import {toolbar,wireToolbar,closeTool,toolOpen,hideCard,readout,lean} from './toolbar.js'
import {clinicHome,clinicTools,wireClinic,regionOpened,cameraClosed} from './clinic.js'
import {clearLabels} from './labels.js'
import {lens} from './lens.js'
import {wireLens,closeLens,freshLens} from './lens-view.js'
import {cover,takeSnapshot,cancelSnapshot} from './snapshot.js'
const $=s=>document.querySelector(s)
const regions=[
 ['Vai',19,'arm core'],['Cánh tay',16,'arm'],['Khuỷu tay',18,'arm fore'],['Cẳng tay',17,'fore'],['Bàn tay',13,'hand'],
 ['Hông',22,'thigh core'],['Đùi',20,'thigh'],['Gối',12,'thigh leg'],['Cẳng chân',21,'leg'],['Cổ chân',14,'leg foot'],['Cột sống',9,'core'],
 ['Cổ tay',24,'fore hand'],['Bàn chân',23,'foot']
]
export const regionName=i=>regions[i][0]
export const HAND=4,WRIST=11
// Order of the cards, from the shoulder down. A region keeps its number, which its picture and hints go by.
export const cards=[0,1,2,3,WRIST,HAND,5,6,7,8,9,12,10]
// Tabs of the layer tool with the layers in each. Vessels and nerves keep the numbers used by their own menu.
const tabs=[
 ['bones','Xương',[0,LIGAMENT],'M7.5 10.5 13.5 16.5M10.5 7.5 16.5 13.5M7.5 10.5a2.5 2.5 0 1 1-2.5-3 2.5 2.5 0 1 1 5.5 0M16.5 13.5a2.5 2.5 0 1 1 2.5 3 2.5 2.5 0 1 1-5.5 0'],
 ['muscles','Cơ',[MUSCLE,TENDON],'M4 20C4 11 9 4 20 4 20 15 13 20 4 20M4 20C9 16 13 11 20 4M4 20C6 13 11 7 20 4'],
 ['vessels','Mạch máu',[2,3,6],'M12 21v-7M12 14C12 10 6 11 6 4M12 14c0-4 6-3 6-10M8 9.5C5 9.5 4 8.5 3 7M16 9.5c3 0 4-1 5-2.5'],
 ['nerves','Thần kinh',[4,5],'M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6M12 9V3M12 15v6M9.5 10.5 4 7M14.5 10.5 20 7M9.5 13.5 4 17M14.5 13.5 20 17']
]
const icon=d=>`<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"><path d="${d}"/></svg>`
const arrow=icon('M5 12h14m-6-6 6 6-6 6')
const layerRow=i=>`<div class="layer" data-layer="${i}"><label><input type="checkbox" ${i?'':'checked'}>${layers[i]}</label><button aria-label="Xem riêng ${layers[i]}">Xem riêng</button><input aria-label="Độ trong suốt ${layers[i]}" type="range" value="${100*settings.opacity[i]}"></div>`
// Content of the tools other than the layers. A tool without content is not shown.
const pages={
 view:`<div id="looks"><button>X-ray</button><button class="selected">Chân thật</button></div>
 <div class="tune"><label>Độ sáng<input type="range" min="40" max="160" value="100" data-link="light"></label>
 <label>Độ đậm X-ray<input type="range" min="10" max="100" value="65" data-link="alpha"></label>
 <label>Chú thích chi tiết<input type="checkbox" id="annotate"></label></div>`,
 body:`<div class="tune" id="bodySex" role="group" aria-label="Dáng xương nam hoặc nữ"><label>Dáng xương</label><div class="pick"><button data-sex="auto">Tự động</button><button data-sex="male">Nam</button><button data-sex="female">Nữ</button></div><p></p></div>
 <div class="tune" id="bodyAI"><label>Bám theo AI 3D (thử nghiệm)<input type="checkbox"></label><p style="margin:4px 0 0;font-size:12px;line-height:1.45;opacity:.75"></p><div id="first" role="group" aria-label="Khi máy không kịp cả hai" hidden><button>Ưu tiên AI 3D</button><button>Ưu tiên đồ họa</button></div></div>`,
 motion:motionPanel,
 cases:casesPanel
}
const layerPages=`<div id="tabs" role="tablist" aria-label="Nhóm lớp">${tabs.map(([id,name,,d])=>`<button role="tab" id="tab-${id}" aria-controls="page-${id}">${icon(d)}${name}</button>`).join('')}</div>
 ${tabs.map(([id,,list])=>`<div class="page" role="tabpanel" id="page-${id}" aria-labelledby="tab-${id}">${list.map(layerRow).join('')}</div>`).join('')}`
const tools=[
 ['layers','Lớp','M12 3 3 8l9 5 9-5zM3 12l9 5 9-5M3 16l9 5 9-5',layerPages],
 ['view','Hiển thị','M2 12c5-8 15-8 20 0-5 8-15 8-20 0M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6',pages.view],
 ['body','Cơ thể','M12 2.5a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 1 0 0-4.6M4 9l8 1 8-1M12 10v5M8 22l4-7 4 7',pages.body],
 ['motion','Cử động','M14 3a2 2 0 1 0 0 4 2 2 0 1 0 0-4M5 10l5-2 3 2 1 4 5 1M13 10l-3 5 4 3v4M9 17l-2 3-4 1',pages.motion],
 ['cases','Tình huống','M9 4H6a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-3M9 3h6v3H9zM12 10v6M9 13h6',pages.cases]
]
// Switches exactly these layers on, by number. Set by launch.
export let setLayers=()=>{}
// Opens the camera on a region, by number, and leaves layers, tool and card as they are. Set by launch.
export let openRegion=()=>{}
// Tells which side of the body is meant, 'l', 'r' or '' for both. Set by launch.
export let setSide=()=>{}
// Close to these joints only one limb is followed. Without a side that is the one seen best.
const oneLimb=i=>[2,7,9,12].includes(i)
// Closes the camera and goes back to the first screen. Set by launch.
export let goHome=()=>{}
export function launch(){
 document.body.insertAdjacentHTML('beforeend',`
 <div id="welcome"><div class="intro"><small>Chào mừng đến với</small><h1>Khoa Ngoại Chấn Thương</h1></div>
 ${clinicHome()}
 <div id="cards">${cards.map(i=>`<button data-i="${i}"><img src="./region${i}.webp" alt=""><span>${regions[i][0]}${arrow}</span></button>`).join('')}</div></div>
 <div id="where"><button id="home" aria-label="Quay lại">${icon('M20 12H4m7-7-7 7 7 7')}</button><strong></strong></div>
 <div id="actions"><button id="lensToggle" aria-pressed="false" aria-label="Kính lúp X-ray" title="Kính lúp X-ray">${icon('M10 3a7 7 0 1 0 0 14 7 7 0 1 0 0-14M15.2 15.2 21 21M6.5 9.5q3.5-3 7 0M6.5 12q3.5-3 7 0')}</button>
 <button id="shoot" aria-label="Chụp và lưu ảnh" title="Chụp và lưu ảnh">${icon('M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0')}</button>
 <button id="reverse" aria-label="Đổi camera">${icon('M3 9V5h4M3 5l3 2a8 8 0 0 1 14 4M21 15v4h-4m4 0-3-2a8 8 0 0 1-14-4M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0')}</button>
 <button id="adjustments">${icon('M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5')}</button></div>
 ${toolbar([...tools,...clinicTools()])}
 <div id="trackState" role="status"></div><div id="flash" hidden></div><div id="saved" role="status"></div><div id="notes"></div><div id="issue" role="alert" hidden></div>`)
 let joined=false,epoch=0,pending,loading,solo=-1,saved
 const camera=$('#camera'),region=$('#region'),panel=$('#controls')
 const rows=layers.map((_,i)=>panel.querySelector(`[data-layer="${i}"]`)),tabButtons=[...$('#tabs').children]
 function openTab(n){
  tabButtons.forEach((b,i)=>{
   b.setAttribute('aria-selected',i===n);b.tabIndex=i===n?0:-1
   $('#page-'+tabs[i][0]).hidden=i!==n
  })
  panel.scrollTop=0
 }
 tabButtons.forEach((b,i)=>{
  b.onclick=()=>openTab(i)
  b.onkeydown=e=>{
   const n={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:tabs.length-1}[e.key]
   if(n===undefined)return
   e.preventDefault();openTab((n+tabs.length)%tabs.length);tabButtons[(n+tabs.length)%tabs.length].focus()
  }
 })
 openTab(0)
 const looks=[...$('#looks').children]
 window.smartXrayFacingMode='user'
 function sync(){
  rows.forEach((row,i)=>{
   row.firstElementChild.firstElementChild.checked=settings.enabled[i]
   row.querySelector('button').setAttribute('aria-pressed',solo===i)
   row.lastElementChild.disabled=!settings.enabled[i]
  })
  // A dot marks the tabs with a layer switched on, as only one tab is open.
  tabs.forEach(([,name,list],i)=>{
   const on=list.some(j=>settings.enabled[j])
   tabButtons[i].classList.toggle('active',on)
   if(on)tabButtons[i].setAttribute('aria-label',name+', có lớp đang bật')
   else tabButtons[i].removeAttribute('aria-label')
  })
  if(!document.body.classList.contains('whole'))return
  document.querySelectorAll('#networks input').forEach((el,i)=>el.checked=settings.enabled[i+2]||needs.has(i+2)||lens.on&&i!==4)
  document.oninput?.({target:panel})
 }
 // Muscles come with their tendons, which can then be switched off on their own.
 function withTendons(on){
  if(on&&!settings.enabled[TENDON])settings.enabled[TENDON]=joined=true
  else if(!on&&joined)settings.enabled[TENDON]=joined=false
 }
 rows.forEach((row,i)=>{
  row.querySelector('input').oninput=e=>{solo=-1;settings.enabled[i]=e.target.checked;if(i===MUSCLE)withTendons(e.target.checked);sync()}
  row.lastElementChild.oninput=e=>{settings.opacity[i]=+e.target.value/100;sync()}
  row.querySelector('button').onclick=()=>{
   if(solo===i){settings.enabled=saved;solo=-1}
   else{if(solo<0)saved=settings.enabled.slice();solo=i;settings.enabled=layers.map((_,j)=>j===i)}
   sync()
  }
 })
 setLayers=list=>{solo=-1;joined=false;settings.enabled=layers.map((_,i)=>list.includes(i));sync()}
 panel.oninput=e=>e.stopPropagation()
 looks.forEach((b,i)=>b.onclick=()=>{
  looks.forEach(c=>c.classList.toggle('selected',c===b))
  $('[data-link=alpha]').disabled=!!i
  $(i?'#solid':'#xray').click()
 })
 for(const el of panel.querySelectorAll('[data-link]'))el.oninput=()=>{$('#'+el.dataset.link).value=el.value;sync()}
 wireMotion()
 wireCases()
 wireClinic()
 onNeeds(sync)
 wireCards($('#model'))
 const deep=$('#bodyAI input')
 deep.checked=bodyAI.chosen
 deep.oninput=()=>bodyAI.choose(deep.checked)
 const picks=[...document.querySelectorAll('#bodySex button')]
 for(const b of picks)b.onclick=()=>bodySex.choose(b.dataset.sex)
 bodySex.watch(state=>{
  for(const b of picks){const on=b.dataset.sex===state.choice;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',on)}
  $('#bodySex p').textContent=sexNote(state)
 })
 $('#annotate').oninput=e=>settings.labels=e.target.checked
 wireToolbar()
 let hide
 function tell(text,time=3000){
  $('#saved').textContent=text
  clearTimeout(hide);hide=setTimeout(()=>$('#saved').textContent='',time)
 }
 wireLens($('#model'),{change:sync,tell})
 const first=[...$('#first').children]
 first.forEach((b,i)=>b.onclick=()=>bodyAI.prefer(!!i))
 let before
 bodyAI.watch(({state,note,choice,lookFirst})=>{
  $('#bodyAI p').textContent=note||'Chính xác hơn ở bàn chân. Tải 85 MB lần đầu, cần card đồ họa.'
  $('#first').hidden=!choice
  first.forEach((b,i)=>{b.classList.toggle('selected',!!i===lookFirst);b.setAttribute('aria-pressed',!!i===lookFirst)})
  // The panel may be closed while the AI stops by itself.
  if(before==='ready'&&state==='failed')tell(note,9000)
  before=state
 })
 $('#shoot').onclick=async()=>{
  const button=$('#shoot'),id=epoch
  button.disabled=true
  try{
   const result=await takeSnapshot(regions[settings.index][0],()=>{
    $('#flash').hidden=false;setTimeout(()=>$('#flash').hidden=true,260)
   })
   if(id!==epoch)return
   if(result==='saved')tell('Đã lưu ảnh vào thiết bị')
   else if(result==='empty')tell('Chưa có hình để chụp. Hãy thử lại khi camera đang chạy.')
  }catch(e){console.error(e);if(id===epoch)tell('Không lưu được ảnh. Hãy thử lại.')}
  finally{button.disabled=false}
 }
 function close(){
  epoch++
  cancelSnapshot();tell('')
  pending?.then(s=>s.getTracks().forEach(t=>t.stop())).catch(()=>{})
  pending=null
  window.endTrauma?.()
  const video=$('video')
  video.srcObject?.getTracks().forEach(t=>t.stop())
  video.srcObject=null;video.hidden=true
  document.body.classList.remove('exam','waiting')
  clearLabels();$('#issue').hidden=true
  readout('')
  report('')
  settings.index=-1;settings.hands=[]
 }
 // Back to the regions. Turning the camera or changing region keeps the open tool and card.
 function leave(){const was=settings.index>=0;close();closeLens();closeTool();hideCard();if(was)cameraClosed()}
 window.traumaError=message=>{if(settings.index>=0){document.body.classList.remove('waiting');lean(false);$('#issue').textContent=message;$('#issue').hidden=false}}
 async function open(i){
  close();freshLens()
  const id=epoch,[name,view,zones]=regions[i]
  settings.index=i
  casesOf(i);regionOpened(i)
  $('#where strong').textContent=name
  document.body.classList.add('exam','waiting')
  document.body.classList.toggle('rear',window.smartXrayFacingMode==='environment')
  window.smartXrayRegionLabel=name
  window.smartXrayHandMode=i===HAND||i===WRIST
  try{
   const stream=await(pending=navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:window.smartXrayFacingMode},width:{ideal:1280},height:{ideal:720}},audio:false}))
   if(id!==epoch)return
   const video=$('video')
   video.srcObject=stream;video.hidden=false;video.play().catch(()=>{})
   const facing=stream.getVideoTracks()[0].getSettings?.().facingMode
   if(facing)document.body.classList.toggle('rear',facing==='environment')
   const until=Date.now()+45000
   while(!camera.onclick&&id===epoch&&Date.now()<until)await new Promise(r=>setTimeout(r,50))
   if(id!==epoch)return
   if(!camera.onclick)throw Error('WebGL')
   if(!loading){region.value='full';loading=region.onchange()}
   await loading
   if(id!==epoch)return
   if(!document.body.classList.contains('whole')){loading=null;throw Error('model')}
   $('#bodySide').value=oneLimb(i)?settings.side:''
   $('#wholeView').value=view;$('#wholeView').oninput()
   $('#netRegion').replaceChildren(new Option(name,zones,true,true))
   $('#opacity').value=100
   sync()
   looks.find(b=>b.classList.contains('selected')).onclick()
   window.smartXrayPendingStream=Promise.resolve(stream);pending=null
   await camera.onclick()
   if(id===epoch){
    video.hidden=true
    document.body.classList.remove('waiting')
   }
  }catch(e){
   if(id!==epoch)return
   pending?.then(s=>s.getTracks().forEach(t=>t.stop())).catch(()=>{})
   $('video').hidden=true
   window.traumaError(e.name==='NotAllowedError'?'Vui lòng cấp quyền camera.':'Không thể mở phiên AR. Hãy quay lại và thử lại.')
  }
 }
 setSide=side=>{
  settings.side=side
  const next=oneLimb(settings.index)?side:''
  if($('#bodySide').value===next)return
  $('#bodySide').value=next;sync()
 }
 openRegion=i=>{if(!history.state?.exam)history.pushState({exam:true},'');return open(i)}
 for(const b of $('#cards').children)b.onclick=()=>{
  settings.enabled=layers.map((_,i)=>!i);solo=-1;joined=false;openTab(0)
  lean(false);openRegion(+b.dataset.i)
 }
 goHome=()=>{leave();if(history.state?.exam)history.back()}
 $('#home').onclick=goHome
 $('#reverse').onclick=()=>{window.smartXrayFacingMode=document.body.classList.contains('rear')?'user':'environment';open(settings.index)}
 window.addEventListener('popstate',leave)
 window.addEventListener('pagehide',close)
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&settings.index>=0)toolOpen()?closeTool():$('#home').click()})
 sync()
}
// Only the pelvis comes from a woman's body. Everything around it is fitted to it.
function sexNote({choice,guess,failed,searching,sex}){
 const shape=sex==='female'?' Xương chậu theo dữ liệu nữ thật, cơ và mạch máu quanh chậu là ước tính.':''
 if(choice!=='auto')return shape.trim()||'Mẫu giải phẫu gốc.'
 if(failed)return 'Không đoán được trên máy này. Hãy chọn Nam hoặc Nữ.'
 if(guess)return `Đoán từ khuôn mặt: ${guess.sex==='female'?'Nữ':'Nam'} (${Math.round(100*guess.sure)}%). Nếu sai, hãy chọn tay.`+shape
 return (searching?'Cần thấy rõ khuôn mặt để đoán.':'Đoán từ khuôn mặt khi có người trong khung.')+' Trong lúc chờ, dùng mẫu nam.'
}
const hints=['hai vai hoặc vai và khuỷu tay','vai và khuỷu tay','vai, khuỷu và cổ tay','khuỷu và cổ tay','toàn bộ bàn tay','hai hông hoặc hông và gối','hông và gối','hông, gối và cổ chân','gối và cổ chân','cẳng chân, cổ chân và bàn chân','hai vai hoặc hai hông','bàn tay và một phần cẳng tay','cổ chân và toàn bộ bàn chân']
let phase='',since=0
function report(next,count=0){
 const el=$('#trackState'),now=performance.now()
 if(next!==phase){phase=next;since=now;$('#where').dataset.phase=next}
 const text=next==='tracking'?'Đang bám'+(count>1?' '+count+' bàn tay':''):next==='recovering'?'Tạm mất dấu, đang tìm lại…':next==='searching'?(now-since>2500?'Đưa '+hints[settings.index]+' vào khung hình':'Đang tìm '+hints[settings.index]+'…'):''
 if(el.textContent===text)return
 el.textContent=text;el.dataset.phase=next
}
// Window the registered atlas around joint centres using measured segment length.
const anchors=[
 [11,13,.52,'Khớp vai'],[11,13,0],[13,15,.48,'Khớp khuỷu'],[13,15,0],[0,9,0],
 [23,25,.46,'Khớp háng'],[23,25,0],[25,27,.38,'Khớp gối'],[25,27,0],[27,31,.74,'Khớp cổ chân'],null,
 [0,9,1.18,'Khớp cổ tay'],[27,31,0]
]
// Returns the joints and sections of the spine that labels.js names, with their place on screen.
export function frameUI(points,hands,cam,root,trunks={}){
 const i=settings.index,notes=$('#notes'),canvas=$('#model')
 if(i<0||!notes)return []
 const masks=[],circles=[],items=[],unit=root?.elements?Math.max(Math.hypot(...root.elements.slice(0,3)),Math.hypot(...root.elements.slice(4,7))):0
 let shown=0,held=true,best=0
 cover.middle=null
 // The more reliable side decides the status; each side fades on its own.
 function use(...joints){
  const f=Math.min(...joints.map(p=>p.fade??1))
  shown=Math.max(shown,f)
  if(!joints.some(p=>p.held))held=false
  return f
 }
 // Where the lens starts: in the middle of the side that is seen best.
 function middle(p,f,reach){if(f>best){best=f;cover.middle={x:p.x,y:cam.top-p.y,reach}}}
 function note(p,title){
  if(p)items.push([p,title])
 }
 if(root&&i===10){
  const pair=[[11,12],[23,24]].map(p=>p.map(j=>points[j])).filter(p=>p.every(Boolean))
  const f=pair.length?Math.max(...pair.map(p=>use(...p))):0
  const at=y=>trunks.midline(y).applyMatrix4(root)
  // Wide enough for the muscles of the back, or it cuts them into a strip.
  for(let y=-400;y<=320;y+=80)mask(at(y),at(y+100),1.08,f,(y<120?205:130)*unit)
  middle(at(20),f,220*unit)
  note(at(205),'Cột sống cổ');note(at(0),'Cột sống ngực');note(at(-280),'Cột sống thắt lưng')
 }else if(root){
  const [a,b,r,title]=anchors[i]
  for(const [set,j,hand] of hands?hands.map(h=>[h,0,h]):[[points,0],[points,1]]){
   const p=set[a+j],q=set[b+j]
   if(!p||!q)continue
   const f=use(p,q)
   middle(p.clone().lerp(q,r?.1:.5),f,1.2*p.distanceTo(q))
   // Wide enough for the whole shoulder blade, collarbone or half pelvis.
   if(r)mask(p,q,r,f,i===0?250*unit:i===5?225*unit:r*unit*({2:248,7:363,9:122,11:111}[i]||0))
   else if(hands?.length>1&&hands.some(h=>h[0].fade<1)){
    // One hand fades without dimming the other.
    const c=hand[9],reach=1.4*Math.max(...hand.map(v=>Math.hypot(v.x-c.x,v.y-c.y)))
    mask(c,c.clone().setX(c.x+reach),1,f)
   }
   // Bones and their landmarks are named by labels.js.
   if(title)note(p,title)
  }
 }
 function mask(a,b,r,f,least=0){
  const radius=Math.max(16,least,a.distanceTo(b)*r)
  circles.push({x:a.x,y:cam.top-a.y,radius,fade:f})
  masks.push(`radial-gradient(circle ${radius}px at ${a.x}px ${cam.top-a.y}px,rgba(0,0,0,${f.toFixed(3)}) 78%,transparent)`)
 }
 const flat=i===10||anchors[i]?.[2]?0:shown
 canvas.style.maskImage=masks.join(',')||(flat>=1?'none':`linear-gradient(rgba(0,0,0,${flat.toFixed(3)}),rgba(0,0,0,${flat.toFixed(3)}))`)
 cover.circles=circles;cover.alpha=Math.min(1,flat)
 notes.style.opacity=shown
 report(!shown&&held?'searching':held?'recovering':'tracking',hands?.length)
 return items
}
