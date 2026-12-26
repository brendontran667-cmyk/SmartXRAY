import {bodySex} from './sex.js'
import {bodyAI} from './body3d/source.js'
import {cover,takeSnapshot,cancelSnapshot} from './snapshot.js'
const $=s=>document.querySelector(s)
const regions=[
 ['Vai',19,'arm core'],['Cánh tay',16,'arm'],['Khuỷu tay',18,'arm fore'],['Cẳng tay',17,'fore'],['Bàn tay và cổ tay',13,'hand'],
 ['Hông',22,'thigh core'],['Đùi',20,'thigh'],['Gối',12,'thigh leg'],['Cẳng chân',21,'leg'],['Cổ chân và bàn chân',14,'leg foot'],['Cột sống',9,'core']
]
const layers=['Xương','Cơ','Động mạch','Tĩnh mạch','Thần kinh','Dây thần kinh','Mao mạch · minh họa','Gân','Dây chằng']
export const MUSCLE=1,TENDON=7,LIGAMENT=8
// Order on the panel. Vessels and nerves keep the numbers used by their own menu.
const order=[0,LIGAMENT,MUSCLE,TENDON,2,3,4,5,6]
export const settings={index:-1,labels:false,opacity:[1,1,.95,.95,.95,.95,.85,1,1],enabled:layers.map((_,i)=>!i)}
const icon=d=>`<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"><path d="${d}"/></svg>`
const arrow=icon('M5 12h14m-6-6 6 6-6 6')
export function launch(){
 document.body.insertAdjacentHTML('beforeend',`
 <div id="welcome"><div class="intro"><small>Chào mừng đến với</small><h1>Khoa Ngoại Chấn Thương</h1></div>
 <div id="cards">${regions.map(([name],i)=>`<button data-i="${i}"><img src="./region${i}.webp" alt=""><span>${name}${arrow}</span></button>`).join('')}</div></div>
 <div id="actions"><button id="home" aria-label="Quay lại">${icon('M20 12H4m7-7-7 7 7 7')}</button>
 <button id="shoot" aria-label="Chụp và lưu ảnh" title="Chụp và lưu ảnh">${icon('M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0')}</button>
 <button id="reverse" aria-label="Đổi camera">${icon('M3 9V5h4M3 5l3 2a8 8 0 0 1 14 4M21 15v4h-4m4 0-3-2a8 8 0 0 1-14-4M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0')}</button>
 <button id="adjustments" aria-label="Điều khiển" aria-expanded="true">${icon('M3 7h5m4 0h9M3 17h10m4 0h4M8 5h4v4H8zM13 15h4v4h-4z')}</button></div>
 <div id="controls"><div id="looks"><button>X-ray</button><button class="selected">Chân thật</button></div>
 ${order.map(i=>[layers[i],i]).map(([name,i])=>`<div class="layer"><label><input type="checkbox" ${i?'':'checked'}>${name}</label><button aria-label="Xem riêng ${name}">Xem riêng</button><input aria-label="Độ trong suốt ${name}" type="range" value="${100*settings.opacity[i]}"></div>`).join('')}
 <div class="tune"><label>Độ sáng<input type="range" min="40" max="160" value="100" data-link="light"></label>
 <label>Độ đậm X-ray<input type="range" min="10" max="100" value="65" data-link="alpha"></label>
 <label>Chú thích chi tiết<input type="checkbox" id="annotate"></label></div>
 <div class="tune" id="bodySex" role="group" aria-label="Dáng xương nam hoặc nữ"><label>Dáng xương</label><div class="pick"><button data-sex="auto">Tự động</button><button data-sex="male">Nam</button><button data-sex="female">Nữ</button></div><p></p></div>
 <div class="tune" id="bodyAI"><label>Bám theo AI 3D (thử nghiệm)<input type="checkbox"></label><p style="margin:4px 0 0;font-size:12px;line-height:1.45;opacity:.75"></p></div></div>
 <div id="trackState" role="status"></div><div id="flash" hidden></div><div id="saved" role="status"></div><div id="notes"></div><div id="issue" role="alert" hidden></div>`)
 let joined=false,epoch=0,pending,loading,solo=-1,saved
 const camera=$('#camera'),region=$('#region'),panel=$('#controls')
 const shown=[...panel.querySelectorAll('.layer')],rows=layers.map((_,i)=>shown[order.indexOf(i)])
 const looks=[...$('#looks').children]
 window.smartXrayFacingMode='user'
 function sync(){
  rows.forEach((row,i)=>{
   row.firstElementChild.firstElementChild.checked=settings.enabled[i]
   row.querySelector('button').setAttribute('aria-pressed',solo===i)
   row.lastElementChild.disabled=!settings.enabled[i]
  })
  if(!document.body.classList.contains('whole'))return
  document.querySelectorAll('#networks input').forEach((el,i)=>el.checked=settings.enabled[i+2])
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
 panel.oninput=e=>e.stopPropagation()
 looks.forEach((b,i)=>b.onclick=()=>{
  looks.forEach(c=>c.classList.toggle('selected',c===b))
  $('[data-link=alpha]').disabled=!!i
  $(i?'#solid':'#xray').click()
 })
 for(const el of panel.querySelectorAll('[data-link]'))el.oninput=()=>{$('#'+el.dataset.link).value=el.value;sync()}
 const deep=$('#bodyAI input')
 deep.checked=bodyAI.chosen
 deep.oninput=()=>bodyAI.choose(deep.checked)
 bodyAI.watch(({state,note})=>{
  $('#bodyAI p').textContent=note||(state==='ready'?'Đang dùng cho xương và cơ, trừ bàn tay.':'Chính xác hơn ở bàn chân. Tải 85 MB lần đầu, cần card đồ họa.')
 })
 const picks=[...document.querySelectorAll('#bodySex button')]
 for(const b of picks)b.onclick=()=>bodySex.choose(b.dataset.sex)
 bodySex.watch(state=>{
  for(const b of picks){const on=b.dataset.sex===state.choice;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',on)}
  $('#bodySex p').textContent=sexNote(state)
 })
 $('#annotate').oninput=e=>settings.labels=e.target.checked
 $('#adjustments').onclick=e=>{panel.hidden=!panel.hidden;e.currentTarget.setAttribute('aria-expanded',!panel.hidden)}
 let hide
 function tell(text){
  $('#saved').textContent=text
  clearTimeout(hide);hide=setTimeout(()=>$('#saved').textContent='',3000)
 }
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
  $('#notes').replaceChildren();$('#issue').hidden=true
  report('')
  settings.index=-1
 }
 window.traumaError=message=>{if(settings.index>=0){document.body.classList.remove('waiting');$('#issue').textContent=message;$('#issue').hidden=false}}
 async function open(i){
  close()
  const id=epoch,[name,view,zones]=regions[i]
  settings.index=i
  document.body.classList.add('exam','waiting')
  document.body.classList.toggle('rear',window.smartXrayFacingMode==='environment')
  window.smartXrayRegionLabel=name
  window.smartXrayHandMode=i===4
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
   $('#bodySide').value=''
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
 for(const b of $('#cards').children)b.onclick=()=>{
  settings.enabled=layers.map((_,i)=>!i);solo=-1;joined=false
  panel.hidden=matchMedia('(max-width:760px)').matches
  $('#adjustments').setAttribute('aria-expanded',!panel.hidden)
  history.pushState({exam:true},'');open(+b.dataset.i)
 }
 $('#home').onclick=()=>{close();if(history.state?.exam)history.back()}
 $('#reverse').onclick=()=>{window.smartXrayFacingMode=document.body.classList.contains('rear')?'user':'environment';open(settings.index)}
 window.addEventListener('popstate',close)
 window.addEventListener('pagehide',close)
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&settings.index>=0)$('#home').click()})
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
const hints=['hai vai hoặc vai và khuỷu tay','vai và khuỷu tay','vai, khuỷu và cổ tay','khuỷu và cổ tay','toàn bộ bàn tay','hai hông hoặc hông và gối','hông và gối','hông, gối và cổ chân','gối và cổ chân','gối, cổ chân và bàn chân','hai vai hoặc hai hông']
let phase='',since=0
function report(next,count=0){
 const el=$('#trackState'),now=performance.now()
 if(next!==phase){phase=next;since=now}
 const text=next==='tracking'?'Đang bám'+(count>1?' '+count+' bàn tay':''):next==='recovering'?'Tạm mất dấu, đang tìm lại…':next==='searching'?(now-since>2500?'Đưa '+hints[settings.index]+' vào khung hình':'Đang tìm '+hints[settings.index]+'…'):''
 if(el.textContent===text)return
 el.textContent=text;el.dataset.phase=next
}
// Window the registered atlas around joint centres using measured segment length.
const anchors=[
 [11,13,.52,'Khớp vai','Xương cánh tay'],[11,13,0,'Đầu trên xương cánh tay','Đầu dưới xương cánh tay'],
 [13,15,.48,'Khớp khuỷu','Xương quay và trụ'],[13,15,0,'Đầu gần cẳng tay','Đầu xa cẳng tay'],
 [0,9,0,'Khớp cổ tay','Xương bàn tay III'],[23,25,.46,'Khớp háng','Xương đùi'],
 [23,25,0,'Đầu trên xương đùi','Đầu dưới xương đùi'],[25,27,.38,'Khớp gối','Xương chày và mác'],
 [25,27,0,'Đầu trên xương chày','Mắt cá chân'],[27,31,1.32,'Khớp cổ chân','Bàn chân']
]
const parts={0:[['Xương đòn',80,150,0],['Xương bả vai',100,40,-95]],5:[['Xương chậu',85,-300,-20]]}
export function frameUI(points,hands,cam,root,trunks={}){
 const i=settings.index,notes=$('#notes'),canvas=$('#model')
 if(i<0||!notes)return
 const masks=[],circles=[],items=[],unit=root?.elements?Math.max(Math.hypot(...root.elements.slice(0,3)),Math.hypot(...root.elements.slice(4,7))):0
 let shown=0,held=true
 // The more reliable side decides the status; each side fades on its own.
 function use(...joints){
  const f=Math.min(...joints.map(p=>p.fade??1))
  shown=Math.max(shown,f)
  if(!joints.some(p=>p.held))held=false
  return f
 }
 function note(p,title){
  if(settings.labels&&p)items.push([p,title])
 }
 if(root&&i===10){
  const pair=[[11,12],[23,24]].map(p=>p.map(j=>points[j])).filter(p=>p.every(Boolean))
  const f=pair.length?Math.max(...pair.map(p=>use(...p))):0
  const at=y=>trunks.midline(y).applyMatrix4(root)
  // Wide enough for the muscles of the back, or it cuts them into a strip.
  for(let y=-400;y<=320;y+=80)mask(at(y),at(y+100),1.08,f,(y<120?205:130)*unit)
  note(at(205),'Cột sống cổ');note(at(0),'Cột sống ngực');note(at(-280),'Cột sống thắt lưng');note(at(-355),'Xương cùng')
 }else if(root){
  const [a,b,r,title,end]=anchors[i]
  for(const [set,j,hand] of hands?hands.map(h=>[h,0,h]):[[points,0],[points,1]]){
   const p=set[a+j],q=set[b+j]
   if(!p||!q)continue
   const f=use(p,q)
   // Wide enough for the whole shoulder blade, collarbone or half pelvis.
   if(r)mask(p,q,r,f,i===0?250*unit:i===5?225*unit:r*unit*({2:248,7:363,9:165}[i]||0))
   else if(hands?.length>1&&hands.some(h=>h[0].fade<1)){
    // One hand fades without dimming the other.
    const c=hand[9],reach=1.4*Math.max(...hand.map(v=>Math.hypot(v.x-c.x,v.y-c.y)))
    mask(c,c.clone().setX(c.x+reach),1,f)
   }
   note(p,title)
   for(const [label,...v] of parts[i]||[])note(new cam.position.constructor(j?-v[0]:v[0],v[1],v[2]).applyMatrix4(trunks[j?'r':'l']||root),label)
   note(r?p.clone().lerp(q,Math.min(.8,r*.73)):q,end)
   if(hand){note(hand[4],'Đốt xa ngón cái');note(hand[8],'Đốt xa ngón trỏ');note(hand[20],'Đốt xa ngón út')}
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
 while(notes.children.length>items.length)notes.lastChild.remove()
 const used=[]
 const limit=cam.right-($('#controls').hidden?0:330)
 items.forEach(([p,label],j)=>{
  const el=notes.children[j]||notes.appendChild(document.createElement('span'))
  if(!el.firstChild)el.append(document.createTextNode(''),document.createElement('i'))
  if(el.firstChild.data!==label){el.firstChild.data=label;el.beside=undefined}
  const x=document.body.classList.contains('rear')?cam.right-p.x:p.x,y=cam.top-p.y
  const width=el.offsetWidth
  const left=Math.max(3,Math.min(limit-width-4,x-width/2))
  // Keep the place next to the point from the last picture while it is free.
  const offsets=Array.from({length:22},(_,k)=>-12+(k%2?-1:1)*(48+Math.floor(k/2)*29))
  if(el.beside!==undefined)offsets.unshift(el.beside)
  const top=offsets.map(d=>y+d).find(t=>t>73&&t<cam.top-25&&used.every(([l,r,h])=>Math.abs(t-h)>26||left>r||left+width<l))
  el.style.visibility=top===undefined?'hidden':'visible'
  if(top===undefined)return
  el.beside=top-y
  used.push([left,left+width,top])
  el.style.left=left+'px';el.style.top=top+'px'
  const start=top>y?0:el.offsetHeight,dx=x-left-width/2,dy=y-top-start
  Object.assign(el.lastChild.style,{top:start+'px',width:Math.hypot(dx,dy)+'px',transform:'rotate('+Math.atan2(dy,dx)+'rad)'})
 })
}
