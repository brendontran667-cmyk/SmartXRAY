import numpy as np,pickle,struct,gzip
data=pickle.load(open('/tmp/net','rb'))
for name,base,low,high,width in [('head',1.60,1.49,1.72,.105),('torso',1.27,1.055,1.45,.156)]:
 with gzip.open('docs/'+name+'-net.bin','wb') as file:
  for k in range(3):
   names=[]
   for i,n,v,t in data:
    if i!=k:continue
    mask=(v[:,2]>low)&(v[:,2]<high)&(abs(v[:,0])<width)&(abs(v[:,1])<.135)
    f=t.reshape(-1,3)
    f=f[mask[f].all(1)]
    if len(f)<4:continue
    ids,idx=np.unique(f,return_inverse=True)
    p=np.round((v[ids][:,[0,2,1]]-[0,base,0])*[100000,100000,-100000])
    if np.ptp(p,axis=0).max()<150:continue
    names.append(n)
    label=n.encode()
    file.write(struct.pack('<4I',i,len(label),len(p),idx.size)+label+p.astype('<i2').tobytes()+idx.astype('<u2').tobytes())
   print(name,k,len(names))
   open('/tmp/'+name+str(k),'w').write('\n'.join(names))
