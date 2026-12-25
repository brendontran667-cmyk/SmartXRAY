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
await p.click('[data-region=brain]')
await p.screenshot({path:'/tmp/brain.png'})
await p.click('[data-region=body]')
await p.waitForSelector('#organs:visible')
await p.screenshot({path:'/tmp/thorax.png'})
await p.click('#solid')
await p.locator('.part button').nth(1).click()
await p.screenshot({path:'/tmp/heart.png'})
await p.click('#all')
await p.click('#xray')
await p.click('#camera')
await p.waitForFunction(()=>document.querySelector('#state').textContent.includes('ước tính'))
await p.screenshot({path:'/tmp/pose.png'})
await p.click('#camera')
console.log('body ok')
}finally{await b.close()}
})()
