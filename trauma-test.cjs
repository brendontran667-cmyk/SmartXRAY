const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{
  const p=await browser.newPage({viewport:{width:880,height:650},deviceScaleFactor:.4})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
  await p.addInitScript(()=>{
   navigator.mediaDevices.getUserMedia=async()=>{
    const c=document.createElement('canvas')
    c.width=640;c.height=480
    const ctx=c.getContext('2d')
    clearInterval(window.tick)
    window.tick=setInterval(()=>ctx.fillRect(0,0,640,480),100)
    return window.stream=c.captureStream(12)
   }
   // Deterministic frame coordinates exercise routing independently of inference.
   window.Worker=class{
    terminate(){}
    postMessage({kind,image}){
     if(kind){this.kind=kind;this.onmessage({data:{ready:true}});return}
     image.close()
     const pt=(x,y)=>({x,y,z:0,visibility:1})
     const pose=Array.from({length:33},()=>pt(.5,.1))
     for(const [k,x,y] of [[11,.63,.21],[13,.71,.34],[15,.77,.48],[19,.81,.54],[23,.57,.52],[25,.57,.72],[27,.56,.9],[29,.53,.91],[31,.64,.95]]){
      pose[k]=pt(x,y);pose[k+1]=pt(1-x,y)
     }
     const hand=[pt(.5,.8)]
     for(let i=0;i<5;i++)for(let j=0;j<4;j++)hand.push(pt(.29+i*.1,.6-j*.11+i*.008))
     this.onmessage({data:{landmarks:[this.kind==='hand'?hand:pose]}})
    }
   }
  })
  await p.goto(process.env.URL||'http://localhost:3100/')
  assert.equal(await p.locator('#cards button').count(),13)
  for(let i=0;i<13;i++){
   await p.evaluate(i=>document.querySelector(`#cards [data-i="${i}"]`).click(),i)
   await p.evaluate(()=>{const b=document.querySelector('#annotate');if(!b.checked)b.click()})
   await p.waitForFunction(()=>document.querySelector('article.live')&&document.querySelector('#notes span'),null,{timeout:60000})
   console.log(i,await p.evaluate(()=>document.querySelector('#wholeView').selectedOptions[0].text))
   if(i===4||i===11){
    await p.evaluate(()=>document.querySelector('[aria-label^="Xem riêng Mao mạch"]').click())
    await p.waitForFunction(()=>document.querySelector('#netInfo').textContent.includes('cấu trúc'))
    assert.equal(await p.locator('.layer input:checked').count(),1)
   }
   await p.evaluate(()=>document.querySelector('#home').click())
   await p.waitForFunction(()=>!history.state?.exam)
   assert.equal(await p.evaluate(()=>stream.getTracks()[0].readyState),'ended')
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})()
