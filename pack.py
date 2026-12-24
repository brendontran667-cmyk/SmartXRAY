import pickle,numpy as np,struct,gzip,json,base64
d=pickle.load(open('/tmp/data','rb'))
blob=bytearray()
seen=set()
for i,n,v,t in d:
 if n in seen or v[:,2].min()<1.46 or 'Sinus of' in n or 'aponeurosis' in n or 'cartilage' in n:continue
 seen.add(n)
 v=(v[:,[0,2,1]]-[0,1.6,0])*[10000,10000,-10000]
 name=n.encode()
 blob+=struct.pack('<4I',max(i-1,0),len(name),len(v),len(t))+name+v.round().astype('<i2').tobytes()+t.astype('<u4').tobytes()
print(len(seen),len(blob))
open('data.js','w').write('export default "'+base64.b64encode(gzip.compress(blob,5)).decode()+'"')
