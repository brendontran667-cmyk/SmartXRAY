// Short tones and spoken hints for work in front of the camera. Off until switched on; the choice is kept.
let on=false,audio
try{on=localStorage.getItem('range-sound')==='1'}catch{}
const voice=()=>speechSynthesis?.getVoices?.().find(v=>/^vi/i.test(v.lang))
export function say(text){
 if(!on||!globalThis.speechSynthesis)return
 const v=voice();if(!v)return
 speechSynthesis.cancel();speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(text),{voice:v,lang:'vi-VN'}))
}
export function beep(pitch=880){
 if(!on)return
 try{
  audio??=new AudioContext();const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime
  o.frequency.value=pitch;g.gain.setValueAtTime(.2,t);g.gain.exponentialRampToValueAtTime(.001,t+.3);o.connect(g).connect(audio.destination);o.start(t);o.stop(t+.3)
 }catch(e){console.warn(e)}
}
export const hush=()=>globalThis.speechSynthesis?.cancel()
// The switch. started: what to say when it goes on.
export function soundButton(started){
 const b=Object.assign(document.createElement('button'),{type:'button',textContent:'Âm thanh',title:'Tiếng báo, và đọc to hướng dẫn nếu máy có giọng tiếng Việt'})
 b.setAttribute('aria-pressed',on)
 b.onclick=()=>{on=!on;b.setAttribute('aria-pressed',on);try{localStorage.setItem('range-sound',on?'1':'0')}catch{};if(on){beep();started?.()}}
 return b
}
