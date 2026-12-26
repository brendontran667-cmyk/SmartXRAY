// The X-ray lens: a circle in which the body opens, layer after layer. This file holds its state and what the
// shaders need. What the user sees and touches is in lens-view.js.
import {Vector2,Vector4} from 'three'
import {MUSCLE} from './layers.js'
// How deep the lens can look. Between two steps the upper layer dissolves.
export const steps=['Da','Cơ nông','Cơ sâu','Mạch, thần kinh','Xương']
// x, y: centre on the screen in pixels from the top left. radius: in pixels. seen: there is a body to look into. compare: outside the lens the
// layers that are switched on are drawn, instead of nothing.
export const lens={on:false,x:0,y:0,radius:120,depth:1,compare:false,seen:false}
// The outer group of each region in the usual textbooks. Every other muscle counts as deep. The superficial
// finger flexor belongs to the outer group of the forearm here, as the deep one could not be seen otherwise.
export const superficial=[
 'Clavicular head of pectoralis major muscle','Sternocostal head of pectoralis major muscle','(Abdominal part of pectoralis major muscle)',
 'Transverse part of trapezius muscle','Descending part of trapezius muscle','Ascending part of trapezius muscle','Latissimus dorsi muscle','Sternocleidomastoid muscle',
 'External abdominal oblique muscle','Rectus abdominis muscle',
 'Acromial part of deltoid muscle','Clavicular part of deltoid muscle','Scapular spinal part of deltoid muscle',
 'Long head of biceps brachii','Short head of biceps brachii','Long head of triceps brachii','Lateral head of triceps brachii',
 'Brachioradialis muscle','Superficial head of pronator teres','Flexor carpi radialis','Palmaris longus muscle','Humeral head of flexor carpi ulnaris','Ulnar head of flexor carpi ulnaris',
 'Humero-ulnar head of flexor digitorum superficialis','Radial head of flexor digitorum superficialis','Extensor carpi radialis longus','Extensor carpi radialis brevis','Extensor digitorum',
 'Extensor digiti minimi','Humeral head of extensor carpi ulnaris','Ulnar head of extensor carpi ulnaris','Anconeus muscle',
 'Abductor pollicis brevis','Superficial head of flexor pollicis brevis','Abductor digiti minimi of hand','Flexor digiti minimi of hand',
 'Gluteus maximus muscle','Tensor fasciae latae','Iliotibial tract',
 'Rectus femoris muscle','Vastus lateralis muscle','Vastus medialis muscle','Sartorius muscle','Gracilis muscle','Pectineus muscle','Adductor longus','Long head of biceps femoris','Semitendinosus muscle',
 'Medial head of gastrocnemius','Lateral head of gastrocnemius','Soleus muscle','Calcaneal tendon','Plantaris muscle','Tibialis anterior muscle','Extensor digitorum longus','Tendon of extensor digitorum longus',
 'Fibularis longus muscle','Fibularis tertius muscle',
 'Abductor hallucis','Flexor digitorum brevis','Abductor digiti minimi of foot','Extensor digitorum brevis','Extensor hallucis brevis'
]
const outer=new Set(superficial)
// 0 stays to the end, 1 superficial muscle, 2 deep muscle, 3 vessels, nerves and ligaments. name: without a side.
export const tierOf=(name,layer)=>layer===0?0:layer===MUSCLE?outer.has(name)?1:2:3
// Shared by all materials, so that one change reaches meshes that are hidden at the moment too.
export const circle=new Vector4(0,0,0,0)
const peel=new Vector2(1,0)
export const lensUniforms=()=>({lens:{value:circle},peel:{value:peel},outside:{value:new Vector2(1,1)}})
export const share=u=>{u.lens.value=circle;u.peel.value=peel}
// Shape of the lens in the picture that is drawn next. From the skin to the first layer the body opens from the middle.
export const opening=()=>lens.radius*Math.min(1,lens.depth)
export function setCircle(x,y,scale){
 // Slightly above zero, as zero means that there is no lens.
 if(lens.on)circle.set(x*scale,y*scale,Math.max(.01,opening()*scale),lens.compare?1:0)
 else circle.set(0,0,0,0)
 peel.x=Math.max(1,lens.depth)
}
// The square around the lens in drawn pixels times scale, or null when more than the lens is drawn. Nothing
// outside of it has to be worked out at all.
export function frame(scale=1){
 if(circle.z<=0||circle.w)return null
 const r=circle.z+3,x=Math.floor((circle.x-r)*scale),y=Math.floor((circle.y-r)*scale),wide=Math.ceil(2*r*scale)+1
 return [x,y,wide,wide]
}
export function limit(target,scale=1){
 const box=frame(scale)
 target.scissorTest=!!box
 if(box)target.scissor.set(...box)
}
// In the shaders tier is the number above. lens: centre and radius in drawn pixels, then 1 to draw the outside.
export const lensFragment=`uniform vec4 lens;uniform vec2 peel,outside;
 bool within(vec2 at){return lens.z<=0.||distance(at,lens.xy)<lens.z;}
 `
