const pw=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const b=await pw.chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage({viewport:{width:1250,height:850}})
 p.setDefaultTimeout(90000)
 p.on('pageerror',console.error)
 await p.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('denied','NotAllowedError')}})
 await p.goto('http://localhost:3100/')
 await p.click('[data-region=body]:enabled')
 await p.waitForSelector('#structure')
 const names=await p.locator('#structure optgroup option').allTextContents()
 console.log(names.length,names.filter(s=>/^[A-Z][a-z]+ |undefined| 0 /.test(s)&&/rib|undefined| 0 |artery|muscle|disc|vertebra/i.test(s)))
 assert(names.length>140)
 await p.click('#solid')
 for(const [i,n] of [[5,2],[4,6],[2,4]]){
  await p.selectOption('#system',String(i))
  assert.equal(await p.locator('#organs input:checked').count(),n)
  await p.screenshot({path:'/tmp/s'+i+'.png'})
 }
 await p.selectOption('#structure',{label:'Thận trái'})
 assert.equal(await p.locator('#organs input:checked').count(),1)
 await p.screenshot({path:'/tmp/kid.png'})
 await p.click('#all')
 assert.equal(await p.locator('#organs input:checked').count(),19)
 console.log('ok')
 }finally{await b.close()}
})()
