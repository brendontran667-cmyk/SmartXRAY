#!/usr/bin/env python3
"""Train one SmartXRAY close-up landmark detector. No images are uploaded.
Use only licensed/consented data. This is a technical benchmark, not clinical validation.
"""
import argparse, hashlib, json, math, random
from pathlib import Path
import numpy as np
from PIL import Image, ImageEnhance, ImageOps
import torch
import torch.nn as nn
import torch.nn.functional as F
from torch.utils.data import Dataset, DataLoader
from torchvision.models import mobilenet_v3_small, MobileNet_V3_Small_Weights

REGIONS = {"elbow": 3, "knee": 3, "ankle": 4, "foot": 3}
SIZE, HEAT = 192, 48
MEAN = np.array([.485, .456, .406], np.float32)[:, None, None]
STD = np.array([.229, .224, .225], np.float32)[:, None, None]
SEED = 7231

def read_rows(path, region):
    groups, hashes, rows = {}, {}, {s: [] for s in ("train", "val", "test")}
    for line_no, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip(): continue
        r = json.loads(line)
        if r.get("region") != region: continue
        split, group, side = r.get("split"), r.get("group"), r.get("side")
        if split not in rows or not isinstance(group, str) or not group or side not in ("l", "r", None):
            raise ValueError(f"Invalid group/split/side at line {line_no}")
        if groups.setdefault(group, split) != split:
            raise ValueError("Same subject/session group crosses splits: " + group)
        image = (path.parent / r["image"]).resolve()
        if not image.is_file(): raise ValueError(f"Missing image at line {line_no}")
        image_hash = hashlib.sha256(image.read_bytes()).hexdigest()
        if hashes.setdefault(image_hash, split) != split:
            raise ValueError("Identical image crosses splits")
        pts = np.asarray(r.get("points", []), np.float32)
        if side is None:
            if pts.size: raise ValueError("Negative examples have no points")
            pts = np.zeros((REGIONS[region], 2), np.float32)
        elif pts.shape != (REGIONS[region], 2) or not np.all(np.isfinite(pts)) or not np.all((pts > .012) & (pts < .988)):
            raise ValueError(f"Invalid normalized points at line {line_no}")
        rows[split].append((image, side, pts))
    for split, data in rows.items():
        counts = {side: sum(row[1] == side for row in data) for side in ("l", "r", None)}
        minimum = 500 if split == "train" else 100
        if min(counts.values()) < minimum:
            raise ValueError(f"{region} {split}: requires at least {minimum} per side and {minimum} negatives. Got {counts}")
    return rows

class Crops(Dataset):
    def __init__(self, rows, n, augment=False):
        self.rows, self.n, self.augment = rows, n, augment
        self.yy, self.xx = np.mgrid[:HEAT, :HEAT].astype(np.float32)
    def __len__(self): return len(self.rows)
    def __getitem__(self, index):
        path, side, pts = self.rows[index]
        pts = pts.copy()
        with Image.open(path) as f: im = ImageOps.exif_transpose(f).convert("RGB")
        if self.augment:
            if random.random() < .5:
                im = ImageOps.mirror(im); pts[:, 0] = 1 - pts[:, 0]
                if side is not None: side = "r" if side == "l" else "l"
            im = ImageEnhance.Brightness(im).enhance(random.uniform(.55, 1.55))
            im = ImageEnhance.Contrast(im).enhance(random.uniform(.65, 1.35))
            im = ImageEnhance.Color(im).enhance(random.uniform(.7, 1.3))
        iw, ih = im.size
        k = SIZE / max(iw, ih)
        w, h = max(1, round(iw*k)), max(1, round(ih*k))
        x, y = (SIZE-w)//2, (SIZE-h)//2
        canvas = Image.new("RGB", (SIZE, SIZE), (128,128,128))
        canvas.paste(im.resize((w,h), Image.Resampling.BILINEAR), (x,y))
        arr = ((np.asarray(canvas, dtype=np.float32).transpose(2,0,1)/255)-MEAN)/STD
        target = np.zeros((2*self.n, HEAT, HEAT), np.float32)
        if side is not None:
            off = self.n if side == "r" else 0
            for i, (px,py) in enumerate(pts):
                hx = int(np.clip(round((px*w+x)*HEAT/SIZE-.5),0,HEAT-1))
                hy = int(np.clip(round((py*h+y)*HEAT/SIZE-.5),0,HEAT-1))
                target[off+i] = np.exp(-((self.xx-hx)**2+(self.yy-hy)**2)/(2*1.3**2))
        code = -1 if side is None else int(side == "r")
        return torch.from_numpy(arr.copy()), torch.from_numpy(target), code, torch.from_numpy(pts), torch.tensor([x,y,w,h,iw,ih],dtype=torch.float32)

class Detector(nn.Module):
    def __init__(self,n):
        super().__init__()
        features = mobilenet_v3_small(weights=MobileNet_V3_Small_Weights.DEFAULT).features
        self.low = nn.Sequential(*features[:4])   # stride 8, 24 channels
        self.mid = nn.Sequential(*features[4:9])  # stride 16, 48 channels
        self.high = nn.Sequential(*features[9:])  # stride 32, 576 channels
        self.reduce = nn.Conv2d(576, 64, 1)
        self.combine = nn.Sequential(nn.Conv2d(64+48,64,3,padding=1),nn.BatchNorm2d(64),nn.ReLU())
        self.head = nn.Sequential(nn.Conv2d(64+24,64,3,padding=1),nn.BatchNorm2d(64),nn.ReLU(),nn.Conv2d(64,2*n,1))
        nn.init.constant_(self.head[-1].bias, -3.0)
    def forward(self,x):
        low=self.low(x);mid=self.mid(low);high=self.reduce(self.high(mid))
        z=self.combine(torch.cat([F.interpolate(high,size=mid.shape[-2:],mode="bilinear",align_corners=False),mid],1))
        z=self.head(torch.cat([F.interpolate(z,size=low.shape[-2:],mode="bilinear",align_corners=False),low],1))
        return F.interpolate(z,size=(HEAT,HEAT),mode="bilinear",align_corners=False)

class Export(nn.Module):
    def __init__(self, model):
        super().__init__();self.model=model
    def forward(self, image): return self.model(image).sigmoid()

def loss_fn(logits, target):
    p=logits.sigmoid().clamp(1e-5,1-1e-5)
    pos=(target==1).float();neg=(target<1).float()
    loss=-(torch.log(p)*(1-p)**2*pos+torch.log(1-p)*p**2*(1-target)**4*neg)
    # Include negative frames in training, keeping background loss bounded.
    return loss.sum()/torch.clamp(pos.sum(),min=logits.shape[0])

def decode(hm, n, mapping, threshold, region):
    x,y,w,h,iw,ih = mapping
    candidates=[]
    for side in range(2):
        pts=[];scores=[]
        for plane in hm[side*n:(side+1)*n]:
            j=int(plane.argmax());peak=float(plane.flat[j])
            if peak<threshold: break
            py,px=divmod(j,HEAT);sy=sx=total=0.
            for yy in range(max(0,py-1),min(HEAT,py+2)):
                for xx in range(max(0,px-1),min(HEAT,px+2)):
                    q=max(0,float(plane[yy,xx])-peak*.5);sx+=xx*q;sy+=yy*q;total+=q
            u=((sx/total if total else px)+.5)*SIZE/HEAT
            v=((sy/total if total else py)+.5)*SIZE/HEAT
            pts.append([(u-x)/w,(v-y)/h]);scores.append(peak)
        if len(pts)==n and np.all((np.asarray(pts)>.012)&(np.asarray(pts)<.988)):
            links=[(0,1),(1,2),(1,3)] if region=='ankle' else [(0,1),(0,2)] if region=='foot' else [(0,1),(1,2)]
            if min(np.linalg.norm((np.asarray(pts[a])-pts[b])*[iw,ih]) for a,b in links)<=9: continue
            candidates.append((min(scores),side,np.asarray(pts)))
    candidates.sort(key=lambda c:c[0],reverse=True)
    if not candidates or (len(candidates)>1 and candidates[0][0]-candidates[1][0]<.08): return None
    return candidates[0]

@torch.no_grad()
def collect(model,loader,device):
    model.eval();out=[]
    for images,_,sides,points,maps in loader:
        heatmaps=model(images.to(device)).sigmoid().cpu().numpy()
        out.extend(zip(heatmaps,sides.numpy(),points.numpy(),maps.numpy()))
    return out

def metrics(predictions,n,threshold,region):
    left=right=negatives=found=correct=fp=tp_l=tp_r=hits=total=0
    for hm,side,pts,mapping in predictions:
        decoded=decode(hm,n,mapping,threshold,region)
        if decoded: found+=1
        if side<0:
            negatives+=1;fp+=int(decoded is not None);continue
        left+=int(side==0);right+=int(side==1);total+=n
        if decoded is None or decoded[1]!=side: continue
        iw,ih=mapping[-2:];errors=np.linalg.norm((decoded[2]-pts)*[iw,ih],axis=1)/max(iw,ih)
        hits+=int(np.sum(errors<=.05))
        if np.all(errors<=.05):
            correct+=1;tp_l+=int(side==0);tp_r+=int(side==1)
    return dict(left=left,right=right,negatives=negatives,pck5=hits/max(total,1),
                recallLeft=tp_l/max(left,1),recallRight=tp_r/max(right,1),
                precision=correct/max(found,1),falsePositiveRate=fp/max(negatives,1))

def passed(m):
    return m["left"]>=100 and m["right"]>=100 and m["negatives"]>=100 and m["pck5"]>=.90 and min(m["recallLeft"],m["recallRight"])>=.85 and m["precision"]>=.95 and m["falsePositiveRate"]<=.05

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--data",type=Path,required=True);p.add_argument("--region",choices=REGIONS,required=True)
    p.add_argument("--out",type=Path,required=True);p.add_argument("--epochs",type=int,default=35)
    p.add_argument("--batch",type=int,default=24);p.add_argument("--device",default="cuda" if torch.cuda.is_available() else "cpu")
    args=p.parse_args()
    random.seed(SEED);np.random.seed(SEED);torch.manual_seed(SEED)
    rows=read_rows(args.data,args.region);n=REGIONS[args.region];device=torch.device(args.device)
    loaders={s:DataLoader(Crops(r,n,s=="train"),batch_size=args.batch,shuffle=s=="train",num_workers=0) for s,r in rows.items()}
    model=Detector(n).to(device);opt=torch.optim.AdamW(model.parameters(),lr=.0007,weight_decay=.0001)
    sched=torch.optim.lr_scheduler.CosineAnnealingLR(opt,T_max=max(1,args.epochs))
    best=None;best_score=-1.
    for epoch in range(args.epochs):
        model.train();total=0.
        for images,targets,*_ in loaders["train"]:
            opt.zero_grad(set_to_none=True);loss=loss_fn(model(images.to(device)),targets.to(device))
            loss.backward();torch.nn.utils.clip_grad_norm_(model.parameters(),5.);opt.step();total+=loss.item()
        sched.step()
        validation=collect(model,loaders["val"],device)
        val=metrics(validation,n,.65,args.region)
        score=val["pck5"]-.5*val["falsePositiveRate"]
        if score>best_score:
            best_score=score;best={k:v.detach().cpu().clone() for k,v in model.state_dict().items()}
        print(epoch+1,round(total/max(1,len(loaders["train"])),3),val,flush=True)
    if best is None: raise RuntimeError("No training epochs completed")
    model.load_state_dict(best);model.eval()
    validation=collect(model,loaders["val"],device)
    options=[(t,metrics(validation,n,t,args.region)) for t in (.65,.70,.75,.80,.85,.90,.95)]
    options=[(t,m) for t,m in options if passed(m)]
    if not options: raise RuntimeError("Validation gate failed; no model published")
    threshold,val=max(options,key=lambda item:item[1]["pck5"])
    test=metrics(collect(model,loaders["test"],device),n,threshold,args.region)
    print("TEST",test,flush=True)
    if not passed(test): raise RuntimeError("Held-out test gate failed; no model published")
    args.out.mkdir(parents=True,exist_ok=True)
    import onnx, onnxruntime as ort
    example=next(iter(loaders["test"]))[0][:1].cpu()
    exported=Export(model.cpu()).eval()
    temp=args.out/("."+args.region+".onnx.tmp")
    torch.onnx.export(exported,example,str(temp),input_names=["image"],output_names=["heatmaps"],
                      opset_version=17,dynamo=False)
    onnx.checker.check_model(str(temp))
    session=ort.InferenceSession(str(temp),providers=["CPUExecutionProvider"])
    actual=session.run(["heatmaps"],{"image":example.numpy()})[0]
    with torch.no_grad(): expected=exported(example).numpy()
    if not np.allclose(actual,expected,atol=1e-4,rtol=1e-4):
        temp.unlink(missing_ok=True);raise RuntimeError("ONNX parity check failed")
    digest=hashlib.sha256(temp.read_bytes()).hexdigest()
    name=f"{args.region}-{digest[:12]}.onnx";temp.replace(args.out/name)
    manifest_path=args.out/"manifest.json"
    manifest=json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {"schema":1,"models":{}}
    if manifest.get("schema")!=1: raise RuntimeError("Manifest schema mismatch")
    manifest.setdefault("models",{})[args.region]=dict(status="technical-validated",layout="side-heatmaps-v1",
        region=args.region,inputSize=SIZE,heatmapSize=HEAT,points=n,file=name,sha256=digest,threshold=threshold,metrics={"val":val,"test":test})
    staging=manifest_path.with_suffix(".json.tmp");staging.write_text(json.dumps(manifest,indent=2),encoding="utf-8");staging.replace(manifest_path)
    print("EXPORTED",name,"Technical acceptance only; clinical registration not validated.")

if __name__=="__main__": main()
