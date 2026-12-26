// The clinic: what a doctor uses with a patient, apart from the tools for studying.
// body.clinic is on while it is chosen; trauma.css then hides everything that is only for studying.
// A part: {id, name, icon, home, wire(), panel?, tool?, closed?(), opened?(region)}
//  home    its content on the first screen, as wide as the page
//  panel   its tool in the camera view, with the name `tool`. Without a panel there is no button
//  closed  called when the camera has been closed, by whatever way; opened: when a region opens
import {explainPart} from './explain.js'
import {range} from './range.js'
import {settings,goHome} from './trauma.js'
const list=()=>[explainPart,range]
let parts=[]
const $=s=>document.querySelector(s)
const icon=d=>`<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" aria-hidden="true"><path d="${d}"/></svg>`
// Made when the page is, not while the modules load, as the parts import this file too.
export const clinicHome=()=>(parts=list(),`<div id="mode" class="pick" role="group" aria-label="Chế độ"><button data-mode="study">Học tập</button><button data-mode="clinic">Phòng khám</button></div>
 <div id="clinic"><div id="clinicTabs" role="tablist" aria-label="Phòng khám"${parts.length<2?' hidden':''}>${parts.map(p=>`<button role="tab" id="clinic-tab-${p.id}" data-part="${p.id}" aria-controls="clinic-${p.id}">${icon(p.icon)}${p.name}</button>`).join('')}</div>
 ${parts.map(p=>`<section role="tabpanel" id="clinic-${p.id}" aria-labelledby="clinic-tab-${p.id}">${p.home}</section>`).join('')}</div>`)
export const clinicTools=()=>list().filter(p=>p.panel).map(p=>[p.id,p.tool||p.name,p.icon,p.panel,true])
const keep=(key,value)=>{try{localStorage.setItem(key,value)}catch{}}
const kept=key=>{try{return localStorage.getItem(key)}catch{return null}}
export const inClinic=()=>document.body.classList.contains('clinic')
export function setClinic(on){
 document.body.classList.toggle('clinic',on)
 for(const b of document.querySelectorAll('#mode button')){const mine=(b.dataset.mode==='clinic')===on;b.classList.toggle('selected',mine);b.setAttribute('aria-pressed',mine)}
 keep('mode',on?'clinic':'study')
}
function showPart(id){
 for(const b of $('#clinicTabs').children){const on=b.dataset.part===id;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1}
 for(const p of parts)$('#clinic-'+p.id).hidden=p.id!==id
 keep('clinic-part',id)
}
// Back to the first screen with this part open. Closes the camera, which also calls closed().
export function openHome(id){
 if(settings.index>=0)goHome()
 setClinic(true);showPart(id);scrollTo(0,0)
}
export const regionOpened=i=>{for(const p of parts)p.opened?.(i)}
export const cameraClosed=()=>{for(const p of parts)p.closed?.()}
export function wireClinic(){
 for(const b of document.querySelectorAll('#mode button'))b.onclick=()=>setClinic(b.dataset.mode==='clinic')
 const tabs=[...$('#clinicTabs').children]
 tabs.forEach((b,i)=>{
  b.onclick=()=>showPart(b.dataset.part)
  b.onkeydown=e=>{const n={ArrowRight:i+1,ArrowLeft:i-1}[e.key];if(n===undefined)return;e.preventDefault();const t=tabs[(n+tabs.length)%tabs.length];t.click();t.focus()}
 })
 for(const p of parts)p.wire()
 const last=kept('clinic-part')
 showPart(parts.some(p=>p.id===last)?last:parts[0].id)
 setClinic(kept('mode')==='clinic')
}
