# python patches.py train.json FOLDER_WITH_IMAGES train.npz : the picture around each wrist, hand pointing up
import json,math,cv2,numpy as np,sys,os,multiprocessing as mp_
S=112;MM=2.5
def patch(img,h,mm):
    # h: 21 px points; patch centred at the wrist, hand pointing up, MM millimetres a pixel
    a=math.atan2(h[0][1]-h[9][1],h[0][0]-h[9][0])   # straight forearm
    c,s=math.cos(a),math.sin(a);k=mm*MM             # image px per patch px
    ax=np.array([s,-c])*k; ay=np.array([c,s])*k     # patch right, patch down (down = forearm)
    M=np.array([[ax[0],ay[0],h[0][0]-(S/2)*(ax[0]+ay[0])],[ax[1],ay[1],h[0][1]-(S/2)*(ax[1]+ay[1])]])
    fl=cv2.INTER_AREA if k>1 else cv2.INTER_LINEAR
    if k>1.5:
        q=1/k*1.2;im=cv2.resize(img,None,fx=q,fy=q,interpolation=cv2.INTER_AREA);M2=M*q
    else:im,M2=img,M
    rgba=np.dstack([im,np.full(im.shape[:2],255,'u1')])
    return cv2.warpAffine(rgba,M2,(S,S),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP,borderValue=(0,0,0,0)),a
def size(h):
    d=lambda a,b:math.dist(h[a],h[b]);return max(d(0,9)/94,d(5,17)/68)
det=None
def init():
    os.sched_setaffinity(0,{(mp_.current_process()._identity[0]-1)%4})
    global det
    cv2.setNumThreads(1)
    from mediapipe.tasks import python as P;from mediapipe.tasks.python import vision as V
    det=V.HandLandmarker.create_from_options(V.HandLandmarkerOptions(base_options=P.BaseOptions(model_asset_path='../../docs/hand.task'),num_hands=2))
def work(it):
    import mediapipe as mp
    f,rows=it;img=cv2.imread(f);out=[]
    if img is None:return out
    H,W=img.shape[:2]
    for (iid,aid,s,L,ex,ey,wx,wy) in rows:
        fx,fy=(wx-ex)/L,(wy-ey)/L;h=.8*L;cx,cy=wx+.15*L*fx,wy+.15*L*fy
        x0,y0,x1,y1=[int(v) for v in(max(0,cx-h),max(0,cy-h),min(W,cx+h),min(H,cy+h))]
        c=img[y0:y1,x0:x1]
        if min(c.shape[:2])<40:continue
        q=512/max(c.shape[:2]);c=cv2.resize(c,None,fx=q,fy=q,interpolation=cv2.INTER_CUBIC)
        r=det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(c,cv2.COLOR_BGR2RGB)))
        best=None
        for p in r.hand_landmarks:
            pts=[(x0+a.x*c.shape[1]/q,y0+a.y*c.shape[0]/q) for a in p];d=math.dist(pts[0],(wx,wy))/L
            if d<.22 and(best is None or d<best[0]):best=(d,pts,[a.z*c.shape[1]/q for a in p])
        if not best:continue
        pts,z=best[1:];mm=size(pts)
        if mm<=0 or not .3<L/mm/248<2:continue
        pt,a=patch(img,pts,mm)
        t=math.atan2(ey-pts[0][1],ex-pts[0][0])-a;t=math.atan2(math.sin(t),math.cos(t))
        ca,sa=math.cos(a),math.sin(a)
        lm=[[((x-pts[0][0])*sa-(y-pts[0][1])*ca)/mm/100,((x-pts[0][0])*ca+(y-pts[0][1])*sa)/mm/100,zz/mm/100] for (x,y),zz in zip(pts,z)]
        out.append((pt,t,lm,L/mm/248,iid,L))
    return out
if __name__=='__main__':
    src,dirn,out=sys.argv[1:];J=json.load(open(src));by={}
    for r in J:
        by.setdefault(r[0],[]).append(r)
    items=[(f'{dirn}/{i:012d}.jpg',v) for i,v in by.items()]
    with mp_.get_context('spawn').Pool(4,init) as p:R=[x for y in p.imap_unordered(work,items,8) for x in y]
    np.savez(out,x=np.stack([r[0] for r in R]),t=np.array([r[1] for r in R],'f4'),lm=np.array([r[2] for r in R],'f4'),len=np.array([r[3] for r in R],'f4'),id=np.array([r[4] for r in R]),L=np.array([r[5] for r in R],'f4'))
    print(out,len(R),'of',len(J))
