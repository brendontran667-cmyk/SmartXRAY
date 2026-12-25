// Tileable noise volume in atlas coordinates: rgb = slope, a = height. No UV seams or
// per-frame uploads, and one fetch gives both the bump direction and the colour variation.
export function volume(T){
 const N=64,size=N**3,mask=N-1
 let seed=431
 let field=new Float32Array(size)
 for(let i=0;i<size;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  field[i]=seed/2**32-.5
 }
 const at=(x,y,z)=>(x&mask)+N*((y&mask)+N*(z&mask))
 function blur(a){
  for(const d of [[1,0,0],[0,1,0],[0,0,1]]){
   const b=new Float32Array(size)
   for(let z=0;z<N;z++)for(let y=0;y<N;y++)for(let x=0;x<N;x++)
    b[at(x,y,z)]=.5*a[at(x,y,z)]+.25*(a[at(x-d[0],y-d[1],z-d[2])]+a[at(x+d[0],y+d[1],z+d[2])])
   a=b
  }
  return a
 }
 const height=new Float32Array(size)
 // Each octave is the same noise blurred further, scaled back to equal contrast.
 for(const [passes,weight] of [[1,.22],[3,.33],[8,.45]]){
  for(let i=0;i<passes;i++)field=blur(field)
  let sum=0
  for(const v of field)sum+=v*v
  const k=weight/Math.sqrt(sum/size)
  for(let i=0;i<size;i++)height[i]+=k*field[i]
 }
 const bytes=new Uint8Array(size*4),byte=v=>Math.max(0,Math.min(255,Math.round(127.5+127.5*v)))
 for(let z=0;z<N;z++)for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const i=4*at(x,y,z)
  bytes[i]=byte(height[at(x+1,y,z)]-height[at(x-1,y,z)])
  bytes[i+1]=byte(height[at(x,y+1,z)]-height[at(x,y-1,z)])
  bytes[i+2]=byte(height[at(x,y,z+1)]-height[at(x,y,z-1)])
  bytes[i+3]=byte(height[i/4]*.55)
 }
 const map=new T.Data3DTexture(bytes,N,N,N)
 map.format=T.RGBAFormat
 map.wrapS=map.wrapT=map.wrapR=T.RepeatWrapping
 // Mipmaps average the slope to zero, so detail fades out before it can shimmer.
 map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter
 map.generateMipmaps=true
 map.needsUpdate=true
 return map
}

// Long axis of one bone or muscle, and how close each vertex is to its tendons.
// Stored as signed bytes: xyz = axis, w = 1 in the belly and 0 at the tendon.
export function grain(T,geometry,muscle=false){
 const a=geometry.attributes.position,n=a.count,c=[0,0,0],m=[0,0,0,0,0,0]
 const p=a.array
 for(let i=0;i<n;i++)for(let k=0;k<3;k++)c[k]+=p[3*i+k]/n
 for(let i=0;i<n;i++){
  const x=p[3*i]-c[0],y=p[3*i+1]-c[1],z=p[3*i+2]-c[2]
  m[0]+=x*x;m[1]+=x*y;m[2]+=x*z;m[3]+=y*y;m[4]+=y*z;m[5]+=z*z
 }
 let v=[.31,.9,.29],length=0
 for(let i=0;i<24;i++){
  const w=[m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[1]*v[0]+m[3]*v[1]+m[4]*v[2],m[2]*v[0]+m[4]*v[1]+m[5]*v[2]]
  length=Math.hypot(...w)
  if(!(length>0))break
  v=w.map(k=>k/length)
 }
 // Share of the spread lying along the axis: near 1 for a strap, low for a flat fan.
 const slender=length/(m[0]+m[3]+m[5]||1),strap=muscle?Math.max(0,Math.min(1,(slender-.72)/.2)):0
 let lo=Infinity,hi=-Infinity
 const along=i=>(p[3*i]-c[0])*v[0]+(p[3*i+1]-c[1])*v[1]+(p[3*i+2]-c[2])*v[2]
 for(let i=0;i<n;i++){const s=along(i);lo=Math.min(lo,s);hi=Math.max(hi,s)}
 const out=new Int8Array(4*n),axis=v.map(k=>Math.round(127*k))
 for(let i=0;i<n;i++){
  const end=Math.abs(2*(along(i)-lo)/(hi-lo||1)-1)
  out.set(axis,4*i)
  out[4*i+3]=Math.round(127*(1-strap*Math.max(0,Math.min(1,(end-.6)/.4))))
 }
 geometry.setAttribute('fibre',new T.BufferAttribute(out,4,true))
}

// Light around the model in camera space: key direction, key colour, sky, ground.
// The last entry holds the level of surface detail, 1 or 0.
export function studio(T){
 return [new T.Vector3(-.48,.62,.62).normalize(),new T.Vector3(1,.97,.92),new T.Vector3(.78,.86,.95),new T.Vector3(.36,.29,.25),new T.Vector3(1,0,0)]
}
export function light(root,room){
 for(const m of root.children){
  if(m.children.length)light(m,room)
  const u=m.visible&&m.material?.uniforms
  if(u?.room)u.room.value=room
 }
}

export const lighting=`
 uniform vec3 room[5];
 // Mikkelsen's surface gradient: tilt the normal by a slope given in atlas space.
 vec3 tilt(vec3 n,vec3 slope,vec3 p,vec3 view){
  vec3 px=dFdx(p),py=dFdy(p),vx=dFdx(view),vy=dFdy(view);
  float unit=length(vx)/max(length(px),1e-6);
  vec3 a=cross(vy,n),b=cross(n,vx);
  float det=dot(vx,a);
  vec3 grad=sign(det)*unit*(dot(slope,px)*a+dot(slope,py)*b);
  vec3 t=abs(det)*n-grad;
  float len=length(t);
  return len>1e-9?t/len:n;
 }
 // Soft studio surroundings, seen only in wet reflections.
 vec3 surroundings(vec3 r,float rough){
  vec3 c=mix(room[3],room[2],smoothstep(-.5-rough,.5+rough,r.y));
  float box=smoothstep(.86-.5*rough,.97,dot(r,normalize(room[0]+vec3(.1,.15,.1))));
  float strip=smoothstep(.8-.5*rough,.98,dot(r,normalize(vec3(-room[0].x,.25,.35))));
  return c*.45+room[1]*(2.6*box+.9*strip)*(1.-.75*rough);
 }
 vec3 shadeTissue(vec3 base,vec3 n,vec3 v,float rough,float f0,vec3 bleed,float thin,float occlusion){
  vec3 L=room[0],h=normalize(L+v);
  float nl=dot(n,L),nv=max(dot(n,v),.05),nh=max(dot(n,h),0.);
  // Light bleeds past the terminator, further in red than in blue.
  vec3 diffuse=max((vec3(nl)+bleed)/((1.+bleed)*(1.+bleed)),0.)*room[1]*1.55;
  vec3 fill=mix(room[3],room[2],.5+.5*n.y)*.62;
  float back=pow(clamp(dot(v,-normalize(L+n*.35)),0.,1.),3.)*thin;
  // Occluded light has bounced off neighbouring tissue and keeps its colour.
  vec3 open=vec3(occlusion)/max(vec3(1.)-.72*base*(1.-occlusion),.2);
  open=min(open,1.);
  float a=rough*rough,a2=a*a,d=nh*nh*(a2-1.)+1.;
  float k=(rough+1.)*(rough+1.)*.125,lit=max(nl,0.);
  float spec=a2/(3.1416*d*d)*.25/((lit*(1.-k)+k)*(nv*(1.-k)+k));
  float fresnel=f0+(1.-f0)*pow(1.-max(dot(h,v),0.),5.);
  float glance=f0+(max(1.-rough,f0)-f0)*pow(1.-nv,5.);
  float gloss=clamp(pow(nv+occlusion,2.)-1.+occlusion,0.,1.);
  vec3 c=base*(diffuse*mix(open,vec3(1.),.25)+fill*open+bleed*back*room[1]);
  c+=room[1]*min(spec*fresnel*lit*3.1416,4.)*occlusion;
  return c+surroundings(reflect(-v,n),rough)*glance*gloss;
 }
 // Filmic shoulder keeps highlights from clipping. Same response in every pass.
 vec4 finishColor(vec3 c,float alpha){
  c=max(c,0.);
  c=c*(1.+c*.16)/(1.+c*.62);
  c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.12);
  return sRGBTransferOETF(vec4(clamp(c*1.22,0.,1.),alpha));
 }`

export const finish=`
 float cavity=1.-smoothstep(.05,.94,shade);
 bool bone=tissueType==0.;
 bool muscle=tissueType==2.;
 bool band=tissueType==3.;
 float belly=clamp(F.w,0.,1.);
 vec3 axis=dot(F.xyz,F.xyz)>.2?normalize(F.xyz):vec3(0.);
 // The light look needs one fetch per pixel instead of four.
 bool rich=room[4].x>.5;
 vec4 broad=rich?texture(surfaceVolume,P/310.)*2.-1.:vec4(0.);
 if(x){
  if(bone){
   // Like a radiograph: dense cortical edges glow, the middle stays dark and shows
   // the fine struts inside. The dark tint keeps it readable on any clothing.
   vec3 q=P-axis*dot(P,axis)*.72;
   float struts=texture(surfaceVolume,q/24.).a*2.-1.+.6*(texture(surfaceVolume,q/58.).a*2.-1.);
   float nv=abs(dot(n,v)),lit=clamp(.3+.7*dot(n,room[0]),0.,1.);
   float cortex=pow(1.-nv,1.6),glow=clamp(.10+.42*lit*(.45+.55*shade)+.95*cortex+.09*struts,0.,1.35);
   vec3 deep=ink*vec3(.045,.10,.15);
   gl_FragColor=vec4(brightness*mix(deep,ink*vec3(1.02,1.06,1.05),glow*glow*(1.7-.7*min(glow,1.))),clamp(strength*(.92+.6*cortex),0.,.97));
   gl_FragColor=sRGBTransferOETF(gl_FragColor);
  }else{
  float density=smoothstep(.08,.93,shade);
  float edge=rim*sqrt(rim);
  float wrap=clamp(.32+.68*dot(n,room[0]),0.,1.);
  vec3 edgeTint=mix(ink,vec3(.82,.95,1.),.36);
  vec3 radiance=gl_FragColor.rgb*(.63+.37*density)+brightness*edgeTint*edge*.24;
  gl_FragColor.rgb=radiance/(1.+.42*radiance);
  gl_FragColor.a*=mix(.52,.98,max(edge,density))*(.88+.12*wrap+.05*broad.a);
  gl_FragColor=sRGBTransferOETF(gl_FragColor);
  }
 }else{
  // Fibres: the same noise, stretched along the muscle or bone.
  vec3 q=P-axis*dot(P,axis)*(bone?.8:.982);
  vec4 strand=texture(surfaceVolume,(q+broad.xyz*2.2)/58.)*2.-1.;
  vec4 fine=rich?texture(surfaceVolume,(q+broad.zxy)/(bone?47.:23.))*2.-1.:vec4(0.);
  vec3 base=ink,bleed=vec3(.3,.12,.08),slope;
  float rough=.42,f0=.035,thin=.25;
  if(bone){
   // Dry ivory shaft, warmer and pitted where cancellous bone lies near the surface.
   vec4 pit=rich?texture(surfaceVolume,P/21.)*2.-1.:vec4(0.);
   float pores=smoothstep(.12,.62,pit.a+.35*broad.a);
   base=mix(base,vec3(.70,.47,.27),clamp(.13*smoothstep(-.3,.8,broad.a+.6*strand.a)+.24*cavity,0.,.6));
   base*=1.+.05*strand.a+.05*fine.a;
   base=mix(base,base*vec3(.66,.52,.42),.2*pores);
   slope=strand.xyz*.06+fine.xyz*.08+pit.xyz*(.05+.09*pores);
   rough=.5+.12*fine.a;f0=.04;bleed=vec3(.24,.15,.09);thin=.12;
  }else if(muscle){
   float bundle=smoothstep(-.9,.9,strand.a+.55*fine.a);
   vec3 flesh=mix(ink*vec3(.44,.21,.19),ink*vec3(.92,.58,.52),bundle);
   // Thin pale connective tissue between the bundles.
   float fascia=smoothstep(.45,1.,fine.a+.35*strand.a+.25*broad.a);
   flesh=mix(flesh,vec3(.74,.42,.36),.17*fascia);
   float tendon=smoothstep(.32,.78,1.-belly+.28*strand.a+.12*fine.a);
   base=mix(flesh,vec3(.80,.70,.57)*(.86+.2*fine.a),tendon);
   base*=1.-.28*cavity;
   slope=strand.xyz*.2+fine.xyz*.13;
   rough=mix(.36,.30,tendon)+.08*fine.a;f0=.04;
   bleed=mix(vec3(.34,.07,.05),vec3(.3,.2,.14),tendon);thin=.4;
  }else if(band){
   base=mix(ink,vec3(.86,.80,.70),.72)*(.9+.22*strand.a+.1*fine.a);
   slope=strand.xyz*.2+fine.xyz*.2;
   rough=.3;bleed=vec3(.3,.22,.16);thin=.3;
  }else{
   base=mix(ink,ink*vec3(.62,.36,.34),clamp(cavity+.3*broad.a,0.,1.));
   base*=1.+.12*strand.a;
   slope=strand.xyz*.12+fine.xyz*.08;
   rough=.3;thin=.35;
  }
  vec3 m=tilt(n,slope,P,-V);
  gl_FragColor=finishColor(brightness*shadeTissue(base,m,v,rough,f0,bleed,thin,bone?.4+.6*shade:.12+.88*shade),1.);
 }
 gl_FragColor.a*=layerAlpha*sideFade;`

// Vessel walls and nerve sheaths.
export const cord={
 vertexShader:`varying vec3 N,V,P;
 void main(){P=position;vec4 p=modelViewMatrix*vec4(position,1.);N=normalMatrix*normal;V=-p.xyz;gl_Position=projectionMatrix*p;}`,
 fragmentShader:`varying vec3 N,V,P;uniform vec3 color;uniform float opacityLevel,sideFade,light,nerve;uniform highp sampler3D surfaceVolume;
 ${lighting}
 void main(){
  vec3 n=normalize(N),v=isOrthographic?vec3(0.,0.,1.):normalize(V);
  if(!gl_FrontFacing)n=-n;
  vec4 wall=texture(surfaceVolume,P/52.)*2.-1.;
  vec3 base=color*(1.+.22*wall.a);
  vec3 m=tilt(n,wall.xyz*.12,P,-V);
  vec3 c=shadeTissue(base,m,v,mix(.27,.4,nerve),.045,mix(vec3(.3,.1,.1),vec3(.3,.24,.14),nerve),.3,1.);
  // A round cord darkens towards its edges, which separates neighbouring branches.
  c*=.42+.58*smoothstep(0.,.62,dot(n,v));
  gl_FragColor=finishColor(light*c,opacityLevel*sideFade);
 }`}
