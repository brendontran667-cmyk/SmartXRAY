import pickle,numpy as np,struct,gzip,json,base64
d=pickle.load(open('/tmp/data','rb'))
blob=bytearray()
from refine import smooth
from ao import occlusion
seen=set()
parts=[]
for i,n,v,t in d:
 if n in seen or v[:,2].min()<1.46 or 'Sinus of' in n or 'aponeurosis' in n or 'cartilage' in n:continue
 seen.add(n)
 a,b,c=(v-v.mean(0))[t.reshape(-1,3)].transpose(1,0,2)
 if np.sum(np.cross(a,b)*c)<0:t=t.reshape(-1,3)[:,::-1].copy().ravel()
 if i!=2 or len(v)<12000:v,t=smooth(v,t)
 parts.append((i,n,v,t))
brain=occlusion([(0,n,v,t) for i,n,v,t in parts if i==2])
for (i,n,v,t),shade in zip(parts,occlusion(parts)):
 if i==2:shade=next(brain)
 v=(v[:,[0,2,1]]-[0,1.6,0])*[100000,100000,-100000]
 name=n.encode()
 blob+=struct.pack('<4I',max(i-1,0),len(name),len(v),len(t))+name+v.round().astype('<i2').tobytes()+t.astype('<u2' if len(v)<65536 else '<u4').tobytes()+shade
print(len(seen),len(blob))
open('data.js','w').write('export default "'+base64.b64encode(gzip.compress(blob,5)).decode()+'"')
