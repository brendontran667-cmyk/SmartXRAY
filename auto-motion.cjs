const pw=require('playwright-core'),fs=require('fs');
(async()=>{
const b=await pw.chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:930,height:630},deviceScaleFactor:.4})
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
await p.click('#clinicSkip')
await p.waitForFunction(()=>document.querySelector('#state').textContent.includes('Đang theo dõi'),null,{timeout:120000})
console.log(await p.innerText('#state'))
await p.click('#camera')
}finally{await b.close()}
})()
