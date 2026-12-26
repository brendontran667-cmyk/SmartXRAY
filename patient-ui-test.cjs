// The clinic on the page: finding a condition, one tap for condition and side, the four steps, both sizes of screen.
// No model is needed. patient-model-test.cjs looks at the picture.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const {cases}=await import('./cases.js'),{patient,middle}=await import('./patient.js')
 const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{
  for(const viewport of [{width:1280,height:760},{width:390,height:760},{width:320,height:568},{width:750,height:340}]){
   const p=await browser.newPage({viewport}),errors=[],at=viewport.width
   p.setDefaultTimeout(8000)
   p.on('pageerror',e=>errors.push(e.message))
   await p.addInitScript(()=>{navigator.mediaDevices.getUserMedia=()=>new Promise(()=>{})})
   await p.goto(process.env.URL||'http://localhost:3100/')
   const picture=n=>process.env.PICTURES&&p.screenshot({path:`${process.env.PICTURES}/${n}_${at}.png`})
   const wide=()=>p.evaluate(()=>document.documentElement.scrollWidth>innerWidth||['#controls','#card'].some(s=>{const e=document.querySelector(s);return e.scrollWidth>e.clientWidth}))
   assert(await p.isVisible('#cards')&&!await p.isVisible('#clinic')&&!await p.isVisible('#study'),'The regions come first')
   assert(!await p.isVisible('[data-mode=main]'));assert(!await wide());await picture('main')
   // The page for studying: all scenarios, and an unknown case of the chosen region or of any.
   await p.click('[data-mode=study]')
   assert(!await p.isVisible('#cards')&&await p.isVisible('#study'));assert(!await wide());await picture('study')
   await p.fill('#study input','bàn tay rủ');await p.click('#study [data-condition=liet-quay] .sides button')
   assert.equal(await p.textContent('#cardTitle'),'Liệt thần kinh quay ở rãnh xoắn');assert.equal(await p.textContent('#where strong'),'Cẳng tay')
   assert.equal(await p.locator('#dock button:visible').count(),5)
   await p.click('#home');assert(await p.isVisible('#study'),'Back to where one came from')
   await p.fill('#study input','');await p.click('#study [data-region="7"]');await p.click('#study .mystery')
   assert.equal(await p.textContent('#cardTitle'),'Ca bí ẩn')
   const knee=cases.filter(c=>c.region===7||c.at===7).map(c=>c.title),asked=await p.locator('.answers button').allTextContents()
   assert(asked.length===4&&asked.every(t=>knee.includes(t)),'Knee: '+asked)
   await p.click('#home')
   await p.click('[data-mode=main]');assert(await p.isVisible('#cards')&&!await p.isVisible('#study'))
   await p.click('[data-mode=clinic]')
   assert(!await p.isVisible('#cards')&&await p.isVisible('#clinic'))
   assert(!await wide());await picture('home')
   const home='#clinic-explain ',ids=root=>p.locator(root+'[data-condition]').evaluateAll(l=>l.map(e=>e.dataset.condition))
   assert((await ids(home)).length>=6)
   // What a doctor or a patient might say finds the condition first, with and without accents.
   for(const [text,id] of [['chóp xoay','tren-gai'],['chop xoay','tren-gai'],['ACL','acl'],['tennis','tennis'],['ống cổ tay','ong-co-tay'],['gân gót','got'],['colles','colles'],['hktms','dvt'],['trật khớp vai','trat-vai'],['xẹp đốt sống','lun-dot-song'],['sụn chêm','sun-chem'],['tê ngón út','tru-khuyu'],['gãy xương đòn','gay-don'],['de quervain','de-quervain']]){
    await p.fill(home+'input',text)
    const found=await ids(home)
    assert(found.slice(0,id==='tru-khuyu'?6:1).includes(id),`${text} finds ${found.slice(0,6)}`)
   }
   await p.fill(home+'input','zzz');assert(await p.isVisible(home+'.none'))
   await p.fill(home+'input','')
   for(let i=0;i<13;i++){
    await p.click(home+`[data-region="${i}"]`)
    assert.deepEqual((await ids(home)).sort(),cases.filter(c=>c.region===i||c.at===i).map(c=>c.id).sort())
   }
   assert(!await wide())
   await p.fill(home+'input','chóp xoay');await picture('search')
   await p.click(home+'[data-condition=tren-gai] .name')
   assert(!await p.isVisible('#card'),'A side must be chosen')
   await p.click(home+'[data-condition=tren-gai] .sides button:text-is("Phải")')
   const title=()=>p.textContent('#cardTitle'),where=()=>p.textContent('#where strong')
   assert.equal(await title(),patient['tren-gai'][0]);assert.equal(await where(),'Vai')
   assert.deepEqual(await p.locator('#dock button:visible').evaluateAll(l=>l.map(b=>b.dataset.tool)),['explain'])
   assert(!await p.isVisible('#lensToggle'))
   assert.equal(await p.getAttribute('.compare button:text-is("Phải")','aria-pressed'),'true')
   const apart=async()=>assert.deepEqual(await p.evaluate(()=>{
    const list=['#where','#actions','#dock','#controls','#card'].map(s=>[s,document.querySelector(s).getBoundingClientRect()]).filter(([,r])=>r.width),bad=[]
    for(const [s,r] of list)if(r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight)bad.push(s+' leaves the screen')
    list.forEach(([s,a],i)=>{for(const [t,b] of list.slice(i+1))if(a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom)bad.push(s+' covers '+t)})
    return bad
   }),[],'at '+at)
   await apart()
   for(let n=0;n<4;n++){
    await p.locator('.steps button').nth(n).click()
    assert.equal(await p.textContent('.say'),patient['tren-gai'][n+1]);assert(!await wide());await picture('step'+n)
   }
   await p.click('.compare button:text-is("Bình thường")')
   assert.equal(await p.getAttribute('.compare button:text-is("Bình thường")','aria-pressed'),'true')
   // Another condition from the camera view, starting with those of this region.
   await p.click('[data-tool=explain]');await apart();await picture('tool')
   const tool='#tool-explain '
   assert((await ids(tool)).every(id=>{const c=cases.find(c=>c.id===id);return c.region===0||c.at===0}))
   await p.fill(tool+'input','liệt quay rãnh xoắn')
   await p.click(tool+'[data-condition=liet-quay] .sides button:text-is("Trái")')
   assert.equal(await where(),'Cánh tay','The place of the injury comes first')
   await p.click('.steps button:text-is("Vì sao")');await p.click('.jump')
   assert.equal(await where(),'Cẳng tay');assert.equal(await p.textContent('.say'),patient['liet-quay'][2])
   // On a phone nothing but the text needs to scroll: the steps and the switches stay reachable.
   for(const c of cases){
    await p.evaluate(({id,single})=>{document.querySelector('[data-tool=explain]').getAttribute('aria-expanded')==='true'||document.querySelector('[data-tool=explain]').click();const i=document.querySelector('#tool-explain input');i.value=id;i.dispatchEvent(new Event('input'));document.querySelector(`#tool-explain [data-condition="${id}"] .sides button`).click()},{id:c.id})
    assert.equal(await title(),patient[c.id][0]);assert.equal(await where(),await p.evaluate(i=>document.querySelector(`#cards [data-i="${i}"]`).textContent,c.at??c.region),c.id)
    assert.equal(await p.locator('.compare .pick').count(),middle.includes(c.id)?1:2)
    assert(!await wide(),c.id)
   }
   await p.click('#closeCard')
   assert(await p.isVisible('#tool-explain'),'After one condition the next can be chosen')
   await p.keyboard.press('Escape');await p.click('#home')
   assert(await p.isVisible('#clinic'))
   assert.equal((await ids(home))[0],cases.at(-1).id,'The last condition is on top')
   await p.reload();assert(await p.isVisible('#cards')&&!await p.isVisible('#clinic'),'The regions always come first')
   // From there everything is as before.
   await p.click('#cards [data-i="3"]')
   assert.equal(await p.locator('#dock button:visible').count(),5)
   assert.deepEqual(errors,[])
   await p.close()
  }
  console.log('OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
