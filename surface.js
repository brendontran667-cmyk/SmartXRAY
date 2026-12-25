// Repeatable 64 KiB volume in atlas coordinates. No UV seams or per-frame uploads.
export function volume(T){
 const bytes=new Uint8Array(64**3)
 let seed=431
 for(let i=0;i<bytes.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  bytes[i]=seed>>>24
 }
 const map=new T.Data3DTexture(bytes,64,64,64)
 map.format=T.RedFormat
 map.wrapS=map.wrapT=map.wrapR=T.RepeatWrapping
 map.minFilter=map.magFilter=T.LinearFilter
 map.needsUpdate=true
 return map
}

export const finish=`
 // Keep frequencies below the projected pixel limit.
 float pixel=length(fwidth(P));
 float broad=texture(surfaceVolume,P/540.).r-.5;
 float fine=(texture(surfaceVolume,P/76.).r-.5)*(1.-smoothstep(.45,2.2,pixel));
 float cavity=1.-smoothstep(.05,.94,shade);
 bool bone=tissueType==0.;
 bool muscle=tissueType==2.;
 vec3 L=normalize(vec3(-.48,.72,.65));
 float h=max(dot(n,normalize(L+v)),0.);
 float wrap=clamp(.32+.68*dot(n,L),0.,1.);
 if(x){
  float density=smoothstep(.08,.93,shade);
  float edge=rim*sqrt(rim);
  vec3 edgeTint=mix(ink,vec3(.82,.95,1.),.36);
  vec3 radiance=gl_FragColor.rgb*(.63+.37*density)+brightness*edgeTint*edge*.24;
  gl_FragColor.rgb=radiance/(1.+.42*radiance);
  gl_FragColor.a*=mix(.52,.98,max(edge,density))*(.88+.12*wrap+.09*broad);
 }else{
  float grain=texture(surfaceVolume,P/26.).r-.5;
  grain*=1.-smoothstep(.12,.8,pixel);
  float relief=.17*broad+.13*fine+.09*grain;
  vec3 base=ink;
  float spec=pow(h,42.)*.19+pow(h,110.)*.15;
  if(bone){
   base*=mix(vec3(1.,.99,.97),vec3(.78,.57,.39),clamp(.7*cavity+.35*broad,0.,1.));
   spec=.064*pow(h,17.);
   relief+=.18*grain;
  }else if(muscle){
   vec3 axis=P*vec3(1.,.065,1.);
   float fibre=texture(surfaceVolume,(axis+vec3(broad,0.,fine*.24))/43.).r-.5;
   relief+=.55*fibre*(1.-smoothstep(.28,1.6,pixel));
   base*=vec3(.92,.74,.71);
   spec=.13*pow(h,30.);
  }else if(tissueType==3.){
   spec=.24*pow(h,25.);
  }else{
   base*=mix(vec3(1.,.94,.91),vec3(.88,.49,.45),cavity);
  }
  vec3 ambient=mix(vec3(.15,.105,.085),vec3(.26,.29,.33),.5+.5*n.y);
  vec3 diffuse=base*(ambient+.78*wrap+.19*side)*(1.+relief);
  vec3 scatter=(bone?vec3(.04,.03,.02):base*vec3(.38,.14,.095))*rim;
  vec3 reflected=vec3(.12,.17,.22)*rim*(.55+.45*n.y)+vec3(1.,.93,.86)*spec;
  vec3 lit=(diffuse+scatter)*(.18+.82*shade)+reflected*shade;
  gl_FragColor.rgb=brightness*lit/(1.+.16*lit);
 }
 gl_FragColor.a*=layerAlpha*sideFade;
 #include <colorspace_fragment>`
