// The knowledge card and the explanation of a movement, on a computer and on a phone held upright.
// node cards-test.cjs   PICTURES=folder saves what was seen.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{
  for(const [device,viewport] of [['computer',{width:1000,height:700}],['phone',{width:390,height:760}]]){
   const p=await browser.newPage({viewport,hasTouch:device==='phone'}),errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,900))})
   await p.addInitScript(tall=>{
    localStorage.setItem('light-look','1')
    window.bend=0
    navigator.mediaDevices.getUserMedia=async()=>{
     const c=document.createElement('canvas');[c.width,c.height]=tall?[480,640]:[640,480]
     const ctx=c.getContext('2d');let n=0
     setInterval(()=>{ctx.fillStyle=n++%2?'#345':'#346';ctx.fillRect(0,0,c.width,c.height)},100)
     return c.captureStream(12)
    }
    window.Worker=class{
     terminate(){}
     postMessage({kind,image}){
      if(kind){this.kind=kind;setTimeout(()=>this.onmessage({data:{ready:true}}));return}
      image.close()
      const pt=(x,y)=>({x,y,z:0,visibility:1}),pose=Array.from({length:33},()=>pt(.5,.1))
      for(const [k,x,y] of [[11,.72,.14],[13,.75,.52],[23,.62,.95],[25,.62,1.4]]){pose[k]=pt(x,y);pose[k+1]=pt(.92-x,y)}
      // The left forearm swings up in the plane of the picture.
      const a=.2+window.bend*Math.PI/180,at=d=>pt(.75+Math.sin(a)*d*(tall?-4/3:.75),.52+Math.cos(a)*d)
      pose[16]=pt(.17,.85);pose[18]=pose[20]=pose[22]=pt(.17,.96);pose[15]=at(.33);pose[17]=pose[19]=pose[21]=at(.44)
      setTimeout(()=>this.onmessage({data:{landmarks:this.kind==='hand'?[]:[pose]}}),40)
     }
    }
   },device==='phone')
   await p.goto(process.env.URL||'http://localhost:3100/')
   const shot=n=>process.env.PICTURES&&p.screenshot({path:`${process.env.PICTURES}/${device}_${n}.png`})
   await p.evaluate(()=>{document.querySelector('#cards [data-i="2"]').click()})
   await p.waitForFunction(()=>smartXrayLabels&&document.querySelector('#trackState').dataset.phase==='tracking',null,{timeout:60000})
   await p.evaluate(()=>{for(const i of [1,7])document.querySelectorAll('.layer label input')[[0,8,1,7,2,3,6,4,5].indexOf(i)].checked||document.querySelectorAll('.layer label input')[[0,8,1,7,2,3,6,4,5].indexOf(i)].click()})
   await p.waitForTimeout(2500);await shot('plain')
   // Find a muscle by tapping along the arm.
   const spot=await p.evaluate(()=>{const b=document.querySelector('#model').getBoundingClientRect();return [b.width,b.height]})
   let title=''
   const tap=(x,y)=>p.mouse.click(x,y)
   for(let k=0;k<60&&!/^Cơ/.test(title);k++){
    await tap(spot[0]*(.2+.03*(k%10)),spot[1]*(.45+.03*Math.floor(k/10)))
    title=await p.evaluate(()=>document.querySelector('#card').hidden?'':document.querySelector('#cardTitle').textContent)
   }
   assert.match(title,/^Cơ .+ (trái|phải)$/)
   const facts=await p.locator('#cardBody dt').allTextContents()
   assert.deepEqual(facts,['Nguyên ủy','Bám tận','Động tác','Thần kinh','Mạch nuôi'])
   console.log(device,title)
   await p.waitForTimeout(6000);await shot('card')
   const named=await p.evaluate(()=>smartXrayLabels().shown.map(l=>l.name));console.log(named.join(', '))
   assert.deepEqual(errors,[]);assert(named.some(n=>/^(Thần kinh|Động mạch|Nhánh)/.test(n)),'Nerve or vessel of the muscle is not in sight')
   assert.equal(await p.evaluate(()=>document.querySelectorAll('.layer label input')[7].checked),false,'The layers the user chose stay as they are')
   await p.locator('#cardBody .more').first().click()
   assert.match(await p.textContent('#cardTitle'),/^(Thần kinh|Nhánh)/)
   await p.waitForTimeout(1500);await shot('nerve')
   await p.locator('#cardBody .links button').first().click()
   assert.match(await p.textContent('#cardTitle'),/^C(ơ|ác cơ)/)
   await p.click('#closeCard')
   await p.waitForTimeout(800)
   assert.equal(await p.evaluate(()=>document.querySelector('#notes').childElementCount),0)
   await shot('closed')
   // Bend the elbow slowly and hold it.
   const heard=[]
   for(let a=0;a<=100;a+=4){await p.evaluate(a=>window.bend=a,a);await p.waitForTimeout(150);heard.push(await p.textContent('#readout'))}
   const moving=heard.filter(t=>/^Gấp/.test(t)).at(-1)||heard.join('|');console.log(moving)
   await shot('moving')
   assert.match(moving,/^Gấp khuỷu trái \d+°/)
   await p.waitForTimeout(2500)
   const held=await p.textContent('#readout');console.log(held)
   assert.match(held,/^Giữ khuỷu trái · gấp (9|10|11)\d?°/)
   await p.evaluate(()=>document.querySelector('[data-tool=motion]').click());await p.waitForTimeout(900);await shot('panel')
   assert.match(await p.textContent('#movement'),/Cơ chủ vận.*cơ cánh tay.*Cơ đối vận.*tam đầu/)
   assert.deepEqual(errors,[])
   await p.close()
  }
  console.log('OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
