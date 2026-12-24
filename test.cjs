const pw=require('playwright-core');
(async()=>{
const b=await pw.chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1120,height:770}})
p.on('pageerror',console.error);p.on('console',m=>console.log(m.text().slice(0,300)))
await p.goto('http://localhost:3000')
await p.waitForFunction(()=>document.querySelector('output').value,{},{timeout:12000})
await p.screenshot({path:'/tmp/a.png'})
await p.mouse.click(390,370); console.log(await p.innerText('#tip'))
await p.click('#solid');await p.screenshot({path:'/tmp/b.png'})
await p.mouse.move(390,370);await p.mouse.down();await p.mouse.move(268,370);await p.mouse.up();await p.screenshot({path:'/tmp/side.png'})
await p.click(":nth-match(input,3)")
await p.setViewportSize({width:390,height:844});await p.waitForTimeout(500);await p.screenshot({path:'/tmp/c.png'})
}finally{await b.close()}
})()
