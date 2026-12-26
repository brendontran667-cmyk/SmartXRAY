// Range of motion on the page: patients, charts, copies, the check of a still picture. No camera or model is needed.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const day=n=>{const d=new Date(Date.now()-n*864e5);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
const person={id:'t1',code:'BN-012 <b>x</b>',since:day(46),side:'r',compare:true,joints:['goi'],visits:[[40,55,25,138],[28,72,18],[14,90,12],[5,104,8]].map(([n,a,b,l],i)=>({date:day(n),note:i?'':'Còn sưng',
 results:[{m:'goi-gap',s:'r',deg:a},{m:'goi-duoi',s:'r',deg:b},...l?[{m:'goi-gap',s:'l',deg:l},{m:'goi-duoi',s:'l',deg:2}]:[{m:'goi-gap',s:'r',deg:a+8,help:true}]]}))}
const both={id:'t2',code:'BN-020',since:'',side:'both',compare:false,joints:['vai','khuyu'],visits:[[30,80,95],[9,120,99]].map(([n,a,b])=>({date:day(n),note:'',results:[{m:'vai-gap',s:'r',deg:a},{m:'vai-gap',s:'l',deg:b}]}))}
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{
  await Promise.all([{width:1280,height:800},{width:390,height:800},{width:320,height:568},{width:750,height:340}].map(async viewport=>{
   const context=await browser.newContext({viewport}),p=await context.newPage(),errors=[]
   p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message))
   const picture=(n,full=true)=>process.env.PICTURES&&p.screenshot({path:`${process.env.PICTURES}/${n}_${viewport.width}.png`,fullPage:full})
   // A camera that shows a grey picture: no person is found, so the doctor places the points.
   await p.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{const c=document.createElement('canvas');c.width=1280;c.height=720;const x=c.getContext('2d');setInterval(()=>{x.fillStyle='#667';x.fillRect(0,0,1280,720);x.fillStyle='#fff';x.fillRect(600,100,80,500)},60);return c.captureStream(15)}})
   await p.goto(process.env.URL||'http://localhost:3100/')
   const wide=async n=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),n+' is wider than the screen at '+viewport.width)
   const text=s=>p.textContent(s)
   await p.click('[data-mode=clinic]');await p.click('[data-part=range]')
   assert(await p.isVisible('#range .how'));await wide('Start');await picture('start')
   // A new patient. Nothing is kept until it is complete.
   await p.click('#range .bar .main');await p.click('#range form .main');assert.match(await text('#range form .bad'),/mã bệnh nhân/)
   await p.fill('#range form input','BN-001');await p.click('text="Khuỷu"');await p.click('#range form .main');assert.match(await text('#range form .bad'),/bên bệnh/)
   await p.click('#range .picks >> text="Trái"');await wide('Form');await picture('form')
   await p.click('#range form .main');assert.equal(await text('#range .who h2'),'BN-001');assert.equal(await p.locator('#range .move').count(),2)
   assert.equal(JSON.parse(await p.evaluate(()=>localStorage['range-patients'])).length,1)
   // Charts from kept visits.
   await p.evaluate(l=>localStorage.setItem('range-patients',JSON.stringify(l)),[person,both]);await p.reload()
   // The page starts with the regions; the clinic opens on the part used last.
   assert(!await p.isVisible('#range'));await p.click('[data-mode=clinic]');assert(await p.isVisible('#range .person >> nth=0'))
   assert.equal(await p.locator('#range .person').count(),2);await wide('List');await picture('list')
   await p.click('#range .person >> nth=0')
   assert.equal(await text('#range .who h2'),person.code,'Text of a patient is never read as code')
   const all=await text('#range');assert.match(all,/104°/);assert.match(all,/Tốt hơn 14° so với/);assert.match(all,/Kém bên trái 34°/);assert.match(all,/7 tuần sau mổ/)
   assert.equal(await p.locator('.chart .line').count(),2);assert.equal(await p.locator('.chart .help').count(),3)
   await p.locator('.chart svg').first().scrollIntoViewIfNeeded();const box=await p.locator('.chart svg').first().boundingBox();await p.mouse.move(box.x+box.width*.3,box.y+box.height/2);assert.match(await text('.tip'),/°.*bên phải/);await picture('patient');await wide('Patient')
   await p.fill('#range td input >> nth=0','Đỡ đau');await p.press('#range td input >> nth=0','Enter')
   assert.match(await p.evaluate(()=>localStorage['range-patients']),/Đỡ đau/)
   // Deleting asks twice.
   await p.click('#range td button >> nth=0');assert.equal(await p.locator('#range tbody tr').count(),4);await p.click('#range td button >> nth=0');assert.equal(await p.locator('#range tbody tr').count(),3)
   // A copy comes back complete.
   await p.click('#range .bar button >> nth=0');await p.click('#range details:last-of-type summary')
   const [file]=await Promise.all([p.waitForEvent('download'),p.click('#range >> text=Lưu bản sao >> nth=-1')]),path=await file.path()
   await p.evaluate(()=>localStorage.removeItem('range-patients'));await p.reload();await p.click('[data-mode=clinic]');await p.click('#range details:last-of-type summary')
   await p.setInputFiles('#range input[type=file]',path);await p.waitForSelector('#range .person >> nth=1')
   await p.click('#range .person >> nth=1');await p.click('#range .bar button >> nth=0')
   // Measuring by hand, step by step, and leaving in the middle.
   await p.click('#range .person',{hasText:'BN-012'});await p.locator('#range .who h2').waitFor()
   if((await text('#range .who h2'))!==person.code){await p.click('#range .bar button >> nth=0');await p.locator('#range .person',{hasText:'BN-012'}).click()}
   await p.click('#range .bar .main');await p.waitForSelector('#rangeBar')
   assert.match(await text('#rangeBar h2'),/Duỗi gối phải 1\/2/);assert(!await p.isVisible('#dock'));assert(await p.isVisible('#home'))
   await p.waitForFunction(()=>document.querySelector('video')?.videoWidth);await picture('measure',false)
   await p.click('#rangeBar .main');await p.waitForSelector('#rangeCheck strong')
   assert.equal(await text('#rangeCheck strong'),'0°');assert.match(await text('#rangeCheck .remark'),/đặt ba điểm bằng tay/)
   const h=await p.locator('.handle >> nth=2').boundingBox()
   await p.mouse.move(h.x+20,h.y+20);await p.mouse.down();await p.mouse.move(h.x+60,h.y+10,{steps:3})
   assert(await p.isVisible('.loupe'));await picture('check',false);await p.mouse.up()
   const now=parseInt(await text('#rangeCheck strong'));assert(now>5&&now<90,'Moved to '+now)
   await p.focus('.handle >> nth=2');await p.press('.handle >> nth=2','Shift+ArrowRight');assert(parseInt(await text('#rangeCheck strong'))>now)
   const hidden=await p.evaluate(()=>[...document.querySelectorAll('#rangeCheck .row button')].filter(b=>{const r=b.getBoundingClientRect();return r.right>innerWidth+1||r.left<0}).length);assert.equal(hidden,0)
   await p.click('#rangeCheck .main');assert.match(await text('#rangeBar h2'),/Gấp gối phải 2\/2/)
   await p.click('#home');await p.waitForSelector('#range .who');assert(!await p.isVisible('#strip'));assert.match(await text('#range .bar .main'),/Đo tiếp \(còn 1\)/)
   assert(!await p.evaluate(()=>document.body.classList.contains('measuring')||document.body.classList.contains('exam')))
   if(process.env.PICTURES&&viewport.width===1280)await p.pdf({path:process.env.PICTURES+'/print.pdf',format:'A4'})
   assert.deepEqual(errors,[]);await context.close()
  }))
  console.log('OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
