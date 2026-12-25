const pw=require('playwright-core'),fs=require('fs');
(async()=>{
const b=await pw.chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:930,height:630}})
p.on('pageerror',console.error);p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,300))})
await p.addInitScript(src=>{
 navigator.mediaDevices.getUserMedia=async()=>{
 const c=document.createElement('canvas');c.width=960;c.height=720
 const ctx=c.getContext('2d')
 const imgs=await Promise.all(src.map(async data=>{const img=new Image();img.src=data;await img.decode();return img}))
 const draw=()=>{ctx.fillStyle='#334';ctx.fillRect(0,0,960,720);ctx.drawImage(imgs[0],0,0,960,720)}
 draw();setInterval(draw,120)
 return window.stream=c.captureStream(10)
 }
},['pose'].map(n=>'data:image/jpeg;base64,'+fs.readFileSync('/tmp/'+n+'.jpg').toString('base64')))
await p.goto(process.env.URL||'http://localhost:3100/')
await p.waitForFunction(()=>document.querySelector('#camera').textContent==='Tắt camera',null,{timeout:60000});await p.click('#camera')

p.setDefaultTimeout(90000)
await p.waitForSelector('[data-region]:enabled')
for(const area of ['head','body']){
 
 if(area==='body')await p.click('[data-region=body]')
 await p.waitForSelector('[data-region]:enabled')
 await p.locator('#networks button').first().click()
 await p.waitForFunction(()=>document.querySelector('#netInfo').textContent.includes('cấu trúc'))
 await p.locator('#networks input').nth(1).check()
 await p.locator('#networks input').nth(2).check()
 console.log(await p.innerText('#netInfo'))
 await p.screenshot({path:'/tmp/'+area+'net.png'})
 await p.fill('#networks + input',area==='head'?'facial':'aorta');await p.waitForFunction(()=>document.querySelector('#networks + input + select').options.length>1);await p.selectOption('#networks + input + select',{index:1});console.log(await p.innerText('#netInfo'));await p.fill('#networks + input','')
 await p.uncheck('#netSolo')
 await p.screenshot({path:'/tmp/'+area+'overlay.png'})
}
await p.click('#camera')
await p.waitForFunction(()=>document.querySelector('#state').textContent.includes('ước tính'))
await p.click('#camera')
console.log('pose ok')
}finally{await b.close()}
})()
