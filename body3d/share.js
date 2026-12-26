// The body AI and the picture share one graphics chip. When the AI falls behind, the picture gives way in
// steps, and gets them back if that did not help or is no longer needed. 0: nothing is left out,
// 1: no contact shading, 2: the light look. memory keeps the step for the next visit.
const SLOW=85,EASY=55,LAST=2
export function sharing(memory={}){
 let step=memory.step||0,wait=3,bad=0,calm=0,first=0,innocent=false,refused=new Set(),late=0
 const move=to=>{step=memory.step=to;wait=2;bad=calm=0}
 return {
  get step(){return step},
  // Slow whatever is left out.
  get slow(){return late>=5},
  // Whatever starts now, a region or the AI itself, stutters at first. That says nothing about this device.
  settle(){wait=Math.max(wait,3);bad=0},
  // ms: how long the AI took lately, 0 without news. rich: whether the picture has anything to give.
  update(ms,rich=true){
   if(!ms)return
   if(wait){wait--;return}
   const stuck=innocent||!rich||step===LAST
   late=ms>SLOW&&stuck?late+1:0
   if(ms<=SLOW){
    bad=0
    calm=ms<EASY?calm+1:0
    if(step&&calm>=15&&!refused.has(step-1))move(step-1)
    return
   }
   calm=0
   if(++bad<2)return
   if(!stuck){
    if(!step)first=ms
    refused.add(step);move(step+1)
   }else if(first&&step===LAST){
    // Hardly faster with the light look: drawing is not what holds the AI up.
    if(ms>.75*first){innocent=true;move(0)}
    first=0
   }
  }
 }
}
