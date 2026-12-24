const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
export function mouthAngle(gap,score,rest=2){
 const travel=clamp((gap-rest)*.86,0,42)
 return clamp(Math.asin(travel/82)*.78+.22*clamp((score-.025)*1.2)*.52,0,.56)
}
export function rig(T,eye){
 const V=T.Vector3,pivot=new V(0,-23,5),axis=new V(1,0,0)
 const moving=[],muscles=[]
 for(const m of eye.children){
  if(m.name==='Mandible'||/^Lower /.test(m.name)&&m.userData.layer===0)moving.push(m)
  if(m.userData.layer===2&&/oris|labii|zygomaticus|masseter|mentalis|frontalis|oculi|corrugator|buccinator|risorius/i.test(m.name)){
   m.geometry=m.geometry.clone()
   muscles.push([m,m.geometry.attributes.position.array.slice()])
  }
 }
 const jawPoint=p=>p.sub(pivot).applyQuaternion(moving[0].quaternion).add(pivot).add(slide)
 const slide=new V()
 function animate(angle,score){
  const side=score('jawRight')-score('jawLeft')
  slide.set(6*side,-angle*6,score('jawForward')*8+angle*7)
  for(const m of moving){
   m.quaternion.setFromAxisAngle(axis,angle)
   m.position.copy(pivot).applyQuaternion(m.quaternion).negate().add(pivot).add(slide)
  }
  const p=new V(),target=new V()
  for(const [m,base] of muscles){
   if(!m.visible)continue
   const pos=m.geometry.attributes.position
   const s=m.name.endsWith('.r')?'Left':'Right'
   const smile=score('mouthSmile'+s),blink=score('eyeBlink'+s)
   const brow=score('browInnerUp')+score('browOuterUp'+s)-score('browDown'+s)
   for(let i=0;i<pos.count;i++){
    p.fromArray(base,i*3)
    if(/oculi/i.test(m.name))p.y+=(-9-p.y)*blink*.65
    else if(/frontalis|corrugator/i.test(m.name))p.y+=brow*6*clamp((65-p.y)/55)
    else{
     const corner=clamp(1-Math.abs(p.y+66)/30)*clamp((p.z-40)/32)
     const weight=clamp((-p.y-61)/11)*clamp((p.z+10)/45)
     p.lerp(jawPoint(target.copy(p)),weight)
     p.x+=Math.sign(p.x)*corner*(6*smile-5*score('mouthPucker'))
     p.y+=corner*Math.min(1,Math.abs(p.x)/22)*(8*smile-5*score('mouthFrown'+s))
     p.z+=corner*5*score('mouthPucker')
    }
    pos.setXYZ(i,p.x,p.y,p.z)
   }
   pos.needsUpdate=true
  }
 }
 return {animate,jawPoint}
}
export function trace(ctx,P,score,eyes,lips){
 function path(ids,close=true){
  ctx.beginPath()
  ids.forEach((id,i)=>ctx[i?'lineTo':'moveTo'](P[id].x,ctx.canvas.height-P[id].y))
  if(close)ctx.closePath()
 }
 ctx.lineJoin='round';ctx.lineCap='round'
 const unit=P[33].distanceTo(P[263])/91
 ctx.lineWidth=Math.max(1,unit*.8)
 ctx.strokeStyle='rgba(198,236,255,.9)'
 if(eyes)for(const [side,iris,lid,brow] of [
 ['Left',468,[33,246,161,160,159,158,157,173,133,155,154,153,145,144,163,7],[70,63,105,66,107]],
 ['Right',473,[263,466,388,387,386,385,384,398,362,382,381,380,374,373,390,249],[300,293,334,296,336]]]){
  ctx.save()
  const shut=score('eyeBlink'+side)>.62
  path(shut?lid.slice(8).concat(lid[0]):lid,!shut)
  ctx.stroke()
  if(!shut){
   ctx.clip();ctx.fillStyle='rgba(200,230,255,.34)';ctx.fill()
   for(const [radius,color] of [[5.8,'#417991'],[2.6,'#112b3c'],[.85,'#efffff']]){
    ctx.beginPath();ctx.arc(P[iris].x,ctx.canvas.height-P[iris].y,radius*unit,0,Math.PI*2)
    ctx.fillStyle=color;ctx.fill()
   }
  }
  ctx.restore()
  path(brow,false);ctx.stroke()
 }
 if(lips){
  ctx.strokeStyle='rgba(255,190,182,.84)'
  path([61,40,37,0,267,270,291,321,314,17,84,91]);ctx.stroke()
  path([78,81,13,311,308,402,14,178]);ctx.stroke()
 }
}
