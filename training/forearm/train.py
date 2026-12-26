# python train.py SEED EPOCHS weights.pt : reads train.npz
import numpy as np,torch,torch.nn as nn,torch.nn.functional as F,math,sys,time
B=48 # 7.5 degrees each
def cb(i,o,s):return nn.Sequential(nn.Conv2d(i,o,3,s,1,bias=False),nn.BatchNorm2d(o),nn.ReLU())
class Net(nn.Module):
    def __init__(s,w=(12,20,32,48,64)):
        super().__init__();a,b,c,d,e=w
        s.c=nn.Sequential(cb(3,a,2),cb(a,b,2),cb(b,c,1),cb(c,d,2),cb(d,d,1),cb(d,e,2))
        s.f=nn.Linear(e*16,64);s.g=nn.Linear(63,32);s.o=nn.Linear(96,B);s.d=nn.Dropout(.3)
    def forward(s,x,l):
        return s.o(s.d(torch.cat([F.relu(s.f(s.d(s.c(x).flatten(1)))),F.relu(s.g(l.flatten(1)))],1)))
def load(f):
    d=np.load(f);return torch.from_numpy(d['x']).permute(0,3,1,2),torch.from_numpy(d['t']),torch.from_numpy(d['lm']),d['id']
CEN=(torch.arange(B)+.5)*2*math.pi/B-math.pi
def soft(t,sig=math.radians(8)):
    d=torch.remainder(t[:,None]-CEN[None]+math.pi,2*math.pi)-math.pi;return F.softmax(-d*d/2/sig**2,1)
def sample(x,rot,sc,tx,ty,S=64):
    c,s=torch.cos(rot)*sc,torch.sin(rot)*sc
    th=torch.stack([torch.stack([c,-s,tx],1),torch.stack([s,c,ty],1)],1)
    y=F.grid_sample(x.float(),F.affine_grid(th,(len(x),4,S,S),align_corners=False),align_corners=False,mode='bilinear');return y
def finish(y,gain=1,bias=0):
    a=(y[:,3:]>=250).float();return ((y[:,:3]/255-.5)*2*gain+bias)*a      # outside the picture = 0
def pred(p):
    # peak of the smoothed distribution, and the share of it within 22 degrees
    q=p+0;q=torch.roll(p,1,1)+p+torch.roll(p,-1,1);i=q.argmax(1);v=torch.zeros(len(p),2);m=torch.zeros(len(p))
    for k in(-2,-1,0,1,2):
        j=(i+k)%B;w=p[torch.arange(len(p)),j];m+=w;v+=w[:,None]*torch.stack([torch.cos(CEN[j]),torch.sin(CEN[j])],1)
    return torch.atan2(v[:,1],v[:,0]),m
def base(x):return finish(sample(x,torch.zeros(len(x)),torch.ones(len(x)),torch.zeros(len(x)),torch.zeros(len(x))))
def err(a,t):return torch.rad2deg((torch.remainder(a-t+math.pi,2*math.pi)-math.pi).abs())
def run(net,x,l):
    net.eval()
    with torch.no_grad():return torch.cat([F.softmax(net(base(x[i:i+256]),l[i:i+256]),1) for i in range(0,len(x),256)])
def rep(n,e,m,ths=(0,.5,.6,.7,.8)):
    for th in ths:
        k=m>=th;print(n,f'conf>{th}: {k.float().mean()*100:.0f}% answered, median {e[k].median():.1f}, >20 {(e[k]>20).float().mean()*100:.0f}%, >45 {(e[k]>45).float().mean()*100:.1f}%')
if __name__=='__main__':
    seed,EP,out=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3];torch.manual_seed(seed);torch.set_num_threads(int(sys.argv[4]) if len(sys.argv)>4 else 4)
    X,T,L,I=load('train.npz');dev=torch.from_numpy(I%10==0);xd,td,ld=X[dev],T[dev],L[dev];X,T,L=X[~dev],T[~dev],L[~dev]
    net=Net();opt=torch.optim.AdamW(net.parameters(),1e-3,weight_decay=.02);N=len(X);bs=64;sch=torch.optim.lr_scheduler.OneCycleLR(opt,3e-3,total_steps=EP*(N//bs));t0=time.time()
    for ep in range(EP):
        net.train();P=torch.randperm(N);tot=0
        for b in range(N//bs):
            j=P[b*bs:b*bs+bs];n=len(j);x,t,l=X[j],T[j].clone(),L[j].clone()
            f=torch.rand(n)<.5;x=torch.where(f[:,None,None,None],x.flip(3),x);t[f]*=-1;l[f,:,0]*=-1
            r=torch.randn(n)*math.radians(9);y=sample(x,r,1+.1*torch.randn(n).clamp(-2,2),.05*torch.randn(n),.05*torch.randn(n))
            t=t-r;c,s=torch.cos(r),torch.sin(r);l=torch.stack([l[...,0]*c[:,None]+l[...,1]*s[:,None],-l[...,0]*s[:,None]+l[...,1]*c[:,None],l[...,2]],2)+.02*torch.randn(n,21,3)
            # the forearm often runs out of the picture close to the camera
            for q in torch.nonzero(torch.rand(n)<.35)[:,0]:
                h=int(torch.randint(40,62,(1,)));
                if torch.rand(1)<.6:y[q,:,h:]=0
                elif torch.rand(1)<.5:y[q,:,:,h:]=0
                else:y[q,:,:,:64-h]=0
            y=finish(y,(1+.25*torch.randn(n,1,1,1))*(1+.08*torch.randn(n,3,1,1)),.2*torch.randn(n,1,1,1)+.05*torch.randn(n,3,1,1))
            loss=-(soft(t)*F.log_softmax(net(y,l),1)).sum(1).mean();opt.zero_grad();loss.backward();opt.step();sch.step();tot+=loss.item()
        if ep%5==4 or ep==EP-1:
            a,m=pred(run(net,xd,ld));e=err(a,td);print(ep+1,f'{time.time()-t0:.0f}s loss {tot/(N//bs):.3f} dev median {e.median():.1f} >20 {(e>20).float().mean()*100:.1f}% >45 {(e>45).float().mean()*100:.1f}%',flush=True)
    torch.save(net.state_dict(),out);rep('dev',e,m)
