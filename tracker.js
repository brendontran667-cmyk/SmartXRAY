// Classic worker because the MediaPipe WASM loader uses importScripts.
let detector
onmessage=async ({data:{kind,image,time}})=>{
 try{
  if(kind){
   const mp=await import('./vision_bundle.mjs')
   const files=await mp.FilesetResolver.forVisionTasks(new URL('./wasm',location.href).href)
   const options={baseOptions:{modelAssetPath:new URL(kind+'.task',location.href).href},runningMode:'VIDEO'}
   detector=kind==='pose'?await mp.PoseLandmarker.createFromOptions(files,options):kind==='face'?await mp.FaceLandmarker.createFromOptions(files,{...options,outputFacialTransformationMatrixes:true,outputFaceBlendshapes:true}):await mp.HandLandmarker.createFromOptions(files,{...options,numHands:2})
   postMessage({ready:true})
  }else postMessage(detector.detectForVideo(image,time))
 }catch(e){postMessage({error:String(e)})}
 finally{image?.close()}
}
