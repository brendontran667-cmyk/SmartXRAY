import {lens,opening} from './lens.js'
// Saves the camera picture together with the model, exactly as it is shown.
// What hides part of the model on screen, filled in by frameUI. CSS masks are not part of the canvas.
// middle: where the region in view is and how large, without the mirroring of the rear camera.
export const cover={circles:[],alpha:1,middle:null}
let waiting=null
const $=s=>document.querySelector(s)
// The drawing buffer is only readable in the frame that filled it, so the next frame answers.
function nextFrame(){
 waiting?.(null)
 return new Promise(resolve=>{
  const done=picture=>{clearTimeout(timer);waiting=null;resolve(picture)}
  const timer=setTimeout(()=>done(null),5000)
  waiting=done
 })
}
// Called at the end of every shown frame. k is screen pixels per camera pixel.
export function frameShown(k){
 if(!waiting)return
 let picture=null
 try{picture=compose(k)}catch(e){console.error(e)}
 waiting(picture)
}
export function cancelSnapshot(){waiting?.(null)}
function sheet(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h
 return [c,c.getContext('2d')]
}
function compose(k){
 const back=$('#back'),model=$('#model'),rear=document.body.classList.contains('rear')
 const w=model.clientWidth,h=model.clientHeight,vw=back.width*k,vh=back.height*k
 if(!w||!h||!vw||!vh)return null
 const labels=[...$('#notes').children].filter(el=>el.style.visibility!=='hidden')
 // The camera picture without the empty bars around it, plus any label that reaches into them.
 let x0=(w-vw)/2,y0=(h-vh)/2,x1=x0+vw,y1=y0+vh
 for(const el of labels){
  x0=Math.min(x0,el.offsetLeft-6);x1=Math.max(x1,el.offsetLeft+el.offsetWidth+6)
  y0=Math.min(y0,el.offsetTop-6);y1=Math.max(y1,el.offsetTop+el.offsetHeight+6)
 }
 x0=Math.max(0,x0);y0=Math.max(0,y0);x1=Math.min(w,x1);y1=Math.min(h,y1)
 // Keep every camera pixel and every drawn pixel of the model, whichever is finer.
 const scale=Math.min(Math.max(1/k,model.width/w),4096/Math.max(x1-x0,y1-y0))
 const [picture,ctx]=sheet(Math.round((x1-x0)*scale),Math.round((y1-y0)*scale))
 ctx.imageSmoothingQuality='high'
 ctx.fillStyle='#030b14';ctx.fillRect(0,0,picture.width,picture.height)
 const screen=()=>ctx.setTransform(scale,0,0,scale,-x0*scale,-y0*scale)
 // The front camera is shown like a mirror; with the rear camera the model is turned instead.
 const mirrored=(on,draw)=>{ctx.save();screen();if(on){ctx.translate(w,0);ctx.scale(-1,1)}draw();ctx.restore()}
 mirrored(!rear,()=>ctx.drawImage(back,(w-vw)/2,(h-vh)/2,vw,vh))
 const round=(radius,draw)=>{ctx.save();screen();ctx.beginPath();ctx.arc(lens.x,lens.y,Math.max(0,radius),0,7);draw();ctx.restore()}
 // Like #lensBack and #lens in trauma.css.
 if(lens.on&&lens.seen)round(opening(),()=>{ctx.fillStyle='#07060cb3';ctx.fill()})
 const shape=masked(model,w,h)
 mirrored(rear,()=>{ctx.globalAlpha=+(model.style.opacity||1);ctx.drawImage(shape,0,0,w,h)})
 if(lens.on)round(lens.radius,()=>{ctx.lineWidth=3;ctx.strokeStyle='#e9fbff';ctx.stroke()})
 screen()
 if(lens.on)caption(ctx,$('#lens span'))
 ctx.globalAlpha=+($('#notes').style.opacity||1)
 for(const el of labels)label(ctx,el)
 return picture
}
function masked(model,w,h){
 const [copy,ctx]=sheet(model.width,model.height)
 ctx.drawImage(model,0,0)
 const [mask,m]=sheet(model.width,model.height)
 m.scale(model.width/w,model.height/h)
 if(cover.circles.length)for(const {x,y,radius,fade} of cover.circles){
  const g=m.createRadialGradient(x,y,0,x,y,radius)
  g.addColorStop(.78,`rgba(0,0,0,${fade})`);g.addColorStop(1,'rgba(0,0,0,0)')
  m.fillStyle=g;m.fillRect(0,0,w,h)
 }else{m.globalAlpha=cover.alpha;m.fillRect(0,0,w,h)}
 ctx.globalCompositeOperation='destination-in'
 ctx.drawImage(mask,0,0)
 return copy
}
// The name below the lens.
function caption(ctx,el){
 if(!el.textContent)return
 const b=el.getBoundingClientRect()
 ctx.fillStyle='#051526e6';ctx.beginPath();ctx.roundRect(b.left,b.top,b.width,b.height,b.height/2);ctx.fill()
 ctx.fillStyle='#f1faff';ctx.font=getComputedStyle(el).font;ctx.textBaseline='middle';ctx.textAlign='center'
 ctx.fillText(el.textContent,b.left+b.width/2,b.top+b.height/2)
 ctx.textAlign='start'
}
// Draws one label with its line, following #notes in trauma.css.
function label(ctx,el){
 const x=el.offsetLeft,y=el.offsetTop,w=el.offsetWidth,h=el.offsetHeight,line=el.lastChild.style,style=getComputedStyle(el),tint=style.getPropertyValue('--tint')
 ctx.save()
 ctx.translate(x+parseFloat(line.left),y+parseFloat(line.top))
 ctx.rotate(parseFloat(line.transform.slice(7)))
 const length=parseFloat(line.width)
 ctx.fillStyle='#04121f99';ctx.fillRect(0,-1,length,3)
 ctx.fillStyle=tint;ctx.fillRect(0,0,length,1);ctx.beginPath();ctx.arc(length-.5,.5,2.5,0,7);ctx.fill()
 ctx.restore()
 ctx.fillStyle='#051526d9';ctx.beginPath();ctx.roundRect(x,y,w,h,4);ctx.fill()
 ctx.fillStyle=tint;ctx.fillRect(x,y+1,3,h-2)
 ctx.fillStyle='#f1faff';ctx.font=style.fontSize+' Arial,sans-serif';ctx.textBaseline='middle'
 ctx.fillText(el.firstChild.data,x+3+parseFloat(style.paddingLeft),y+h/2)
}
function fileName(region){
 const plain=region.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').replace(/[^a-z0-9]+/gi,'-')
 const d=new Date(),two=n=>String(n).padStart(2,'0')
 return `SmartXRAY-${plain}-${d.getFullYear()}${two(d.getMonth()+1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.jpg`
}
// Safari on iPhone and iPad can only put a picture into Photos through the share sheet.
const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1
// Resolves to 'saved', 'shared', 'cancelled' or 'empty' when there was no picture to take.
export async function takeSnapshot(region,taken){
 const picture=await nextFrame()
 if(!picture)return 'empty'
 taken?.()
 const blob=await new Promise(resolve=>picture.toBlob(resolve,'image/jpeg',.95))
 if(!blob)throw Error('snapshot')
 const file=new File([blob],fileName(region),{type:blob.type})
 if(apple&&navigator.canShare?.({files:[file]}))try{
  await navigator.share({files:[file]})
  return 'shared'
 }catch(e){
  if(e.name==='AbortError')return 'cancelled'
  console.warn(e)
 }
 const link=document.createElement('a'),url=URL.createObjectURL(file)
 link.href=url;link.download=file.name
 document.body.append(link);link.click();link.remove()
 setTimeout(()=>URL.revokeObjectURL(url),60000)
 return 'saved'
}
