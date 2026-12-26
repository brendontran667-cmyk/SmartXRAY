import {frameShown} from './snapshot.js'
import {watch} from './frames.js'
import {stabilizer,handTracker,inFrame} from './stabilizer.js'
import {response} from './motion.js'
import {scanner} from './scan.js'
import {quality,remembered,drawsInSoftware} from './quality.js'
import {roomLight} from './roomlight.js'
import {measuring} from './measure.js'
import {jawProfile,sculptJaw,solveOpening} from './jaw.js'
import {optimize,parallel,adaptive,smoothHands,workSize} from './tracking.js'
import {handSkeleton,skeleton} from './skeleton.js'
import {forearmReader} from './forearm.js'
import {bodyAI} from './body3d/source.js'
import {rig,trace} from './expression.js'
import bones from './bones.js'

 // Local joint mode: strict landmark subset + short-range image motion, no face/torso dependency.
 function localJointSpec(region){
  const n=String(region||'').toLowerCase()
  if(/khuỷu/.test(n))return {kind:'elbow',ids:[11,13,15],links:[[0,1],[1,2]],prompts:['Điểm dọc cánh tay','Giữa khuỷu tay','Điểm dọc cẳng tay']}
  if(/gối/.test(n))return {kind:'knee',ids:[23,25,27],links:[[0,1],[1,2]],prompts:['Điểm dọc đùi','Giữa đầu gối','Điểm dọc cẳng chân']}
  if(/cổ chân/.test(n))return {kind:'ankle',ids:[25,27,31,29],links:[[0,1],[1,2],[1,3]],prompts:['Điểm dọc cẳng chân','Giữa cổ chân','Đầu bàn chân','Gót chân']}
  if(/bàn chân/.test(n))return {kind:'foot',ids:[27,29,31],links:[[0,1],[0,2]],prompts:['Giữa cổ chân','Gót chân','Đầu bàn chân']}
  return null
 }
 function jointImage(canvas,previous){
  const width=canvas.videoWidth||canvas.width,height=canvas.videoHeight||canvas.height
  const ratio=288/Math.max(width,height)
  const w=Math.max(1,Math.round(width*ratio)),h=Math.max(1,Math.round(height*ratio))
  const c=previous||document.createElement('canvas');if(c.width!==w||c.height!==h){c.width=w;c.height=h}
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(canvas,0,0,w,h)
  const rgba=ctx.getImageData(0,0,w,h).data,gray=new Uint8Array(w*h)
  for(let i=0;i<gray.length;i++)gray[i]=(rgba[4*i]*77+rgba[4*i+1]*150+rgba[4*i+2]*29)>>8
  return {w,h,gray,canvas:c}
 }
 // Zero-mean normalized patch matching; reject flat patches, ambiguous matches and reverse mismatch.

 function jointMatch(a,b,p,radius=15){
  if(!a||a.w!==b.w||a.h!==b.h)return null
  const {w,h}=a,x=Math.round(p.x*w),y=Math.round(p.y*h),half=6
  if(x<half||x>=w-half||y<half||y>=h-half)return null
  const offsets=new Int32Array(49),samples=new Float32Array(49);let count=0,sum=0,sq=0
  for(let dy=-half;dy<=half;dy+=2)for(let dx=-half;dx<=half;dx+=2){const o=dy*w+dx,n=a.gray[y*w+x+o];offsets[count]=o;samples[count++]=n;sum+=n;sq+=n*n}
  const mean=sum/count,variance=sq-sum*mean;if(variance<count*20)return null
  for(let i=0;i<count;i++)samples[i]-=mean
  const minX=Math.max(half,x-radius),maxX=Math.min(w-half-1,x+radius),minY=Math.max(half,y-radius),maxY=Math.min(h-half-1,y+radius)
  const cols=maxX-minX+1,rows=maxY-minY+1,scores=new Float32Array(cols*rows);scores.fill(-1)
  let best=-1,bx=0,by=0
  for(let yy=minY;yy<=maxY;yy++)for(let xx=minX;xx<=maxX;xx++){
   let s=0,ss=0,cross=0,base=yy*w+xx
   for(let i=0;i<count;i++){const z=b.gray[base+offsets[i]];s+=z;ss+=z*z;cross+=samples[i]*z}
   const v=ss-s*s/count;if(v<count*20)continue
   const score=cross/Math.sqrt(variance*v);scores[(yy-minY)*cols+xx-minX]=score
   if(score>best){best=score;bx=xx;by=yy}
  }
  let second=-1
  for(let yy=minY;yy<=maxY;yy++)for(let xx=minX;xx<=maxX;xx++)if((xx-bx)**2+(yy-by)**2>9)second=Math.max(second,scores[(yy-minY)*cols+xx-minX])
  if(best<.84||best-second<.035)return null
  return {...p,x:bx/w,y:by/h,visibility:.9,score:best}
 }
 function jointFlow(a,b,points){
  const mapped=points.map(p=>{
   if(!p)return null
   function checked(q){
    const next=jointMatch(a,b,q),back=next&&jointMatch(b,a,next,15)
    return back&&Math.hypot((back.x-q.x)*a.w,(back.y-q.y)*a.h)<2.6?next:null
   }
   const direct=checked(p);if(direct)return direct
   // Nearby texture can be more stable than the centre of a smooth joint.
   const moves=[]
   for(const [dx,dy] of [[-7,0],[7,0],[0,-7],[0,7]]){
    const q={...p,x:p.x+dx/a.w,y:p.y+dy/a.h},next=checked(q)
    if(next)moves.push([(next.x-q.x)*a.w,(next.y-q.y)*a.h])
   }
   let group=[]
   for(const m of moves){const near=moves.filter(n=>Math.hypot(n[0]-m[0],n[1]-m[1])<=2.5);if(near.length>group.length)group=near}
   if(group.length<2)return null
   return {...p,x:p.x+group.reduce((s,m)=>s+m[0],0)/group.length/a.w,y:p.y+group.reduce((s,m)=>s+m[1],0)/group.length/a.h,visibility:.85}
  })
  return mapped
 }
 function jointValid(spec,points,w,h,margin=-.012){
  if(!points||points.length!==spec.ids.length||points.some(p=>!inFrame(p,margin)))return false
  return spec.links.every(([a,b])=>Math.hypot((points[a].x-points[b].x)*w,(points[a].y-points[b].y)*h)>(spec.ids[b]===29?3:9))
 }

 // Specialist models are optional, versioned and fail closed. No camera frames leave this device.
 function specialistGate(entry,spec){
  if(!entry||entry.status!=='technical-validated'||!['side-heatmaps-v1','region-heatmaps-v2','region-cascade-v3'].includes(entry.layout)||entry.region!==spec.kind||entry.inputSize!==192||(entry.layout!=='region-cascade-v3'&&entry.heatmapSize!==48)||entry.points!==spec.ids.length)return false
  if(!/^[a-z0-9_-]+\.onnx$/.test(entry.file||'')||!(/^[a-f0-9]{64}$/).test(entry.sha256||'')||!Number.isFinite(entry.threshold)||entry.threshold<.65||entry.threshold>.95)return false
  // A crop benchmark alone cannot qualify the new architecture for release.
  if(entry.layout==='region-cascade-v3'&&(!entry.realCloseup||entry.realCloseup.subjectDisjoint!==true||entry.realCloseup.sessionDisjoint!==true||!Number.isInteger(entry.realCloseup.subjects)||entry.realCloseup.subjects<30||entry.rigRegistrationValidated!==true||!['ios','android'].every(k=>entry.deviceTest?.[k]?.passed===true)))return false
  const evidence=entry.layout==='region-cascade-v3'?entry.realCloseup.metrics:entry.metrics
  return ['val','test'].every(key=>{const m=evidence?.[key];return m&&['left','right','negatives'].every(k=>Number.isInteger(m[k])&&m[k]>=100)&&['pck5','recallLeft','recallRight','precision','falsePositiveRate'].every(k=>Number.isFinite(m[k])&&m[k]>=0&&m[k]<=1)&&m.pck5>=.90&&m.recallLeft>=.85&&m.recallRight>=.85&&m.precision>=.95&&m.falsePositiveRate<=.05})
 }
 function specialistDecode(data,spec,map,threshold,selected='',neutral=false){
  const size=48,count=spec.ids.length,area=size*size
  if(data.length!==(neutral?1:2)*count*area||neutral&&!['l','r'].includes(selected))return null
  const candidates=[]
  for(let s=0;s<2;s++){
   const key=s?'r':'l';if(selected&&selected!==key)continue
   const pts=[]
   for(let i=0;i<count;i++){
    const offset=((neutral?0:s)*count+i)*area;let best=-1,index=-1
    for(let j=0;j<area;j++){const score=data[offset+j];if(Number.isFinite(score)&&score>best){best=score;index=j}}
    if(index<0||best<threshold||best>1.001)break
    const x=index%size,y=Math.floor(index/size);let sx=0,sy=0,total=0
    for(let yy=Math.max(0,y-1);yy<=Math.min(size-1,y+1);yy++)for(let xx=Math.max(0,x-1);xx<=Math.min(size-1,x+1);xx++){
     const q=Math.max(0,data[offset+yy*size+xx]-best*.5);sx+=xx*q;sy+=yy*q;total+=q
    }
    const px=((total?sx/total:x)+.5)*192/size,py=((total?sy/total:y)+.5)*192/size
    pts.push({x:(px-map.x)/map.w,y:(py-map.y)/map.h,z:0,visibility:best,presence:best})
   }
   if(pts.length===count&&jointValid(spec,pts,map.iw,map.ih))candidates.push({side:key,pts,confidence:Math.min(...pts.map(p=>p.visibility))})
  }
  candidates.sort((a,b)=>b.confidence-a.confidence)
  if(!candidates.length||(!selected&&candidates.length>1&&candidates[0].confidence-candidates[1].confidence<.08))return null
  const {side,pts}=candidates[0],landmarks=Array.from({length:33},()=>({x:0,y:0,z:0,visibility:0,presence:0}))
  pts.forEach((p,i)=>landmarks[spec.ids[i]+(side==='r'?1:0)]=p)
  return {landmarks:[landmarks],specialist:true}
 }
 // Map local normalized coordinates back through letterbox and a possible ROI.
 function cascadeDecode(presence,coords,spec,map,threshold,selected){
  const n=spec.ids.length,confidence=presence?.[0]
  if(!['l','r'].includes(selected)||presence?.length!==1||!Number.isFinite(confidence)||confidence<threshold||confidence>1||coords?.length!==2*n)return null
  const pts=[]
  for(let i=0;i<n;i++){
   const u=coords[2*i],v=coords[2*i+1]
   if(!Number.isFinite(u)||!Number.isFinite(v)||u<0||u>1||v<0||v>1)return null
   pts.push({x:(192*u-map.x)/map.w,y:(192*v-map.y)/map.h,z:0,visibility:confidence,presence:confidence})
  }
  if(!jointValid(spec,pts,map.iw,map.ih))return null
  const landmarks=Array.from({length:33},()=>({x:0,y:0,z:0,visibility:0,presence:0}))
  pts.forEach((p,i)=>landmarks[spec.ids[i]+(selected==='r'?1:0)]=p)
  return {landmarks:[landmarks],specialist:true,localAnchors:true}
 }
 function jointROI(points,iw,ih){
  if(!points?.length||!iw||!ih)return null
  const xs=points.map(p=>p.x*iw),ys=points.map(p=>p.y*ih)
  const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys)
  const size=Math.max(r-l,b-t)*2.1
  if(!Number.isFinite(size)||size<50||size>Math.max(iw,ih)*.88)return null
  const w=Math.min(iw,size),h=Math.min(ih,size)
  const x=Math.max(0,Math.min(iw-w,(l+r-w)/2)),y=Math.max(0,Math.min(ih-h,(t+b-h)/2))
  return {x,y,w,h}
 }
 async function openJointSpecialist(spec,signal){
  const base=new URL('joint-ai/',document.baseURI),get=async path=>{const res=await fetch(new URL(path,base),{signal,cache:'no-cache'});if(!res.ok)throw Error('joint AI asset '+res.status);return res}
  const manifest=await (await get('manifest.json')).json(),entry=manifest.models?.[spec.kind]
  if(manifest.schema!==1||!specialistGate(entry,spec))return null
  const cascade=entry.layout==='region-cascade-v3',neutral=cascade||entry.layout==='region-heatmaps-v2'
  const bytes=await (await get(entry.file)).arrayBuffer()
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
  if(hash!==entry.sha256||signal?.aborted)throw Error('Joint AI model verification failed')
  const ort=await import(new URL('vendor/ort.min.mjs',base).href)
  ort.env.wasm.wasmPaths=new URL('vendor/',base).href;ort.env.wasm.numThreads=1
  const session=await ort.InferenceSession.create(bytes,{executionProviders:['wasm'],graphOptimizationLevel:'all'})
  if(signal?.aborted||session.inputNames.length!==1||session.inputNames[0]!=='image'||!(cascade?['presence','points'].every(k=>session.outputNames.includes(k)):session.outputNames.includes('heatmaps'))){await session.release();throw Error('Joint AI model contract mismatch')}
  const canvas=document.createElement('canvas');canvas.width=canvas.height=192
  const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true}),plane=192*192,data=new Float32Array(3*plane)
  let closed=false
  return {
   requiresSide:neutral,
   async run(input,selected,roi){
    if(closed)return null
    const crop=cascade&&roi?roi:{x:0,y:0,w:input.width,h:input.height}
    const k=192/Math.max(crop.w,crop.h),w=crop.w*k,h=crop.h*k,x=(192-w)/2,y=(192-h)/2
    const map={x:x-crop.x*k,y:y-crop.y*k,w:input.width*k,h:input.height*k,iw:input.width,ih:input.height}
    ctx.fillStyle='#808080';ctx.fillRect(0,0,192,192);ctx.drawImage(input,crop.x,crop.y,crop.w,crop.h,x,y,w,h)
    const rgba=ctx.getImageData(0,0,192,192).data,mean=[.485,.456,.406],sd=[.229,.224,.225]
    for(let c=0;c<3;c++)for(let i=0;i<plane;i++)data[c*plane+i]=(rgba[i*4+c]/255-mean[c])/sd[c]
    const result=await session.run({image:new ort.Tensor('float32',data,[1,3,192,192])}),out=result.heatmaps
    try{
     if(cascade){
      if(result.presence?.dims.join(',')!=='1,1'||result.points?.dims.join(',')!==[1,spec.ids.length,2].join(','))throw Error('Joint cascade output dimensions')
      return cascadeDecode(result.presence.data,result.points.data,spec,map,entry.threshold,selected)
     }
     if(!out||out.dims.join(',')!==[1,(neutral?1:2)*spec.ids.length,48,48].join(','))throw Error('Joint AI heatmap dimensions')
     return specialistDecode(out.data,spec,map,entry.threshold,selected,neutral)
    }finally{for(const v of Object.values(result))v.dispose?.()}
   },
   close(){if(!closed){closed=true;Promise.resolve(session.release()).catch(console.warn)}}
  }
 }

 function createLocalJointTracker(spec,canvas,state,sideControl){
  if(!spec)return null
  const article=canvas.closest('article'),bar=document.createElement('div'),side=document.createElement('select'),action=document.createElement('button'),reset=document.createElement('button')
  bar.setAttribute('aria-label','Theo dõi khớp cận cảnh');bar.style.cssText='position:absolute;z-index:21;top:8px;left:8px;display:flex;gap:6px;flex-wrap:wrap;max-width:calc(100% - 16px);padding:5px;border-radius:12px;background:rgba(18,28,38,.76);backdrop-filter:blur(10px);color:white;font:12px system-ui'
  for(const [value,label] of [['','Tự chọn bên'],['l','Bên trái'],['r','Bên phải']])side.add(new Option(label,value))
  side.setAttribute('aria-label','Bên cơ thể');side.value=sideControl?.value||''
  for(const el of [side,action,reset])el.style.cssText='font:600 12px system-ui;color:white;background:#263b49;border:1px solid #7b929e;border-radius:8px;padding:9px;min-height:36px;cursor:pointer'
  action.type=reset.type='button';action.textContent='Đặt mốc';reset.textContent='Tìm lại';bar.append(side,action,reset);article.append(bar)
  let previous=null,points=null,candidate=null,generation=0,scan=0,lockedSide='',manual=false,taps=null,attempt=0,lastPose=0,lastFrame=0,flowReady=false,frameCanvas=null,pad=document.createElement('canvas'),transform=null,view=null,status='Đưa vùng khớp và hai đoạn liền kề vào khung'
  const clear=()=>{generation++;candidate=null;scan=0;previous=points=null;lockedSide='';manual=false;taps=null;lastPose=lastFrame=0;flowReady=false;attempt=0;action.textContent='Đặt mốc';status='Đang tìm khớp cận cảnh…'}
  let specialist=null,specialistState='loading',disposed=false,lastInference=0,inferenceMs=0
  const abort=new AbortController(),deadline=setTimeout(()=>abort.abort(),8000)
  openJointSpecialist(spec,abort.signal).then(model=>{
   if(disposed){model?.close();return}
   specialist=model;specialistState=model?'ready':'missing';if(model){clear();action.hidden=true;action.style.display='none'}
  }).catch(e=>{if(!disposed){specialistState='missing';console.warn('Joint AI unavailable',e)}}).finally(()=>clearTimeout(deadline))
  function startManual(){
   if(!side.value)side.value=lockedSide||'l'
   if(sideControl){sideControl.value=side.value;sideControl.dispatchEvent(new Event('input',{bubbles:true}))}
   clear();manual=true;taps=[];action.textContent='Hủy đặt mốc';status='Chạm 1/'+spec.ids.length+': '+spec.prompts[0]
  }
  action.onclick=()=>taps?clear():startManual();reset.onclick=clear
  side.onchange=()=>{if(sideControl){sideControl.value=side.value;sideControl.dispatchEvent(new Event('input',{bubbles:true}))}clear()}
  function tap(e){
   if(!taps||!view)return
   e.preventDefault();e.stopImmediatePropagation()
   const box=canvas.getBoundingClientRect(),sx=(e.clientX-box.left)*view.w/box.width,sy=(e.clientY-box.top)*view.h/box.height
   const x=.5-(sx-view.w/2)/(view.vw*view.k),y=.5+(sy-view.h/2)/(view.vh*view.k)
   if(x<.012||x>.988||y<.012||y>.988)return
   taps.push({x,y,z:0,visibility:.9})
   if(taps.length<spec.ids.length){status='Chạm '+(taps.length+1)+'/'+spec.ids.length+': '+spec.prompts[taps.length];return}
   if(!jointValid(spec,taps,view.vw,view.vh)){taps=[];status='Mốc quá gần nhau. Chạm lại: '+spec.prompts[0];return}
   points=taps;taps=null;lockedSide=side.value;previous=null;lastFrame=0;action.textContent='Đặt lại mốc';status='Theo dõi theo mốc · ước tính 2D'
  }
  canvas.addEventListener('pointerdown',tap,true)
  // The side can be chosen while the camera runs, as a scenario does.
  const follow=()=>{if(sideControl&&!manual&&!taps&&side.value!==sideControl.value){side.value=sideControl.value;clear()}}
  return {
   async infer(input,now){
    follow()
    if(!specialist)return {handled:false}
    transform=null
    if(specialist.requiresSide&&!side.value)return {handled:true,result:null}
    if(now-lastInference<Math.max(70,inferenceMs*1.25)&&(flowReady||!points))return {handled:true,result:null}
    lastInference=now
    try{const t=performance.now(),epoch=generation,roi=points&&flowReady&&++scan%5!==0?jointROI(points,input.width,input.height):null,result=await specialist.run(input,side.value||lockedSide,roi);inferenceMs=inferenceMs*.65+(performance.now()-t)*.35;return {handled:true,result:epoch===generation&&!disposed?result:null}}catch(e){
     console.warn('Joint AI inference failed',e);specialist?.close();specialist=null;specialistState='missing';clear();action.hidden=false;action.style.display='';return {handled:false}
    }
   },
   prepare(input,now){
    transform=null
    if(manual)return null
    // Search in blocks so that consecutive acquisition frames share coordinates.
    if(!points&&(!candidate||now-candidate.time>1000))attempt++
    if(Math.floor((attempt-1)/8)%2===1){
     const [w,h]=workSize(input.width*1.65,input.height*1.65)
     if(pad.width!==w||pad.height!==h){pad.width=w;pad.height=h}
     const ctx=pad.getContext('2d',{alpha:false}),x=Math.round((w-input.width)/2),y=Math.round((h-input.height)/2)
     ctx.fillStyle='#808080';ctx.fillRect(0,0,w,h);ctx.drawImage(input,x,y)
     transform={x,y,w,h,iw:input.width,ih:input.height};return pad
    }
    return input
   },
   track(result,input,now){
    const img=jointImage(input,frameCanvas);frameCanvas=img.canvas
    let detected=null,detectedSide='',best=-Infinity,missed=false
    if(!manual&&result){
     const lm=result.landmarks?.[0]
     for(const s of ['l','r']){
      if((side.value&&side.value!==s)||(lockedSide&&lockedSide!==s))continue
      const off=s==='r'?1:0,pts=spec.ids.map(id=>{
       const p=lm?.[id+off];if(!p||Math.min(p.visibility??0,p.presence??1)<(points ? .41 : .57))return null
       return transform?{...p,x:(p.x*transform.w-transform.x)/transform.iw,y:(p.y*transform.h-transform.y)/transform.ih,z:p.z*transform.w/transform.iw}:p
      })
      if(!jointValid(spec,pts,img.w,img.h,.1))continue
      const score=pts.reduce((a,p)=>a+p.visibility,0)- (points?pts.reduce((a,p,i)=>a+Math.hypot(p.x-points[i].x,p.y-points[i].y),0)*3:0)
      if(score>best){best=score;detected=pts;detectedSide=s}
     }
    }
    const flow=points&&previous&&now-lastFrame<450?jointFlow(previous,img,points):null
    const goodFlow=jointValid(spec,flow,img.w,img.h)&&spec.links.every(([a,b])=>{
     const dist=(p)=>Math.hypot((p[a].x-p[b].x)*img.w,(p[a].y-p[b].y)*img.h)
     const ratio=dist(flow)/dist(points);return ratio>.65&&ratio<1.55
    })
    flowReady=!!goodFlow
    if(detected){
     if(points&&goodFlow&&detectedSide===lockedSide&&detected.some((p,i)=>Math.hypot((p.x-flow[i].x)*img.w,(p.y-flow[i].y)*img.h)>img.w*.20))detected=null
    }
    // Require two coherent AI observations for acquisition/reacquisition. A
    // single hallucinated landmark set must not attach the anatomy.
    if(detected&&!points){
     const consistent=candidate&&candidate.side===detectedSide&&now-candidate.time<1000&&detected.every((p,i)=>Math.hypot((p.x-candidate.pts[i].x)*img.w,(p.y-candidate.pts[i].y)*img.h)<Math.max(img.w,img.h)*.14)
     candidate={side:detectedSide,time:now,pts:detected}
     if(!consistent)detected=null
    }
    if(detected){
     candidate=null
     points=detected
     lockedSide=detectedSide;lastPose=now;status=result?.specialist?'AI khớp chuyên biệt · tự động (2D)':'AI toàn thân dự phòng · tự động'
    }else if(goodFlow&&(manual||now-lastPose<900)){points=flow;status=manual?'Theo dõi theo mốc · ước tính 2D':'Theo dõi chuyển động cục bộ'}
    else if(points&&now-lastPose<900)missed=true
    else if(points&&!previous){status='Đang khóa mốc theo hình ảnh…'}
    else if(!taps){points=null;lockedSide='';if(manual){manual=false;action.textContent='Đặt mốc';status='Mất mốc. Chạm Đặt mốc hoặc giữ camera ổn định'}else status=candidate&&now-candidate.time<1000?'Đang xác nhận khớp…':specialist?'AI khớp: chưa nhận diện đủ điểm. Giữ vùng khớp trong khung':'Chưa đủ mốc. Đưa khớp vào khung hoặc chọn Đặt mốc'}
    previous=img;lastFrame=now
    // Report the miss; the stabilizer decides how long to hold and fade.
    if(!points||missed||taps)return {landmarks:[],localRegion:true}
    const landmarks=Array.from({length:33},()=>({x:0,y:0,z:0,visibility:0})),offset=lockedSide==='r'?1:0
    points.forEach((p,i)=>landmarks[spec.ids[i]+offset]={...p,visibility:Math.max(.7,p.visibility)})
    return {landmarks:[landmarks],localRegion:true}
   },
   draw(ctx,w,h,vw,vh,k){
    view={w,h,vw,vh,k}
    if(!taps)return
    ctx.save();ctx.strokeStyle='#8deaff';ctx.fillStyle='#8deaff';ctx.lineWidth=2
    for(let i=0;i<taps.length;i++){const p=taps[i],x=w/2+(.5-p.x)*vw*k,y=h/2+(p.y-.5)*vh*k;ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);ctx.stroke();ctx.fillText(String(i+1),x+10,y-10)}
    ctx.restore()
   },
   get manual(){return manual||!!taps},
   get status(){if(specialist?.requiresSide&&!side.value)return 'Chọn bên trái hoặc bên phải của bệnh nhân';return specialistState==='loading'?'Đang kiểm tra AI chuyên biệt · '+status:specialistState==='missing'?'Chưa có model chuyên biệt · '+status:status},
   close(){disposed=true;abort.abort();clearTimeout(deadline);specialist?.close();specialist=null;canvas.removeEventListener('pointerdown',tap,true);bar.remove();clear()}
  }
 }

export function setupAR({net,body,T,scene,canvas,r,mats,orbit,rotate,draw,setLive}){
 const $=s=>document.querySelector(s),video=$('video'),button=$('#camera'),state=$('#state'),ring=$('#ring'),mode=$('#mode'),fit=$('#fit'),tags=$('#tags')
 const V=T.Vector3,world=new T.Scene(),cam=new T.OrthographicCamera(0,1,1,0,-5000,5000)
 const head=new T.Group(),eye=new T.Group()
 head.add(eye);world.add(head)
 eye.position.set(0,9,-72)
 for(const m of scene.children)eye.add(m.clone())
 // Keep the upper skull independent of lower-face proportions.
 const arMaterials=mats.map(m=>{
  const material=m.clone()
  material.uniforms.crown={value:1}
  material.uniforms.bite={value:0}
  material.uniforms.chinShift={value:0}
  material.vertexShader='uniform float crown,bite,chinShift;'+material.vertexShader.replace('vec4(position,1.)',`vec4(position.x,
   position.y+max(position.y+9.,0.)*(crown-1.)
   +bite*smoothstep(24.,73.,-position.y)*(1.-smoothstep(76.,103.44,-position.y))*smoothstep(10.,65.,position.z)
   +chinShift*smoothstep(79.,103.44,-position.y)*smoothstep(30.,67.,position.z),
   position.z,1.)`)
  material.fragmentShader=material.fragmentShader.replace('.48+.38*key+1.3*rim','.065+.18*key+1.7*rim').replace('if(x)color+=rim*(ink+.37);','if(x){color=mix(ink*.30,ink*1.25,key)*(.4+.6*shade)+rim*(ink+vec3(.78));}')
  return material
 })
 for(const m of eye.children)m.material=arMaterials[m.userData.layer]
 let shapeJaw,faceRig,geometryReady,running
 const back=$('#back')
 const layers=[0,1,2].map(i=>scene.children.find(m=>m.userData.layer===i))
 const overlay=$('#expression'),ctx=overlay.getContext('2d')
 let lastFace=-Infinity,opening=null
 let neutral=null,locked=false,calibrating=0
 $('#calibrate').onclick=()=>{calibrating=8;locked=false}
 const brainPink=new T.Color('#ff819e'),boneBlue=new T.Color('#b3d4ff'),ivory=new T.Color('#ffe8c9')
 const handMaterial=arMaterials[0].clone()
 handMaterial.uniforms.crown.value=1
 const hands=[0,1].map(()=>{
  const group=new T.Group();world.add(group)
  for(const [end,start,pos,indices,length] of bones){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   g.setAttribute('ao',new T.Float32BufferAttribute(Array(pos.length/3).fill(1),1))
   g.setIndex(indices);g.computeVertexNormals()
   const m=new T.Mesh(g,handMaterial);m.userData={end,start,length};m.renderOrder=5;group.add(m)
  }
  return group
 })
fit.innerHTML='<h2>CĂN CHỈNH CAMERA</h2>'
 const controls={}
 for(const [key,title,min,max,initial] of [
 ['opacity','Độ đậm lớp phủ',10,100,56],['radius','Bán kính vùng soi',10,75,41],['edge','Mờ viền',0,60,9],
 ['jawWidth','Độ rộng góc hàm',75,145,100],['jawDrop','Hạ góc hàm',-15,18,0],
 ['size','Kích thước đầu',65,140,100],['width','Chiều rộng',65,140,100],['height','Chiều cao',65,140,100],['depth','Chiều sâu',65,140,100],
 ['dx','Trái / phải',-30,30,0],['dy','Lên / xuống',-30,30,0],['handSize','Kích thước chi tiết bàn tay',50,170,84]]){
 const label=document.createElement('label'),input=document.createElement('input')
 label.htmlFor=key;label.innerHTML=title+'<output></output>'
 Object.assign(input,{type:'range',min,max,defaultValue:String(initial),id:key})
 input.oninput=()=>label.lastChild.value=input.value+(key==='jawDrop'?' mm mô hình':'%');input.oninput()
 const jawControl=key.startsWith('jaw')
 const container=jawControl?$('#jawFit'):fit
 container.append(label,input);controls[key]=input
 if(jawControl){
  try{input.value=localStorage.getItem('fit-'+key)??input.defaultValue;input.oninput()}catch{}
  input.onchange=()=>{try{localStorage.setItem('fit-'+key,input.value)}catch{}}
 }
 }
 $('#jawReset').onclick=()=>{for(const i of [controls.jawWidth,controls.jawDrop]){i.value=i.defaultValue;i.oninput();i.onchange()}}
 const val=k=>controls[k].value/100
 const reset=document.createElement('button');reset.textContent='Đặt lại căn chỉnh';fit.append(reset)
 reset.onclick=()=>{for(const i of Object.values(controls)){i.value=i.defaultValue;i.oninput();i.onchange?.()}drag=[.5,.5]}
 // What this device could keep up with. Remembered while the page is open.
 const meter=measuring()
 const budget=quality({light:matchMedia('(max-width:720px)').matches||navigator.maxTouchPoints>1,software:drawsInSoftware(r.getContext()),ratio:devicePixelRatio,memory:remembered})
 let localJoint,detectors,handDetector,session=0,active=false,drag=[.5,.5],last=-1
 function move(e){
 if(!active||mode.value!=='drag')return
 const b=canvas.getBoundingClientRect()
 drag=[(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height]
 }
 canvas.addEventListener('pointerdown',e=>{if(active){canvas.setPointerCapture(e.pointerId);move(e)}})
 canvas.addEventListener('pointermove',e=>{if(e.buttons)move(e)})
 async function load(){
 const mp=await import('./vision_bundle.mjs')
 const files=await mp.FilesetResolver.forVisionTasks('./wasm')
 const options=name=>({baseOptions:{modelAssetPath:'./'+name+'.task'},runningMode:'VIDEO'})
 const face=await mp.FaceLandmarker.createFromOptions(files,{...options('face'),outputFacialTransformationMatrixes:true,outputFaceBlendshapes:true})
 try{return [face,await mp.HandLandmarker.createFromOptions(files,{...options('hand'),numHands:2})]}
 catch(e){face.close();throw e}
 }
 async function loadHand(){
  const mp=await import('./vision_bundle.mjs')
  const files=await mp.FilesetResolver.forVisionTasks('./wasm')
  handDetector=await mp.HandLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:'./hand.task'},runningMode:'VIDEO',numHands:2})
  return handDetector
 }
 const scan=scanner({T,canvas,scene,body,net,r,video,jointImage,jointFlow})
 const toggle=$('#scanToggle'),panel=$('#scanPanel'),facing=$('#scanFacing')
 let manual=false
 window.endTrauma=()=>{if(active)stop()}
 function stop(message=''){
 net.rich=false;net.room=null
 scan.stop();panel.hidden=true;manual=false
 toggle.textContent='◎ Quét tự do';toggle.setAttribute('aria-pressed','false')
 video.style.transform=video.style.objectFit=''
 window.smartXrayLoading?.(false)

 localJoint?.close();localJoint=null
 $('#torsoFit').hidden=true;running?.close();running=null;back.hidden=true;session++;active=false;setLive(false);orbit.enabled=true
 video.srcObject?.getTracks().forEach(track=>track.stop());video.srcObject=null;handDetector?.close();handDetector=null
 state.classList.remove('busy');$('#tip').classList.remove('busy');$('#adjust').hidden=true;overlay.hidden=video.hidden=ring.hidden=fit.hidden=$('#ar').hidden=true
 $('article').classList.remove('live');tags.replaceChildren()
 overlay.style.maskImage='';overlay.style.opacity='';canvas.style.maskImage='';canvas.style.opacity=''
 $('#region').disabled=false;button.textContent='Bật camera';state.hidden=!message;state.textContent=message
 if(message)window.traumaError?.(message)
 $('#help').hidden=false;draw()
 }
 button.disabled=false
 toggle.onclick=()=>{
 const next=!manual
 if(active)stop()
 manual=next
 button.click()
 }
 facing.onchange=()=>{if(manual){stop();manual=true;button.click()}}
 button.onclick=async()=>{
 if(active)return stop()
 $('#region').disabled=true;active=true;const id=++session
 state.hidden=false;state.classList.add('busy');state.textContent='Đang mở camera và bộ theo dõi…';button.textContent='Đang tải…'
 try{
 if(!navigator.mediaDevices?.getUserMedia)throw Error('HTTPS')
 if(manual)window.smartXrayFacingMode=facing.value
 const stream=await(window.smartXrayPendingStream||navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:window.smartXrayFacingMode||'environment'},width:{ideal:640},height:{ideal:480}},audio:false}));window.smartXrayPendingStream=null;const videoTrack=stream.getVideoTracks()[0];try{const caps=videoTrack.getCapabilities?.(),advanced=[];if(caps?.focusMode?.includes('continuous'))advanced.push({focusMode:'continuous'});if(caps?.exposureMode?.includes('continuous'))advanced.push({exposureMode:'continuous'});if(advanced.length)await videoTrack.applyConstraints({advanced})}catch{}
 if(id!==session)return stream.getTracks().forEach(t=>t.stop())
 video.srcObject=stream
 stream.getVideoTracks()[0].onended=()=>{if(id===session)stop('Camera đã ngắt')}
 await video.play()
 if(id!==session)return
 window.smartXrayLoading?.(false)
 state.classList.remove('busy');$('#tip').classList.remove('busy');$('#tip').textContent=''
 if(manual){
  rotate(false);orbit.enabled=false;setLive(true)
  $('article').classList.add('live');button.textContent='Tắt camera'
  const rear=stream.getVideoTracks()[0].getSettings?.().facingMode==='environment'
  if(stream.getVideoTracks()[0].getSettings?.().facingMode)facing.value=rear?'environment':'user'
  video.style.transform=facing.value==='user'?'scaleX(-1)':'none'
  video.style.objectFit='cover';video.hidden=false;back.hidden=true
  state.textContent='Quét tự do · Căn thủ công'
  panel.hidden=false;toggle.textContent='Trở về bám tự động';toggle.setAttribute('aria-pressed','true')
  $('aside').scrollTop=0;scan.start();return
 }
 state.textContent=body.active?'Đang tải bộ theo dõi thân người…':'Đang tải bộ theo dõi đầu và tay…'
 if(!body.active)geometryReady??=optimize(T,eye).catch(console.warn).then(()=>{shapeJaw=sculptJaw(eye);faceRig=rig(T,eye)})
 const fallback=()=>detectors??=load().catch(e=>{detectors=null;throw e})
 const handFallback=()=>handDetector?Promise.resolve(handDetector):loadHand().catch(e=>{handDetector=null;throw e})
 if(id!==session)return
 const raw=document.createElement('canvas'),input=document.createElement('canvas'),probe=document.createElement('canvas')
 const capture=raw.getContext('2d',{alpha:false}),small=input.getContext('2d',{alpha:false}),probeCtx=probe.getContext('2d',{willReadFrequently:true});probe.width=32;probe.height=24;let exposureFilter='none',exposureTick=0
 const preview=back.getContext('2d',{alpha:false})
 const handOnly=!!window.smartXrayHandMode||/bàn tay|cổ tay|ngón tay/i.test(window.smartXrayRegionLabel||'')
 let pose=body.active&&!handOnly?await skeleton(video,r.getContext()).catch(()=>null):null
 async function localPose(){
 const mp=await import('./vision_bundle.mjs')
 pose=await mp.PoseLandmarker.createFromOptions(await mp.FilesetResolver.forVisionTasks('./wasm'),{baseOptions:{modelAssetPath:'./pose.task'},runningMode:'VIDEO'})
 }
 if(body.active&&!handOnly&&!pose)await localPose()
 let pool=body.active&&!handOnly?pose:await (handOnly?handSkeleton(video,r.getContext()):parallel()).catch(e=>{console.warn('Tracking fallback',e);return null})
 if(id!==session){pool?.close();return}
 running=pool
 $('#rate').textContent=''
 await geometryReady
 if(!pool){if(handOnly)await handFallback();else await fallback()}
 if(id!==session)return
 rotate(false);orbit.enabled=false;setLive(true);state.classList.remove('busy');$('#tip').classList.remove('busy');$('#tip').textContent=''
 $('#torsoFit').hidden=!body.active||handOnly;$('#adjust').hidden=false;$('aside').scrollTop=0;back.hidden=fit.hidden=false;$('#ar').hidden=body.active;$('#help').hidden=true
 $('article').classList.add('live');button.textContent='Tắt camera'
 head.visible=false;last=-1;neutral=null;locked=false;calibrating=0;overlay.hidden=false
 localJoint=body.full&&!handOnly?createLocalJointTracker(localJointSpec(window.smartXrayRegionLabel),canvas,state,$('#bodySide')):null
 let outline=null,wholePose=false,scales=[]
 const live=body.active,tracker=handOnly?handTracker():stabilizer(35,{sides:true,patience:800})
 const forearms=handOnly&&/^cổ tay$/i.test(window.smartXrayRegionLabel||'')?forearmReader():null
 let shadow=0,busy=false,shownAt=0,latency=0,wobble=0,recent=[],newest=0,spacing=33,behind=2,settled=0
 const MAX_DELAY=170
 budget.settle()
 let wasDeep,waiting=null,eager=true,strain=0,effort=0
 let seen=null,shownPoints=null,cameraFrames=0,cameraMark=0
 const sun=roomLight()
 // What the picture leaves out for the body AI.
 let ease=0
 const dress=()=>{net.rich=live&&budget.rich&&ease<2;net.contacts=ease<1}
 const sharpness=()=>ease?Math.min(budget.density,1.25):budget.density
 dress()
 let pendingRatio=live?sharpness():0,inputLimit=live?(localJoint?640:720):800,history=[],timestamp=0,frames=0,mark=performance.now()
 function schedule(){
  if(id!==session)return
  const next=live?liveFrame:frame
  if(video.requestVideoFrameCallback)video.requestVideoFrameCallback(next)
  else requestAnimationFrame(next)
 }
 const fail=e=>{if(id!==session)return;console.error(e);stop('Lỗi theo dõi. Hãy bật lại camera.')}
 // Detection runs at its own pace. Every video frame is shown with the pose
 // estimated for that moment, so a slow detector no longer freezes the picture.
 function grab(){
  const [iw,ih]=workSize(video.videoWidth,video.videoHeight,inputLimit)
  if(input.width!==iw||input.height!==ih){input.width=iw;input.height=ih}
  small.filter=exposureFilter;small.drawImage(video,0,0,iw,ih);small.filter='none'
  if(++exposureTick%5)return
  probeCtx.drawImage(video,0,0,32,24)
  const pixels=probeCtx.getImageData(0,0,32,24).data
  sun.read(pixels,32,24)
  let dark=0
  for(let j=0;j<pixels.length;j+=4)if(.2126*pixels[j]+.7152*pixels[j+1]+.0722*pixels[j+2]<78)dark++
  shadow+=(dark/(pixels.length/4)-shadow)*.2
  // Hysteresis: toggling the exposure moves every landmark slightly.
  if(shadow>.36)exposureFilter='brightness(1.28) contrast(1.06)'
  else if(shadow<.26)exposureFilter='none'
 }
 async function detect(now){
  const w=input.width,h=input.height
  if(handOnly){
   let result
   if(pool)try{[result]=await pool.run(input,now,true)}catch(e){if(id!==session)return;console.warn(e);pool.close();pool=running=null}
   if(id!==session)return
   if(!result){
    const detector=await handFallback()
    if(id!==session)return
    result=detector.detectForVideo(input,now)
   }
   tracker.observe(result,now,w,h,result?.body,forearms&&result?.landmarks?.length?forearms(result.landmarks,input):null);seen=result?.landmarks?.[0]
   return
  }
  const specialty=localJoint?await localJoint.infer(input,now):null
  if(id!==session)return
  if(specialty?.handled&&pose){pose.close();pose=null;running=null}
  if(!specialty?.handled&&!pose){await localPose();if(id!==session){pose.close();return}running=pose}
  // Joints found one by one need neither a search around the picture nor a chosen side.
  const direct=!localJoint||wholePose&&!localJoint.manual
  const poseInput=specialty?.handled?null:direct?input:localJoint.prepare(input,now)
  let result=specialty?.result
  if(poseInput&&pose.run){
   try{[result]=await pose.run(poseInput,now,false)}
   catch(e){
    if(id!==session)return
    pose.close();await localPose()
    if(id!==session){pose.close();return}
    running=pose
   }
  }
  if(id!==session)return
  if(poseInput)result??=pose.detectForVideo(poseInput,now)
  outline=poseInput===input?result?.outline:null
  scales=[...scales.filter(s=>now-s.time<1000),...(result?.scale?[{time:now,scale:result.scale}]:[])]
  // Once the second detector has answered it stays in charge until it fails for good.
  if(poseInput===input&&result?.landmarks?.length)wholePose=!!result.skeleton
  if(localJoint&&(!wholePose||localJoint.manual))result=localJoint.track(result,input,now)
  tracker.observe(seen=result?.landmarks?.[0],now,w,h)
 }
 // Show the picture a fixed number of camera frames late, so that every shown frame lies
 // between two detections and the model is never guessed ahead of the body. Counting frames
 // instead of milliseconds keeps the rhythm of the camera: no frame is repeated or skipped.
 function delayed(now){
  const vw=video.videoWidth,vh=video.videoHeight
  if(newest)spacing+=(Math.min(200,now-newest)-spacing)*.08
  newest=now
  const wait=Math.min(MAX_DELAY,latency+wobble+Math.max(spacing,tracker.interval)-spacing)
  const want=Math.max(1,Math.ceil(wait/spacing-.2))
  // Changing the delay repeats or skips one frame, so only follow a lasting change.
  if(want===behind)settled=now
  else if(!settled||now-settled>(want>behind?400:2500)){behind+=Math.sign(want-behind);settled=now}
  const item=recent.length>behind+1?recent.shift():{canvas:document.createElement('canvas')}
  while(recent.length>behind+1)recent.shift()
  const c=item.canvas
  if(c.width!==vw||c.height!==vh){c.width=vw;c.height=vh}
  c.getContext('2d',{alpha:false}).drawImage(video,0,0);Object.assign(item,{time:now,w:vw,h:vh});recent.push(item)
  const shot=recent[Math.max(0,recent.length-1-behind)]
  return shot.time>=shownAt?shot:recent.find(f=>f.time>=shownAt)
 }
 // How large a metre is in the picture at this moment, if the body AI tells. 0 without news.
 function closeness(now){
  let sum=0,n=0
  for(const s of scales){const w=Math.max(0,1-Math.abs(s.time-now)/150);sum+=w*Math.log(s.scale);n+=w}
  return n?Math.exp(sum/n):0
 }
 function present(shot){
  const now=shot.time,vw=shot.w,vh=shot.h,w=canvas.clientWidth,H=canvas.clientHeight
  if(!w||!H)return
  const k=(body.full?Math.min:Math.max)(w/vw,H/vh),dt=Math.max(1,now-shownAt)
  shownAt=now
  if(back.width!==vw||back.height!==vh){back.width=vw;back.height=vh}
  if(overlay.width!==w||overlay.height!==H){overlay.width=w;overlay.height=H}
  cam.right=w;cam.top=H;cam.updateProjectionMatrix()
  if(pendingRatio){r.setPixelRatio(pendingRatio);pendingRatio=0}
  const point=p=>new V(w/2+(.5-p.x)*vw*k,H/2+(.5-p.y)*vh*k,-p.z*vw*k)
  net.room=sun.step(now)
  preview.drawImage(shot.canvas,0,0)
  canvas.style.opacity=val('opacity')
  ctx.clearRect(0,0,w,H)
  if(handOnly){
   const shown=tracker.sample(now),seen=body.trackHands(shown,point,r,cam,dt,net)
   shownPoints=shown[0]?.hand||null
   tags.replaceChildren();ring.hidden=true
   overlay.style.maskImage='none';overlay.style.opacity='1'
   state.textContent=seen?'Đang theo dõi từng khớp bàn tay':'Đưa toàn bộ bàn tay vào khung'
   return
  }
  const points=shownPoints=tracker.sample(now)
  const rear=document.body.classList.contains('rear')
  watch.frame?.(points,shot.canvas,p=>({x:w/2+(rear?p.x-.5:.5-p.x)*vw*k,y:H/2+(p.y-.5)*vh*k}),now)
  const result={landmarks:points.some(Boolean)?[points.map(p=>p||{x:0,y:0,z:0,visibility:0})]:[],localRegion:!!localJoint&&(!wholePose||localJoint.manual),outline,closeness:closeness(now)}
  const seen=body.track(result,cam,point,r,dt,net)
  localJoint?.draw(ctx,w,H,vw,vh,k)
  state.textContent=localJoint&&(!wholePose||localJoint.manual)?localJoint.status+' · '+window.smartXrayRegionLabel:(body.full?(seen?'Đang theo dõi các khớp':'Đưa các khớp của vùng soi vào khung'):seen?'Vị trí nội tạng ước tính':'Đưa hai vai hoặc hai hông vào khung')+(window.smartXrayRegionLabel?' · '+window.smartXrayRegionLabel:'')
 }
 function adapt(){
  frames++
  const elapsed=performance.now()-mark
  if(frames<4||elapsed<1000)return
  const fps=frames*1000/elapsed,density=r.getPixelRatio()
  $('#rate').textContent=Math.round(fps)+' fps'
  // How many pictures the camera delivered meanwhile. A camera in dim light is slow by itself.
  const camera=cameraFrames&&cameraMark?(cameraFrames-cameraMark)*1000/elapsed:0
  cameraMark=cameraFrames
  // Loading the body AI and the first seconds of a session stutter, whatever the picture costs. How much
  // the picture gives way to an AI on the same graphics chip is decided in body3d/share.js.
  if(bodyAI.loading||running?.deep!==wasDeep)budget.settle()
  wasDeep=running?.deep
  // Detection without a pause may take the time that drawing needs. The picture comes first.
  if(!running?.deep&&!bodyAI.loading&&eager){strain=camera>8&&fps<.85*camera?strain+1:0;if(strain>2)eager=false}
  budget.update(fps,running?.deep?0:effort,camera)
  meter?.facts({density:+density.toFixed(2),rich:net.rich,ease,engine:(running?.pace||'')+(running?.gpu?'GPU':'CPU')+(running?.light?' · bản nhẹ':'')+(running?.deep||handOnly||!live?'':' · '+bodyAI.idle),region:window.smartXrayRegionLabel,video:video.videoWidth+'x'+video.videoHeight})
  const given=live?bodyAI.ease(budget.rich):0
  if(given!==ease){ease=given;budget.settle()}
  if(sharpness()!==density)pendingRatio=sharpness()
  dress()
  frames=0;mark=performance.now()
 }
 // An answer that takes 36 ms uses only every second picture of a 33 ms camera and idles for almost half
 // the time. Slower answers follow better in the even rhythm of starting on a fresh picture.
 const idles=()=>effort>0&&effort<1.4*spacing
 // since: when this picture arrived. One that had to wait gives an older answer.
 function look(now,since=performance.now()){
  busy=true;waiting=null;grab()
  const started=performance.now()
  detect(now).then(()=>{
   const took=performance.now()-started,age=running?.deep?took:performance.now()-since
   if(!latency){latency=age;effort=took}
   meter?.detection(now,took,seen)
   wobble+=(Math.abs(age-latency)-wobble)*.1;latency+=(age-latency)*.1;effort+=(took-effort)*.1
  }).catch(fail).finally(()=>{busy=false;if(waiting&&id===session)look(waiting.now,waiting.at)})
 }
 function liveFrame(now,meta){
  if(id!==session)return
  try{
   if(video.readyState>=2&&video.currentTime!==last){
    last=video.currentTime
    // Go on with this picture as soon as the detector is free, instead of idling until the next one.
    if(busy)waiting=running?.deep||eager&&idles()?{now,at:performance.now()}:null
    else look(now)
    cameraFrames=meta?.presentedFrames||0
    const shot=delayed(now),begun=performance.now()
    present(shot);frameShown((body.full?Math.min:Math.max)(canvas.clientWidth/shot.w,canvas.clientHeight/shot.h));adapt()
    meter?.picture(now,shot.time,cameraFrames,behind,performance.now()-begun,shownPoints)
   }
   schedule()
  }catch(e){fail(e)}
 }
 async function frame(now){
 if(id!==session)return
 try{
 if(video.readyState>=2&&video.currentTime!==last){
 last=video.currentTime
 const vw=video.videoWidth,vh=video.videoHeight
 if(raw.width!==vw||raw.height!==vh){
 raw.width=back.width=vw;raw.height=back.height=vh
 }
 const ratio=Math.min(1,inputLimit/Math.max(vw,vh))
 if(input.width!==Math.round(vw*ratio)||input.height!==Math.round(vh*ratio)){
 input.width=Math.round(vw*ratio);input.height=Math.round(vh*ratio)
 }
 capture.drawImage(video,0,0);if(++exposureTick%5===0){probeCtx.drawImage(raw,0,0,32,24);const pixels=probeCtx.getImageData(0,0,32,24).data;let shadows=0;for(let j=0;j<pixels.length;j+=4)if(.2126*pixels[j]+.7152*pixels[j+1]+.0722*pixels[j+2]<78)shadows++;const ratio=shadows/(pixels.length/4);exposureFilter=ratio>.38?'brightness(1.28) contrast(1.06)':ratio>.2?'brightness(1.14) contrast(1.03)':'none'}small.filter=exposureFilter;small.drawImage(raw,0,0,input.width,input.height);small.filter='none'
 const trackHands=$('#hands').checked||mode.value==='finger'
 let result
 if(pool)try{result=await pool.run(input,now,trackHands)}catch(e){if(id!==session)return;console.warn(e);pool.close();pool=running=null}
 if(id!==session)return
 const [face,hand]=result?[]:await fallback()
 if(id!==session)return
 const [f,h]=result||[face.detectForVideo(input,now),trackHands?hand.detectForVideo(input,now):null]
 const dt=Math.max(1,now-timestamp);timestamp=now
 history=smoothHands(history,h?.landmarks||[],dt)
 if(pendingRatio){r.setPixelRatio(pendingRatio);pendingRatio=0}
 preview.drawImage(raw,0,0)
 paint(f,history,dt)
 frames++
 if(frames>=4&&performance.now()-mark>1000){
 const fps=frames*1000/(performance.now()-mark)
 $('#rate').textContent=Math.round(fps)+' fps'
 const density=r.getPixelRatio()
 if(!localJoint&&fps<17)inputLimit=Math.max(512,inputLimit-104)
 if(!localJoint&&fps>27)inputLimit=Math.min(800,inputLimit+104)
 if(fps<17&&density>.8)pendingRatio=Math.max(.8,density-.2)
 if(fps>27&&density<Math.min(devicePixelRatio,1.25))pendingRatio=Math.min(density+.1,devicePixelRatio,1.25)
 frames=0;mark=performance.now()
 }
 }
 schedule()
 }catch(e){if(id!==session)return;console.error(e);stop('Lỗi theo dõi. Hãy bật lại camera.')}
 }
 schedule()
 }catch(e){if(id!==session)return
 console.error(e)
 stop(e.name==='NotAllowedError'?'Hãy cho phép truy cập camera trong trình duyệt.':!video.srcObject?'Không mở được camera. Kiểm tra thiết bị và HTTPS.':'Không tải được bộ theo dõi. Hãy thử lại trên GitHub Pages.')
 }
 }
 window.addEventListener('pagehide',()=>stop())
 const flip=$('#flipCamera');if(flip)flip.onclick=()=>{if(manual){facing.value=facing.value==='user'?'environment':'user';facing.onchange();return}const restart=active;if(restart)button.click();const currentFacing=window.smartXrayFacingMode||'environment';window.smartXrayFacingMode=currentFacing==='environment'?'user':'environment';flip.textContent=window.smartXrayFacingMode==='environment'?'Camera trước':'Camera sau';const request=navigator.mediaDevices?.getUserMedia({video:{facingMode:{ideal:window.smartXrayFacingMode},width:{ideal:640},height:{ideal:480}},audio:false});window.smartXrayPendingStream=request;request?.catch(()=>{if(window.smartXrayPendingStream===request)window.smartXrayPendingStream=null});if(restart)button.click();else button.click()}
 return scan
 function paint(f,h,dt){
 const w=canvas.clientWidth,H=canvas.clientHeight,vw=video.videoWidth,vh=video.videoHeight
 const scale=Math.max(w/vw,H/vh),W=vw*scale,B=vh*scale
 const point=p=>new V(w/2+(.5-p.x)*W,H/2+(.5-p.y)*B,-p.z*W)
 cam.right=w;cam.top=H;cam.updateProjectionMatrix()
 const lm=f.faceLandmarks[0],matrix=f.facialTransformationMatrixes[0]
 let center=[.5,.5]
 if(overlay.width!==w||overlay.height!==H){overlay.width=w;overlay.height=H}
 ctx.clearRect(0,0,w,H)
 tags.replaceChildren()
 const notes=[]
 for(const [i,m] of arMaterials.entries()){
  for(const k of ['x','ink','brightness','strength'])m.uniforms[k].value=mats[i].uniforms[k].value
 }
 if(mats[0].uniforms.x.value){
  arMaterials[1].uniforms.ink.value=brainPink
  arMaterials[1].uniforms.strength.value*=1.25
  arMaterials[0].uniforms.ink.value=boneBlue
 }
 for(const k of ['x','ink','brightness','strength'])handMaterial.uniforms[k].value=arMaterials[0].uniforms[k].value
 handMaterial.uniforms.ink.value=ivory;handMaterial.uniforms.strength.value*=1.65
 if(lm&&matrix){
 const now=performance.now()
 if(!head.visible)opening=null
 if(!head.visible&&now-lastFace>900){neutral=null;locked=false;opening=null}
 lastFace=now
 const P=lm.map(point)
 const scores=Object.fromEntries((f.faceBlendshapes?.[0]?.categories||[]).map(c=>[c.categoryName,c.score]))
 const score=k=>scores[k]||0
 // Stable orbital anchors, independent of gaze and lid closure.
 const a=P[33].clone().lerp(P[133],.5),b=P[263].clone().lerp(P[362],.5)
 const mid=a.clone().lerp(b,.5)
 const faceWidth=P[234].distanceTo(P[454])
 const unit=.54*a.distanceTo(b)/62+.30*faceWidth/145+.16*P[33].distanceTo(P[263])/92
 const mirror=new T.Matrix4().makeScale(-1,1,1)
 const rot=new T.Matrix4().fromArray(matrix.data).premultiply(mirror).multiply(mirror)
 const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(rot)).normalize()
 const local=v=>v.clone().sub(mid).applyQuaternion(q.clone().invert()).divideScalar(unit)
 const gap=Math.max(0,local(P[13]).y-local(P[14]).y)
 const closed=gap<5&&score('jawOpen')<.13
 const width=T.MathUtils.clamp(P[234].distanceTo(P[454])/unit/148,.86,1.15)
 const chin=-local(P[152]).y
 const height=T.MathUtils.clamp((chin-5-Math.max(0,gap-2)*.54)/94.44,.8,1.35)
 const bite=T.MathUtils.clamp(64+(local(P[13]).y+local(P[14]).y)*.5/height,-7,7)
 const crown=T.MathUtils.clamp((local(P[10]).y+39)/109,.86,1.16)
 const frontal=Math.abs(q.y)<.21&&Math.abs(q.x)<.22
 const profile=frontal&&closed?jawProfile(P,local,width,height):{jawWidth:1.32,jawDrop:7}
 if(!neutral)neutral={width,height,crown,bite:closed?bite:0,rest:closed?gap:2,...profile}
 if(closed&&!locked&&frontal){
  const mix=calibrating?1/(9-calibrating):.08
  for(const [k,v] of Object.entries({width,height,crown,bite,rest:gap,...profile}))neutral[k]+=(v-neutral[k])*mix
  if(calibrating>0){calibrating--;locked=calibrating===0}
 }
 $('#calibrate').textContent=locked?'Đã căn · Căn lại':calibrating?'Nhìn thẳng, khép miệng…':'Căn theo mặt tôi'
 const travel=Math.hypot(mid.x+unit*150*val('dx')-head.position.x,mid.y-unit*200*val('dy')-head.position.y)/unit
 const smooth=head.visible?response(unit*(travel+head.quaternion.angleTo(q)*80),dt,2.2):1
 const sizeGain=head.visible?response(Math.abs(head.scale.z-unit*val('size')*val('depth'))*95,dt,2.5):1
 head.quaternion.slerp(q,smooth)
 head.position.lerp(new V(mid.x+unit*150*val('dx'),mid.y-unit*200*val('dy'),0),smooth)
 head.scale.lerp(new V(val('width')*neutral.width,val('height')*neutral.height,val('depth')).multiplyScalar(unit*val('size')),sizeGain)
 center=[head.position.x/w,1-head.position.y/H]
 eye.children.forEach(m=>m.visible=layers[m.userData.layer].visible)
 const target=solveOpening((gap-neutral.rest)/neutral.height,(chin-5)/neutral.height-94.44,neutral.bite)
 if(!opening)opening=target
 const gain=1-Math.exp(-dt/30)
 opening.angle+=(target.angle-opening.angle)*gain
 opening.chinShift+=(target.chinShift-opening.chinShift)*gain
 for(const [i,m] of arMaterials.entries()){
  m.uniforms.bite.value=neutral.bite
  m.uniforms.chinShift.value=opening.chinShift
  m.uniforms.crown.value=neutral.crown/neutral.height
 }
 const angle=opening.angle
 shapeJaw(T.MathUtils.clamp(neutral.jawWidth*val('jawWidth'),.85,1.85),neutral.jawDrop+Number(controls.jawDrop.value))
 faceRig.animate(angle,score)
 if(!net.solo)trace(ctx,P,score,$('#eyes').checked,$('#lips').checked)
 head.updateMatrixWorld(true)
 for(const [layer,name,x,y,z] of [[0,'Xương trán',-32,28,80],[0,'Hàm dưới',10,-91,77],[1,'Não',16,68,28],[2,'Cơ thái dương',68,10,12]]){
 if(!window.smartXrayHandMode&&eye.children.some(m=>m.visible&&m.userData.layer===layer))notes.push([name,eye.localToWorld(name==="Hàm dưới"?faceRig.jawPoint(new V(x,y,z)):new V(x,y,z))])
 }
 }
 head.visible=!!(lm&&matrix)&&!window.smartXrayHandMode
 hands.forEach((group,i)=>{
 group.visible=!!h[i]&&$('#hands').checked&&!window.smartXrayHandMode
 if(!group.visible)return
 const P=h[i].map(point)
 const unit=.55*P[0].distanceTo(P[9])/94+.45*P[5].distanceTo(P[17])/68
 const palm=new V().crossVectors(P[5].clone().sub(P[0]),P[17].clone().sub(P[0])).normalize()
 for(const m of group.children){
 const {start,end,length}=m.userData
 const a=P[start].clone(),b=P[end].clone()
 if(!start)a.lerp(b,.28).addScaledVector(b.clone().sub(P[9]),.24)
 if([4,8,12,16,20].includes(end))b.lerp(a,.12)
 const d=b.clone().sub(a)
 m.position.copy(a).lerp(b,.5);m.position.z+=350
 m.scale.set(unit*val('handSize'),d.length()*.97/length,unit*val('handSize'))
 const y=d.normalize(),x=new V().crossVectors(y,palm)
 if(x.lengthSq()>.002){x.normalize();m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,new V().crossVectors(x,y)))}
 }
 if(window.smartXrayHandMode)notes.push(['Bàn tay · cổ tay · cơ',P[9]]);else notes.push(['Xương bàn tay',P[9]],['Đốt ngón trỏ',P[7]])
 })
 const finger=mode.value==='finger'
 if(finger&&h.length){const p=point(h[0][8]);center=[p.x/w,1-p.y/H]}
 if(mode.value==='drag')center=drag
 if(mode.value==='half')center[0]-=val('radius')*Math.min(w,H)*.89/w
 const X=center[0]*w,Y=center[1]*H,R=Math.min(w,H)*val('radius')
 ring.hidden=mode.value==='full'
 Object.assign(ring.style,{left:X+'px',top:Y+'px',width:2*R+'px',height:2*R+'px'})
 canvas.style.maskImage=ring.hidden?'none':'radial-gradient(circle at '+X+'px '+Y+'px,black '+R*(1-val('edge'))+'px, transparent '+R+'px)'
 overlay.style.maskImage=canvas.style.maskImage
 overlay.style.opacity=Math.min(1,val("opacity")*1.55)
 canvas.style.opacity=val('opacity')
 if(!net.solo&&$('#labels').checked)for(const [name,p] of notes){
 if(p.x<0||p.x>w||p.y<0||p.y>H||(!ring.hidden&&Math.hypot(p.x-X,H-p.y-Y)>R))continue
 const el=document.createElement('span');el.textContent=name
 const y=H-p.y,side=p.x<w*.48||p.x<160?1:-1
 const anchor=side===1?Math.min(w-110,p.x+Math.min(150,w*.19)):Math.max(110,p.x-Math.min(150,w*.19))
 const line=document.createElement('i')
 Object.assign(line.style,{position:'absolute',top:y+'px',left:Math.min(anchor,p.x)+'px',height:'1px',width:Math.abs(anchor-p.x)+'px',background:'#deedffbc'})
 Object.assign(el.style,{left:anchor+'px',top:y+'px',transform:side===1?'translateY(-50%)':'translate(-100%,-50%)'})
 tags.append(line,el)
 }
 state.textContent=window.smartXrayHandMode?(h.length?'Đã nhận diện '+h.length+' bàn tay · giữ tay trong khung':'Đưa toàn bộ bàn tay vào khung hình'):(finger&&!h.length?'Đưa ngón trỏ vào khung hình':!lm&&!h.length?'Đưa mặt hoặc tay vào khung hình':(lm?'Đã nhận diện mặt':'Chưa thấy mặt')+' · '+h.length+' bàn tay')+(window.smartXrayRegionLabel?' · '+window.smartXrayRegionLabel:'')
 net.render(r,world,cam,eye,head.visible)
 }
}
