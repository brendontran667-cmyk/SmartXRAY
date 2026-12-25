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
await p.waitForSelector('article.live',{timeout:90000})

p.setDefaultTimeout(90000)
await p.waitForSelector('[data-region]:enabled')
await p.click('[data-region=full]')
await p.waitForSelector('#whole:visible')
await p.screenshot({path:'/tmp/full.png'});await p.click('#solid');await p.selectOption('#wholeView','2');await p.screenshot({path:'/tmp/full-muscle.png'});await p.selectOption('#wholeView','1')
await p.selectOption('#wholeView','8');await p.selectOption('#bodySide','l');await p.screenshot({path:'/tmp/knee.png'});await p.selectOption('#bodySide','');await p.selectOption('#wholeView','0')
await p.click('#camera')
await p.waitForFunction(()=>document.querySelector('#state').textContent.includes('ước tính'))
await p.check('#guides')
const rect=await p.locator('#model').boundingBox()
await p.mouse.move(rect.x+230,rect.y+240)
await p.mouse.down()
await p.mouse.move(rect.x+245,rect.y+250)
await p.mouse.up()
console.log(await p.inputValue('#torso-dx'),await p.inputValue('#torso-dy'))
if(await p.inputValue('#torso-dx')==='0')throw Error('drag failed')
await p.click('#torsoFit button')
if(await p.inputValue('#torso-dx')!=='0')throw Error('reset failed')
await p.waitForFunction(()=>document.querySelector("#back").width>300);await p.evaluate(()=>new Promise(resolve=>{let n=0;function next(){if(++n>=9)resolve();else requestAnimationFrame(next)}next()}))
await p.screenshot({path:'/tmp/full-ar.png'})
await p.click('#camera')
console.log('body ok')
}finally{await b.close()}
})()
