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
   // A moving hand is blurred. A less certain find is still better than none.
   if(kind==='hand')options.minHandDetectionConfidence=options.minHandPresenceConfidence=options.minTrackingConfidence=.3
   if(delegate==='GPU')options.canvas=new OffscreenCanvas(1,1)
   detector=kind==='pose'?await mp.PoseLandmarker.createFromOptions(files,{...options,outputSegmentationMasks:true}):kind==='face'?await mp.FaceLandmarker.createFromOptions(files,{...options,outputFacialTransformationMatrixes:true,outputFaceBlendshapes:true}):await mp.HandLandmarker.createFromOptions(files,{...options,numHands:2})
   postMessage({ready:true})
  }else{
   const start=performance.now(),result=detector.detectForVideo(image,time)
   // Only who is where travels to the page, as one byte per pixel.
   const masks=result.segmentationMasks
   if(masks){
    try{if(result.landmarks[0]&&masks[0]){
     const from=masks[0].getAsFloat32Array(),data=new Uint8Array(from.length)
     for(let i=0;i<data.length;i++)data[i]=from[i]>.5?1:0
     result.mask={data,width:masks[0].width,height:masks[0].height}
    }}
    catch(e){console.warn(e)}
    finally{masks.forEach(m=>m.close());delete result.segmentationMasks}
   }
   result.ms=performance.now()-start
   postMessage(result,result.mask?[result.mask.data.buffer]:[])
  }
 }catch(e){postMessage({error:String(e)})}
 finally{image?.close()}
}
