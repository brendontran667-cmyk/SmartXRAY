#!/usr/bin/env python3
"""Evaluate exported ONNX on held-out crops; no threshold retuning on test."""
import argparse, json, time
from pathlib import Path
import numpy as np
import onnxruntime as ort
from joint_ai import Crops,REGIONS
from train_public import read_rows,metrics,decode

def run(root,data,region):
    report=json.loads((root/(region+".report.json")).read_text())
    entry=root/(region+".entry.json")
    model=root/json.loads(entry.read_text())["file"] if entry.exists() else root/(region+".candidate.onnx")
    opt=ort.SessionOptions();opt.intra_op_num_threads=1;opt.inter_op_num_threads=1
    sess=ort.InferenceSession(str(model),opt,providers=["CPUExecutionProvider"])
    rows,_=read_rows(data,region);n=REGIONS[region];ds=Crops(rows["test"],n,False);pred=[];times=[]
    for i in range(len(ds)):
        x,_,side,pts,mapping=ds[i];t=time.perf_counter()
        hm=sess.run(["heatmaps"],{"image":x.numpy()[None]})[0][0]
        times.append((time.perf_counter()-t)*1000);pred.append((hm,side,pts.numpy(),mapping.numpy()))
    chosen=metrics(pred,n,report["threshold"],region)
    diagnostic=metrics(pred,n,.35,region)
    center_id=0 if region=="foot" else 1
    total=hits=0
    for hm,side,pts,mp in pred:
        if side<0:continue
        total+=1
        q=decode(hm,mp,.35,region)
        if q is not None:
            error=np.linalg.norm((q[center_id]-pts[center_id])*mp[-2:])/max(mp[-2:])
            hits+=int(error<=.05)
    return {"testAtValidationThreshold":chosen,"exploratoryTestAt035":diagnostic,
        "exploratoryCenterPck5At035":hits/max(total,1),"cpuWholeTestMedianMs":float(np.median(times)),
        "cpuWholeTestP95Ms":float(np.percentile(times,95)),"testFrames":len(ds)}
def main():
    ap=argparse.ArgumentParser();ap.add_argument("--data",type=Path,required=True);ap.add_argument("--results",type=Path,required=True);args=ap.parse_args()
    output={}
    for region in REGIONS:
        output[region]=run(args.results,args.data,region)
        print(region,json.dumps(output[region]),flush=True)
    (args.results/"onnx-heldout.json").write_text(json.dumps(output,indent=2))
if __name__=="__main__":main()
