#!/usr/bin/env python3
"""Evaluate exported v3 candidates on unseen photo groups. No threshold selection here."""
import argparse,json,time
from pathlib import Path
import numpy as np
import onnxruntime as ort
from joint_ai import Crops,REGIONS
from train_cascade import metrics
def main():
 p=argparse.ArgumentParser();p.add_argument('--data',type=Path,required=True);p.add_argument('--models',type=Path,required=True);a=p.parse_args()
 rows=list(map(json.loads,a.data.read_text().splitlines()));result={}
 for region,n in REGIONS.items():
  report=json.loads((a.models/(region+'.report.json')).read_text())
  path=a.models/(region+'.candidate.onnx')
  if not path.exists():continue
  options=ort.SessionOptions();options.intra_op_num_threads=1;options.inter_op_num_threads=1
  runtime=ort.InferenceSession(str(path),options,providers=['CPUExecutionProvider'])
  data=Crops([(a.data.parent/r['image'],r['side'],np.asarray(r['points'],np.float32) if r['side'] else np.zeros((n,2),np.float32)) for r in rows if r['region']==region],n)
  predictions=[]
  for i in range(len(data)):
   img,_,side,pts,m=data[i];p,q=runtime.run(None,{'image':img.unsqueeze(0).numpy()});predictions.append((float(p[0,0]),q[0],side,pts.numpy(),m.numpy()))
  result[region]=dict(threshold=report['threshold'],metrics=metrics(predictions,n,report['threshold'],region),samples=len(data))
 (a.models/'fresh-benchmark.json').write_text(json.dumps(result,indent=2));print(json.dumps(result,indent=2))
if __name__=='__main__':main()
