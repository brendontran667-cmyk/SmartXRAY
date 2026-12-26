import {focusUniforms,focusVertex,focusFragment,isWeak,isInjured} from './focus.js'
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

// Fibre direction where it is not the long axis of the shape, left side in atlas axes:
// x to the side, y up, z to the front.
const course=[
 [/serratus anterior/i,[.25,-.3,1]],[/transverse part of trapezius/i,[1,0,0]],[/latissimus/i,[.6,.8,.1]],
 [/sternocostal head/i,[1,.25,-.2]],[/clavicular head/i,[1,-.6,-.2]],[/external abdominal oblique/i,[-.6,-.75,.3]],
 [/rhomboid/i,[1,-.65,0]],[/subscapularis|infraspinatus|supraspinatus/i,[1,.3,.3]],[/pronator quadratus|quadratus femoris/i,[1,0,0]],
 [/supinator/i,[-.5,-.8,.3]],[/gluteus medius|gluteus minimus/i,[.25,-1,0]],[/iliacus/i,[-.2,-1,.25]],[/obturator externus/i,[1,0,-.4]],
 [/(interossei|lumbrical).*hand/i,[.27,-.87,.41]],[/(interossei|lumbrical).*foot/i,[0,-.25,1]]
]
// Straightened coordinates of one bone or muscle: across, across, along (compressed).
// Noise read at these points runs with the fibres, also where they bend or fan out.
// w = 256 * shade number + belly (127) or tendon, cartilage (2). marks come from the atlas.
const BINS=14
// Shade number of the separately placed finger bones, whose positions are not atlas ones.
export const FINGER=4
// Shade number of ligaments that lie on bone as a wide, half-millimetre thin sheet.
export const SHEET=1
// Marks where the two faces of a sheet meet, so that its outline can be drawn.
export function outline(geometry){
 const p=geometry.attributes.position.array,t=geometry.index.array,marks=new Uint8Array(p.length/3),seen=new Map(),at=new Map(),id=[]
 for(let i=0;i<marks.length;i++){
  const k=p[3*i]+','+p[3*i+1]+','+p[3*i+2]
  if(!at.has(k))at.set(k,i)
  id.push(at.get(k))
 }
 for(let f=0;f<t.length;f+=3){
  const [a,b,c]=[0,1,2].map(k=>3*t[f+k]),u=[0,1,2].map(k=>p[b+k]-p[a+k]),v=[0,1,2].map(k=>p[c+k]-p[a+k])
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)
  if(!l)continue
  for(let k=0;k<3;k++){
   const i=id[t[f+k]],j=id[t[f+(k+1)%3]],key=Math.min(i,j)*65536+Math.max(i,j),m=seen.get(key)
   if(!m)seen.set(key,n.map(x=>x/l))
   else if((m[0]*n[0]+m[1]*n[1]+m[2]*n[2])/l<.4)marks[i]=marks[j]=255
  }
 }
 return marks.map((_,i)=>marks[id[i]])
}
export const isSheet=name=>/longitudinal ligament|ligamenta flava|interspinous|sacro-iliac|membrane/i.test(name)
export function grain(T,geometry,muscle=false,marks=null,name='',shade=0){
 const p=geometry.attributes.position.array,n=p.length/3,c=[0,0,0],m=[0,0,0,0,0,0]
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
 const slender=length/(m[0]+m[3]+m[5]||1),strap=Math.max(0,Math.min(1,(slender-.72)/.2))
 const known=muscle&&course.find(([test])=>test.test(name))?.[1]
 if(known){const l=Math.hypot(...known);v=known.map(k=>k/l)}
 const axis=new T.Vector3(...v),a=new T.Vector3(0,0,1).cross(axis)
 if(a.length()<.2)a.set(1,0,0).cross(axis)
 a.normalize()
 const b=new T.Vector3().crossVectors(axis,a),frame=[a,b,axis].map(d=>d.toArray())
 const local=new Float32Array(3*n)
 let lo=Infinity,hi=-Infinity
 for(let i=0;i<n;i++){
  for(let k=0;k<3;k++){const f=frame[k];local[3*i+k]=(p[3*i]-c[0])*f[0]+(p[3*i+1]-c[1])*f[1]+(p[3*i+2]-c[2])*f[2]}
  lo=Math.min(lo,local[3*i+2]);hi=Math.max(hi,local[3*i+2])
 }
 // Centre and width of the muscle along its course.
 const path=[]
 if(muscle){
  for(let j=0;j<BINS;j++)path.push([0,0,0,0])
  const bin=i=>Math.min(BINS-1,Math.floor((local[3*i+2]-lo)/(hi-lo||1)*BINS))
  for(let i=0;i<n;i++){const q=path[bin(i)];q[0]+=local[3*i];q[1]+=local[3*i+1];q[3]++}
  for(const q of path)if(q[3]){q[0]/=q[3];q[1]/=q[3]}
  for(let i=0;i<n;i++){const q=path[bin(i)];q[2]+=(local[3*i]-q[0])**2+(local[3*i+1]-q[1])**2}
  for(const q of path)if(q[3])q[2]=Math.sqrt(q[2]/q[3])
  path.forEach((q,j)=>{if(!q[3]){const near=path.findIndex((r,k)=>r[3]&&k>j);const r=path[near<0?j-1:near];q[0]=r[0];q[1]=r[1];q[2]=r[2]}})
  for(let r=0;r<(known?9:2);r++){
   const old=path.map(q=>q.slice())
   for(let j=0;j<BINS;j++)for(let k=0;k<3;k++)path[j][k]=.5*old[j][k]+.25*(old[Math.max(0,j-1)][k]+old[Math.min(BINS-1,j+1)][k])
  }
 }
 const wide=Math.max(1,...path.map(q=>q[2])),out=new Int16Array(4*n),marked=marks?.some(k=>k>40)
 for(let i=0;i<n;i++){
  let [x,y,z]=local.subarray(3*i,3*i+3)
  const t=(z-lo)/(hi-lo||1),end=Math.abs(2*t-1)
  if(muscle){
   const at=Math.max(0,Math.min(BINS-1.001,t*BINS-.5)),j=Math.floor(at),f=at-j,q=k=>path[j][k]*(1-f)+path[j+1][k]*f
   const k=wide/Math.max(q(2),.3*wide)
   x=(x-q(0))*k;y=(y-q(1))*k
  }
  out[4*i]=Math.round(32*x);out[4*i+1]=Math.round(32*y);out[4*i+2]=Math.round(32*z*(muscle?.02:.24))
  const pale=marked?marks[i]/255:muscle?.4*strap*Math.max(0,Math.min(1,(end-.7)/.3)):0
  out[4*i+3]=256*shade+Math.round(127-125*pale)
 }
 geometry.setAttribute('fibre',new T.BufferAttribute(out,4))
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
 // Mikkelsen's surface gradient: tilt the normal by the screen derivatives of a height.
 // p gives the atlas scale.
 vec3 tilt(vec3 n,vec2 rise,vec3 p,vec3 view){
  vec3 vx=dFdx(view),vy=dFdy(view);
  float unit=length(vx)/max(length(dFdx(p)),1e-6);
  vec3 a=cross(vy,n),b=cross(n,vx);
  float det=dot(vx,a);
  vec3 grad=sign(det)*unit*(rise.x*a+rise.y*b);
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
 float pull=${isWeak}?0.:live.x;
 // Occlusion was measured with the flesh around the tendon in place.
 float open=tissueType==2.&&parts.x<.02?max(shade,.55+.45*shade):shade;
 float cavity=1.-smoothstep(.05,.94,open);
 bool bone=tissueType==0.;
 bool muscle=tissueType==2.;
 bool band=tissueType==3.;
 float gristly=0.;
 // Shade number and tendon share are packed together, see grain().
 float number=floor(F.w/256.+.002),belly=clamp((F.w-256.*number)/127.,0.,1.);
 // The light look needs one fetch per pixel instead of four.
 bool rich=room[4].x>.5;
 // Such a sheet is a closed shell: its near side alone is one layer of tissue.
 bool sheet=band&&number==1.;
 float veil=1.;
 if(sheet&&!gl_FrontFacing)discard;
 vec4 broad=rich?texture(surfaceVolume,P/310.)*2.-1.:vec4(0.);
 if(x){
  if(bone){
   // Like a radiograph: dense cortical edges glow, the middle stays dark and shows
   // the fine struts inside. The dark tint keeps it readable on any clothing.
   vec3 q=F.xyz;
   float struts=texture(surfaceVolume,q/24.).a*2.-1.+.6*(texture(surfaceVolume,q/58.).a*2.-1.);
   float nv=abs(dot(n,v)),lit=clamp(.3+.7*dot(n,room[0]),0.,1.);
   float cortex=pow(1.-nv,1.6),glow=clamp(.10+.42*lit*(.45+.55*shade)+.95*cortex+.09*struts,0.,1.35);
   vec3 deep=ink*vec3(.045,.10,.15);
   gl_FragColor=vec4(brightness*mix(deep,ink*vec3(1.02,1.06,1.05),glow*glow*(1.7-.7*min(glow,1.))),clamp(strength*(.92+.6*cortex),0.,.97));
   gl_FragColor=sRGBTransferOETF(gl_FragColor);
  }else if(band){
   // A veil with fibres and a bright border, so the bone stays readable through it.
   float strands=texture(surfaceVolume,F.xyz*vec3(2.4,2.4,.5)/58.).a*2.-1.;
   float border=1.-abs(dot(n,v));border*=border;
   float lit=clamp(.45+.55*dot(n,room[0]),0.,1.);
   gl_FragColor=vec4(brightness*ink*(.42+.30*lit+.16*strands+.5*border),strength*clamp((sheet?.16+.34*(1.-belly):.40)+(sheet?.18:.14)*strands+.6*border,.04,.95));
   gl_FragColor=sRGBTransferOETF(gl_FragColor);
  }else{
  float density=smoothstep(.08,.93,shade);
  float edge=rim*sqrt(rim);
  float wrap=clamp(.32+.68*dot(n,room[0]),0.,1.);
  vec3 edgeTint=mix(ink,vec3(.82,.95,1.),.36);
  vec3 radiance=gl_FragColor.rgb*(.63+.37*density)+brightness*edgeTint*edge*.24;
  gl_FragColor.rgb=radiance/(1.+.42*radiance);
  if(muscle){
   gristly=smoothstep(.35,.65,1.-belly);
   gl_FragColor.rgb=mix(gl_FragColor.rgb,dot(gl_FragColor.rgb,vec3(.45,.35,.2))*vec3(2.3,2.2,1.9),gristly);
   gl_FragColor.rgb+=vec3(.55,.20,.04)*pull*pull*(1.-gristly)*room[4].y;
  }
  gl_FragColor.a*=mix(.52,.98,max(edge,density))*(.88+.12*wrap+.05*broad.a);
  gl_FragColor=sRGBTransferOETF(gl_FragColor);
  }
 }else{
  // Fibres: the same noise, read in the straightened coordinates.
  // Those of a ligament are finer and longer.
  vec3 q=band?F.xyz*vec3(2.4,2.4,.5):F.xyz;
  vec4 strand=texture(surfaceVolume,(q+broad.xyz*1.6)/58.)*2.-1.;
  vec4 fine=rich?texture(surfaceVolume,(q+broad.zxy)/(bone?47.:21.))*2.-1.:vec4(0.);
  vec3 base=ink,bleed=vec3(.3,.12,.08),slope,pitted=vec3(0.);
  float rough=.42,f0=.035,thin=.25,contour=0.;
  if(bone){
   // Dry ivory shaft, warmer and pitted where cancellous bone lies near the surface.
   vec4 pit=rich?texture(surfaceVolume,P/21.)*2.-1.:vec4(0.);
   float pores=smoothstep(.12,.62,pit.a+.35*broad.a);
   base=mix(base,vec3(.60,.38,.21),clamp(.16*smoothstep(-.3,.8,broad.a+.6*strand.a)+.34*cavity,0.,.7));
   base*=1.+.07*strand.a+.06*fine.a;
   base=mix(base,base*vec3(.62,.47,.37),.24*pores);
   slope=strand.xyz*.07+fine.xyz*.09;pitted=pit.xyz*(.05+.10*pores);
   base*=.88;rough=.5+.12*fine.a;f0=.04;bleed=vec3(.20,.12,.07);thin=.08;contour=.42;
   // Joint surfaces: smooth, bluish white, wet.
   float gristle=smoothstep(.35,.75,1.-belly);
   base=mix(base,vec3(.66,.70,.69)*(1.+.05*broad.a),gristle*.85);
   slope*=1.-.8*gristle;pitted*=1.-.8*gristle;rough=mix(rough,.24,gristle);
  }else if(muscle){
   float bundle=smoothstep(-.9,.9,.75*strand.a+.8*fine.a);
   // Neighbouring muscles differ slightly, so their borders stay readable.
   vec3 own=ink*(1.+.10*(number-1.5))*vec3(1.,1.+.05*(number-1.5),1.+.04*(number-1.5));
   vec3 flesh=mix(own*vec3(.50,.36,.35),own*vec3(.92,.76,.70),bundle);
   // Thin pale connective tissue between the bundles.
   float fascia=smoothstep(.40,1.,fine.a+.35*strand.a+.25*broad.a);
   flesh=mix(flesh,vec3(.70,.47,.40),.24*fascia);
   // Tendon fibres run into the belly in uneven streaks, never along a ruled line.
   float tendon=smoothstep(.30,.80,1.-belly+.34*strand.a+.16*fine.a);
   gristly=smoothstep(.35,.65,tendon);
   base=mix(flesh,vec3(.72,.63,.50)*(.88+.16*strand.a+.2*fine.a),tendon);
   base*=1.-.34*cavity;
   // A working muscle takes up more blood. room[4].y adds a glow that marks it clearly.
   float work=pull*(1.-tendon);
   base=mix(base,base*vec3(1.22,.80,.74),work);
   base+=vec3(.55,.13,.02)*work*work*room[4].y;
   slope=strand.xyz*.24+fine.xyz*.15;
   rough=mix(.40,.31,tendon)+.08*fine.a;f0=.04;contour=.5;
   bleed=mix(vec3(.30,.08,.06),vec3(.3,.2,.14),tendon);thin=.3;
  }else if(band){
   // Warmer than bone and tendon, so that ligaments can be told apart on both.
   base=mix(ink*vec3(.80,.74,.62),vec3(.80,.70,.50),.38)*(.88+.30*strand.a+.14*fine.a);
   slope=strand.xyz*.2+fine.xyz*.2;
   rough=.3;bleed=vec3(.3,.22,.16);thin=.3;contour=.4;
   // Taut fibres lie straight and shine, slack ones look dull.
   base*=mix(vec3(1.),live.y>0.?vec3(1.22,1.13,.96):vec3(.80,.76,.74),abs(live.y));
   slope*=1.-.45*live.y;
   // With the bones shown, they shine through between the fibres.
   if(sheet)veil=mix(1.,clamp(.50+.42*strand.a+.2*fine.a+.5*rim+.4*(1.-belly),.2,.95),parts.x);
  }else{
   base=mix(ink,ink*vec3(.62,.36,.34),clamp(cavity+.3*broad.a,0.,1.));
   base*=1.+.12*strand.a;
   slope=strand.xyz*.12+fine.xyz*.08;
   rough=.3;thin=.35;contour=.4;
  }
  vec2 rise=vec2(dot(slope,dFdx(q))+dot(pitted,dFdx(P)),dot(slope,dFdy(q))+dot(pitted,dFdy(P)));
  vec3 m=tilt(n,rise,P,-V);
  vec3 c=shadeTissue(base,m,v,rough,f0,bleed,thin,bone?.18+.82*shade:.15+.85*open);
  // A surface turning away sinks into its neighbours, which gives it volume.
  c*=1.-contour*(1.-smoothstep(0.,.62,dot(n,v)));
  gl_FragColor=finishColor(brightness*c,veil);
 }
 // Neighbouring bones and tendons leave the region softly instead of ending in mid-air.
 vec3 inside=smoothstep(vec3(0.),vec3(38.,38.,25.),vec3(P.y-span.x,span.y-P.y,abs(P.x)-span.z));
 // Finger bones have coordinates of their own, so a region shows them whole or not at all.
 float kept=number>3.5?step(span.x,-480.):inside.x*inside.y*inside.z;
 // Flesh and tendon of one muscle belong to different layers.
 kept*=muscle?mix(parts.x,parts.y,gristly):layerAlpha;
 if(muscle&&!within(gl_FragCoord.xy))kept*=mix(outside.x,outside.y,gristly);
 if(kept<.02)discard;
 gl_FragColor.a*=sideFade*kept;
 // A fracture: an uneven dark gap with a pale edge.
 if(bone&&crack.w>0.&&${isInjured}){
  vec3 away=vec3(abs(P.x),P.yz)-crack.xyz;
  if(length(away)<crack.w){
   float gap=abs(dot(away,crackAxis)+3.*(texture(surfaceVolume,P/58.).a*2.-1.)),soft=max(fwidth(gap),.15);
   gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.,.80,.72),.6*(1.-smoothstep(1.9,1.9+soft,gap)));
   gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.10,.0,.0),1.-smoothstep(1.,1.+soft,gap));
  }
 }
 gl_FragColor=stress(gl_FragColor);`

// Vessel walls and nerve sheaths.
export const cord={
 uniforms:focusUniforms,
 // far: distance from the heart or spinal cord in 1/16 mm, bore: radius of the tube in 1/30 mm.
 vertexShader:`${focusVertex}attribute float far,bore;uniform float kind;uniform vec4 beat,nerveBeat;varying vec3 N,V,P;varying float way,push;
 // Time the pulse takes from the heart. It runs about 6 m/s in the aorta and faster in the limbs.
 float swellAt(float s){
  float t=beat.x-min(s,500.)/6000.-max(s-500.,0.)/9000.;
  if(t<0.)t+=beat.y;
  return smoothstep(0.,.11,t)*exp(-max(0.,t-.11)*4.2)+.16*exp(-pow((t-.40)/.055,2.));
 }
 void main(){role=roleOf();P=position;way=far/16.;push=0.;
  vec4 p=modelViewMatrix*vec4(position,1.);
  // The real wall gives by 2 to 10 percent, here by a quarter so that it can be seen.
  if(nerveBeat.w>.5&&far>0.&&kind<.5){push=swellAt(way);p.xyz+=normalize(normalMatrix*normal)*length(modelViewMatrix[1].xyz)*bore/30.*.26*push;}
 N=normalMatrix*normal;V=-p.xyz;gl_Position=projectionMatrix*p;}`,
 fragmentShader:`varying vec3 N,V,P;varying float way,push;uniform float kind;uniform vec4 beat,nerveBeat;uniform vec3 color;uniform float opacityLevel,sideFade,light,nerve;uniform highp sampler3D surfaceVolume;
 ${lighting}
 ${focusFragment}
 void main(){
  if(elsewhere())discard;
  vec3 n=normalize(N),v=isOrthographic?vec3(0.,0.,1.):normalize(V);
  if(!gl_FrontFacing)n=-n;
  vec4 wall=texture(surfaceVolume,P/52.)*2.-1.;
  vec3 base=color*(1.+.22*wall.a);
  float glow=0.;
  if(nerveBeat.w>.5&&way>0.){
   if(kind<1.5){
    // Blood seen through the wall: denser and thinner stretches carried along, outwards in arteries and
    // back to the heart in veins.
    float s=kind<.5?way-beat.z:way+beat.w;
    float cells=texture(surfaceVolume,vec3(s/90.,P.x/160.,P.z/160.)).a*2.-1.;
    float drop=smoothstep(.55,1.,.5+.5*cos(s*6.2832/52.));
    base*=.72+.3*cells+.5*push;
    base+=mix(vec3(.55,.09,.06),vec3(.10,.26,.62),step(.5,kind))*(1.1+.9*push)*drop;
   }else{
    // Signals outwards to the muscles and inwards from the skin, far slower than real ones.
    float a=fract((way-nerveBeat.x)/170.),b=fract((way+nerveBeat.y)/230.+.37);
    glow=smoothstep(.10,0.,1.-a)*step(.5,a)+smoothstep(.93,1.,1.-abs(b-.5)*.9)*.55;
   }
  }
  base+=vec3(1.,.93,.62)*glow*.9;
  vec3 m=tilt(n,.12*vec2(dot(wall.xyz,dFdx(P)),dot(wall.xyz,dFdy(P))),P,-V);
  vec3 c=shadeTissue(base,m,v,mix(.27,.4,nerve),.045,mix(vec3(.3,.1,.1),vec3(.3,.24,.14),nerve),.3,1.);
  // A round cord darkens towards its edges, which separates neighbouring branches.
  c*=.42+.58*smoothstep(0.,.62,dot(n,v));
  c+=vec3(1.,.9,.5)*glow*.35;
  gl_FragColor=stress(finishColor(light*c,opacityLevel*sideFade));
 }`}
