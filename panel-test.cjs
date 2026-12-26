// Checks the toolbar, its panel, the card and the live line at computer and phone size. No camera or model is needed.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const places=require('esbuild').buildSync({entryPoints:[__dirname+'/toolbar.js'],bundle:true,write:false,format:'iife',globalName:'places'}).outputFiles[0].text
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{
  for(const viewport of [{width:1280,height:760},{width:390,height:760},{width:320,height:568},{width:750,height:340}]){
   const p=await browser.newPage({viewport}),errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   await p.addInitScript(()=>{navigator.mediaDevices.getUserMedia=()=>new Promise(()=>{})})
   await p.goto(process.env.URL||'http://localhost:3100/')
   await p.click('#cards [data-i="0"]')
   assert(!await p.isVisible('#controls'),'Nothing is open at the start')
   const tool=id=>p.click(`[data-tool=${id}]`)
   const ids=await p.locator('#dock button:not(.forClinic)').evaluateAll(l=>l.map(b=>b.dataset.tool))
   // Nothing on the screen may cover anything else or leave the screen.
   const apart=async what=>{
    const wrong=await p.evaluate(()=>{
     const list=['#where','#actions','#dock','#controls','#card','#readout','#strip'].map(s=>[s,document.querySelector(s).getBoundingClientRect()]).filter(([,r])=>r.width),bad=[]
     for(const [s,r] of list)if(r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight)bad.push(s+' leaves the screen')
     list.forEach(([s,a],i)=>{for(const [t,b] of list.slice(i+1))if(a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom)bad.push(s+' covers '+t)})
     return bad
    })
    assert.deepEqual(wrong,[],what+' at '+viewport.width)
   }
   for(const id of ids){
    await tool(id)
    assert.equal(await p.locator('.tool:visible').getAttribute('id'),'tool-'+id)
    await apart(id)
   }
   await p.keyboard.press('Escape')
   assert(!await p.isVisible('#controls')&&await p.isVisible('#dock'),'Escape closes the panel first')
   await p.addScriptTag({content:places})
   await p.evaluate(()=>{const e=document.createElement('p');e.textContent='Nội dung '.repeat(300);window.shut=0;places.showCard('Thẻ',e,()=>shut++);places.readout('Gập khuỷu 92° / 145°\nCơ chủ vận: cơ nhị đầu cánh tay')})
   await apart('card')
   if(viewport.width>1000){await tool('layers');await apart('card and panel');await tool('layers')}
   if(viewport.width<660){await tool('layers');assert(!await p.isVisible('#card'));await tool('layers');assert(await p.isVisible('#card'),'The card comes back')}
   // The bar of the lens finds its place next to all of them.
   await p.evaluate(()=>document.querySelector('#lensToggle').click());await p.waitForTimeout(100)
   assert(await p.isVisible('#strip'))
   await apart('lens');await tool('layers')
   if(viewport.width>1000||viewport.width<660)await apart('lens and panel')
   await tool('layers')
   await p.evaluate(()=>places.moveCard(true));await p.waitForTimeout(100);await apart('lens and the card at its other place');await p.evaluate(()=>places.moveCard(false))
   await p.evaluate(()=>document.querySelector('#lensToggle').click())
   assert(!await p.isVisible('#strip'))
   await p.evaluate(()=>places.showCard('Thẻ khác',document.createElement('p')))
   assert.equal(await p.evaluate(()=>shut),1)
   await p.evaluate(()=>places.hideCard())
   assert(!await p.isVisible('#card'))
   await p.click('#adjustments')
   for(const s of ['#dock','#where','#readout','#shoot'])assert(!await p.isVisible(s),s+' is hidden with the tools')
   await p.click('#adjustments')
   assert(await p.isVisible('#dock'))
   await tool('layers')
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
   await p.click('#home')
   await p.click('#cards [data-i="1"]')
   assert(!await p.isVisible('#controls'))
   await tool('layers')
   assert.equal(await p.locator('#tabs [aria-selected=true]').textContent(),'Xương')
   assert.deepEqual(errors,[])
   await p.close()
  }
  console.log('OK')
 }finally{await browser.close()}
})()
