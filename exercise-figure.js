// Drawings of the exercises: a person made of rounded limbs that moves between the positions given in
// exercises.js. The same positions make the still picture (the start faint, the end solid) and the film.
//  Angles in degrees: 0 down, 90 to the right, 180 up. The floor is at y=180.
//  hip [x,y]   t trunk, from the hip up (180)   h head   c how far the back bends, up is positive
//  an, af      near and far arm, ln, lf near and far leg: [upper, lower, how long the lower part looks] in angles,
//              or {to:[x,y], b} hand or foot at a place, b the side the joint points to, or {k, to} both places;
//              foot: where the foot points
//  left        the drawing shows the left side; the others show the right one
//  front       seen from the front, near is on the left of the picture     flat  the same, lying on the side
const RAD=Math.PI/180,go=(p,d,l)=>[p[0]+Math.sin(d*RAD)*l,p[1]+Math.cos(d*RAD)*l]
const mix=(a,b,k)=>a+(b-a)*k,far=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
export const size={trunk:46,neck:9,head:9.5,upper:27,fore:25,thigh:41,shank:39,foot:13}
const limb=(from,spec,a,b,places)=>{
 if(Array.isArray(spec)){const k=go(from,spec[0],a);return [from,k,go(k,spec[1],b*(spec[2]??1))]}
 const to=typeof spec.to==='string'?places[spec.to]:spec.to
 if(spec.k)return [from,spec.k,to]
 // Two bones that end at a given place; the joint goes to the side b says, or straight when it is too far.
 const d=Math.max(.01,far(from,to)),dir=Math.atan2(to[0]-from[0],to[1]-from[1])/RAD
 if(d>=a+b)return [from,go(from,dir,a),go(from,dir,Math.min(d,a+b))]
 const turn=Math.acos(Math.max(-1,Math.min(1,(a*a+d*d-b*b)/(2*a*d))))/RAD
 return [from,go(from,dir+turn*(spec.b||1),a),to]
}
// Where the foot points: flat on the floor when its place is given, otherwise square to the shin.
const toes=(spec,front)=>spec?.foot??(front?0:Array.isArray(spec)?spec[1]+90:90)
// Places of all joints of a position.
export function joints(p){
 const s=size,hip=p.hip,t=p.t??180,h=p.h??180,neck=go(hip,t,s.trunk),out={hip,neck}
 out.head=go(neck,h,s.neck+s.head)
 const w=p.front&&!p.flat?p.sw??15:0,v=p.front&&!p.flat?8:0,drop=(p.drop||0)+(p.front&&!p.flat?5:0),gap=p.front?0:2.5
 const sn=out.sn=[neck[0]-w,neck[1]+drop+(w?0:3)],sf=out.sf=[neck[0]+w+gap,neck[1]+drop+(w?0:3)]
 const legs=(at,spec)=>limb(at,spec,s.thigh,s.shank,out),ln=legs([hip[0]-v,hip[1]],p.ln||[0,0]),lf=legs([hip[0]+v+gap,hip[1]],p.lf||[0,0])
 out.ln=ln;out.lf=lf;out.kn=ln[1];out.fn=ln[2];out.ff=lf[2];out.tn=[mix(ln[0][0],ln[1][0],.7),mix(ln[0][1],ln[1][1],.7)]
 // An arm that holds the other one, or a leg, waits for it.
 const arms=[['an','sn','en','hn'],['af','sf','ef','hf']].sort((a,b)=>(typeof p[a[0]]?.to==='string')-(typeof p[b[0]]?.to==='string'))
 for(const [key,at,elbow,hand] of arms){const l=out[key]=limb(out[at],p[key]||[0,0],s.upper,s.fore,out);out[elbow]=l[1];out[hand]=l[2]}
 out.tnn=go(ln[2],toes(p.ln,p.front),p.front?5:s.foot);out.tnf=go(lf[2],toes(p.lf,p.front),p.front?5:s.foot)
 out.ho=hip
 return out
}
const point=(a,b,k)=>a&&b?[mix(a[0],b[0],k),mix(a[1],b[1],k)]:k<.5?a:b
function blend(a,b,k){
 if(typeof a==='number'&&typeof b==='number')return mix(a,b,k)
 if(Array.isArray(a)&&Array.isArray(b))return Array.from({length:Math.max(a.length,b.length)},(_,i)=>blend(a[i]??b[i],b[i]??a[i],k))
 return k<.5?a:b
}
// The position between two others. Limbs given in the same way are mixed by angle, the rest by the places of
// their joints, so that every pair of positions can be drawn.
const KEYS=['an','af','ln','lf']
export function between(a,b,k){
 if(k<=0)return a
 if(k>=1)return b
 const out={...a},ja=joints(a),jb=joints(b)
 for(const key of ['hip','t','h','c','nod','turn','sw','drop'])if(a[key]!==undefined||b[key]!==undefined)out[key]=blend(a[key]??(key==='t'||key==='h'?180:key==='sw'?15:0),b[key]??(key==='t'||key==='h'?180:key==='sw'?15:0),k)
 for(const key of KEYS){
  const p=a[key]||[0,0],q=b[key]||[0,0]
  if(Array.isArray(p)&&Array.isArray(q)){out[key]=blend(p,q,k);continue}
  if(p.to&&q.to&&!p.k&&!q.k&&p.b===q.b&&(typeof p.to==='string')===(typeof q.to==='string')){out[key]=typeof p.to==='string'?p:{...p,to:point(p.to,q.to,k),foot:mix(toes(p,a.front),toes(q,a.front),k)};continue}
  out[key]={k:point(ja[key][1],jb[key][1],k),to:point(ja[key][2],jb[key][2],k),foot:mix(toes(p,a.front),toes(q,a.front),k)}
 }
 return out
}
const r=n=>Math.round(n*10)/10,line=(...pts)=>'M'+pts.map(p=>r(p[0])+' '+r(p[1])).join('L')
const path=(cls,d)=>`<path class="${cls}" d="${d}"/>`,dot=(cls,p,s)=>`<circle class="${cls}" cx="${r(p[0])}" cy="${r(p[1])}" r="${s}"/>`
function person(p,art,hot){
 const j=joints(p),s=size,cls=(limb,base)=>`${base} ${hot.includes(limb)?'hot':limb==='af'||limb==='lf'?'far':''}`
 const arm=k=>path(cls(k,'arm'),line(...j[k])),leg=(k,toe)=>path(cls(k,'leg'),line(...j[k]))+path(cls(k,'foot'),line(j[k][2],toe))
 const mid=[(j.hip[0]+j.neck[0])/2,(j.hip[1]+j.neck[1])/2],n=(p.t??180)+90,bend=go(mid,n,-2*(p.c||0)*(Math.sin((p.t??180)*RAD)<0?-1:1))
 const body=`M${r(j.hip[0])} ${r(j.hip[1])}Q${r(bend[0])} ${r(bend[1])} ${r(j.neck[0])} ${r(j.neck[1])}`
 const trunk=p.front&&!p.flat?path('trunk',line(j.hip,j.neck))+path('trunk wide',line([j.sn[0]+3,j.sn[1]+3],[j.sf[0]-3,j.sf[1]+3],[j.hip[0]+7,j.hip[1]-4],[j.hip[0]-7,j.hip[1]-4])+'Z'):path('trunk',body)
 const [x,y]=j.head,h=p.h??180
 let face=''
 if(!p.rear){
  if(p.front){const up=go([0,0],h,1),out=[-up[1],up[0]],turn=5*(p.turn||0),at=(a,b)=>[x+up[0]*b+out[0]*a,y+up[1]*b+out[1]*a];face=dot('eye',at(-3+turn,1),1.1)+dot('eye',at(3+turn,1),1.1)+path('mouth',line(at(turn,-1),at(turn*1.25,-3)))}
  else{const f=h-90+(p.nod||0)*(h<0?-1:1),nose=go(j.head,f,s.head+2.6),a=go(j.head,f-16,s.head-1),b=go(j.head,f+16,s.head-1);face=path('nose',line(a,nose,b)+'Z')}
 }
 const head=path('neck',line(j.neck,j.head))+dot('head',j.head,s.head)+face
 return `<g>${arm('af')}${leg('lf',j.tnf)}${p.front?leg('ln',j.tnn)+trunk+head+arm('af'):trunk+head+leg('ln',j.tnn)}${arm('an')}</g>`
}
// What stands around the person. place: joints by name.
function props(list,j,front){
 const at=v=>j?.[v]
 return list.map(text=>{
  const [kind,...v]=text.split(' '),n=v.map(Number)
  if(kind==='floor')return path('ground','M-20 180H240')
  if(kind==='wall')return path('ground',`M${n[0]} -30V180`)+path('ground','M-20 180H240')
  if(kind==='post')return path('ground',`M${n[0]} 40V180`)
  if(kind==='chair')return path('thing',`M${n[0]-18} ${n[1]-50}V180M${n[0]-18} ${n[1]+4}H${n[0]+22}V180`)
  if(kind==='rail')return path('thing',`M${n[0]-8} ${n[1]}H${n[0]+14}M${n[0]+3} ${n[1]}V180`)
  if(kind==='table')return path('ground','M-20 180H240')+path('thing',`M${n[0]-10} ${n[1]}H${n[0]+34}M${n[0]-4} ${n[1]}V180M${n[0]+28} ${n[1]}V180`)
  if(kind==='step')return `<rect class="block" x="${n[0]}" y="${n[1]}" width="60" height="${180-n[1]}"/>`
  if(kind==='pillow')return `<rect class="block" x="${n[0]-17}" y="${n[1]}" width="34" height="8" rx="4"/>`
  if(kind==='roll')return dot('block',n,5)
  if(kind==='press')return path('way',`M${n[0]} ${n[1]}v13m-4.5-5 4.5 5 4.5-5`)
  if(kind==='stick'){const a=at(v[0]),b=at(v[1]);return path('stick',line(a,b))}
  if(kind==='band')return path('band',line(n,at(v[2])))
  if(kind==='weight'){const p=at(v[0]);return path('bar',line([p[0]-7,p[1]],[p[0]+7,p[1]]))+path('plates',`M${r(p[0]-7)} ${r(p[1]-4)}v8M${r(p[0]+7)} ${r(p[1]-4)}v8`)}
  if(kind==='blades')return j?`<g class="blade">${[-1,1].map(k=>{const s=k<0?j.sn:j.sf;return `<path d="M${r(s[0]-k*2)} ${r(s[1]+3)}l${-k*9} 2 ${k*4} 17z"/>`}).join('')}</g>`:''
  return ''
 }).join('')
}
// The hand close up, seen from the thumb side.
function hand(p,art){
 const elbow=p.at,wrist=go(elbow,p.fore,p.fore===180?42:66),k=go(wrist,p.hand,33),width=[13,11,9.5]
 let at=k,out=''
 const pts=[k]
 p.f.forEach((d,i)=>{at=go(at,p.hand+d,[19,13,11][i]);pts.push(at)})
 pts.slice(1).forEach((q,i)=>out+=`<path class="finger" style="stroke-width:${width[i]}" d="${line(pts[i],q)}"/>`)
 const root=go(wrist,p.hand,10),t1=go(root,p.hand+p.thumb,17),t2=go(t1,p.hand+p.thumb*.55,13)
 return {end:k,wrist,tip:at,pts,html:`<path class="forearm" d="${line(elbow,wrist)}"/><path class="palm" d="${line(wrist,k)}"/>${out}<path class="finger thumb" d="${line(root,t1,t2)}"/>`}
}
function handProps(list=[],h){
 return list.map(kind=>{
  if(kind==='edge')return path('ground','M0 110H84V180')
  const c=[(h.pts[1][0]+h.pts[3][0])/2,(h.pts[1][1]+h.pts[3][1])/2]
  if(kind==='bar')return dot('ball',c,7)
  if(kind==='ball')return dot('ball',[h.pts[0][0]+20,h.pts[0][1]-2],13)
  return ''
 }).join('')
}
// The open palm. touch: finger the thumb goes to. flip: from the back of the hand (-1) to the palm (1).
const fingers=[[66,72,-7,37],[82,66,-2,43],[98,68,3,39],[113,77,10,29]]
function palm(p){
 const flip=p.flip??1,wide=Math.max(.16,Math.abs(flip)),t=p.touch||0,X=x=>90+(x-90)*wide*(flip<0?-1:1)
 let tips=[],out=''
 fingers.forEach(([x,y,d,l],i)=>{
  // The finger that is touched bends a little towards the thumb.
  const near=p.touch===undefined?0:Math.max(0,1-Math.abs(t-1-i)),tip=go([x,y],180-d,l*(1-.42*near));tips.push(tip)
  out+=`<path class="finger" style="stroke-width:12" d="${line([X(x),y],[X(tip[0]),tip[1]])}"/>`
  if(flip<0)out+=dot('nail',[X(tip[0]),tip[1]+1],2.6)
 })
 const rest=[34,84],n=Math.floor(t),aim=i=>i<=0?rest:tips[i-1],to=point(aim(n),aim(Math.min(4,n+1)),t-n),knuckle=[mix(48,to[0],.36),mix(104,to[1],.3)]
 const thumb=`<path class="finger ${p.touch===undefined?'':'hot'}" style="stroke-width:12" d="${line([X(66),116],[X(knuckle[0]),knuckle[1]],[X(to[0]),to[1]])}"/>`
 const base=`<path class="forearm" d="M90 180V148"/><path class="palm open" d="M${r(X(66))} 76L${r(X(113))} 80L${r(X(106))} 126L${r(X(74))} 128Z"/>`
 return base+(flip<0?thumb+out:out+thumb)
}
function foot(p,list=[]){
 const ankle=go(p.at,p.shank,104),heel=go(ankle,p.foot+180,14),ball=go(ankle,p.foot,40),toe=go(ball,p.foot-p.toe,14)
 // The sole is on the side away from the shin.
 const sole=go([0,0],p.shank,11),low=q=>[q[0]+sole[0],q[1]+sole[1]]
 const things=list.map(text=>{const [kind,...v]=text.split(' ');return kind==='pull'?path('band',line(v.map(Number),go(ankle,p.foot,34))):kind==='towel'?path('ground','M0 152H180')+path('towel',`M${r(toe[0]-9)} 149q4 ${p.toe?-9:-2} 8 0t8 0t8 0H${p.toe?158:174}`):''}).join('')
 return {tip:toe,html:things+`<path class="shank" d="${line(p.at,ankle)}"/><path class="sole" d="${line(low(heel),low(ball),ball,ankle)}Z"/><path class="finger" style="stroke-width:12" d="${line(low(ball).map((v,i)=>v-sole[i]*.35),low(toe).map((v,i)=>v-sole[i]*.35))}"/>`}
}
const handBetween=(a,b,k)=>({...a,...Object.fromEntries(['hand','thumb','f','flip','touch','foot','toe'].filter(n=>a[n]!==undefined).map(n=>[n,blend(a[n],b[n]??a[n],k)]))})
// Film: rest at each position, then move on. phase runs from 0 to the number of moves.
export function at(art,phase){
 const l=art.poses,n=l.length,i=Math.floor(phase)%n,k=phase%1,e=k*k*(3-2*k)
 return (art.kind?handBetween:between)(l[i],l[(i+1)%n],e)
}
// Limbs in the colour of what works. Which ones: those that move, unless both sides do.
const moving=art=>{
 if(art.hot)return art.hot
 const go=art.go||''
 return go==='hn'||go==='en'||go==='sn'?['an']:go==='kn'||go==='fn'?['ln']:go==='ff'?['ln']:go==='ho'?['ln']:[]
}
function drawn(art,p){
 if(art.kind==='hand'){const h=hand(p,art);return handProps(art.props,h)+h.html}
 if(art.kind==='palm')return palm(p)
 if(art.kind==='foot')return foot(p,art.props).html
 const j=joints(p),hot=art.both?['an','ln','af','lf'].filter(k=>moving(art).includes(k)||moving(art).includes(k==='af'?'an':k==='lf'?'ln':'')):moving(art)
 const around=(art.props||[]).filter(t=>!/^(blades|stick|band|weight)/.test(t)),held=(art.props||[]).filter(t=>/^(blades|stick|band|weight)/.test(t))
 return props(around,j)+person(p,art,hot)+props(held,j)
}
// The way of the joint that shows the movement, with an arrow head.
function way(art){
 if(art.poses.length!==2||!(art.go||art.kind==='hand'||art.kind==='foot'))return ''
 const spot=p=>art.kind==='hand'?hand(p,art).end:art.kind==='foot'?foot(p).tip:joints(p)[art.go],pts=[]
 for(let i=0;i<=16;i++)pts.push(spot((art.kind?handBetween:between)(art.poses[0],art.poses[1],i/16)))
 if(far(pts[0],pts[16])<9)return ''
 const b=pts[16],a=pts[13],d=Math.atan2(b[0]-a[0],b[1]-a[1])/RAD
 return path('way',line(...pts)+line(go(b,d+152,7),b,go(b,d-152,7)))
}
const lying=art=>!art.kind&&Math.abs(art.poses[0].t??180)<110
export const boxOf=art=>art.box||(art.kind?[0,0,180,180]:lying(art)?[0,68,196,116]:[0,0,180,184])
// The still picture as text of an SVG. mirror: for the other side of the body.
export function still(ex,{mirror=false}={}){
 const art=ex.art,b=boxOf(art),l=art.poses,last=l.length===2?l[1]:l[art.kind==='palm'?2:1]
 return `<svg class="figure" viewBox="${b.join(' ')}" role="img" aria-label="Hình minh họa: ${ex.name}"><g${mirror?` transform="translate(${2*b[0]+b[2]} 0) scale(-1 1)"`:''}><g class="ghost">${drawn({...art,props:art.kind?(art.props||[]).filter(k=>k!=='edge'):[]},l[0])}</g>${drawn(art,last)}${way(art)}</g></svg>`
}
// The moving picture. stop() ends it. Without motion for those who asked their device for less of it.
export function film(ex,{mirror=false}={}){
 const box=document.createElement('div');box.className='film';box.innerHTML=still(ex,{mirror})
 const group=box.querySelector('svg>g'),n=ex.art.poses.length
 if(matchMedia('(prefers-reduced-motion:reduce)').matches)return {box,stop(){}}
 let id,begin=null
 const MOVE=1300,REST=700,step=t=>{
  begin??=t
  const s=(t-begin)%(n*(MOVE+REST)),i=Math.floor(s/(MOVE+REST)),k=Math.min(1,Math.max(0,(s-i*(MOVE+REST)-REST)/MOVE))
  group.innerHTML=drawn(ex.art,at(ex.art,i+Math.min(k,.99999)))
  // Ends by itself when the picture is gone.
  if(box.isConnected||t-begin<500)id=requestAnimationFrame(step)
 }
 id=requestAnimationFrame(step)
 return {box,stop(){cancelAnimationFrame(id)}}
}
