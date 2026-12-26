// The X-ray lens on a computer and on a phone held upright: what it hides, its depths, moving, resizing,
// pinning and comparing, in every region.
// The rear camera shows the picture unmirrored, so it gets a run of its own.
// node lens-test.cjs [region,region,…]   PICTURES=folder saves what was seen, DEVICE=phone, computer or rear runs one part.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const names=['Vai','Cánh tay','Khuỷu tay','Cẳng tay','Bàn tay','Hông','Đùi','Gối','Cẳng chân','Cổ chân','Cột sống','Cổ tay','Bàn chân']
const person=(tall,behind)=>{
 localStorage.setItem('light-look','1')
 // Moves the person to the side and brings them closer.
 window.aside=0;window.near=1
 navigator.mediaDevices.getUserMedia=async()=>{
  const c=document.createElement('canvas');[c.width,c.height]=tall?[480,640]:[640,480]
  const ctx=c.getContext('2d');let n=0
  setInterval(()=>{ctx.fillStyle='#3a5a78';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle=n++%2?'#345':'#346';ctx.fillRect(0,0,2,2)},100)
  const s=c.captureStream(12);if(behind)s.getVideoTracks()[0].getSettings=()=>({facingMode:'environment'})
  return s
 }
 window.Worker=class{
  terminate(){}
  postMessage({kind,image}){
   if(kind){this.kind=kind;setTimeout(()=>this.onmessage({data:{ready:true}}));return}
   image.close()
   const pt=(x,y)=>({x:.5+(x-.5)*near*(tall?1.2:1)+aside,y:.5+(y-.5)*near*(tall?.68:1),z:0,visibility:1}),pose=Array.from({length:33},()=>pt(.5,.1))
   for(const [k,x,y] of [[11,.63,.21],[13,.71,.34],[15,.77,.48],[19,.81,.54],[23,.57,.52],[25,.57,.72],[27,.56,.9],[29,.53,.91],[31,.64,.95]]){pose[k]=pt(x,y);pose[k+1]=pt(1-x,y)}
   const hand=[.5,.8,.43,.76,.36,.68,.31,.61,.27,.55,.44,.53,.43,.42,.425,.36,.42,.31,.5,.51,.5,.39,.5,.32,.5,.27,.555,.53,.565,.42,.57,.36,.575,.31,.61,.57,.63,.49,.64,.44,.65,.4]
    .reduce((l,v,i,all)=>i%2?l:[...l,pt(v,all[i+1])],[])
   setTimeout(()=>this.onmessage({data:{landmarks:[this.kind==='hand'?hand:pose]}}),40)
  }
 }
}
const PNG=async(p,buffer)=>p.evaluate(async data=>{
 const img=new Image();img.src='data:image/png;base64,'+data;await img.decode()
 const c=document.createElement('canvas');c.width=innerWidth;c.height=innerHeight
 const ctx=c.getContext('2d');ctx.drawImage(img,0,0,c.width,c.height)
 const d=ctx.getImageData(0,0,c.width,c.height).data,m=document.querySelector('#lens').style.transform.match(/-?[\d.]+/g).map(Number),r=parseFloat(document.querySelector('#lens').style.getPropertyValue('--r'))
 // Everything that is not the plain background, inside and outside the lens.
 let inner=0,outer=0,white=0
 for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
  const k=4*(y*c.width+x),far=Math.hypot(x-m[0],y-m[1])
  const other=Math.abs(d[k]-0x3a)+Math.abs(d[k+1]-0x5a)+Math.abs(d[k+2]-0x78)>60&&d[k]+d[k+1]+d[k+2]>60
  if(!other)continue
  if(far<r-6&&far>9)inner++;else if(far>r+34)outer++
 }
 return {inner,outer}
},buffer.toString('base64'))
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
 const wanted=process.argv[2]?process.argv[2].split(',').map(Number):names.map((_,i)=>i)
 try{
  for(const [device,viewport] of [['computer',{width:1000,height:700}],['phone',{width:390,height:760}],['rear',{width:1000,height:700}]]){
   if(process.env.DEVICE&&process.env.DEVICE!==device)continue
   const phone=device==='phone'
   const c=await browser.newContext({viewport,hasTouch:phone,isMobile:phone}),p=await c.newPage(),errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,900))})
   await p.addInitScript(`(${person})(${phone},${device==='rear'})`)
   await p.goto(process.env.URL||'http://localhost:3100/')
   const cdp=await c.newCDPSession(p)
   const at=()=>p.evaluate(()=>{const e=document.querySelector('#lens'),[x,y]=e.style.transform.match(/-?[\d.]+/g).map(Number);return {x,y,r:parseFloat(e.style.getPropertyValue('--r'))}})
   // The picture without any control on it.
   const bare=async()=>{
    const s=await p.addStyleTag({content:'header,#where,#dock,#actions,#controls,#readout,#trackState,#saved,#strip,#card,#lens span,#lensBack,#notes{visibility:hidden!important}#lens i{box-shadow:none!important}'})
    const shot=await p.screenshot();await s.evaluate(e=>e.remove());return PNG(p,shot)
   }
   const save=n=>process.env.PICTURES&&p.screenshot({path:`${process.env.PICTURES}/lens_${device}_${n}.png`})
   const name=()=>p.textContent('#lens span'),step=async i=>{await p.locator('#lensSteps button').nth(i).click();await p.waitForFunction(i=>+document.querySelector('#lensDepth').value===i,i);await p.waitForTimeout(1800)}
   const touch=async(...frames)=>{
    for(const [k,f] of frames.entries())await cdp.send('Input.dispatchTouchEvent',{type:k?'touchMove':'touchStart',touchPoints:f.map(([x,y],id)=>({x,y,id}))})
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(700)
   }
   for(const i of wanted){
    await p.evaluate(i=>{window.aside=0;window.near=1;document.querySelector(`#cards [data-i="${i}"]`).click()},i)
    await p.waitForFunction(()=>document.querySelector('#where').dataset.phase==='tracking',null,{timeout:90000})
    await p.waitForFunction(()=>!document.body.classList.contains('waiting'))
    const layers=()=>p.evaluate(()=>[...document.querySelectorAll('.layer label input')].map(e=>e.checked).join())
    const had=await layers()
    await p.click('#lensToggle');await p.waitForTimeout(3500)
    assert(await p.isVisible('#strip')&&await p.isVisible('#lens i'))
    const seen=[]
    for(const s of [1,2,3,4]){
     await step(s);seen.push(await name())
     const {inner,outer}=await bare()
     await save(i+'_'+s)
     assert(inner>(phone?70:200),`${names[i]}, depth ${s}: the lens is empty`)
     assert(outer<40,`${names[i]}, depth ${s}: ${outer} pixels of the model outside the lens`)
    }
    console.log(device,names[i],seen.join(' | '))
    assert(seen.filter(Boolean).length>1,names[i]+': no names in the lens')
    assert.equal(await layers(),had,'The layers the user chose stay as they are')
    // The skin: nothing at all.
    await step(0);await save(i+'_0');assert((await bare()).inner<60,names[i]+': something is drawn on the skin');await step(2)
    // Pinned, the lens goes with the body and grows with it.
    const a=await at()
    await p.click('[data-lens=pin]')
    assert.equal(await p.getAttribute('[data-lens=pin]','aria-pressed'),'true',names[i]+': cannot be pinned')
    await p.evaluate(()=>window.aside=.05);await p.waitForTimeout(3500)
    const b=await at(),k=(device==='rear'?-1:1)*await p.evaluate(tall=>Math.min(innerWidth/(tall?480:640),innerHeight/(tall?640:480))*(tall?480:640),phone)
    assert(Math.abs(b.x-a.x+.05*k)<9&&Math.abs(b.y-a.y)<9,`${names[i]}: the pinned lens moved by ${b.x-a.x}, ${b.y-a.y} instead of ${-.05*k}`)
    await p.evaluate(()=>window.near=1.2);await p.waitForTimeout(4000)
    const g=await at()
    assert(g.r/a.r>1.1&&g.r/a.r<1.3,`${names[i]}: the pinned lens grew by ${g.r/a.r}`)
    await p.evaluate(()=>{window.aside=0;window.near=1});await p.waitForTimeout(2500)
    await p.click('[data-lens=pin]')
    if(!i){
     // Moving and resizing.
     const s=await at()
     if(phone){
      await touch([[200,300]],[[205,303]],[[230,330]],[[260,370]])
      const t=await at();assert(Math.abs(t.x-s.x-55)<9&&Math.abs(t.y-s.y-67)<9,`moved by ${t.x-s.x}, ${t.y-s.y}`)
      await touch([[150,300],[250,300]],[[140,300],[260,300]],[[120,300],[280,300]])
      const u=await at();assert(u.r/t.r>1.4&&u.r/t.r<1.7,'pinch '+u.r/t.r)
      await touch([[180,300],[220,300]],[[190,300],[210,300]])
      // A tap outside the lens calls it there.
      await touch([[s.x-20,s.y-40]]);await p.waitForTimeout(900)
      const v=await at();assert(Math.abs(v.x-s.x+20)<3&&Math.abs(v.y-s.y+40)<3&&!await p.isVisible('#card'),'the lens does not come to the finger')
      await touch([[200,300]],[[210,320]],[[220,340]])
     }else{
      await p.mouse.move(420,250);await p.waitForTimeout(900)
      let t=await at();assert(Math.abs(t.x-420)<3&&Math.abs(t.y-250)<3)
      // On the way to a button the lens returns to where the mouse stood.
      await p.mouse.move(430,400,{steps:4});await p.mouse.move(480,640,{steps:4});await p.waitForTimeout(900)
      t=await at();assert(Math.abs(t.x-420)<16&&Math.abs(t.y-250)<16,`the lens stays at ${t.x}, ${t.y}`)
      await p.mouse.move(420,250);await p.waitForTimeout(500)
      await p.mouse.wheel(0,-120);await p.waitForTimeout(500);assert((await at()).r>t.r*1.1)
      await p.keyboard.down('Shift');await p.mouse.wheel(0,60);await p.keyboard.up('Shift');await p.waitForTimeout(300)
      assert(+await p.inputValue('#lensDepth')>2.1)
     }
     // Muscles outside, bones inside.
     await p.evaluate(()=>document.querySelector('[data-layer="1"] input').click())
     await p.click('[data-lens=compare]');await step(4);if(!phone)await p.mouse.move(s.x,s.y);await p.waitForTimeout(900)
     const both=await bare();await save('compare');assert(both.outer>1200,'Nothing outside the lens to compare with')
     await p.click('[data-lens=compare]');await p.evaluate(()=>document.querySelector('[data-layer="1"] input').click())
     // A tap in the lens opens the card, for a muscle at the depth of the muscles.
     await step(1);const t=await at()
     await (phone?p.touchscreen.tap(t.x,t.y):p.mouse.click(t.x,t.y));await p.waitForTimeout(2500)
     assert(await p.isVisible('#card'),'No card');await save('card')
     const wrong=await p.evaluate(()=>{const [a,b]=['#card','#strip'].map(s=>document.querySelector(s).getBoundingClientRect());return a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom})
     assert(!wrong,'The card lies on the bar of the lens')
     await p.click('#closeCard')
     const [file]=await Promise.all([p.waitForEvent('download'),p.click('#shoot')])
     if(process.env.PICTURES)await file.saveAs(`${process.env.PICTURES}/lens_${device}_saved.jpg`)
    }
    await p.click('#lensToggle');await p.waitForTimeout(1200)
    assert(!await p.isVisible('#strip')&&!await p.isVisible('#lens i'))
    const after=await bare();assert(after.outer+after.inner>200,names[i]+': the model does not come back without the lens')
    await p.click('#home');await p.waitForTimeout(300)
    assert.deepEqual(errors,[])
   }
   await c.close()
  }
  console.log('OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
