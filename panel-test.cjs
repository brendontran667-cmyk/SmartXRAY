// Checks the tabs of the control panel at computer and phone size. No camera or model is needed.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{
  for(const viewport of [{width:1280,height:760},{width:390,height:760},{width:320,height:568}]){
   const p=await browser.newPage({viewport}),errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   await p.addInitScript(()=>{navigator.mediaDevices.getUserMedia=()=>new Promise(()=>{})})
   await p.goto(process.env.URL||'http://localhost:3100/')
   await p.click('#cards [data-i="0"]')
   if(!await p.isVisible('#controls'))await p.click('#adjustments')
   const tab=name=>p.locator('#tabs button',{hasText:name}),row=i=>p.locator(`[data-layer="${i}"]`)
   const seen=[]
   for(const b of await p.locator('#tabs button').all()){
    await b.click()
    assert.equal(await p.locator('.page:visible').count(),1)
    seen.push(...await p.locator('.layer:visible').evaluateAll(l=>l.map(e=>+e.dataset.layer)))
    const [wide,cut]=await p.evaluate(()=>{const c=document.querySelector('#controls');return [c.scrollWidth-c.clientWidth,[...document.querySelectorAll('#tabs button')].some(b=>b.scrollWidth>b.clientWidth+1)]})
    assert(wide<=0&&!cut,'The tabs do not fit at '+viewport.width)
   }
   assert.deepEqual(seen.sort(),[0,1,2,3,4,5,6,7,8],'Each layer is in exactly one tab')
   const active=()=>p.locator('#tabs .active').allTextContents()
   assert.deepEqual(await active(),['Xương'])
   await tab('Cơ').first().click()
   await row(1).locator('[type=checkbox]').click()
   assert(await row(7).locator('[type=checkbox]').isChecked(),'Muscles bring their tendons')
   assert.deepEqual(await active(),['Xương','Cơ'])
   await tab('Mạch máu').click()
   await row(2).locator('button').click()
   assert.deepEqual(await active(),['Mạch máu'])
   await row(2).locator('button').click()
   assert.deepEqual(await active(),['Xương','Cơ'])
   await p.keyboard.press('Escape')
   await p.click('#cards [data-i="1"]')
   assert.equal(await p.locator('#tabs [aria-selected=true]').textContent(),'Xương')
   assert.deepEqual(errors,[])
   await p.close()
  }
  console.log('OK')
 }finally{await browser.close()}
})()
