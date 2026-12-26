// Finding a scenario by its name, by what a patient says, by a short name or by region. Used by the clinic, in the
// camera view too, and by the page for studying.
import {cases} from './cases.js'
import {patient,common,short} from './patient.js'
import {words,el} from './cases-panel.js'
import {cards,regionName} from './trauma.js'
import {fold} from './lookup.js'
const byId=new Map(cases.map(c=>[c.id,c]))
// A function declaration, as others need it while the modules still load.
export function finderFrame(hint,extra,note){return `<div class="finder"><input type="search" aria-label="${hint.split(',')[0]}" placeholder="${hint}" autocomplete="off">
 <div class="chips" role="group" aria-label="Vùng cơ thể"></div>${extra}<h2></h2><div class="found"></div><p class="none" hidden>Không tìm thấy. Thử một từ khác, hoặc chọn vùng cơ thể.</p><p class="note">${note}</p></div>`}
let index=null
// Words that start with what was typed count more than those that merely contain it, the names more than the rest.
function search(text){
 index??=cases.map(c=>{const name=fold([c.title,c.aka,patient[c.id][0],short[c.id],c.id].join(' '));return {c,name,all:name+' '+words(c)+' '+fold([regionName(c.region),patient[c.id][1]].join(' '))}})
 const wanted=fold(text).split(/\s+/).filter(Boolean),phrase=wanted.join(' ')
 return index.map(e=>{
  if(!wanted.every(w=>e.all.includes(w)))return null
  return {c:e.c,score:(e.name.includes(phrase)?8:0)+wanted.reduce((n,w)=>n+((' '+e.name).includes(' '+w)?3:e.name.includes(w)?1:0),0)}
 }).filter(Boolean).sort((a,b)=>b.score-a.score).map(e=>e.c)
}
function row(c,options){
 const box=el('div','','condition'),name=el('button','','name'),pick=el('div','','sides'),ways=options.pick(c),second=options.second(c)
 name.append(el('b',c.title));if(second)name.append(el('span',second))
 for(const [label,more,go] of ways){const b=el('button',label);b.setAttribute('aria-label',c.title+(more?', '+more:''));b.onclick=go;pick.append(b)}
 // Between two sides one must be chosen, so a tap on the name points to them.
 name.onclick=()=>{if(ways.length<2)return ways[0][2]();box.classList.remove('choose');void box.offsetWidth;box.classList.add('choose')}
 box.dataset.condition=c.id
 box.append(name,pick)
 return box
}
const rank=c=>(common.indexOf(c.id)+1)||99
const inRegion=i=>cases.filter(c=>c.region===i||c.at===i).sort((a,b)=>rank(a)-rank(b))
// options: pick(c) [[label, rest of its name, what it does]], second(c) the line below the title, recent() ids, changed(region)
export function finder(root,options){
 const input=root.querySelector('input'),chips=root.querySelector('.chips'),me={region:-1}
 for(const i of cards){
  const b=el('button',regionName(i));b.dataset.region=i
  b.onclick=()=>{input.value='';me.region=me.region===i?-1:i;me.list()}
  chips.append(b)
 }
 me.list=()=>{
  const text=input.value.trim(),last=options.recent?.()||[]
  // Typing looks everywhere; a doctor who types a name should not have to know what is chosen above.
  if(text)me.region=-1
  const found=text?search(text):me.region>=0?inRegion(me.region):[...last,...common.filter(id=>!last.includes(id))].slice(0,8).map(id=>byId.get(id))
  for(const b of chips.children){const on=+b.dataset.region===me.region;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',on)}
  root.querySelector('h2').textContent=text?`${found.length} bệnh khớp`:me.region>=0?`${regionName(me.region)}: ${found.length} bệnh`:last.length?'Gần đây và hay gặp':'Hay gặp'
  root.querySelector('.found').replaceChildren(...found.map(c=>row(c,options)))
  root.querySelector('.none').hidden=found.length>0
  options.changed?.(me.region)
 }
 input.oninput=e=>{e.stopPropagation();me.list()}
 me.clear=()=>{input.value='';me.list()}
 me.list()
 return me
}
