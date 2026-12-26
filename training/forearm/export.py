# python export.py weights.pt ../../docs/forearm.bin
import sys;from train import *
n=Net();n.load_state_dict(torch.load(sys.argv[1]));n.eval();out=b'';num=0
def put(w,b):
    global out,num
    w=w.detach().numpy().reshape(len(w),-1);s=np.abs(w).max(1)/127;s[s==0]=1
    out+=s.astype('<f4').tobytes()+b.detach().numpy().astype('<f4').tobytes();q=np.round(w/s[:,None]).astype('i1');out+=q.tobytes()+bytes(-q.size%4);num+=q.size
for m in n.c:
    c,b=m[0],m[1];g=b.weight/torch.sqrt(b.running_var+b.eps);put(c.weight*g[:,None,None,None],b.bias-b.running_mean*g)
for f in(n.f,n.g,n.o):put(f.weight,f.bias)
open(sys.argv[2],'wb').write(out);print(num,len(out))
