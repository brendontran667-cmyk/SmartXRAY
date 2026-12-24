from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh
import numpy as np
def occlusion(parts):
 scene=EmbreeScene()
 meshes=[]
 for i,n,v,t in parts:
  if i<=1:meshes.append(TriangleMesh(scene,v.astype('f'),t.reshape(-1,3).astype('i')))
 for i,n,v,t in parts:
  if i>1:yield b'';continue
  f=t.reshape(-1,3)
  a,b,c=v[f].transpose(1,0,2)
  norm=np.zeros_like(v)
  cross=np.cross(b-a,c-a)
  for k in range(3):np.add.at(norm,f[:,k],cross)
  norm/=np.maximum(np.linalg.norm(norm,axis=1,keepdims=True),1e-12)
  total=np.zeros(len(v))
  hit=total.copy()
  for j in range(40):
   z=(j+.5)/20-1
   d=np.array([np.cos(j*2.4)*(1-z*z)**.5,np.sin(j*2.4)*(1-z*z)**.5,z])
   weight=np.maximum((norm*d).sum(1),0)
   mask=weight>0
   rays=np.tile(d,(mask.sum(),1)).astype('f')
   res=scene.run((v[mask]+norm[mask]*.00015).astype('f'),rays)
   hit[mask]+=weight[mask]*(res>=0)
   total+=weight
  val=1-hit/np.maximum(total,.001)
  for _ in range(2):
   val=.35*val+.65*np.bincount(t,val[np.roll(f,1,axis=1).ravel()],minlength=len(v))/np.maximum(np.bincount(t,minlength=len(v)),1)
  yield (255*val).astype('u1').tobytes()
