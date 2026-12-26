// Takes a picture with the front and the rear camera and compares it with the screen.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('fs')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{
  for(const rear of [false,true]){
   const p=await browser.newPage({viewport:{width:800,height:600}}),errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   await p.addInitScript(rear=>{
    navigator.mediaDevices.getUserMedia=async()=>{
     const c=document.createElement('canvas');c.width=640;c.height=480
     const ctx=c.getContext('2d')
     // Left edge red, so a mirrored picture is recognised.
     let n=0
     setInterval(()=>{ctx.fillStyle='#456';ctx.fillRect(0,0,640,480);ctx.fillStyle='#c22';ctx.fillRect(0,0,120,480);ctx.fillStyle=n++%2?'#000':'#111';ctx.fillRect(0,0,2,2)},60)
     const stream=c.captureStream(20)
     stream.getVideoTracks()[0].getSettings=()=>({facingMode:rear?'environment':'user'})
     return stream
    }
    window.Worker=class{
     terminate(){}
     postMessage({kind,image}){
      if(kind){setTimeout(()=>this.onmessage({data:{ready:true}}));return}
      image.close()
      const pt=(x,y)=>({x,y,z:0,visibility:1}),pose=Array.from({length:33},()=>pt(.5,.1))
      // The subject stands left of the middle, so a model that is not turned along is noticed.
      for(const [k,x,y] of [[11,.6,.21],[13,.66,.36],[15,.69,.5],[19,.7,.54],[23,.55,.6],[25,.55,.8],[27,.55,.95],[29,.54,.96],[31,.58,.98]]){pose[k]=pt(x-.05,y);pose[k+1]=pt(.95-x,y)}
      setTimeout(()=>this.onmessage({data:{landmarks:[pose]}}),40)
     }
    }
   },rear)
   await p.goto(process.env.URL||'http://localhost:3100/')
   await p.locator('#cards button').first().click()
   await p.waitForFunction(()=>document.querySelector('#trackState').dataset.phase==='tracking',null,{timeout:60000})
   await p.evaluate(()=>{document.querySelector('#annotate').click();document.querySelector('#adjustments').click()})
   await p.waitForTimeout(3000)
   const [file]=await Promise.all([p.waitForEvent('download'),p.click('#shoot')])
   assert.match(file.suggestedFilename(),/^SmartXRAY-Vai-\d{8}-\d{6}\.jpg$/)
   const saved=fs.readFileSync(await file.path()).toString('base64')
   await p.waitForFunction(()=>document.querySelector('#saved').textContent==='Đã lưu ảnh vào thiết bị')
   await p.addStyleTag({content:'header,#actions,#controls,#trackState,#saved,#flash{visibility:hidden!important}'})
   const screen=(await p.screenshot()).toString('base64')
   const result=await p.evaluate(async([saved,screen])=>{
    const read=async(type,data)=>{
     const img=new Image();img.src='data:image/'+type+';base64,'+data;await img.decode()
     const c=document.createElement('canvas');c.width=400;c.height=300
     const ctx=c.getContext('2d');ctx.drawImage(img,0,0,400,300)
     return [ctx.getImageData(0,0,400,300).data,img.width/img.height]
    }
    const [a,shape]=await read('jpeg',saved),[b]=await read('png',screen)
    let sum=0,far=0,model=0
    for(let i=0;i<a.length;i+=4){
     const d=(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]))/3
     sum+=d;if(d>40)far++
     if(a[i]>140&&a[i+1]>120)model++
    }
    return {shape,mean:sum/(a.length/4),far:far/(a.length/4),model:model/(a.length/4)}
   },[saved,screen])
   console.log(rear?'rear ':'front',JSON.stringify(result))
   assert(Math.abs(result.shape-4/3)<.01)
   assert(result.model>.005,'The model is missing from the picture')
   assert(result.mean<4&&result.far<.02,'The picture differs from the screen')
   assert.deepEqual(errors,[])
   await p.close()
  }
 }finally{await browser.close()}
})()
