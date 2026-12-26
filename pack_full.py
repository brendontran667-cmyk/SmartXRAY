import json,pickle,struct,gzip,numpy as np
from collections import defaultdict
from scipy.spatial import cKDTree
from fast_simplification import simplify
from ao import occlusion
from refine import smooth
skeletal=('neck','sacrum','hip','ribs','arm','fore','hand','thigh','leg','foot')
muscular=lambda key:key.split('.')[0].endswith('M') or key.split('.')[0] in ('pecs','trap','lat','scap','deep','abs','glute','cuff','handT')
def spacing(v,t):
 f=t.reshape(-1,3)
 return np.linalg.norm(v[f[:,0]]-v[f[:,1]],axis=1).mean()*1000
def tidy(key,name,v,t,mark):
 a,b,c=(v-v.mean(0))[t.reshape(-1,3)].transpose(1,0,2)
 if np.sum(np.cross(a,b)*c)<0:t=t.reshape(-1,3)[:,::-1].copy().ravel()
 step=spacing(v,t)
 if len(v)>(1200 if key=='ribs.l' or step<2.2 and key.split('.')[0] not in skeletal else 2500) and step<3.7:
  # Finer than the camera view can show.
  keep=max((step/(5 if len(v)>10000 else 3.9))**2,.12)
  w,f=simplify(v.astype('f'),t.reshape(-1,3).astype('i'),target_reduction=1-keep)
  mark=mark[cKDTree(v).query(w)[1]];v,t=w,f.astype('i').ravel()
 elif step>(5.6 if muscular(key) else 0 if key.split('.')[0] in skeletal else 2) and len(v)<2200:
  # The marks go through the same subdivision as the surface.
  w=np.column_stack([v,mark])
  # Some ligaments are a handful of points in the source and need a second pass.
  for _ in range(2 if len(v)<60 else 1):w,t=smooth(w,t)
  v,mark=w[:,:3],w[:,3]
 if name in ('Longissimus thoracis muscle.l','Iliocostalis lumborum muscle.l'):
  # Common tendon over the sacrum and lower lumbar spine. The source leaves it unmarked.
  mark=np.maximum(mark,np.clip((1.105-v[:,2])/.09,0,1)*np.clip((.075-v[:,0])/.03,0,1))
 return v.astype('f'),t,np.clip(mark,0,1)
def part(v,t,mark,faces):
 ids,t=np.unique(t.reshape(-1,3)[faces],return_inverse=True)
 return v[ids],t.ravel(),mark[ids]
sets=defaultdict(list)
for key,name,v,t,mark in pickle.load(open('/tmp/limbs','rb')):
 v,t,mark=tidy(key,name,v,t,mark)
 sets[key].append((name,v,t,mark))
 if key=='foreM.l' and any(w in name for w in ('digitorum','digiti minimi','pollicis longus','pollicis brevis','indicis')):
  # The long tendons again from the wrist down, for the close view of the hand.
  low=(v[t.reshape(-1,3)][:,:,2]<.878).all(1)
  if low.sum()>40:sets['handT.l'].append((name,*part(v,t,np.ones_like(mark),low)))
bones=[(0,n,v,t) for key in sets if key.split('.')[0] in skeletal for n,v,t,_ in sets[key]]
total=0
with gzip.open('docs/full.bin','wb',compresslevel=9) as out:
 for key in sorted(sets):
  own=[(0,n,v,t) for n,v,t,_ in sets[key]]
  # Muscles are always drawn with the bones they lie on.
  around=bones if muscular(key) else []
  shades=occlusion(own+[(1,)+b[1:] for b in around])
  for (n,v,t,mark),shade in zip(sets[key],shades):
   pos=(v[:,[0,2,1]]-[0,1.27,0])*[25000,25000,-25000]
   assert len(v)<65536 and abs(pos).max()<32767
   out.write(struct.pack('<3I',len(key),len(v),len(t))+key.encode()+pos.round().astype('<i2').tobytes()+t.astype('<u2').tobytes()+shade+(255*mark).round().astype('u1').tobytes())
   total+=len(v)
open('catalog.js','w').write('export default '+json.dumps({key:[n for n,*_ in sets[key]] for key in sorted(sets)})+'\n')
print(total,'vertices',{k:sum(len(p[1]) for p in v) for k,v in sets.items()})
