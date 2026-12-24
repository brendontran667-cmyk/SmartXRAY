import numpy as np,pickle,json
out=[]
for _,name,v,t in pickle.load(open('/tmp/fingers','rb')):
 n=name.lower().split()
 k=next(i for i,s in enumerate('first second third fourth fifth'.split()) if s in n)
 j={'proximal':1,'middle':2,'distal':3}.get(n[0],0)
 end=4*k+1+j if k else [2,3,None,4][j]
 v-=v.mean(0)
 y=np.linalg.svd(v,full_matrices=False)[2][0]
 if y[2]>0:y=-y
 x=np.cross(y,[0,1,0]);x/=np.linalg.norm(x)
 v=v@np.array([x,y,np.cross(x,y)]).T
 v[:,1]-=(v[:,1].min()+v[:,1].max())/2
 out.append([end,0 if j==0 and k else end-1,(v*1000).round(2).ravel().tolist(),t.tolist(),np.ptp(v[:,1])*1000])
assert len(out)==19
open('bones.js','w').write('export default '+json.dumps(out,separators=(',',':')))
