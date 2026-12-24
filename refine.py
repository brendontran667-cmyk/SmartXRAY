import numpy as np
from scipy.sparse import coo_matrix
def smooth(v,t):
 f=t.reshape(-1,3)
 edges=np.sort(np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),1)
 e,idx,count=np.unique(edges,axis=0,return_inverse=True,return_counts=True)
 a,b=e.T
 adj=coo_matrix((np.ones(len(a)),(a,b)),shape=(len(v),len(v))).tocsr()
 adj+=adj.T
 mid=(v[a]+v[b])/2
 opp=np.zeros_like(mid)
 np.add.at(opp,idx.ravel(),v[f[:,[2,0,1]].T.ravel()])
 mid[count==2]=(mid*.75+opp*.125)[count==2]
 deg=np.asarray(adj.sum(1))
 new=v*.625+.375*(adj@v)/np.maximum(deg,1)
 new[deg[:,0]==0]=v[deg[:,0]==0]
 new[e[count!=2]]=v[e[count!=2]]
 x,y,z=f.T
 u,w,h=idx.reshape(3,-1)+len(v)
 return np.vstack([new,mid]),np.array([[x,u,h],[y,w,u],[z,h,w],[u,w,h]]).transpose(0,2,1).ravel()
