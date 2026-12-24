import pickle,struct,gzip,numpy as np
from refine import smooth
from ao import occlusion
d=pickle.load(open('/tmp/organs','rb'))
with gzip.open('docs/body.bin','wb',compresslevel=6) as output:
 for group in range(8):
  parts=[]
  for i,n,v,t in d:
   if i!=group:continue
   a,b,c=(v-v.mean(0))[t.reshape(-1,3)].transpose(1,0,2)
   if n!='Right ventricle' and np.sum(np.cross(a,b)*c)<0:t=t.reshape(-1,3)[:,::-1].copy().ravel()
   if group!=0 and len(v)<6000:v,t=smooth(v,t)
   parts.append((0,n,v,t))
  for (_,n,v,t),shade in zip(parts,occlusion(parts)):
   pos=(v[:,[0,2,1]]-[0,1.27,0])*[100000,100000,-100000]
   assert abs(pos).max()<32767
   name=n.encode()
   output.write(struct.pack('<4I',group,len(name),len(v),len(t))+name+pos.round().astype('<i2').tobytes()+t.astype('<u2').tobytes()+shade)
