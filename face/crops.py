# FairFace pictures (huggingface.co/datasets/HuggingFaceM4/FairFace, margin 1.25) to 144 px crops.
# Put the parquet files in data/ as t0 to t3 (training) and v125 (validation), then run
#   python face/crops.py t0
import pyarrow.parquet as q,numpy as np,io,sys
from PIL import Image
f=sys.argv[1];t=q.read_table(f'data/{f}.parquet');n=t.num_rows;im=t['image'].to_pylist()
out=np.lib.format.open_memmap(f'data/{f}.npy','w+','u1',(n,144,144,3))
for i in range(n):
    j=Image.open(io.BytesIO(im[i]['bytes']));c=j.width/2;h=64*2.5*j.width/448
    out[i]=np.asarray(j.convert('RGB').resize((144,144),Image.BILINEAR,(c-h,c-h,c+h,c+h),reducing_gap=1.5))
np.savez(f'data/{f}.meta.npz',g=t['gender'].to_numpy(),r=t['race'].to_numpy(),a=t['age'].to_numpy())
