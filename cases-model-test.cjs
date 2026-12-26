// Every scenario on the model, with a made-up person: the ring sits on the model where the injury is seen,
// and the injured structures are drawn. Regions run side by side, as each needs its own page.
// node cases-model-test.cjs [region,region,…]   PICTURES=folder saves what was seen.
const {chromium}=require('playwright-core'),fs=require('node:fs')
const body=fs.readFileSync(__dirname+'/labels-test.cjs','utf8').match(/addInitScript\((\(\)=>\{[\s\S]*?\n  \})\)/)[1]
;(async()=>{
 const {cases}=await import('./cases.js'),failed=[],times=[]
 const wanted=process.argv[2]?.split(',').map(Number)
 const jobs=[...new Set(cases.map(c=>c.at??c.region))].filter(i=>!wanted||wanted.includes(i))
 const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
 async function region(i){
  const p=await browser.newPage({viewport:{width:900,height:640}})
  p.on('pageerror',e=>failed.push(i+': '+e.message))
  p.on('console',m=>{if(m.type()==='error')failed.push(i+': '+m.text().slice(0,300))})
  await p.addInitScript(`(${body})()`)
  await p.goto(process.env.URL||'http://localhost:3100/')
  await p.evaluate(i=>document.querySelector(`#cards [data-i="${i}"]`).click(),i)
  await p.waitForFunction(()=>document.querySelector('#where').dataset.phase==='tracking',null,{timeout:90000})
  for(const c of cases.filter(c=>(c.at??c.region)===i)){
   await p.evaluate(({id,at})=>{
    document.querySelector(`[data-case="${id}"]`).click()
    if(at!==undefined)[...document.querySelectorAll('#card .pick button')].find(b=>b.textContent.startsWith('Chỗ tổn thương')).click()
   },c)
   const ok=await p.waitForFunction(()=>document.querySelector('.wound:not([hidden])'),null,{timeout:12000}).then(()=>true,()=>false)
   if(!ok)failed.push(c.id+': no ring in region '+i)
   if(process.env.PICTURES){await p.waitForTimeout(700);await p.screenshot({path:`${process.env.PICTURES}/${c.id}.png`})}
   times.push(c.id)
  }
  if(i===jobs[0]){
   // A tap on the model shows the card of that structure; closing it brings the scenario back, closing that the layers.
   const name=()=>p.evaluate(()=>document.querySelector('#card').hidden?'':document.querySelector('#cardTitle').textContent)
   const mine=await name(),spot=await p.evaluate(()=>{
    const w=[...document.querySelectorAll('.wound:not([hidden])')].map(w=>w.style.transform.match(/[\d.]+/g).map(Number)),c=document.querySelector('#card').getBoundingClientRect()
    return w.find(([x,y])=>x<c.left||x>c.right||y>c.bottom)
   })
   await p.mouse.click(...spot)
   await p.waitForTimeout(1500)
   const tapped=await name()
   if(!tapped||tapped===mine)failed.push(i+': a tap on the injury shows no card of the structure')
   if(await p.evaluate(()=>document.querySelector('.wound')))failed.push(i+': the ring stays behind the other card')
   await p.click('#closeCard');await p.waitForTimeout(500)
   if(await name()!==mine)failed.push(i+': the scenario does not return')
   await p.click('#closeCard');await p.waitForTimeout(500)
   if(await name()||await p.evaluate(()=>document.querySelector('.wound')))failed.push(i+': the scenario does not close')
  }
  await p.close()
 }
 try{
  const queue=jobs.slice()
  await Promise.all([1,2,3].map(async()=>{while(queue.length){const i=queue.shift();await region(i).catch(e=>failed.push(i+': '+e.message.slice(0,200)))}}))
 }finally{await browser.close()}
 console.log(times.length+' scenarios, '+failed.length+' problems');for(const f of failed)console.log('FAIL',f)
 if(failed.length)process.exit(1)
})()
