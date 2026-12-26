// Which skeleton is drawn, male or female: chosen by hand or guessed from the face. The guess
// comes from docs/movenet/worker.js on this device and is made once per person. It reads how a
// face looks, which is not always the sex of the body, so the choice by hand always wins.
const KEY='body-sex',EVERY=450,LATER=2500,GONE=4000
const logit=p=>Math.log(p/(1-p))
// Collects single pictures until they agree. p is the probability of male.
export function ballot(){
 let sum=0,n=0
 return {
  get count(){return n},
  add(p){
   if(!(p>=0&&p<=1))return null
   // No single picture decides alone.
   sum+=Math.max(-2.5,Math.min(2.5,logit(Math.max(.001,Math.min(.999,p)))));n++
   const mean=sum/n
   if(n>=4&&Math.abs(sum)>=6||n>=16&&Math.abs(mean)>.7)return {sex:sum>0?'male':'female',sure:1/(1+Math.exp(-Math.abs(mean)))}
   return n>=16?{sex:null,sure:.5}:null
  }
 }
}
const read=()=>{try{const v=localStorage.getItem(KEY);return v==='male'||v==='female'?v:'auto'}catch{return 'auto'}}
export function chooser(read,write){
 let choice=read(),guess=null,votes=ballot(),settled=false,due=0,seen=0,waiting=0,failed=false
 const listeners=[]
 const state=()=>({choice,guess,settled,failed,sex:choice==='auto'?guess?.sex||'male':choice,searching:!settled&&seen>0})
 const tell=()=>{for(const f of listeners)f(state())}
 return {
  get state(){return state()},
  watch(f){listeners.push(f);f(state())},
  choose(next){choice=next;write(next);if(next==='auto'&&!guess)settled=false;tell()},
  fail(){if(!failed){failed=true;tell()}},
  // Whether the next picture should be looked at. time in ms.
  due(time){
   if(choice!=='auto'||settled||failed||time<due)return false
   due=time+EVERY;return true
  },
  // Somebody else may stand there once the picture was empty for a while.
  person(present,time){
   if(present){waiting=0;if(!seen){seen=time;tell()}return}
   waiting||=time
   if(seen&&time-waiting>GONE){seen=0;settled=false;votes=ballot();tell()}
  },
  // Result for one picture, null without a usable face. The last guess stays until a new one.
  hear(p,time){
   if(choice!=='auto'||settled)return
   if(p===null){due=Math.max(due,time+EVERY);return}
   const result=votes.add(p)
   if(!result)return
   votes=ballot()
   if(result.sex){guess=result;settled=true}
   else{due=time+LATER;guess=null}
   tell()
  }
 }
}
export const bodySex=chooser(read,next=>{try{next==='auto'?localStorage.removeItem(KEY):localStorage.setItem(KEY,next)}catch{}})
