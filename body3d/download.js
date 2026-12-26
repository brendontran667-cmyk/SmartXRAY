// A fixed revision, so an update on the model page cannot change what this page measures.
const MODELS='https://huggingface.co/momolesang/InstantHMR/resolve/fcde80ffe1181c946ef99251484c80083e8faede/'

export async function download(name,report){
 const url=MODELS+name,cache=await caches.open('instanthmr').catch(()=>null)
 const saved=await cache?.match(url)
 if(saved)return new Uint8Array(await saved.arrayBuffer())
 const reply=await fetch(url)
 if(!reply.ok)throw Error('Không tải được '+name+' ('+reply.status+')')
 const total=+reply.headers.get('content-length')||0,parts=[]
 let done=0
 for(const reader=reply.body.getReader();;){
  const {value,done:end}=await reader.read()
  if(end)break
  parts.push(value);done+=value.length;report(done,total)
 }
 const data=new Uint8Array(await new Blob(parts).arrayBuffer())
 // A full disk or private window only costs a second download.
 await cache?.put(url,new Response(data)).catch(()=>{})
 return data
}
