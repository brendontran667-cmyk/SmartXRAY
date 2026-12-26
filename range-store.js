// Patients are kept in this browser only. Nothing is sent anywhere.
import {clean} from './range-math.js'
const KEY='range-patients'
let list=null,broken=false
export function patients(){
 if(list)return list
 list=[]
 let text=null
 try{text=localStorage.getItem(KEY);list=clean(JSON.parse(text)||[])}
 catch{if(text)try{localStorage.setItem(KEY+'-unreadable',text)}catch{broken=true}}
 return list
}
// False when the browser refuses, so that nobody believes a visit was kept.
export function keep(next=list){
 if(broken)return false
 list=next
 try{localStorage.setItem(KEY,JSON.stringify(list));navigator.storage?.persist?.().catch(()=>{});return true}catch(e){console.warn(e);return false}
}
// Another tab of the same page wrote.
export function onOther(fn){addEventListener('storage',e=>{if(e.key===KEY){list=null;fn()}})}
