// Clinical scenarios on the page: the list, search, a running scenario, questions and the unknown case. No model is needed.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const {cases}=await import('./cases.js')
 const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{
  for(const viewport of [{width:1280,height:760},{width:390,height:760},{width:320,height:568}]){
   const p=await browser.newPage({viewport}),errors=[]
   p.setDefaultTimeout(8000)
   p.on('pageerror',e=>errors.push(e.message))
   await p.addInitScript(()=>{navigator.mediaDevices.getUserMedia=()=>new Promise(()=>{})})
   await p.goto(process.env.URL||'http://localhost:3100/')
   await p.click('#cards [data-i="3"]')
   const tool=()=>p.click('[data-tool=cases]'),title=()=>p.textContent('#cardTitle'),where=()=>p.textContent('#where strong')
   const picture=n=>process.env.PICTURES&&p.screenshot({path:`${process.env.PICTURES}/${n}_${viewport.width}.png`})
   await tool()
   const total=await p.locator('[data-case]').count()
   assert(total>=70,'Only '+total+' scenarios')
   const wide=()=>p.evaluate(()=>['#controls','#card'].filter(s=>{const e=document.querySelector(s);return e.scrollWidth>e.clientWidth}))
   await picture('list')
   const visible=()=>p.locator('[data-case]:visible').evaluateAll(l=>l.map(b=>b.dataset.case).sort())
   const related=i=>cases.filter(c=>c.region===i||c.at===i).map(c=>c.id).sort()
   assert.deepEqual(await visible(),related(3))
   assert.deepEqual(await wide(),[])
   // Vietnamese is found with and without its accents.
   for(const [text,id] of [['ban tay ru','liet-quay'],['gãy','galeazzi'],['xương thuyền',null],['mác chung',null]]){
    await p.fill('#caseFind',text)
    const shown=await p.locator('[data-case]:visible').evaluateAll(l=>l.map(b=>b.dataset.case))
    if(id)assert(shown.includes(id)&&shown.length<30,text+' finds '+shown)
    else assert(!shown.length,text+' finds '+shown);if(!id)assert(await p.isVisible('#caseNone'))
   }
   await p.fill('#caseFind','tối thứ bảy')
   await p.click('[data-case=liet-quay]')
   assert.equal(await title(),'Liệt thần kinh quay ở rãnh xoắn')
   assert(!await p.isVisible('#controls'),'The list makes room for the model')
   assert.equal(await where(),'Cẳng tay')
   assert.deepEqual(await wide(),[]);await picture('card')
   await p.click('text=Chỗ tổn thương: Cánh tay')
   assert.equal(await where(),'Cánh tay');assert.equal(await title(),'Liệt thần kinh quay ở rãnh xoắn')
   await p.click('#card .pick button:text-is("Phải")')
   assert.equal(await p.getAttribute('#card .pick button:text-is("Phải")','aria-pressed'),'true')
   await p.locator('.answers button',{hasText:'Hố nách'}).click()
   assert.equal(await p.locator('.answers .wrong').textContent(),'Hố nách')
   assert.equal(await p.locator('.answers .right').textContent(),'Rãnh xoắn xương cánh tay')
   await p.locator('.answers').scrollIntoViewIfNeeded();await picture('answer')
   await p.click('#closeCard')
   assert(!await p.isVisible('#card'))
   await tool();await p.click('#mystery')
   assert.equal(await title(),'Ca bí ẩn')
   assert.equal(await p.locator('.answers button').count(),4)
   assert.equal(await p.locator('.answers button').evaluateAll(l=>new Set(l.map(b=>b.textContent)).size),4)
   await picture('mystery')
   await p.locator('.answers button').first().click()
   assert(/Bạn đoán đúng|Chưa đúng/.test(await p.textContent('#cardBody')))
   assert.notEqual(await title(),'Ca bí ẩn')
   // Every scenario can be opened and fits.
   for(const id of await p.locator('[data-case]').evaluateAll(l=>l.map(b=>b.dataset.case))){
    await p.evaluate(id=>document.querySelector(`[data-case="${id}"]`).click(),id)
    assert.deepEqual(await wide(),[],id)
   }
   await p.click('#home');assert(!await p.isVisible('#card'))
   // Every region lists its own scenarios only, opens them without leaving, and asks only about them.
   for(let i=0;i<13;i++){
    await p.click(`#cards [data-i="${i}"]`)
    const name=await where()
    await tool();assert.deepEqual(await visible(),related(i),name)
    for(const id of related(i)){
     await p.evaluate(id=>document.querySelector(`[data-case="${id}"]`).click(),id)
     assert.equal(await where(),name,id)
    }
    const titles=cases.filter(c=>c.region===i||c.at===i).map(c=>c.title)
    for(let k=0;k<4;k++){
     await p.evaluate(()=>document.querySelector('#mystery').click())
     const asked=await p.locator('.answers button').allTextContents()
     assert.equal(asked.length,Math.min(4,titles.length));assert(asked.every(t=>titles.includes(t)),name+': '+asked)
     assert.equal(await where(),name)
    }
    await p.click('#home')
   }
   assert.deepEqual(errors,[])
   await p.close()
  }
  console.log('OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
