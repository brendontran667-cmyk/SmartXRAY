#!/usr/bin/env python3
"""Train side-neutral lightweight region models on public-image close-up proxies.
No unverified candidate is published. Laterality is selected separately by the clinician.
"""
import argparse, collections, hashlib, json, random, time
from pathlib import Path
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from torch.utils.data import DataLoader
from joint_ai import Crops, Detector, REGIONS, passed

SEED=7231
class SmallHead(Detector):
    def __init__(self,n):
        super().__init__(n)
        self.reduce=nn.Conv2d(576,32,1)
        self.combine=nn.Sequential(nn.Conv2d(32+48,32,3,padding=1),nn.BatchNorm2d(32),nn.ReLU())
        self.head=nn.Sequential(nn.Conv2d(32+24,32,3,padding=1),nn.BatchNorm2d(32),nn.ReLU(),nn.Conv2d(32,n,1))
        nn.init.constant_(self.head[-1].bias,-3.)
        for module in (self.low,self.mid,self.high):
            module.requires_grad_(False);module.eval()
    def encode(self,x):
        l=self.low(x);m=self.mid(l);h=self.high(m);return l,m,h
    def decode(self,l,m,h):
        z=self.combine(torch.cat([F.interpolate(self.reduce(h),size=m.shape[-2:],mode="bilinear",align_corners=False),m],1))
        z=self.head(torch.cat([F.interpolate(z,size=l.shape[-2:],mode="bilinear",align_corners=False),l],1))
        return F.interpolate(z,size=(48,48),mode="bilinear",align_corners=False)
    def forward(self,x):return self.decode(*self.encode(x))

def loss_fn(logits,target):
    # High-resolution Gaussian regression with explicit weighting of sparse positive pixels.
    weight=1+120*target
    base=F.binary_cross_entropy_with_logits(logits,target,reduction="none")
    return (base*weight).sum()/weight.sum().clamp_min(1)

def read_rows(path,region):
    rows={s:[] for s in ("train","val","test")};groups={};hashes={}
    for line in path.read_text().splitlines():
        r=json.loads(line)
        if r["region"]!=region:continue
        split,group,side=r["split"],r["group"],r["side"]
        if groups.setdefault(group,split)!=split:raise ValueError("Group split leakage")
        p=path.parent/r["image"];h=hashlib.sha256(p.read_bytes()).hexdigest()
        if hashes.setdefault(h,split)!=split:raise ValueError("Identical crop split leakage")
        pts=np.asarray(r["points"],np.float32) if side is not None else np.zeros((REGIONS[region],2),np.float32)
        rows[split].append((p,side,pts))
    counts={s:dict(collections.Counter(x[1] or "negative" for x in rs)) for s,rs in rows.items()}
    print("COUNTS",counts,flush=True)
    if any(not rs for rs in rows.values()):raise ValueError("Empty split")
    return rows,counts

@torch.no_grad()
def cache(model,rows,n,augment,batch):
    model.eval();features=[[],[],[]];targets=[];meta=[];sample=None
    for x,y,s,p,m in DataLoader(Crops(rows,n,augment),batch_size=batch,shuffle=False,num_workers=0):
        if sample is None:sample=x[:1].clone()
        for arr,val in zip(features,model.encode(x.contiguous(memory_format=torch.channels_last))):arr.append(val.half().contiguous())
        targets.append(torch.maximum(y[:,:n],y[:,n:]))
        meta.extend(zip(s.numpy(),p.numpy(),m.numpy()))
    return tuple(torch.cat(a) for a in features),torch.cat(targets),meta,sample

def chunks(data,batch,shuffle=False):
    features,target,meta,_=data;order=torch.randperm(len(target)) if shuffle else torch.arange(len(target))
    for start in range(0,len(target),batch):
        i=order[start:start+batch]
        yield [x[i].float().contiguous(memory_format=torch.channels_last) for x in features],target[i],i

@torch.no_grad()
def collect(model,data,batch):
    model.eval();out=[]
    for f,_,idx in chunks(data,batch):
        maps=model.decode(*f).sigmoid().numpy()
        out.extend((hm,*data[2][i]) for hm,i in zip(maps,idx.tolist()))
    return out

def decode(hm,mapping,threshold,region):
    x,y,w,h,iw,ih=mapping;pts=[];scores=[]
    for plane in hm:
        j=int(plane.argmax());peak=float(plane.flat[j])
        if peak<threshold:return None
        py,px=divmod(j,48);sx=sy=total=0.
        for yy in range(max(0,py-1),min(48,py+2)):
            for xx in range(max(0,px-1),min(48,px+2)):
                q=max(0,float(plane[yy,xx])-peak*.5);sx+=xx*q;sy+=yy*q;total+=q
        u=((sx/total if total else px)+.5)*4;v=((sy/total if total else py)+.5)*4
        pts.append([(u-x)/w,(v-y)/h]);scores.append(peak)
    pts=np.asarray(pts)
    if not np.all((pts>.012)&(pts<.988)):return None
    links=[(0,1),(1,2),(1,3)] if region=="ankle" else [(0,1),(0,2)] if region=="foot" else [(0,1),(1,2)]
    if min(np.linalg.norm((pts[a]-pts[b])*[iw,ih]) for a,b in links)<=9:return None
    return pts

def metrics(preds,n,threshold,region):
    left=right=negatives=found=correct=fp=tp_l=tp_r=hits=total=0;errs=[]
    for hm,side,pts,mapping in preds:
        decoded=decode(hm,mapping,threshold,region)
        found+=int(decoded is not None)
        if side<0:negatives+=1;fp+=int(decoded is not None);continue
        left+=int(side==0);right+=int(side==1);total+=n
        if decoded is None:continue
        iw,ih=mapping[-2:];error=np.linalg.norm((decoded-pts)*[iw,ih],axis=1)/max(iw,ih)
        errs.extend(error.tolist());hits+=int(np.sum(error<=.05))
        if np.all(error<=.05):correct+=1;tp_l+=int(side==0);tp_r+=int(side==1)
    return dict(left=left,right=right,negatives=negatives,pck5=hits/max(total,1),recallLeft=tp_l/max(left,1),
        recallRight=tp_r/max(right,1),precision=correct/max(found,1),falsePositiveRate=fp/max(negatives,1),
        meanAcceptedError=float(np.mean(errs)) if errs else None,accepted=found)

def export_model(model,sample,path):
    import onnx,onnxruntime as ort
    class Net(nn.Module):
        def __init__(self,m):super().__init__();self.m=m
        def forward(self,image):return self.m(image).sigmoid()
    net=Net(model.eval()).eval()
    torch.onnx.export(net,sample,str(path),input_names=["image"],output_names=["heatmaps"],opset_version=17,dynamo=False)
    onnx.checker.check_model(str(path))
    opt=ort.SessionOptions();opt.intra_op_num_threads=1;opt.inter_op_num_threads=1
    sess=ort.InferenceSession(str(path),opt,providers=["CPUExecutionProvider"])
    arr=sample.numpy();actual=sess.run(["heatmaps"],{"image":arr})[0]
    with torch.no_grad():expected=net(sample).numpy()
    if not np.allclose(actual,expected,atol=3e-4,rtol=3e-4):raise ValueError("ONNX numerical parity failed")
    for _ in range(5):sess.run(None,{"image":arr})
    times=[]
    for _ in range(25):
        t=time.perf_counter();sess.run(None,{"image":arr});times.append((time.perf_counter()-t)*1000)
    return {"bytes":path.stat().st_size,"cpu1MedianMs":float(np.median(times)),"cpu1P95Ms":float(np.percentile(times,95)),"onnxParity":True}

def main():
    p=argparse.ArgumentParser();p.add_argument("--data",type=Path,required=True);p.add_argument("--region",choices=REGIONS,required=True)
    p.add_argument("--out",type=Path,required=True);p.add_argument("--epochs",type=int,default=12)
    p.add_argument("--augment",action="store_true");p.add_argument("--batch",type=int,default=32);p.add_argument("--threads",type=int,default=3);args=p.parse_args()
    args.out.mkdir(parents=True,exist_ok=True);torch.set_num_threads(args.threads);torch.manual_seed(SEED);random.seed(SEED);np.random.seed(SEED)
    n=REGIONS[args.region];rows,counts=read_rows(args.data,args.region);model=SmallHead(n).to(memory_format=torch.channels_last)
    print("Caching pretrained features",flush=True);t0=time.perf_counter()
    train=cache(model,rows["train"],n,False,args.batch)
    if args.augment:
        augmented=cache(model,rows["train"],n,True,args.batch)
        train=(tuple(torch.cat((a,b)) for a,b in zip(train[0],augmented[0])),torch.cat((train[1],augmented[1])),train[2]+augmented[2],train[3]);del augmented
    val=cache(model,rows["val"],n,False,args.batch)
    test=cache(model,rows["test"],n,False,args.batch)
    print("Cached",round(time.perf_counter()-t0,1),"seconds",flush=True)
    opt=torch.optim.AdamW([p for p in model.parameters() if p.requires_grad],lr=.0018,weight_decay=.0001)
    best=None;best_score=-1;history=[]
    for epoch in range(args.epochs):
        model.reduce.train();model.combine.train();model.head.train();total=0.;t=time.perf_counter()
        for f,target,_ in chunks(train,args.batch,True):
            opt.zero_grad(set_to_none=True);loss=loss_fn(model.decode(*f),target);loss.backward();torch.nn.utils.clip_grad_norm_([p for p in model.parameters() if p.requires_grad],5);opt.step();total+=loss.item()
        pred=collect(model,val,args.batch);m=metrics(pred,n,.35,args.region)
        score=m["pck5"]-.25*m["falsePositiveRate"]
        if score>best_score:best_score=score;best={k:v.detach().cpu().clone() for k,v in model.state_dict().items()}
        history.append({"epoch":epoch+1,"loss":total/max(1,(len(train[1])+args.batch-1)//args.batch),"validationThreshold035":m,"seconds":time.perf_counter()-t})
        print("EPOCH",epoch+1,round(history[-1]["seconds"],1),m,flush=True)
    model.load_state_dict(best);vp=collect(model,val,args.batch)
    options=[(t,metrics(vp,n,t,args.region)) for t in (.65,.70,.75,.80,.85,.90,.95)]
    diagnostics=metrics(vp,n,.10,args.region)
    good=[(t,m) for t,m in options if passed(m)]
    threshold,vm=max(good or options,key=lambda x:x[1]["pck5"]-.25*x[1]["falsePositiveRate"])
    tm=metrics(collect(model,test,args.batch),n,threshold,args.region)
    ok=bool(good and passed(tm) and all(counts["train"].get(s,0)>=500 for s in ("l","r","negative")))
    report={"region":args.region,"source":"COCO/CMU JPEG crop proxies","counts":counts,"epochs":args.epochs,
            "threshold":threshold,"val":vm,"test":tm,"passed":ok,"history":history,"valDiagnosticThreshold010":diagnostics,"augmentation":args.augment,
            "laterality":"clinician selects side; detector is side-neutral","validationScope":"photo-ID held-out crops; not real close-up video or clinical validation"}
    path=args.out/(args.region+".candidate.onnx")
    try:report["benchmark"]=export_model(model,test[3],path)
    except Exception as e:report["exportError"]=str(e);report["passed"]=False
    (args.out/(args.region+".report.json")).write_text(json.dumps(report,indent=2))
    if report["passed"]:
        digest=hashlib.sha256(path.read_bytes()).hexdigest();name=f"{args.region}-{digest[:12]}.onnx"
        path.rename(args.out/name)
        (args.out/(args.region+".entry.json")).write_text(json.dumps(dict(status="technical-validated",layout="region-heatmaps-v2",region=args.region,inputSize=192,heatmapSize=48,points=n,file=name,sha256=digest,threshold=threshold,metrics={"val":vm,"test":tm},benchmark=report["benchmark"]),indent=2))
    print("RESULT",json.dumps({k:v for k,v in report.items() if k!="history"}),flush=True)

if __name__=="__main__":main()
