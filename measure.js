// Open the page with ?measure to see how the tracking runs on this device and to save a
// report. The report holds times and joint positions of the last minute, never pictures.
const middle=(list,share=.5)=>{const a=[...list].sort((p,q)=>p-q);return a.length?a[Math.min(a.length-1,Math.floor(a.length*share))]:0}
const round=(v,n=4)=>+v.toFixed(n)
export function measuring(){
 if(!new URLSearchParams(location.search).has('measure'))return null
 let pictures=[],detections=[],facts={}
 const box=document.createElement('div'),text=document.createElement('pre'),save=document.createElement('button')
 box.style.cssText='position:fixed;left:12px;bottom:12px;z-index:60;padding:10px 12px;border-radius:12px;background:rgba(10,18,28,.86);color:#dff3ff;font:12px/1.5 ui-monospace,Menlo,monospace'
 text.style.cssText='margin:0 0 8px;font:inherit;white-space:pre'
 save.textContent='Tải báo cáo đo';save.style.cssText='font:600 12px system-ui;color:#04222c;background:#7fe3f2;border:0;border-radius:8px;padding:8px 12px;cursor:pointer'
 // Folding only hides the numbers. Measuring goes on, so a report saved later is complete.
 const fold=document.createElement('button'),head=document.createElement('div')
 fold.style.cssText='display:flex;align-items:center;gap:6px;margin-left:auto;padding:8px 10px;font:600 12px system-ui;color:#a9ebff;background:transparent;border:1px solid #bdefff45;border-radius:8px;cursor:pointer'
 head.style.cssText='display:flex;gap:8px;align-items:center'
 head.append(save,fold);box.append(text,head);document.body.append(box)
 let folded=false
 try{folded=localStorage.getItem('measure-folded')==='1'}catch{}
 function show(){
  text.hidden=save.hidden=folded
  box.style.padding=folded?'0':'10px 12px'
  fold.textContent=folded?'Mở bảng đo ▴':'Thu gọn ▾'
  fold.setAttribute('aria-expanded',!folded)
 }
 fold.onclick=()=>{folded=!folded;show();try{localStorage.setItem('measure-folded',folded?'1':'0')}catch{}}
 show()
 const recent=list=>{const end=list.at(-1)?.at||0;return list.filter(v=>end-v.at<5000)}
 function summary(){
  const p=recent(pictures),d=recent(detections),span=p.length>1?p.at(-1).at-p[0].at:0
  const gaps=p.slice(1).map((v,i)=>v.at-p[i].at),seen=p.length>1?p.at(-1).count-p[0].count:0
  return {
   picturesPerSecond:span?round(1000*(p.length-1)/span,1):0,cameraPerSecond:span&&seen?round(1000*seen/span,1):null,
   pictureGapMs:[.5,.95].map(s=>Math.round(middle(gaps,s))),drawMs:round(middle(p.map(v=>v.draw)),1),
   detectionMs:[.5,.95].map(s=>Math.round(middle(d.map(v=>v.took),s))),detectionsPerSecond:d.length>1?round(1000*(d.length-1)/(d.at(-1).at-d[0].at),1):0,
   missedPercent:d.length?Math.round(100*d.filter(v=>!v.points).length/d.length):0,delayFrames:p.at(-1)?.behind??0,...facts
  }
 }
 const timer=setInterval(()=>{
  const s=summary()
  text.textContent=`Hình hiển thị   ${s.picturesPerSecond}/giây (camera ${s.cameraPerSecond??'?'}/giây)
Khoảng cách     ${s.pictureGapMs.join(' / ')} ms
Vẽ mỗi hình     ${s.drawMs} ms · độ nét ${s.density??'?'}${s.rich?' · đồ họa đầy đủ'+(s.ease?', bớt bóng đổ':''):' · đồ họa nhẹ'}
AI mỗi lần      ${s.detectionMs.join(' / ')} ms · ${s.detectionsPerSecond}/giây · ${s.engine??''}
AI mất dấu      ${s.missedPercent}%
Hình trễ        ${s.delayFrames} khung`
 },500)
 save.onclick=()=>{
  const report={version:1,when:new Date().toISOString(),browser:navigator.userAgent,cores:navigator.hardwareConcurrency,summary:summary(),pictures,detections}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(report)],{type:'application/json'}))
  a.download='smartxray-do-hieu-nang.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
 const pack=points=>points?points.map(p=>p?[round(p.x),round(p.y),round(p.z),round(p.visibility??1,2)]:null):null
 const keep=list=>{while(list.length&&list.at(-1).at-list[0].at>60000)list.shift()}
 return {
  facts(v){Object.assign(facts,v)},
  detection(at,took,points){detections.push({at:round(at,1),took:round(took,1),points:pack(points)});keep(detections)},
  picture(at,shown,count,behind,draw,points){pictures.push({at:round(at,1),shown:round(shown,1),count,behind,draw:round(draw,1),points:pack(points)});keep(pictures)},
  close(){clearInterval(timer);box.remove()}
 }
}
