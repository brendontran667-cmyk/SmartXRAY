import pickle,numpy as np,struct,gzip
from ao import occlusion
from refine import smooth
data=pickle.load(open('/tmp/limbs','rb'))
with gzip.open('docs/full.bin','wb',compresslevel=6) as out:
 for key in sorted(set(i for i,*_ in data)):
  parts=[]
  for i,n,v,t in data:
   if i!=key:continue
   a,b,c=(v-v.mean(0))[t.reshape(-1,3)].transpose(1,0,2)
   if np.sum(np.cross(a,b)*c)<0:t=t.reshape(-1,3)[:,::-1].copy().ravel()
   if 'M' not in key and key!='back' and len(v)<2200:v,t=smooth(v,t)
   parts.append((0,n,v,t))
  for (_,n,v,t),shade in zip(parts,occlusion(parts)):
   pos=(v[:,[0,2,1]]-[0,1.27,0])*[25000,25000,-25000]
   assert len(v)<65536 and abs(pos).max()<32767
   out.write(struct.pack('<3I',len(key),len(v),len(t))+key.encode()+pos.round().astype('<i2').tobytes()+t.astype('<u2').tobytes()+shade)
import json
catalog={key:[name for k,name,v,t in data if k==key] for key in sorted(set(k for k,*_ in data))}
open('catalog.js','w').write('export default '+json.dumps(catalog)+'\n')
