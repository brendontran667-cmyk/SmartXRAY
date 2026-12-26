import * as T from 'three'
import {circle,lensFragment,limit} from './lens.js'
// Contact shading for the camera view. The model is drawn off screen with its depth, a half
// size pass measures how enclosed every pixel is, and the result is laid over the video
// with a soft shade on the skin, so the anatomy sits inside the body instead of on it.
const quad=`varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`
export function contact(){
 const colour=new T.WebGLRenderTarget(4,4,{samples:4,generateMipmaps:false})
 colour.depthTexture=new T.DepthTexture(4,4,T.UnsignedIntType)
 const shade=new T.WebGLRenderTarget(4,4,{depthBuffer:false,generateMipmaps:false})
 const cam=new T.OrthographicCamera(-1,1,1,-1,0,1),scene=new T.Scene(),plane=new T.Mesh(new T.PlaneGeometry(2,2))
 plane.frustumCulled=false;scene.add(plane)
 const shared={depth:{value:colour.depthTexture},size:{value:new T.Vector2()},range:{value:1},radius:{value:12},lens:{value:circle}}
 const measure=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:shared,vertexShader:quad,fragmentShader:`
  varying vec2 uv0;uniform highp sampler2D depth;uniform vec2 size;uniform float range,radius;
  // Orthographic camera: depth is linear, in pixels like x and y.
  vec3 at(vec2 uv){return vec3(uv*size,-texture2D(depth,uv).r*range);}
  void main(){
   float raw=texture2D(depth,uv0).r;
   bool empty=raw>=1.;
   vec3 p=vec3(uv0*size,-raw*range),n=vec3(0.,0.,1.);
   if(!empty){
    vec2 e=1./size;
    vec3 l=p-at(uv0-vec2(e.x,0.)),r=at(uv0+vec2(e.x,0.))-p,d=p-at(uv0-vec2(0.,e.y)),u=at(uv0+vec2(0.,e.y))-p;
    n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(u.z)?d:u));
   }
   float turn=6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
   float sum=0.,cover=0.;
   for(int i=0;i<12;i++){
    float f=(float(i)+.5)/12.,a=turn+float(i)*2.4;
    vec2 o=vec2(cos(a),sin(a))*sqrt(f);
    if(empty){
     // Wider and shifted away from the light: a soft shade on the skin.
     cover+=step(texture2D(depth,uv0+(o*radius*1.5+vec2(-.1,.22)*radius)/size).r,.99999)*(1.15-f*.6);
    }else{
     vec3 s=at(uv0+o*radius/size)-p;
     float d2=dot(s,s),near=max(0.,1.-d2/(radius*radius*2.2));
     sum+=near*max(0.,dot(s,n)-.03*radius)/sqrt(d2+.01*radius*radius);
    }
   }
   gl_FragColor=empty?vec4(1.,cover/10.4,1.,1.):vec4(clamp(1.-sum*.21,0.,1.),0.,0.,1.);
  }`})
 const lay=new T.ShaderMaterial({depthTest:false,depthWrite:false,transparent:true,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
  uniforms:{...shared,colour:{value:colour.texture},shade:{value:shade.texture},strength:{value:1}},vertexShader:quad,fragmentShader:`
  varying vec2 uv0;uniform sampler2D colour,shade;uniform highp sampler2D depth;uniform vec2 size;uniform float range,radius,strength;
  ${lensFragment}
  void main(){
   vec4 c=texture2D(colour,uv0);
   float raw=texture2D(depth,uv0).r,ao=0.,cover=0.,w=1e-4,k=1e-4;
   // The 4 x 4 filter matches the dither pattern; pixels at another depth are left out.
   for(int y=0;y<4;y++)for(int x=0;x<4;x++){
    vec2 uv=uv0+(vec2(float(x),float(y))-1.5)*2./size;
    vec4 s=texture2D(shade,uv);
    float near=max(0.,1.-abs(texture2D(depth,uv).r-raw)*range/(radius*.7))*(1.-s.b);
    ao+=s.r*near;w+=near;
    cover+=s.g*s.b;k+=s.b;
   }
   ao=raw<1.?mix(1.,ao/w,min(1.,w*2.)):1.;
   // Deep corners turn warm, as light there has passed through tissue.
   c.rgb*=mix(vec3(ao),vec3(1.),vec3(.16,.04,.02)*(1.-ao));
   float veil=strength*.5*smoothstep(0.,1.,cover/k*min(1.,k*.25))*(1.-c.a);
   // No shade on the skin outside the X-ray lens.
   if(lens.w<.5&&!within(gl_FragCoord.xy))veil=0.;
   gl_FragColor=vec4(c.rgb+vec3(.10,.025,.02)*veil,c.a+veil);
  }`})
 const size=new T.Vector2()
 function pass(r,material,target){plane.material=material;r.setRenderTarget(target);r.render(scene,cam)}
 return {
  begin(r){
   r.getDrawingBufferSize(size)
   if(colour.width!==size.x||colour.height!==size.y){colour.setSize(size.x,size.y);shade.setSize(size.x>>1||1,size.y>>1||1)}
   colour.scissorTest=false;r.setRenderTarget(colour);r.clear()
   limit(colour);limit(shade,.5);r.setRenderTarget(colour)
  },
  // unit: pixels per atlas millimetre. shadow: 0 when only thin cords are drawn.
  end(r,view,unit,shadow=1){
   const ratio=r.getPixelRatio()
   shared.size.value.copy(size);shared.range.value=(view.far-view.near)*ratio
   shared.radius.value=Math.max(5,Math.min(70,13*unit*ratio));lay.uniforms.strength.value=shadow
   const auto=r.autoClear
   r.autoClear=false
   pass(r,measure,shade);pass(r,lay,null)
   r.autoClear=auto
  },
  dispose(){colour.dispose();shade.dispose()}
 }
}
