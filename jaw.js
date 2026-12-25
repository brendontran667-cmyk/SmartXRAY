const clamp=(v,min,max)=>Math.min(max,Math.max(min,v))
function ramp(x,a,b){
 const t=clamp((x-a)/(b-a),0,1)
 return t*t*(3-2*t)
}
// Sample both sides of the jawline, normalized to the fitted atlas.
export function jawProfile(P,local,width,height){
 const span=(a,b)=>Math.abs(local(P[a]).x-local(P[b]).x)/width
 const across=.25*span(58,288)+.55*span(172,397)+.2*span(136,365)
 const level=-(local(P[172]).y+local(P[397]).y)*.5/height
 return {
  jawWidth:clamp(across*.955/82,.92,1.59),
  jawDrop:clamp(level-66,-6,15)
 }
}
export function sculptJaw(eye){
 const m=eye.children.find(m=>m.name==='Mandible')
 if(!m)throw Error('Missing mandible')
 m.geometry=m.geometry.clone()
 const g=m.geometry,pos=g.attributes.position,base=pos.array.slice()
 g.deleteAttribute("normal") // Accumulate vertex normals in floating point.
 const weights=new Float32Array(pos.count)
 for(let j=0;j<pos.count;j++){
  const x=Math.abs(pos.getX(j)),y=-pos.getY(j),z=pos.getZ(j)
  // Preserve the condyles, dental sockets and midline chin.
  weights[j]=ramp(y,26,68)*ramp(x,10,34)*(1-ramp(z,32,69))
 }
 let prevWidth=0,prevDrop=-100
 return (width,drop)=>{
  if(Math.abs(prevWidth-width)<.005&&Math.abs(prevDrop-drop)<.25)return
  prevWidth=width;prevDrop=drop
  for(let j=0;j<pos.count;j++){
   const k=weights[j]
   pos.setXY(j,base[3*j]*(1+k*(width-1)),base[3*j+1]-drop*k)
  }
  pos.needsUpdate=true
  g.computeVertexNormals()
  g.computeBoundingSphere()
 }
}

// Distances in atlas space, measured down from the eye line. The cutting
// edges are 64 units below it, the chin 94.44. Match the actual rig pivot.
export function solveOpening(gap,chin,bite){
 const drop=(a,y,z)=>z*Math.sin(a)+y*(Math.cos(a)-1)+6*a
 const teeth=a=>drop(a,50-bite,82)
 const tip=a=>drop(a,80.44,69.47)
 // Lip separation includes exposed crowns. Use chin movement to distinguish
 // a smile from an opening jaw, without amplifying jitter at rest.
 const opening=Math.max(0,gap-1)
 const target=clamp(.65*Math.min(opening*.72,Math.max(0,chin)*1.55+opening*.18)+.35*Math.max(0,chin)*1.28,0,opening)
 let lo=0,hi=.56
 for(let i=0;i<12;i++){
  const a=(lo+hi)/2
  if(teeth(a)<target)lo=a
  else hi=a
 }
 const angle=target?hi:0
 return {angle,chinShift:clamp((tip(angle)-chin)/Math.cos(angle),-6,6)}
}
