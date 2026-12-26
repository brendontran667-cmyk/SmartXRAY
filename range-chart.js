// The course of one movement over the visits: one line per side, the normal value and the healthy side as
// dashed lines. Points measured with help are hollow and stand alone. Every value is in the table of visits too.
import {series,affected,other,sideName,showDay,daysBetween,spell} from './range-math.js'
export const colors={r:'#338ced',l:'#e76624'}
const NS='http://www.w3.org/2000/svg'
const el=(tag,props={},...kids)=>{const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(props))e.setAttribute(k,v);e.append(...kids);return e}
export function chart(p,m){
 const sick=affected(p),lines=sick.map(s=>({s,own:series(p,m.id,s),help:series(p,m.id,s,true)})).filter(l=>l.own.length||l.help.length)
 const all=lines.flatMap(l=>[...l.own,...l.help]),dates=[...new Set(all.map(r=>r.date))].sort()
 const box=document.createElement('div');box.className='chart'
 if(dates.length<2)return null
 const healthy=p.side==='both'?null:series(p,m.id,other(p.side)).at(-1)
 // Drawn at about the size it is shown, so that the letters stay readable on a phone.
 const W=matchMedia('(max-width:660px)').matches?350:560,H=210,left=38,right=112,top=12,low=24
 const most=Math.max(...all.map(r=>r.deg),healthy?.deg||0,m.less?30:m.normal),step=most>100?30:most>50?20:10,high=Math.min(180,Math.ceil((most+4)/step)*step)
 const span=Math.max(1,daysBetween(dates[0],dates.at(-1))),x=d=>left+8+(W-left-right-16)*daysBetween(dates[0],d)/span,y=v=>top+(H-top-low)*(1-v/high)
 const svg=el('svg',{viewBox:`0 0 ${W} ${H}`,role:'img','aria-label':`${m.name}: ${lines.map(l=>'bên '+sideName[l.s]+' '+[...l.own,...l.help].map(r=>showDay(r.date)+' '+r.deg+'°').join(', ')).join('; ')}`})
 for(let v=0;v<=high;v+=step)svg.append(el('line',{x1:left,x2:W-right,y1:y(v),y2:y(v),class:'grid'}),el('text',{x:left-8,y:y(v)+4,'text-anchor':'end'},v+'°'))
 // Labels at the right end keep apart from each other.
 const ends=[]
 const refer=(v,name)=>{svg.append(el('line',{x1:left,x2:W-right,y1:y(v),y2:y(v),class:'refer'}));ends.push({v,name})}
 refer(m.normal,'Bình thường')
 if(healthy)refer(healthy.deg,'Bên '+sideName[healthy.s])
 const text=(d,anchor)=>el('text',{x:x(d),y:H-5,'text-anchor':anchor},showDay(d).slice(0,5))
 svg.append(text(dates[0],'start'),text(dates.at(-1),'end'))
 const rule=el('line',{y1:top,y2:H-low,class:'rule',visibility:'hidden'});svg.append(rule)
 for(const {s,own,help} of lines){
  svg.append(el('path',{d:own.map((r,i)=>(i?'L':'M')+x(r.date)+' '+y(r.deg)).join(''),class:'line',stroke:colors[s]}))
  for(const r of own)svg.append(el('circle',{cx:x(r.date),cy:y(r.deg),r:4.5,fill:colors[s],class:'dot'}))
  for(const r of help)svg.append(el('circle',{cx:x(r.date),cy:y(r.deg),r:4.5,stroke:colors[s],class:'dot help'}))
  const last=own.at(-1);if(last)ends.push({v:last.deg,name:last.deg+'°'+(sick.length>1?' '+sideName[s]:''),bold:true})
 }
 ends.sort((a,b)=>b.v-a.v)
 let at=-Infinity
 const spots=ends.map(e=>at=Math.max(at+15,y(e.v)+4))
 ends.forEach((e,i)=>svg.append(el('text',{x:W-right+8,y:Math.min(spots[i],H-low+6-15*(ends.length-1-i)),class:e.bold?'now':''},e.name+(e.bold?'':' '+e.v+'°'))))
 const tip=document.createElement('p');tip.className='tip';tip.hidden=true
 // The nearest visit answers, so nobody has to hit a dot.
 const show=e=>{
  const b=svg.getBoundingClientRect(),px=(e.clientX-b.left)*W/b.width,d=dates.reduce((a,c)=>Math.abs(x(c)-px)<Math.abs(x(a)-px)?c:a)
  rule.setAttribute('x1',x(d));rule.setAttribute('x2',x(d));rule.setAttribute('visibility','visible')
  tip.replaceChildren(...lines.flatMap(l=>[...l.own,...l.help].filter(r=>r.date===d).map(r=>{
   const row=document.createElement('span'),key=document.createElement('i'),b=document.createElement('b')
   key.style.background=colors[l.s];b.textContent=r.deg+'°';row.append(key,b,` bên ${sideName[l.s]}${r.help?', có trợ giúp':''}`);return row})),
   Object.assign(document.createElement('small'),{textContent:showDay(d)+(p.since&&p.since<=d?`, sau ${spell(daysBetween(p.since,d))}`:'')}))
  tip.hidden=false
  tip.style.left=Math.min(80,Math.max(20,100*x(d)/W))+'%'
 }
 const hide=()=>{tip.hidden=true;rule.setAttribute('visibility','hidden')}
 svg.addEventListener('pointermove',show);svg.addEventListener('pointerdown',show);svg.addEventListener('pointerleave',hide)
 box.append(svg,tip)
 return box
}
