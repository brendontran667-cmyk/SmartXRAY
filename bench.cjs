const pw=require('playwright-core')
;(async()=>{
const b=await pw.chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:960,height:680}})
p.on('pageerror',console.error);p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,300))})
await p.goto('http://localhost:3100/')
await p.waitForSelector('[data-region]:enabled',{timeout:90000})
console.log(await p.evaluate(async()=>{
const start=performance.now();document.querySelector('#spin').click()
for(let i=0;i<12;i++)await new Promise(requestAnimationFrame)
document.querySelector('#spin').click()
return {start,ms:performance.now()-start}
}))
}finally{await b.close()}
})()
