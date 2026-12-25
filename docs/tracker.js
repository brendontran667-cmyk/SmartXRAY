// Classic worker because the MediaPipe WASM loader uses importScripts.
let detector
onmessage=async ({data:{kind,image,time,delegate,model}})=>{
 try{
  if(kind){
   const mp=await import('./vision_bundle.mjs')
   const files=await mp.FilesetResolver.forVisionTasks(new URL('./wasm',location.href).href)
   const options={baseOptions:{modelAssetPath:new URL((model||kind)+'.task',location.href).href,delegate:delegate||'CPU'},runningMode:'VIDEO'}
   // Keep following a body that is only partly in view instead of searching again.
   if(kind==='pose')options.minPosePresenceConfidence=options.minTrackingConfidence=.3
   if(delegate==='GPU')options.canvas=new OffscreenCanvas(1,1)
   detector=kind==='pose'?await mp.PoseLandmarker.createFromOptions(files,options):kind==='face'?await mp.FaceLandmarker.createFromOptions(files,{...options,outputFacialTransformationMatrixes:true,outputFaceBlendshapes:true}):await mp.HandLandmarker.createFromOptions(files,{...options,numHands:2})
   postMessage({ready:true})
  }else{
   const start=performance.now(),result=detector.detectForVideo(image,time)
   result.ms=performance.now()-start
   postMessage(result)
  }
 }catch(e){postMessage({error:String(e)})}
 finally{image?.close()}
}
