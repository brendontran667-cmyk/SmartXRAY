// Labels in every region: enough of them, right for the region, apart from each other and at rest.
// node labels-test.cjs [region,region,…]   PICTURES=folder saves what was seen.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
// Region: a few names that must be there with only the bones on, one per layer that must be there with it,
// and the least number of names.
const expect=[
 ['Xương đòn,Khớp vai','Cơ ngực lớn · phần ức sườn',12],['Xương cánh tay','Cơ nhị đầu cánh tay · đầu ngắn',8],['Khớp khuỷu','Cơ cánh tay quay',6],['','',3],['','',10],
 ['Xương chậu,Khớp háng','Cơ may',10],['Xương đùi','Cơ may',5],['Xương bánh chè,Khớp gối','',6],['Xương chày,Xương mác','Cơ chày trước',5],['Khớp cổ chân','',6],['Cột sống thắt lưng','',12],
 ['Xương quay,Xương trụ,Xương thuyền,Khớp cổ tay','Cơ sấp vuông',12],['Xương gót|Xương sên','',6]
]
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
 const wanted=process.argv[2]?process.argv[2].split(',').map(Number):expect.map((_,i)=>i),failed=[]
 try{
  const p=await browser.newPage({viewport:{width:1000,height:700}})
  p.on('pageerror',e=>failed.push(e.message))
  p.on('console',m=>{if(m.type()==='error')failed.push(m.text().slice(0,300))})
  await p.addInitScript(()=>{
   localStorage.setItem('light-look','1')
   navigator.mediaDevices.getUserMedia=async()=>{
    const c=document.createElement('canvas');c.width=640;c.height=480
    const ctx=c.getContext('2d');let n=0
    setInterval(()=>{ctx.fillStyle=n++%2?'#345':'#346';ctx.fillRect(0,0,640,480)},100)
    return c.captureStream(12)
   }
   window.Worker=class{
    terminate(){}
    postMessage({kind,image}){
     if(kind){this.kind=kind;setTimeout(()=>this.onmessage({data:{ready:true}}));return}
     image.close()
     const pt=(x,y)=>({x,y,z:0,visibility:1}),pose=Array.from({length:33},()=>pt(.5,.1))
     for(const [k,x,y] of [[11,.63,.21],[13,.71,.34],[15,.77,.48],[19,.81,.54],[23,.57,.52],[25,.57,.72],[27,.56,.9],[29,.53,.91],[31,.64,.95]]){pose[k]=pt(x,y);pose[k+1]=pt(1-x,y)}
     // A flat right hand with real proportions, palm to the camera.
     const hand=[.5,.8,.43,.76,.36,.68,.31,.61,.27,.55,.44,.53,.43,.42,.425,.36,.42,.31,.5,.51,.5,.39,.5,.32,.5,.27,.555,.53,.565,.42,.57,.36,.575,.31,.61,.57,.63,.49,.64,.44,.65,.4]
      .reduce((l,v,i,all)=>i%2?l:[...l,pt(v,all[i+1])],[])
     setTimeout(()=>this.onmessage({data:{landmarks:[this.kind==='hand'?hand:pose]}}),40)
    }
   }
  })
  await p.goto(process.env.URL||'http://localhost:3100/')
  const read=()=>p.evaluate(()=>{
   const s=smartXrayLabels(),boxes=[...document.querySelectorAll('#notes span')].map(e=>{const b=e.getBoundingClientRect();return {name:e.firstChild.data,left:b.left,right:b.right,top:b.top,bottom:b.bottom}})
   return {...s,boxes}
  })
  for(const i of wanted){
   const [bones,muscle,least]=expect[i]
   await p.evaluate(i=>{document.querySelector(`#cards [data-i="${i}"]`).click();document.querySelector('#controls').hidden=true;const b=document.querySelector('#annotate');if(!b.checked)b.click()},i)
   for(const all of [false,true]){
    if(all)await p.evaluate(()=>document.querySelectorAll('.layer label input').forEach(e=>{if(!e.checked)e.click()}))
    // Starts the count of points that lie in front of the picture, then waits until the names have settled.
    await p.evaluate(()=>smartXrayLabels())
    await p.waitForFunction(()=>document.querySelector('#notes span'),null,{timeout:40000}).catch(()=>{})
    let s,was='',calm=0
    for(let k=0;k<30&&calm<4;k++){
     await p.waitForTimeout(500);const n=await read(),now=JSON.stringify(n.boxes.map(b=>[b.name,Math.round(b.left),Math.round(b.top)]))
     calm=now===was&&n.boxes.length?calm+1:0;was=now;s=s?{...n,wrong:Object.keys(n.wrong||{}).length?n.wrong:s.wrong}:n
    }
    if(process.env.PICTURES)await p.screenshot({path:`${process.env.PICTURES}/labels_${i}_${all?'all':'bones'}.png`})
    const say=t=>failed.push(`${i} ${all?'all':'bones'}: ${t}`),names=s.shown.map(l=>l.name)
    console.log(i,all?'all':'bones',names.length,'of',s.sight.length,all?names.join(', '):'')
    if(calm<4)say('names keep moving')
    if(names.length<least)say(`only ${names.length} names`)
    for(const n of (all?'':bones).split(',').filter(Boolean))if(!n.split('|').some(m=>s.sight.some(e=>e[0]===m)||names.includes(m)))say(n+' is missing')
    if(all&&muscle&&!s.sight.some(e=>e[0]===muscle))say(muscle+' is missing')
    if(new Set(names).size!==names.length)say('a name is there twice')
    // The carpal bones are one rigid piece: the trapezium belongs to the thumb, not to the little finger.
    if((i===4||i===11)&&!all){
     const at=n=>s.shown.find(l=>l.name===n)?.ax,thumb=at('Xương đốt bàn tay I'),little=at('Xương đốt bàn tay V'),wrist=at('Xương thang')
     if(!(Math.abs(wrist-thumb)<Math.abs(wrist-little)))say('the wrist is turned the wrong way round')
    }
    for(const [k,a] of s.boxes.entries()){
     if(a.left<0||a.right>1000||a.top<60||a.bottom>700)say(a.name+' is off the screen')
     for(const b of s.boxes.slice(k+1))if(a.left<b.right&&b.left<a.right&&a.top<b.bottom-2&&b.top<a.bottom-2)say(a.name+' covers '+b.name)
    }
    // Of the upper arm the forearm view shows only the elbow end, so most of its points have no picture.
    // The same goes for the lower leg in the thigh view and the forearm in the upper arm view.
    for(const [key,[off,total]] of Object.entries(s.wrong||{}))if(total>300&&!(i===3&&key==='arm')&&!(i===6&&key==='leg')&&!(i===1&&key==='fore')&&off/total>.5)say(`${key}: ${off} of ${total} points lie in front of the picture`)
   }
   await p.evaluate(()=>document.querySelector('#home').click())
   await p.waitForFunction(()=>!history.state?.exam&&!document.querySelector('#notes span'))
  }
  assert.deepEqual(failed,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
