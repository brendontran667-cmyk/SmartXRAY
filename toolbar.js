// Places on the camera screen: the bar of tools with one panel, the shared card and the live line.
// Everything else on the screen asks for a place here, so that nothing lies on top of something else.
const $=s=>document.querySelector(s)
const icon=d=>`<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" aria-hidden="true"><path d="${d}"/></svg>`
// tools: [id, name, path of the icon, content, true for the clinic]. A tool without content is not shown.
// The tools of the clinic (clinic.js) and those for studying are never on the screen together.
export const toolbar=tools=>{
 const list=tools.filter(t=>t[3])
 return `<div id="dock" role="group" aria-label="Công cụ">${list.map(([id,name,d,,clinic])=>`<button data-tool="${id}"${clinic?' class="forClinic"':''} aria-expanded="false" aria-controls="tool-${id}">${icon(d)}<span>${name}</span></button>`).join('')}</div>
 <div id="controls" hidden>${list.map(([id,name,,html])=>`<section class="tool" id="tool-${id}" aria-label="${name}" hidden>${html}</section>`).join('')}</div>
 <section id="card" aria-labelledby="cardTitle" hidden><header><h2 id="cardTitle"></h2><button id="closeCard" aria-label="Đóng thẻ">${icon('M6 6l12 12M18 6 6 18')}</button></header><div id="cardBody"></div></section>
 <div id="strip" hidden></div><div id="readout" hidden></div>`
}
// Free part of the screen in pixels from each edge, for the names drawn by labels.js.
export const free={left:0,right:0,top:0,bottom:0}
let onCardClose=null
function measure(){
 const box=s=>{const r=$(s)?.getBoundingClientRect();return r?.width?r:null}
 const w=innerWidth,h=innerHeight,panels=[box('#dock'),box('#controls'),box('#card')].filter(Boolean),line=box('#readout'),strip=box('#strip')
 const low=line&&line.top>h/2
 Object.assign(free,{left:0,right:0,top:line&&!low?line.bottom+6:0,bottom:low?h-line.top:0})
 if(strip)free.bottom=Math.max(free.bottom,h-strip.top)
 // Whatever else sits at the bottom moves up by this much.
 document.body.style.setProperty('--strip',strip?strip.height+8+'px':'0px')
 for(const r of panels){
  // Wide ones along the bottom on a phone, the others at a side.
  if(r.width>w*.6&&r.top<h/4)free.top=Math.max(free.top,r.bottom+6)
  else if(r.width>w*.6)free.bottom=Math.max(free.bottom,h-r.top)
  else if(r.left<w/3)free.left=Math.max(free.left,r.right)
  else free.right=Math.max(free.right,w-r.left)
 }
}
export function openTool(id){
 for(const b of $('#dock').children)b.setAttribute('aria-expanded',b.dataset.tool===id)
 for(const s of $('#controls').children)s.hidden=s.id!=='tool-'+id
 $('#controls').hidden=!id
 $('#controls').scrollTop=0
 // On a phone the card makes room for the panel and comes back after it.
 document.body.classList.toggle('open',!!id)
 measure()
}
export const closeTool=()=>openTool(null)
export const toolOpen=()=>!$('#controls').hidden
// Hides all tools, so that only the picture is left.
export function lean(on){
 document.body.classList.toggle('lean',on)
 const b=$('#adjustments'),name=on?'Hiện công cụ':'Ẩn công cụ'
 b.setAttribute('aria-pressed',on);b.setAttribute('aria-label',name);b.title=name
 measure()
}
// One card at a time. body is an element; onClose runs when the card is closed or replaced.
export function showCard(title,body,onClose){
 const last=onCardClose
 onCardClose=null;last?.()
 onCardClose=onClose||null
 $('#cardTitle').textContent=title
 $('#cardBody').replaceChildren(body)
 $('#card').hidden=false
 $('#card').scrollTop=0
 if(narrow())closeTool()
 lean(false)
}
// The other place of the card: right instead of left, on a phone at the top instead of the bottom.
export function moveCard(on){$('#card').classList.toggle('aside',on);measure()}
export function hideCard(){
 if($('#card').hidden)return
 const last=onCardClose
 onCardClose=null
 $('#card').hidden=true
 $('#cardBody').replaceChildren()
 measure();last?.()
}
// A low bar at the bottom for something that is used while looking at the picture. body is an element.
export function showStrip(body){$('#strip').replaceChildren(body);$('#strip').hidden=false;measure()}
export function hideStrip(){$('#strip').hidden=true;$('#strip').replaceChildren();measure()}
// One or two short lines at the top. An empty text hides them.
export function readout(text){
 const el=$('#readout')
 if(el.textContent===text)return
 el.textContent=text;el.hidden=!text
 measure()
}
const narrow=()=>matchMedia('(max-width:660px)').matches
export function wireToolbar(){
 for(const b of $('#dock').children)b.onclick=()=>openTool(b.getAttribute('aria-expanded')==='true'?null:b.dataset.tool)
 $('#closeCard').onclick=hideCard
 $('#adjustments').onclick=()=>lean(!document.body.classList.contains('lean'))
 const watch=new ResizeObserver(measure)
 for(const s of ['#dock','#controls','#card','#strip'])watch.observe($(s))
 addEventListener('resize',measure)
 lean(false)
}
