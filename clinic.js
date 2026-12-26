// The first screen: the 13 regions, which always come first, and two pages of their own, Học tập and Phòng khám.
// The clinic is what a doctor uses with a patient. body.clinic is on from its page into the camera; trauma.css then
// hides everything that is only for studying. body.study only shows the page for studying: the camera is as ever.
// A part: {id, name, icon, home, wire(), panel?, tool?, closed?(), opened?(region)}
//  home    its content on the first screen, as wide as the page
//  panel   its tool in the camera view, with the name `tool`. Without a panel there is no button
//  closed  called when the camera has been closed, by whatever way; opened: when a region opens
import {explainPart} from './explain.js'
import {range} from './range.js'
import {exercisePart} from './exercise.js'
import {studyHome,wireStudy} from './study.js'
import {settings,goHome} from './trauma.js'
const list=()=>[explainPart,range,exercisePart]
let parts=[]
const $=s=>document.querySelector(s)
const icon=d=>`<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" aria-hidden="true"><path d="${d}"/></svg>`
// Made when the page is, not while the modules load, as the parts import this file too.
export const clinicHome=()=>(parts=list(),`<nav id="mode" aria-label="Trang"><button data-mode="main" class="back" aria-label="Về trang chính">${icon('M20 12H4m7-7-7 7 7 7')}Trang chính</button><button data-mode="study">${icon('M2 9l10-5 10 5-10 5zM6 11v5q6 4 12 0v-5')}Học tập</button><button data-mode="clinic">${icon('M4 20V9l8-6 8 6v11zM12 10v6M9 13h6')}Phòng khám</button></nav>
 <section id="study" aria-label="Học tập">${studyHome}</section>
 <div id="clinic"><div id="clinicTabs" role="tablist" aria-label="Phòng khám"${parts.length<2?' hidden':''}>${parts.map(p=>`<button role="tab" id="clinic-tab-${p.id}" data-part="${p.id}" aria-controls="clinic-${p.id}">${icon(p.icon)}${p.name}</button>`).join('')}</div>
 ${parts.map(p=>`<section role="tabpanel" id="clinic-${p.id}" aria-labelledby="clinic-tab-${p.id}">${p.home}</section>`).join('')}</div>`)
export const clinicTools=()=>list().filter(p=>p.panel).map(p=>[p.id,p.tool||p.name,p.icon,p.panel,true])
const keep=(key,value)=>{try{localStorage.setItem(key,value)}catch{}}
const kept=key=>{try{return localStorage.getItem(key)}catch{return null}}
export const inClinic=()=>document.body.classList.contains('clinic')
// 'main', 'study' or 'clinic'. Not kept: opening the page always starts with the regions.
export function setView(view){
 for(const v of ['study','clinic'])document.body.classList.toggle(v,v===view)
 for(const b of document.querySelectorAll('#mode button'))if(b.dataset.mode===view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')
}
export const setClinic=on=>setView(on?'clinic':'main')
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
 for(const b of document.querySelectorAll('#mode button'))b.onclick=()=>{setView(b.dataset.mode);scrollTo(0,0)}
 const tabs=[...$('#clinicTabs').children]
 tabs.forEach((b,i)=>{
  b.onclick=()=>showPart(b.dataset.part)
  b.onkeydown=e=>{const n={ArrowRight:i+1,ArrowLeft:i-1}[e.key];if(n===undefined)return;e.preventDefault();const t=tabs[(n+tabs.length)%tabs.length];t.click();t.focus()}
 })
 for(const p of parts)p.wire()
 const last=kept('clinic-part')
 showPart(parts.some(p=>p.id===last)?last:parts[0].id)
 wireStudy()
 setView('main')
}
