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
  jawWidth:clamp(across*.955/82,1.03,1.59),
  jawDrop:clamp(level-64,0,17)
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
  weights[j]=ramp(y,30,72)*ramp(x,10,34)*(1-ramp(z,32,69))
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
