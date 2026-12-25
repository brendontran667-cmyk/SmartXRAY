#!/usr/bin/env python3
"""Reserve unseen COCO official-val photos. No train/val additions; test is never used to tune."""
import argparse, concurrent.futures, collections, json, random, urllib.request
from pathlib import Path
from PIL import Image
from prepare_public import candidates,BASE
def main():
 p=argparse.ArgumentParser();p.add_argument('--annotation-dir',type=Path,required=True);p.add_argument('--previous',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--limit',type=int,default=120);a=p.parse_args()
 a.out.mkdir(parents=True,exist_ok=True);(a.out/'crops').mkdir(exist_ok=True);(a.out/'raw').mkdir(exist_ok=True)
 # Exclude *all* earlier source photos, including downloaded but not used ones.
 old={r['group'] for r in map(json.loads,a.previous.read_text().splitlines())}
 old|={'coco-'+x.stem for x in (a.previous.parent/'raw').glob('*.jpg')}
 jobs=collections.defaultdict(list)
 for file,regions,source in [('person_keypoints_val2017.json',('elbow','knee'),'body'),('foot_val.json',('ankle','foot'),'foot'),('foot_train.json',('ankle','foot'),'foot')]:
  data=json.loads((a.annotation_dir/file).read_text())
  official='val' in file;cs=candidates(data,regions,official,source)
  for (region,split,side),items in cs.items():
   if not official and split!='test':continue
   for im,box,pts,source in items:
    if 'coco-'+str(im['id']) not in old: jobs[region,side].append((im,box,pts,source))
 group=collections.defaultdict(list)
 for key,items in jobs.items():
  random.Random(8192).shuffle(items);seen=set()
  for im,b,pts,src in items:
   if im['id'] in seen: continue
   seen.add(im['id']);group[im['id']].append((key,im,b,pts,src))
   if len(seen)>=a.limit+30:break
  print(key,'eligible',len(items),'scheduled',len(seen),flush=True)
 def work(records):
  im=records[0][1];uid=im['id'];raw=a.out/'raw'/f'{uid}.jpg';out=[]
  try:
   if not raw.exists():
    with urllib.request.urlopen(f"{BASE}/{'val2017' if 'val2017' in im['coco_url'] else 'train2017'}/{im['file_name']}",timeout=12) as r: raw.write_bytes(r.read())
   with Image.open(raw) as f:
    f=f.convert('RGB')
    if f.size!=(im['width'],im['height']):return []
    for (region,side),_,box,pts,src in records:
     name=f'{region}_{side or "neg"}_{uid}.jpg';crop=f.crop(box);crop.thumbnail((256,256),Image.Resampling.LANCZOS);crop.save(a.out/'crops'/name,quality=90)
     out.append(dict(image='crops/'+name,region=region,split='test',group=f'coco-{uid}',side=side,points=pts,credit=im.get('flickr_url'),license=im['license'],source=src))
  except Exception: return []
  return out
 rows=[]
 with concurrent.futures.ThreadPoolExecutor(max_workers=20) as ex:
  for rs in ex.map(work,group.values()):rows+=rs
 counts=collections.Counter();keep=[]
 for r in sorted(rows,key=lambda r:r['image']):
  key=(r['region'],r['side'])
  if counts[key]>=a.limit:continue
  counts[key]+=1;keep.append(r)
 (a.out/'labels.jsonl').write_text(''.join(json.dumps(r)+'\n' for r in keep))
 print('FRESH',counts,'unique photos',len({r['group'] for r in keep}),flush=True)
if __name__=='__main__':main()
