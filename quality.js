// Chooses how finely the camera view is drawn from the measured frame rate. Computers start
// with the full look; phones start light and try it once they have run smoothly for a while.
// memory remembers a device that could not keep up, so it never has to find out twice.
export function quality({light=false,software=false,ratio=1,memory={}}){
 const finest=Math.min(ratio,light?1.5:2),plain=Math.min(ratio,1.25),failed=software||memory.slow
 const start=light||failed
 let ceiling=start?plain:finest,climb=10,before=0,smooth=0,tried=!light||failed,steady=0,judged=start,wait=0,low=20,high=27,trial=0,cleared=false
 const q={density:ceiling,rich:!start,
  // The next readings say nothing about drawing: something else is loading.
  settle(){wait=Math.max(wait,3)},
  // lag: milliseconds per detection, which may share the graphics chip with the picture.
  // camera: pictures per second the camera delivered, if the browser tells.
  update(fps,lag=0,camera=0){
   low=camera>8?Math.min(24,.8*camera):20;high=camera>8?Math.min(27,.92*camera):27
   // The first reading after a change includes the change itself.
   if(wait){wait--;return}
   if(trial){
    // Compare detection with the light look, once its running average has settled.
    if(lag<.75*trial)memory.slow=tried=judged=true
    else{q.rich=true;q.density=ceiling=finest;cleared=true}
    trial=0;wait=1
    return
   }
   if(q.rich&&!cleared&&fps>=low&&lag>70){trial=lag;q.rich=false;q.density=ceiling=plain;wait=3;return}
   const old=q.density+q.rich
   decide(fps)
   if(old!==q.density+q.rich)wait=1
  }
 }
 function decide(fps){
  if(steady){
   // Drawing is not what limits this device. Look again only if it gets clearly worse.
   if(fps>=.75*steady)return
   steady=0
  }
  if(fps<low){
   smooth=0
   if(q.rich||q.density>plain){
    // Go to the light look in one step instead of stuttering through every level.
    before=fps;q.rich=false;q.density=ceiling=plain
   }else if(!judged){
    judged=true
    // The lighter picture was no faster: a slow camera, for example in dim light.
    if(before>=10&&fps<1.15*before){q.density=ceiling=finest;q.rich=true;steady=fps}
    else lower()
   }else lower()
  }else if(fps>high){
   smooth++
   if(!q.rich&&before)memory.slow=true
   if(q.density<ceiling)q.density=Math.min(q.density+.1,ceiling)
   // A single hiccup must not blur the picture for good. Each further try waits twice as long.
   else if(ceiling<plain&&smooth>climb){climb*=2;smooth=0;ceiling=Math.min(plain,ceiling+.2)}
   else if(!tried&&smooth>4){tried=true;judged=false;q.rich=true;q.density=ceiling=finest}
  }else smooth=0
 }
 function lower(){
  if(before)memory.slow=true
  if(q.density>.8)q.density=ceiling=Math.max(.8,q.density-.2)
 }
 return q
}
// Survives a reload. The name changed when loading stopped counting as slow drawing, which had wrongly
// marked fast computers. Private windows may refuse storage, which only costs a new trial.
export const remembered={
 get slow(){try{return localStorage.getItem('light-look-2')==='1'}catch{return false}},
 set slow(v){try{localStorage.setItem('light-look-2','1')}catch{}}
}
// Browsers without a usable graphics card draw on the processor.
export function drawsInSoftware(gl){
 const info=gl.getExtension('WEBGL_debug_renderer_info')
 return /swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER)||'')
}
