import numpy as np,pickle,struct,gzip
data=pickle.load(open('/tmp/net','rb'))
seen=set()
with gzip.open('docs/full-net.bin','wb') as file:
 for i,n,v,t in data:
  f=t.reshape(-1,3)
  x,y,z=v[f].mean(1).T
  w=abs(x)
  zone=np.full(len(f),'core',dtype='<U8')
  zone[z>1.485]='head'
  arm=(w>.152+np.clip(1.36-z,0,.5)*.095)&(z>.655)
  for side,mask in [('l',x>=0),('r',x<0)]:
   for key,test in [('arm',arm&(z>=1.1)),('fore',arm&(z<1.1)&(z>=.86)),('hand',arm&(z<.86)),('thigh',~arm&(z<.86)&(z>=.435)),('leg',(z<.435)&(z>=.074)),('foot',z<.074)]:
    zone[test&mask]=key+'.'+side
  for k in np.unique(zone):
   ids,idx=np.unique(f[zone==k],return_inverse=True)
   p=np.round((v[ids][:,[0,2,1]]-[0,1.27,0])*[25000,25000,-25000])
   assert len(p)<65536 and np.abs(p).max()<32768
   label=(k+'|'+n).encode()
   file.write(struct.pack('<4I',i,len(label),len(p),idx.size)+label+p.astype('<i2').tobytes()+idx.astype('<u2').tobytes())
   seen.add((i,n))
print([sum(j==i for j,n in seen) for i in range(3)])
