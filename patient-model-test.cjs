// Explaining on the model, with a made-up person: for each side the ring lies on that side of the patient,
// also with the camera turned, and it goes away for the healthy picture. Regions run side by side.
// node patient-model-test.cjs [region,region,…]   PICTURES=folder saves what was seen.
const {chromium}=require('playwright-core'),fs=require('node:fs')
const body=fs.readFileSync(__dirname+'/labels-test.cjs','utf8').match(/addInitScript\((\(\)=>\{[\s\S]*?\n  \})\)/)[1]
;(async()=>{
 const {cases}=await import('./cases.js'),{middle}=await import('./patient.js'),failed=[]
 let seen=0
 const wanted=process.argv[2]?.split(',').map(Number)
 const jobs=[...new Set(cases.map(c=>c.at??c.region))].filter(i=>!wanted||wanted.includes(i))
 const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
 async function region(i){
  const p=await browser.newPage({viewport:{width:1000,height:640}})
  p.on('pageerror',e=>failed.push(i+': '+e.message))
  p.on('console',m=>{if(m.type()==='error')failed.push(i+': '+m.text().slice(0,300))})
  await p.addInitScript(`(${body})()`)
  await p.goto(process.env.URL||'http://localhost:3100/')
  // Ligaments and muscles first: they are not on by themselves and must come with the first scenario.
  const list=cases.filter(c=>(c.at??c.region)===i).sort((a,b)=>(b.group==='band')-(a.group==='band'))
  const rings=()=>p.evaluate(()=>[...document.querySelectorAll('.wound:not([hidden])')].map(w=>+w.style.transform.match(/[\d.]+/)[0]))
  const look=async(c,side,rear)=>{
   const what=`${c.id} ${side||'middle'}${rear?' rear':''}`
   // The made-up person shows the right hand only: for the left one there is a word instead of a ring.
   if(side==='l'&&[4,11].includes(i)){
    if(!await p.waitForFunction(()=>/(bàn|cổ) tay bên trái/.test(document.querySelector('#readout').textContent)&&!document.querySelector('.wound:not([hidden])'),null,{timeout:40000}).then(()=>true,()=>false))failed.push(what+': no word about the other hand')
    if(process.env.PICTURES)await p.screenshot({path:`${process.env.PICTURES}/other-${c.id}.png`})
    seen++;return
   }
   if(!await p.waitForFunction(()=>document.querySelector('.wound:not([hidden])'),null,{timeout:40000}).then(()=>true,()=>false)){failed.push(what+': no ring in region '+i);return}
   const xs=await rings()
   if(xs.length!==1)failed.push(what+': '+xs.length+' rings')
   // The front camera is a mirror: the left of the patient is on the left of the screen. Hands are not in pairs here,
   // and at the spine the place lies in or next to the middle.
   const off=(xs[0]-500)*(side==='l'?1:-1)*(rear?-1:1)
   if(side&&![4,10,11].includes(i)&&off>0)failed.push(`${what}: the ring is on the other side (${xs[0]})`)
   seen++
  }
  const pick=(id,side)=>p.evaluate(({id,side})=>{
   const i=document.querySelector('#clinic-explain input');i.value=id;i.dispatchEvent(new Event('input'))
   const b=[...document.querySelectorAll(`#clinic-explain [data-condition="${id}"] .sides button`)];b.at(side==='l'?0:-1).click()
  },{id,side})
  for(const c of list){
   const sides=middle.includes(c.id)?['']:['l','r']
   for(const side of sides){
    await pick(c.id,side);await look(c,side)
    if(process.env.PICTURES&&side!=='l'){await p.waitForTimeout(500);await p.screenshot({path:`${process.env.PICTURES}/p-${c.id}.png`})}
   }
  }
  const c=list[0]
  await p.evaluate(()=>[...document.querySelectorAll('.compare button')].find(b=>b.textContent==='Bình thường').click());await p.waitForTimeout(400)
  if((await rings()).length)failed.push(i+': a ring in the healthy picture')
  if(process.env.PICTURES)await p.screenshot({path:`${process.env.PICTURES}/healthy-${i}.png`})
  // A touch on the picture leaves the card alone.
  const name=()=>p.textContent('#cardTitle'),mine=await name()
  await p.mouse.click(500,320);await p.waitForTimeout(400)
  if(await name()!==mine||!await p.isVisible('#card'))failed.push(i+': a touch takes the card away')
  await p.click('#reverse')
  await p.waitForFunction(()=>document.body.classList.contains('rear')&&document.querySelector('#where').dataset.phase==='tracking',null,{timeout:30000})
  await pick(c.id,'r');await look(c,middle.includes(c.id)?'':'r',true)
  await p.close()
 }
 try{
  const queue=jobs.slice()
  await Promise.all([1,2,3].map(async()=>{while(queue.length){const i=queue.shift();await region(i).catch(e=>failed.push(i+': '+e.message.slice(0,200)))}}))
 }finally{await browser.close()}
 console.log(seen+' pictures, '+failed.length+' problems');for(const f of failed)console.log('FAIL',f)
 if(failed.length)process.exit(1)
})()
