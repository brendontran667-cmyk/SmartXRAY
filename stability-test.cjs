// Replays a scripted subject through a noisy, slow, sometimes failing detector and
// measures what is on screen. Set URL to compare another build, LATENCY for another device.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const latency=+(process.env.LATENCY||120),check=!process.env.REPORT
;(async()=>{
 await Promise.all([[4,'hand'],[3,'forearm'],[7,'knee'],[0,'shoulder'],[10,'spine']].map(async([region,title])=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
  try{
   const p=await browser.newPage({viewport:{width:640,height:480},deviceScaleFactor:.4})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   await p.addInitScript(latency=>{
    // Still for 6 s, then swinging. Two real gaps of 330 ms.
    window.truth=t=>t<6000?0:.1*Math.sin((t-6000)/1000*2.4)
    let seed=7
    const random=()=>(seed=(seed*16807)%2147483647)/2147483647
    const noise=()=>(random()+random()+random()+random()-2)*.0045
    const reader=document.createElement('canvas');reader.width=16;reader.height=1
    const stampOf=image=>{
     const ctx=reader.getContext('2d',{willReadFrequently:true}),w=image.width/16
     for(let i=0;i<16;i++)copy.call(ctx,image,(i+.4)*w,image.height*.03,w*.2,image.height*.02,i,0,1,1)
     const d=ctx.getImageData(0,0,16,1).data
     let v=0
     for(let i=0;i<16;i++)if(d[i*4]>127)v|=1<<i
     return v
    }
    const copy=CanvasRenderingContext2D.prototype.drawImage
    navigator.mediaDevices.getUserMedia=async()=>{
     const c=document.createElement('canvas');c.width=640;c.height=480
     const ctx=c.getContext('2d')
     clearInterval(window.tick)
     // The top strip carries the frame time as 16 black or white blocks.
     window.tick=setInterval(()=>{
      const stamp=Math.floor(performance.now())&65535
      ctx.fillStyle='#456';ctx.fillRect(0,0,640,480)
      for(let i=0;i<16;i++){ctx.fillStyle=stamp>>i&1?'#fff':'#000';ctx.fillRect(i*40,0,40,40)}
     },33)
     return c.captureStream(30)
    }
    window.Worker=class{
     terminate(){}
     postMessage({kind,image}){
      if(kind){this.kind=kind;setTimeout(()=>this.onmessage({data:{ready:true}}));return}
      const time=stampOf(image)
      image.close()
      window.start??=time
      const t=time-window.start,dx=window.truth(t),confidence=.75+.25*random()
      const miss=random()<.08||t>3000&&t<3330||t>9000&&t<9330
      const pt=(x,y)=>({x:x+dx+noise(),y:y+noise(),z:noise(),visibility:confidence<.79?.45:confidence})
      const pose=Array.from({length:33},()=>pt(.5,.1))
      for(const [k,x,y] of [[11,.6,.21],[13,.62,.36],[15,.64,.5],[19,.65,.54],[23,.57,.4],[25,.57,.62],[27,.56,.85],[29,.55,.87],[31,.6,.9]]){pose[k]=pt(x,y);pose[k+1]=pt(1-x,y)}
      const hand=[pt(.5,.8)]
      for(let i=0;i<5;i++)for(let j=0;j<4;j++)hand.push(pt(.34+i*.08,.6-j*.09+i*.008))
      const data=this.kind==='hand'?{landmarks:miss?[]:[hand],handednesses:miss?[]:[[{categoryName:random()<.1?'Left':'Right',score:.8}]]}:{landmarks:miss?[]:[pose]}
      setTimeout(()=>this.onmessage({data}),latency)
     }
    }
    // Count model draw calls and picture updates without touching the app.
    const draw=WebGL2RenderingContext.prototype.drawElements,clear=WebGL2RenderingContext.prototype.clear
    let calls=0
    WebGL2RenderingContext.prototype.clear=function(...a){calls=0;return clear.apply(this,a)}
    WebGL2RenderingContext.prototype.drawElements=function(...a){calls++;return draw.apply(this,a)}
    const paint=CanvasRenderingContext2D.prototype.drawImage
    window.pictures=[]
    CanvasRenderingContext2D.prototype.drawImage=function(...a){if(this.canvas.id==='back')window.pictures.push(performance.now());return paint.apply(this,a)}
    window.samples=[]
    const sample=()=>{
     requestAnimationFrame(sample)
     if(!window.start||!document.querySelector('#back')?.width)return
     const mask=document.querySelector('#model')?.style.maskImage||'',alpha=[...mask.matchAll(/rgba?\([^)]*?(?:,\s*([\d.]+))?\)/g)].map(m=>/^rgb\(/.test(m[0])?1:+(m[1]??1))
     const opacity=!mask||mask==='none'?1:Math.max(0,...alpha)
     // The text of a label rests. The tip of its line stays on one point of the model.
     const tips=(window.smartXrayLabels?.().shown||[]).filter(s=>Number.isFinite(s.ax)).map(s=>[s.name+' '+s.point,s.ax])
     const shown=stampOf(document.querySelector('#back'))-window.start
     samples.push({t:performance.now()-window.start,shown,opacity:calls?opacity:0,tips})
    }
    sample()
   },latency)
   await p.goto(process.env.URL||'http://localhost:3100/')
   await p.evaluate(i=>document.querySelector(`#cards [data-i="${i}"]`).click(),region)
   await p.evaluate(()=>{const b=document.querySelector('#annotate');if(!b.checked)b.click()})
   await p.waitForFunction(()=>window.samples?.at(-1)?.t>12500,null,{timeout:120000})
   const result=await p.evaluate(()=>{
    const list=samples.filter(s=>s.t>1200),visible=list.filter(s=>s.opacity>.5)
    let flashes=0
    for(let i=1;i<list.length;i++)if(list[i-1].opacity>.5&&list[i].opacity<=.5)flashes++
    // Where a point is, less where the body was in the shown picture. Taken for the point that is
    // labelled the longest, because a label may move to another one.
    const spread=part=>{
     const tracks={}
     for(const s of part)for(const [key,x] of s.tips)(tracks[key]??=[]).push(x+640*truth(s.shown))
     const list=Object.values(tracks).sort((a,b)=>b.length-a.length)[0]||[],mean=list.reduce((a,b)=>a+b,0)/list.length
     return {points:list.length,error:Math.sqrt(list.reduce((a,b)=>a+(b-mean)**2,0)/list.length)}
    }
    const still=spread(visible.filter(s=>s.t>2500&&s.t<5900)),moving=spread(visible.filter(s=>s.t>6500))
    const age=list.reduce((a,s)=>a+s.t-s.shown,0)/list.length
    const shots=pictures.filter(t=>t-start>1200)
    return {flashes,visible:+(100*visible.length/list.length).toFixed(1),jitterPx:+still.error.toFixed(2),movingErrorPx:+moving.error.toFixed(1),points:[still.points,moving.points],pictureAgeMs:Math.round(age),videoFps:+(1000*(shots.length-1)/(shots.at(-1)-shots[0])).toFixed(1)}
   })
   console.log(title.padEnd(8),JSON.stringify(result))
   assert.deepEqual(errors,[])
   if(check){
    assert(result.flashes<=1,'model flashes')
    assert(result.visible>97,'model hidden while the subject is present')
    assert(Math.min(...result.points)>30,'nothing to measure')
    assert(result.jitterPx<1.5,'jitter while still')
   }
  }finally{await browser.close()}
 }))
})().catch(e=>{console.error(e);process.exit(1)})
