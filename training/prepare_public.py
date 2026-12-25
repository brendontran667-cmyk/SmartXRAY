#!/usr/bin/env python3
"""Prepare real-image close-up proxies, COCO 2017 + CMU foot annotations.
No image files are published. Split by original image ID, not crop.
"""
import argparse, collections, concurrent.futures, hashlib, json, math, os, random, threading, time, urllib.request, zipfile, io
from pathlib import Path
from PIL import Image
import numpy as np
REGIONS=("elbow","knee","ankle","foot")
LICENSES={4,7,8} # commercial-friendly attribution / public-domain categories in COCO metadata
BASE='https://s3.amazonaws.com/images.cocodataset.org'
SEED=7231

def split_for(image_id, official_val=False):
    v=int(hashlib.sha256(str(image_id).encode()).hexdigest()[:8],16)%100
    if official_val:return "val" if v<50 else "test"
    return "train" if v<70 else "val" if v<85 else "test"

def kp(a,idx):
    k=a.get("keypoints",[])
    if len(k)<3*(idx+1) or k[idx*3+2]!=2:return None
    return np.array(k[idx*3:idx*3+2],dtype=float)

def box_for(pts, w,h,rng, region):
    pts=np.array(pts); lo=pts.min(axis=0);hi=pts.max(axis=0);span=max(hi-lo)
    if span<25:return None
    # Crop around local landmarks, randomizing translation and extent but retaining each anchor.
    center=(lo+hi)/2+rng.uniform(-.1,.1)*span
    size=span*rng.uniform(1.38,2.05)
    x0=max(0,math.floor(center[0]-size/2));y0=max(0,math.floor(center[1]-size/2))
    x1=min(w,math.ceil(center[0]+size/2));y1=min(h,math.ceil(center[1]+size/2))
    if min(x1-x0,y1-y0)<28:return None
    norm=(pts-[x0,y0])/[x1-x0,y1-y0]
    if not np.all((norm>.035)&(norm<.965)):return None
    if np.max([x1-x0,y1-y0])>max(w,h)*.88:return None
    return (int(x0),int(y0),int(x1),int(y1)),norm.tolist()

def body_points(a,side,region):
    ix={"elbow":[5,7,9],"knee":[11,13,15]}[region]
    pts=[kp(a,i+side) for i in ix]
    if any(p is None for p in pts):return None
    p,j,q=pts
    if min(np.linalg.norm(p-j),np.linalg.norm(q-j))<22:return None
    # Local axis proxy: a fixed fraction of both visible annotated adjacent segments.
    return [j+(p-j)*.55,j,j+(q-j)*.55]

def foot_points(a,side,region):
    ankle,heel,toe=[kp(a,i) for i in (15+side,19+3*side,17+3*side)]
    if any(p is None for p in (ankle,heel,toe)):return None
    if min(np.linalg.norm(ankle-heel),np.linalg.norm(ankle-toe))<7 or np.linalg.norm(heel-toe)<14:return None
    if region=="foot":return [ankle,heel,toe]
    knee=kp(a,13+side)
    if knee is None or np.linalg.norm(knee-ankle)<25:return None
    return [ankle+(knee-ankle)*.42,ankle,toe,heel]

def candidates(data,regions,official_val,source):
    rng=random.Random(SEED+(1 if official_val else 0))
    images={i["id"]:i for i in data["images"] if i.get("license") in LICENSES}
    anns=collections.defaultdict(list);items=collections.defaultdict(list)
    for a in data["annotations"]:
        iid=a["image_id"]
        if iid in images and not a.get("iscrowd"):anns[iid].append(a)
    ids=list(anns);rng.shuffle(ids)
    for iid in ids:
        im=images[iid];w,h=im["width"],im["height"];sp=split_for(iid,official_val)
        for region in regions:
            for side in (0,1):
                for a in anns[iid]:
                    pts=body_points(a,side,region) if source=="body" else foot_points(a,side,region)
                    if pts is None:continue
                    cb=box_for(pts,w,h,rng,region)
                    if cb is None:continue
                    box,norm=cb
                    # Exclude a second target center from the crop's central area.
                    center=pts[1] if region!="foot" else pts[0]
                    ci=7 if region=="elbow" else 13 if region=="knee" else 15
                    duplicate=False
                    for b in anns[iid]:
                        for s in (0,1):
                            other=kp(b,ci+s)
                            if other is not None and np.linalg.norm(other-center)>4 and box[0]<other[0]<box[2] and box[1]<other[1]<box[3]:
                                if np.linalg.norm(other-(np.array(box[:2])+np.array(box[2:]))/2)+6<np.linalg.norm(center-(np.array(box[:2])+np.array(box[2:]))/2):duplicate=True
                    if duplicate:continue
                    items[region,sp,"lr"[side]].append((im,box,norm,source));break
        # Negative crop: background without overlapping person boxes. Also use known
        # unrelated body-part crops below, but never mark unlabelled target as absent.
        for _ in range(8):
            s=int(min(w,h)*rng.uniform(.19,.45))
            if s<32:continue
            x=rng.randrange(max(1,w-s+1));y=rng.randrange(max(1,h-s+1));box=(x,y,x+s,y+s)
            if any(x<bb[0]+bb[2] and x+s>bb[0] and y<bb[1]+bb[3] and y+s>bb[1] for bb in [a["bbox"] for a in anns[iid]]):continue
            for region in regions:items[region,sp,None].append((im,box,[],source))
            break
    return items

def main():
    ap=argparse.ArgumentParser();ap.add_argument("--annotations",type=Path,required=True);ap.add_argument("--out",type=Path,required=True);ap.add_argument("--train",type=int,default=650);ap.add_argument("--holdout",type=int,default=115);ap.add_argument("--workers",type=int,default=24);args=ap.parse_args()
    args.out.mkdir(parents=True,exist_ok=True);(args.out/"crops").mkdir(exist_ok=True);(args.out/"raw").mkdir(exist_ok=True)
    items=collections.defaultdict(list)
    for file,regions,val,source in [("person_keypoints_train2017.json",("elbow","knee"),False,"body"),("person_keypoints_val2017.json",("elbow","knee"),True,"body"),("foot_train.json",("ankle","foot"),False,"foot"),("foot_val.json",("ankle","foot"),True,"foot")]:
        print("Read",file,flush=True);d=json.loads((args.annotations/file).read_text())
        result=candidates(d,regions,val,source)
        for k,v in result.items():items[k].extend(v)
        del d,result
    rng=random.Random(SEED)
    chosen=[]
    frequency=collections.Counter(r[0]['id'] for vv in items.values() for r in vv)
    for key,v in sorted(items.items(),key=lambda x:str(x[0])):
        region,sp,side=key;target=args.train if sp=="train" else args.holdout
        rng.shuffle(v);v.sort(key=lambda r:-frequency[r[0]['id']]);print(key,"eligible",len(v),"target",target,flush=True)
        # Include an additional 8% to absorb corrupt or unavailable downloads.
        for i,record in enumerate(v[:math.ceil(target*1.08)]):chosen.append((key,i,record))
    by_image=collections.defaultdict(list)
    for key,i,(im,box,norm,source) in chosen:by_image[im["id"]].append((key,i,im,box,norm,source))
    print("Unique original images",len(by_image),flush=True)
    lock=threading.Lock();counts=collections.Counter();rows=[];credits={}
    archive=zipfile.ZipFile(args.annotations/'val2017.zip') if (args.annotations/'val2017.zip').is_file() else None
    def work(records):
        im=records[0][2];iid=im["id"];url=im["coco_url"];folder="val2017" if "val2017" in url else "train2017"
        raw=args.out/"raw"/(str(iid)+".jpg")
        try:
            if not raw.exists():
                if folder=="val2017" and archive is not None:
                    raw.write_bytes(archive.read("val2017/"+im["file_name"]))
                else:
                  for attempt in range(2):
                    try:
                        with urllib.request.urlopen(f"{BASE}/{folder}/{im['file_name']}",timeout=15) as r:blob=r.read()
                        if len(blob)<100:raise ValueError("Empty image")
                        raw.write_bytes(blob);break
                    except Exception:
                        if attempt:raise
            with Image.open(raw) as img:
                img=img.convert("RGB")
                if img.size!=(im["width"],im["height"]):return
                for key,i,_,box,norm,source in records:
                    region,sp,side=key
                    # Enforce one split per original image across all regions. The
                    # two COCO source partitions have disjoint image IDs.
                    file=f"{region}_{sp}_{side or 'neg'}_{iid}_{i}.jpg";dest=args.out/"crops"/file
                    crop=img.crop(box);crop.thumbnail((256,256),Image.Resampling.LANCZOS);crop.save(dest,quality=90)
                    row={"image":"crops/"+file,"region":region,"split":sp,"group":f"coco-{iid}","side":side,"points":norm}
                    with lock:
                        counts[key]+=1;rows.append(row);credits[iid]={"id":iid,"license":im["license"],"coco_url":url,"flickr_url":im.get("flickr_url"),"source":source}
        except Exception as e:
            with lock:counts["download_failed"]+=1
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as ex:
        for i,_ in enumerate(ex.map(work,by_image.values())):
            if i%200==0:print("Downloaded",i,"/",len(by_image),flush=True)
    # Keep a deterministic per-region/side/split subset at requested count.
    buckets=collections.defaultdict(list)
    for r in rows:buckets[r["region"],r["split"],r["side"]].append(r)
    final=[]
    for k,rs in buckets.items():
        limit=args.train if k[1]=="train" else args.holdout
        final.extend(sorted(rs,key=lambda r:r["image"])[:limit])
    final.sort(key=lambda r:(r["region"],r["split"],r["image"]))
    (args.out/"labels.jsonl").write_text("".join(json.dumps(r)+"\n" for r in final))
    (args.out/"credits.json").write_text(json.dumps(list(credits.values()),indent=2))
    summary={"sources":["COCO 2017 body keypoints","CMU Human Foot Keypoint Dataset (mirror)"],"license_ids":sorted(LICENSES),"split":"original image ID; COCO official val plus reserved train photo IDs; subject IDs unavailable","counts":{str(k):len(v) for k,v in buckets.items()},"used":len(final),"download_failed":counts["download_failed"]}
    (args.out/"summary.json").write_text(json.dumps(summary,indent=2))
    print(json.dumps(summary,indent=2),flush=True)

if __name__=="__main__":main()
