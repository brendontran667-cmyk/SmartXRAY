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
  const img=ctx.createImageData(640,480)
  for(let i=0;i<img.data.length;i+=4){
   img.data[i]=img.data[i+1]=img.data[i+2]=Math.random()*255;img.data[i+3]=255
  }
  window.shift=0
  setInterval(()=>{if(window.blank)ctx.fillRect(0,0,640,480);else ctx.putImageData(img,window.shift,0)},100)
  return window.stream=c.captureStream(5)
 }
 })
 await p.goto('http://localhost:3100/')
 await p.click('#freeStart')
 await p.waitForSelector('#scanPanel:visible',{timeout:60000}).catch(async e=>{console.log(await p.evaluate(()=>[document.querySelector('#state').textContent,document.querySelector('#tip').textContent,document.querySelector('video').readyState]));throw e})
 await p.waitForSelector('#scanPanel:visible')
 await p.waitForSelector('video:visible')
 console.log('manual live')
 await p.check('#scanLens')
 await p.check('#pinScan')
 await p.waitForFunction(()=>document.querySelector('#state').textContent.includes('Đang bám'))
 const before=await p.locator('#ring').boundingBox()
 await p.evaluate(()=>window.shift=20)
 await p.waitForFunction(x=>document.querySelector('#ring').getBoundingClientRect().x>x+7,before.x)
 await p.evaluate(()=>window.blank=true)
 await p.waitForFunction(()=>document.querySelector('#state').textContent.includes('Mất dấu'))
 assert(!await p.isChecked('#pinScan'))
 console.log('Tracked moving patch and stopped on texture loss')
 await p.click('#camera')
 assert.equal(await p.evaluate(()=>stream.getTracks()[0].readyState),'ended')
 assert.equal(errors.length,0)
 console.log('OK')
}finally{await b.close()}
})()
