const pw=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const b=await pw.chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage({viewport:{width:1366,height:840}})
 p.on('pageerror',console.error)
 await p.goto('http://localhost:3100/')
 await p.waitForSelector('#camera:enabled')
 for(const id of ['#eyes','#lips'])assert(!await p.isChecked(id))
 await p.screenshot({path:'/workspace/SmartXRAY-Desktop.png'})
 await p.setViewportSize({width:390,height:844})
 await p.screenshot({path:'/workspace/SmartXRAY-Mobile.png'})
 await p.click('[data-region="body"]')
 await p.waitForSelector('#organs:visible')
 await p.click('[data-region="brain"]')
 assert(await p.isChecked('#headLayers label:nth-of-type(2) input'))
 console.log('OK')
 }finally{await b.close()}
})()
