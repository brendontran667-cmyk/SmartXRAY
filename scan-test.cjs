const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:940,height:680},deviceScaleFactor:0.45})
 const errors=[]
 p.on('pageerror',e=>{console.log(e);errors.push(e)})
 p.setDefaultTimeout(90000)
 await p.addInitScript(()=>{
 navigator.mediaDevices.getUserMedia=async()=>{
  const c=document.createElement('canvas');c.width=640;c.height=480
  const ctx=c.getContext('2d');ctx.fillStyle='#354961';ctx.fillRect(0,0,640,480)
  setInterval(()=>ctx.fillRect(0,0,640,480),150)
  return window.stream=c.captureStream(5)
 }
 })
 await p.goto('http://localhost:3100/')
 await p.click('#freeStart')
 await p.waitForSelector('#scanPanel:visible',{timeout:60000}).catch(async e=>{console.log(await p.evaluate(()=>[document.querySelector('#state').textContent,document.querySelector('#tip').textContent,document.querySelector('video').readyState]));throw e})
 await p.waitForSelector('#scanPanel:visible')
 await p.waitForSelector('video:visible')
 console.log('manual live')
 await p.mouse.move(250,330);await p.mouse.down();await p.mouse.move(315,350);await p.mouse.up()
 await p.mouse.wheel(0,-100)
 assert(+await p.inputValue('#scanZoom')>100)
 await p.check('#scanLens')
 await p.mouse.click(315,350)
 await p.waitForSelector('#ring:visible')
 await p.screenshot({path:'/tmp/free7.png'})
 console.log(await p.innerText('#state'))
 await p.click('[data-region=head]')
 await p.waitForSelector('#headLayers:visible')
 await p.waitForSelector('#scanPanel:visible')
 await p.uncheck('#scanLens')
 await p.fill('#scanAngle','30')
 await p.click('#scanReset')
 await p.screenshot({path:'/tmp/freebody7.png'})
 await p.click('#camera')
 assert.equal(await p.evaluate(()=>stream.getTracks()[0].readyState),'ended')
 assert.equal(errors.length,0)
 console.log('OK')
}finally{await b.close()}
})()
