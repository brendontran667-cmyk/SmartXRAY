#!/usr/bin/env python3
"""Research v3: region presence, coarse spatial landmarks and local feature refinement.
Use photo/session-disjoint splits. Production release requires separately collected real close-ups.
"""
import argparse, json, random, time
from pathlib import Path
import numpy as np
import torch
from torch import nn
import torch.nn.functional as F
from train_public import read_rows, cache, chunks
from joint_ai import Detector, REGIONS, passed

class Cascade(nn.Module):
    def __init__(self,n):
        super().__init__()
        base=Detector(n)
        self.low,self.mid,self.high=base.low,base.mid,base.high
        for layer in (self.low,self.mid,self.high): layer.requires_grad_(False);layer.eval()
        self.n=n
        self.high_reduce=nn.Sequential(nn.Conv2d(576,48,1),nn.BatchNorm2d(48),nn.ReLU())
        self.fuse=nn.Sequential(nn.Conv2d(48+48+24,64,3,padding=1),nn.BatchNorm2d(64),nn.ReLU(),nn.Conv2d(64,48,3,padding=1),nn.BatchNorm2d(48),nn.ReLU())
        self.presence=nn.Sequential(nn.AdaptiveAvgPool2d(3),nn.Flatten(),nn.Linear(432,64),nn.ReLU(),nn.Dropout(.15),nn.Linear(64,1))
        self.coarse=nn.Sequential(nn.AdaptiveAvgPool2d(6),nn.Flatten(),nn.Linear(1728,192),nn.ReLU(),nn.Dropout(.1),nn.Linear(192,2*n))
        self.local=nn.Sequential(nn.Conv2d(48,n*16,1),nn.ReLU())
        self.refine=nn.Sequential(nn.Linear(16*9+2,64),nn.ReLU(),nn.Linear(64,2))
        self.register_buffer("offsets",torch.tensor([[-1,-1],[0,-1],[1,-1],[-1,0],[0,0],[1,0],[-1,1],[0,1],[1,1]],dtype=torch.float32)*.13)
    def encode(self,x):
        l=self.low(x);m=self.mid(l);h=self.high(m);return l,m,h
    def decode(self,l,m,h):
        z=self.fuse(torch.cat([l,F.interpolate(m,size=l.shape[-2:],mode="bilinear",align_corners=False),F.interpolate(self.high_reduce(h),size=l.shape[-2:],mode="bilinear",align_corners=False)],1))
        p=self.presence(z)
        coarse=self.coarse(z).reshape(-1,self.n,2).sigmoid()
        b=z.shape[0];local=self.local(z).reshape(b*self.n,16,z.shape[-2],z.shape[-1])
        grid=(coarse.reshape(b*self.n,1,1,2)*2-1)+self.offsets.reshape(1,1,9,2)
        sampled=F.grid_sample(local,grid,align_corners=False,padding_mode="border").reshape(b,self.n,144)
        delta=self.refine(torch.cat([sampled,coarse],-1)).tanh()*.18
        return p,coarse,(coarse+delta).clamp(0,1)
    def forward(self,x):
        p,_,q=self.decode(*self.encode(x));return p.sigmoid(),q

def labels(meta,idx):
    side,pts,mp=zip(*(meta[i] for i in idx.tolist()))
    s=torch.tensor(np.array(side)>=0,dtype=torch.float32)
    pts=torch.tensor(np.array(pts));mp=torch.tensor(np.array(mp))
    target=(pts*mp[:,None,2:4]+mp[:,None,0:2])/192
    return s,target

def loss(p,c,q,s,t):
    mask=s.bool()
    loc=F.smooth_l1_loss(q[mask],t[mask],beta=.04)+.5*F.smooth_l1_loss(c[mask],t[mask],beta=.06) if mask.any() else p.sum()*0
    return 12*loc+F.binary_cross_entropy_with_logits(p[:,0],s)

@torch.no_grad()
def collect(model,data,batch):
    model.eval();out=[]
    for f,_,idx in chunks(data,batch):
        p,_,q=model.decode(*f)
        out.extend((float(a),b,*data[2][i]) for a,b,i in zip(p.sigmoid().numpy()[:,0],q.numpy(),idx.tolist()))
    return out

def metrics(preds,n,threshold,region):
    left=right=negatives=found=correct=fp=tl=tr=hits=total=0;err=[]
    for prob,coords,side,truth,m in preds:
        x,y,w,h,iw,ih=m
        pts=(coords*192-[x,y])/[w,h]
        links=[(0,1),(1,2),(1,3)] if region=="ankle" else [(0,1),(0,2)] if region=="foot" else [(0,1),(1,2)]
        accept=prob>=threshold and np.all((pts>.012)&(pts<.988)) and min(np.linalg.norm((pts[a]-pts[b])*[iw,ih]) for a,b in links)>9
        found+=int(accept)
        if side<0: negatives+=1;fp+=int(accept);continue
        left+=int(side==0);right+=int(side==1);total+=n
        if not accept: continue
        e=np.linalg.norm((pts-truth)*[iw,ih],axis=1)/max(iw,ih)
        err.extend(e.tolist());hits+=int(np.sum(e<=.05))
        if np.all(e<=.05):correct+=1;tl+=int(side==0);tr+=int(side==1)
    return dict(left=left,right=right,negatives=negatives,pck5=hits/max(total,1),recallLeft=tl/max(left,1),recallRight=tr/max(right,1),precision=correct/max(found,1),falsePositiveRate=fp/max(negatives,1),accepted=found,meanAcceptedError=float(np.mean(err)) if err else None)

def main():
    a=argparse.ArgumentParser();a.add_argument("--data",type=Path,required=True);a.add_argument("--region",choices=REGIONS,required=True);a.add_argument("--out",type=Path,required=True);a.add_argument("--epochs",type=int,default=12);a.add_argument("--threads",type=int,default=2);args=a.parse_args()
    torch.set_num_threads(args.threads);torch.manual_seed(7231);np.random.seed(7231);random.seed(7231)
    n=REGIONS[args.region];rows,counts=read_rows(args.data,args.region);model=Cascade(n).to(memory_format=torch.channels_last)
    batch=32;train=cache(model,rows['train'],n,False,batch);aug=cache(model,rows['train'],n,True,batch)
    train=(tuple(torch.cat((a,b)) for a,b in zip(train[0],aug[0])),torch.cat((train[1],aug[1])),train[2]+aug[2],train[3]);del aug
    val=cache(model,rows['val'],n,False,batch)
    optimizer=torch.optim.AdamW([p for p in model.parameters() if p.requires_grad],lr=.001,weight_decay=.0001)
    best=None;best_score=-1;history=[]
    for ep in range(args.epochs):
        model.train()
        for l in (model.low,model.mid,model.high):l.eval()
        t0=time.perf_counter()
        for f,_,idx in chunks(train,batch,True):
            s,t=labels(train[2],idx);optimizer.zero_grad(set_to_none=True);l=loss(*model.decode(*f),s,t);l.backward();optimizer.step()
        v=metrics(collect(model,val,batch),n,.65,args.region);score=v['pck5']-.25*v['falsePositiveRate']
        if score>best_score:best_score=score;best={k:v.detach().cpu().clone() for k,v in model.state_dict().items()}
        history.append(dict(epoch=ep+1,seconds=time.perf_counter()-t0,val=v));print('EPOCH',ep+1,v,flush=True)
    model.load_state_dict(best);vp=collect(model,val,batch)
    options=[(t,metrics(vp,n,t,args.region)) for t in (.65,.70,.75,.80,.85,.90,.95)]
    qualified=[(t,m) for t,m in options if passed(m)]
    threshold,vm=max(qualified or options,key=lambda a:a[1]['pck5']-.25*a[1]['falsePositiveRate'])
    test=cache(model,rows['test'],n,False,batch);tm=metrics(collect(model,test,batch),n,threshold,args.region)
    args.out.mkdir(exist_ok=True,parents=True);path=args.out/(args.region+'.candidate.onnx')
    report=dict(region=args.region,architecture='region-cascade-v3',counts=counts,threshold=threshold,val=vm,test=tm,passed=False,proxyGate=bool(qualified and passed(tm)),history=history,validationScope='photo crop proxy; independent real close-up video gate not measured')
    try:
        import onnx,onnxruntime as ort
        model.eval();sample=test[3]
        torch.onnx.export(model,sample,str(path),input_names=['image'],output_names=['presence','points'],opset_version=17)
        onnx.checker.check_model(str(path));opt=ort.SessionOptions();opt.intra_op_num_threads=1;opt.inter_op_num_threads=1
        sess=ort.InferenceSession(str(path),opt,providers=['CPUExecutionProvider']);v=sess.run(None,{'image':sample.numpy()})
        with torch.no_grad():expect=model(sample)
        assert all(np.allclose(x,y.numpy(),atol=3e-4,rtol=3e-4) for x,y in zip(v,expect))
        for _ in range(5):sess.run(None,{'image':sample.numpy()})
        ms=[]
        for _ in range(25):
            t=time.perf_counter();sess.run(None,{'image':sample.numpy()});ms.append((time.perf_counter()-t)*1000)
        report['benchmark']=dict(bytes=path.stat().st_size,cpu1MedianMs=float(np.median(ms)),cpu1P95Ms=float(np.percentile(ms,95)),onnxParity=True)
    except Exception as e:report['exportError']=str(e)
    (args.out/(args.region+'.report.json')).write_text(json.dumps(report,indent=2));print('RESULT',json.dumps({k:v for k,v in report.items() if k!='history'}),flush=True)
if __name__=='__main__':main()
