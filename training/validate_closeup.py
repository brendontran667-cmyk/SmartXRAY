#!/usr/bin/env python3
"""Validate a consented real close-up corpus *before* splitting/training.
Not a medical validation tool. Do not commit camera images or patient identifiers.
Input JSONL is the same format as joint_ai.py, plus subject, session, source,
consent, license and capture fields. Anonymous IDs only.
"""
import argparse,collections,hashlib,json
from pathlib import Path
from PIL import Image
import numpy as np
from joint_ai import REGIONS
def validate(path):
 subjects={};sessions={};groups={};hashes={};counts=collections.Counter();people=collections.defaultdict(set);captures=collections.defaultdict(set)
 for index,line in enumerate(path.read_text().splitlines(),1):
  r=json.loads(line);region=r.get('region');sp=r.get('split');side=r.get('side')
  if region not in REGIONS or sp not in ('train','val','test') or side not in ('l','r',None):raise ValueError(f'{index}: invalid region/split/side')
  if r.get('source')!='real-closeup' or r.get('consent') is not True or not r.get('license'):raise ValueError(f'{index}: missing real capture provenance/permission')
  if r.get('capture') not in ('normal','low-light','backlight','glare','motion','occluded'):raise ValueError(f'{index}: capture stratum required')
  for key,table in [('subject',subjects),('session',sessions),('group',groups)]:
   x=r.get(key)
   if not isinstance(x,str) or not x:raise ValueError(f'{index}: missing anonymized {key}')
   if table.setdefault(x,sp)!=sp:raise ValueError(f'{index}: {key} crosses splits')
  img=path.parent/r['image'];raw=img.read_bytes();digest=hashlib.sha256(raw).hexdigest()
  if hashes.setdefault(digest,sp)!=sp:raise ValueError(f'{index}: identical photo crosses splits')
  with Image.open(img) as im: im.verify()
  pts=np.array(r.get('points',[]),dtype=float)
  if side is None:
   if pts.size:raise ValueError(f'{index}: negative has landmarks')
  elif pts.shape!=(REGIONS[region],2) or not np.isfinite(pts).all() or not ((pts>.012)&(pts<.988)).all():raise ValueError(f'{index}: invalid visible landmarks')
  counts[region,sp,side or 'negative']+=1;people[region,sp].add(r['subject']);captures[region,sp].add(r['capture'])
 required={'normal','low-light','backlight','glare','motion','occluded'}
 issues=[]
 for region in REGIONS:
  for sp in ('train','val','test'):
   minimum=500 if sp=='train' else 100
   for side in ('l','r','negative'):
    if counts[region,sp,side]<minimum:issues.append(f'{region}/{sp}/{side}: {counts[region,sp,side]} < {minimum}')
   if len(people[region,sp])<30:issues.append(f'{region}/{sp}: fewer than 30 distinct participants')
   if captures[region,sp]!=required:issues.append(f'{region}/{sp}: capture strata missing {sorted(required-captures[region,sp])}')
 return {'passedCorpusChecks':not issues,'issues':issues,'subjectDisjoint':True,'sessionDisjoint':True,'subjects':len(subjects),'counts':{'/'.join(k):v for k,v in counts.items()},'note':'Coverage/provenance checks only; not proof of annotation quality, 3D fit or clinical accuracy.'}
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('labels',type=Path);a=p.parse_args();r=validate(a.labels);print(json.dumps(r,indent=2));raise SystemExit(0 if r['passedCorpusChecks'] else 1)
