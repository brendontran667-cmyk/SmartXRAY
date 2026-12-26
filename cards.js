// The knowledge card: tap a structure in the picture to read about it, with everything it has to do with
// lit up and the rest faded. The texts are in knowledge.js, the light is in focus.js.
import {muscleOf,muscleById,usedBy,plain,sideOf} from './knowledge.js'
import {setFocus,endFocus,colors} from './focus.js'
import {named} from './names.js'
import {pick} from './labels.js'
import {showCard,hideCard,closeTool} from './toolbar.js'
import {settings} from './trauma.js'
import {tapLens} from './lens-view.js'
import {lens} from './lens.js'
const kinds=['Xương','Cơ','Động mạch','Tĩnh mạch','Thần kinh','Thần kinh','Mao mạch','Gân','Dây chằng']
const el=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids.filter(k=>k!=null));return e}
const sides={l:' trái',r:' phải'},title=(name,side)=>name+(side?sides[side]:'')
const entry=(names,side,role)=>names.map(name=>({name,side,role}))
function dot(role){const i=el('i',{className:'dot'});i.style.background=colors[role];return i}
let open=false
function show(name,side,body,focus){
 // The card before this one closes now; its light must not go out after the new one is on.
 open=false
 showCard(title(name,side),body,()=>{if(!open)return
  open=false;setFocus(null)
  // Not when another card takes this place: that one brings its own light.
  if(document.querySelector('#card').hidden)endFocus()
 })
 open=true
 if(document.querySelector('#card').classList.contains('aside'))closeTool()
 setFocus(focus)
}
export function muscleCard(m,side){
 const box=el('div',{className:'facts'})
 const row=(label,text,role,source)=>{
  if(!text)return
  const value=el('dd',{},text)
  // Nerve and vessel have cards of their own.
  if(source)value.append(' ',el('button',{className:'more',textContent:'Xem riêng',onclick:()=>structureCard(source,side)}))
  box.append(el('dt',{},role?dot(role):null,label),value)
 }
 row('Nguyên ủy',m.origin,'origin');row('Bám tận',m.insertion,'insertion');row('Động tác',m.action)
 row('Thần kinh',m.nerve,null,m.nerves.at(-1));row('Mạch nuôi',m.blood,null,m.arteries[0])
 // One bone can be both. Then the origin is the one to see.
 show(m.name,side,box,[...entry(m.heads,side,'chosen'),...entry(m.from,side,'origin'),...entry(m.to.filter(n=>!m.from.includes(n)),side,'insertion'),...entry([...m.nerves,...m.arteries],side,'related')])
}
export function structureCard(source,side=sideOf(source)){
 const m=muscleOf(source)
 if(m)return muscleCard(m,side)
 const name=plain(source),use=usedBy(name),box=el('div',{className:'facts'})
 const nerve=use.nerve.length>0,artery=use.artery.length>0
 const list=(label,muscles,role)=>{
  if(!muscles.length)return
  box.append(el('dt',{},label),el('dd',{className:'links'},...muscles.map(m=>el('button',{textContent:m.name,onclick:()=>muscleCard(muscleById(m.id),side)}))))
 }
 list('Cơ nguyên ủy tại đây',use.from);list('Cơ bám tận tại đây',use.to)
 list('Chi phối các cơ',use.nerve);list('Nuôi các cơ',use.artery)
 if(!box.childNodes.length)box.append(el('p',{},'Chưa có thông tin về cơ liên quan đến cấu trúc này.'))
 // The muscles of a nerve or vessel are its territory. Those of a bone would only cover it.
 const territory=nerve?use.nerve:artery?use.artery:[]
 show(named(source)?.[0]||name,side,box,[...entry([name],side,'chosen'),...entry(territory.flatMap(m=>m.heads),side,'related')])
}
export function wireCards(canvas){
 let down=null
 const touches=new Set()
 canvas.addEventListener('pointerdown',e=>{touches.add(e.pointerId);down=touches.size===1&&e.button===0?{x:e.clientX,y:e.clientY,at:performance.now()}:null})
 addEventListener('pointercancel',e=>{touches.delete(e.pointerId);down=null})
 addEventListener('pointerup',e=>{
  touches.delete(e.pointerId)
  const start=down;down=null
  // A patient who touches the picture must not lose the explanation.
  if(document.body.classList.contains('clinic'))return
  if(!start||e.target!==canvas||settings.index<0||Math.hypot(e.clientX-start.x,e.clientY-start.y)>9||performance.now()-start.at>700)return
  const b=canvas.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top,meant=tapLens(x,y)
  if(meant===true)return
  const found=meant||pick(x,y)
  // The card must not lie on what it explains.
  if(found&&!open)document.querySelector('#card').classList.toggle('aside',(lens.on?lens.x-lens.radius:x)<350&&innerWidth>660)
  if(found){try{localStorage.setItem('tapped','1')}catch{}structureCard(found.source)}
  else if(open)hideCard()
 })
}
