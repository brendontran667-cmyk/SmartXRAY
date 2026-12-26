"""Female pelvis for SmartXRAY.

Bends the male atlas onto the pelvis of the Visible Human Female and writes the shift of
every point as a grid, docs/female.bin. Usage, about five minutes on four cores:

    pip install numpy scipy trimesh
    python female/pelvis.py VH_F_Pelvis.glb
"""
import gzip,os,struct,sys,warnings
os.environ.setdefault('OPENBLAS_NUM_THREADS','1')
from multiprocessing import Pool
import numpy as np,trimesh
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Ro
warnings.filterwarnings('ignore')
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def atlas(path=ROOT+'/docs/full.bin'):
    d=gzip.open(path).read();p=0;out=[]
    while p<len(d):
        l,n,f=struct.unpack_from('<3I',d,p);p+=12
        k=d[p:p+l].decode();p+=l
        v=np.frombuffer(d,'<i2',3*n,p).reshape(-1,3)/25.;p+=6*n
        t=np.frombuffer(d,'<u2',f,p).reshape(-1,3).astype(int);p+=2*f+2*n
        out.append((k,v.astype(float),t))
    return out
def vh(path,tag='VH_F'):
    s=trimesh.load(path);r={}
    for n in s.graph.nodes_geometry:
        T,g=s.graph[n];m=s.geometry[g].copy();m.apply_transform(T);m.apply_scale(1000);r[n.replace(tag+'_','')]=m
    return r
A={}
for k,v,t in atlas():
    if k=='hip.l':A['hip']=(v,t)
    elif k=='sacrum':A['sac' if 'sac' not in A else 'coc']=(v,t)
def female(path):
    """Outer surfaces only: the source also has the inner walls and the seams between the three hip bones."""
    F=vh(path);r={}
    for s in 'LR':
        hs=[]
        C={n:m for n,m in F.items() if 'compact' in n and n.endswith(s)};Sp=[m for n,m in F.items() if 'spongy' in n and n.endswith(s)]
        for n,m in C.items():
            others=Sp+[o for k,o in C.items() if k!=n]
            pts=np.concatenate([np.r_[o.sample(60000,seed=2)] for o in others]);d=cKDTree(pts).query(m.triangles_center)[0]
            m=m.copy();m.update_faces(d>1.0);hs.append(m)
        r['hip'+s]=trimesh.util.concatenate(hs)
    r['sac']=F.get('sacrum');r['coc']=F.get('coccyx');return r
def sphere(P):
    B=np.c_[2*P,np.ones(len(P))];x=np.linalg.lstsq(B,(P**2).sum(1),rcond=None)[0];return x[:3],np.sqrt(x[3]+x[:3]@x[:3])
def find(v,t,x):
    """Centre and radius of the hip socket."""
    b=np.array([v.min(0),v.max(0)]);best=None;m=trimesh.Trimesh(v,t,process=False);n=m.vertex_normals
    # hollow facing outwards: vertices whose normal points sideways, in the lower half
    for gx in np.linspace(.3,.75,4):
        for gy in np.linspace(.2,.5,4):
            for gz in np.linspace(.35,.75,5):
                g=b[0]+(b[1]-b[0])*[gx if x>0 else 1-gx,gy,gz];c=g.copy();r=26
                for _ in range(25):
                    d=v-c;L=np.linalg.norm(d,axis=1);ok=(np.abs(L-r)<4)&((n*d).sum(1)/L<-.85)
                    if ok.sum()<25:break
                    c,r=sphere(v[ok])
                else:
                    if 20<r<32:
                        e=np.abs(np.linalg.norm(v[ok]-c,axis=1)-r).mean()
                        if e<1.6 and(best is None or ok.sum()>best[2]):best=(c,r,ok.sum(),e)
    return best
def V(m):return (np.asarray(m.vertices),np.asarray(m.faces)) if hasattr(m,'vertices') else m
# Women and men have about the same distance between the hip joints (Warrener 2015), at a
# smaller height. The donor's pelvis is broader than usual, so it is narrowed to that.
GAP=164.6*1.08
v,t=A['hip'];ca,ra,*_=find(v,t,1)
F=female(sys.argv[1]);fl,fr=V(F['hipL']),V(F['hipR']);cl,rl,*_=find(*fl,1);cr,rr,*_=find(*fr,-1)
mid=(cl+cr)/2;ax=(cl-cr);ax/=np.linalg.norm(ax)
# hip axis level, then symmetrical: work on left and mirrored right
R0,_=Ro.align_vectors([[1,0,0]],[ax]);R0=R0.as_matrix()
S=1.70/1.712*.965;half=np.linalg.norm(cl-cr)/2*S
def squeeze(x):
    # narrower than the donor, slope 1 across the joint so it stays round
    # The arch of the pubis stays nearly as wide as the donor's; most is taken beside it.
    a=np.abs(x);lo,hi=half-34,half+34;cut=half-GAP/2
    y=np.interp(a,[0,35,lo,hi,hi+100],[0,35*.95,lo-cut,hi-cut,hi-cut+80]);return np.sign(x)*y
def bring(P,tilt,mir):
    Q=(P-mid)@R0.T*S
    if mir:Q=Q*[-1,1,1]
    Q[:,0]=squeeze(Q[:,0]);Q=Q@Ro.from_euler('x',tilt,degrees=True).as_matrix().T
    return Q+[0,ca[1],ca[2]]
def mesh(P,t,mir=False):return trimesh.Trimesh(P,t[:,::-1] if mir else t,process=False)
hipA=mesh(v,t);sacA=mesh(*A['sac']);cocA=mesh(*A['coc'])
def targets(tilt):
    return {side:{'hip':mesh(bring(h[0],tilt,m),h[1],m),'sac':mesh(bring(np.asarray(F['sac'].vertices),tilt,m),np.asarray(F['sac'].faces),m),'coc':mesh(bring(np.asarray(F['coc'].vertices),tilt,m),np.asarray(F['coc'].faces),m)} for side,h,m in(('L',fl,False),('R',fr,True))}
def tiltcost(a):
    T=targets(a)['L']['hip'];return cKDTree(T.vertices).query(v[::4])[0].mean()+cKDTree(v).query(T.vertices[::6])[0].mean()
def deform(ctr,W,s,x):
    o=np.empty_like(x)
    for i in range(0,len(x),4000):
        d=((x[i:i+4000,None]-ctr[None])**2).sum(2);o[i:i+4000]=np.exp(-d/(2*s*s))@W
    return x+o
def run(T,log=True):
    # atlas points: left hip; whole sacrum, coccyx; mirrored hip so the field knows both sides
    rng=np.random.default_rng(0)
    fem=[x for k,x,_ in atlas() if k=='thigh.l'][0]
    parts=[('hip',v,t),('sac',*A['sac']),('coc',*A['coc'])]
    P=np.concatenate([p[1] for p in parts]);lab=np.repeat([0,1,2],[len(p[1]) for p in parts])
    keep=np.concatenate([rng.permutation(np.where(lab==i)[0])[:n] for i,n in((0,3600),(1,1400),(2,300))]);X0=P[keep];lk=lab[keep]
    n0=np.concatenate([trimesh.Trimesh(p[1],p[2],process=False).vertex_normals for p in parts])[keep];n0=np.nan_to_num(n0)
    Y=[];N=[];L=[]
    for i,k in enumerate(('hip','sac','coc')):
        m=T[k];q,f=trimesh.sample.sample_surface(m,[16000,8000,1500][i],seed=1);Y.append(q);N.append(m.face_normals[f]);L.append(np.full(len(q),i))
    Y=np.concatenate(Y);N=np.concatenate(N);L=np.concatenate(L)
    # prescribed: femur head shrinks with its socket and moves with it, knee and lumbar spine stay
    c1,r1,*_=find(np.asarray(T['hip'].vertices),np.asarray(T['hip'].faces),1)
    w=np.clip((fem[:,1]+837)/(837-480),0,1);w=w*w*(3-2*w);h=np.clip((fem[:,1]+520)/80,0,1)[:,None]
    ft=fem+(c1-ca)*w[:,None]+(fem-ca)*(r1/ra-1)*h
    fi=np.r_[rng.permutation(np.where(fem[:,1]>-470)[0])[:700],rng.permutation(np.where(fem[:,1]<=-470)[0])[:300]]
    g=np.stack(np.meshgrid(np.arange(-150,151,50),np.arange(-215,-119,25),np.arange(-150,151,50)),-1).reshape(-1,3).astype(float)
    F0=np.r_[fem[fi],g];FT=np.r_[ft[fi],g]
    X=X0.copy();Fx=F0.copy();seq=[]
    mir=lambda a:np.r_[a,a*[-1,1,1]]
    for it,(s,lam,kk) in enumerate([(90,3,40),(90,3,40),(70,2,40),(70,2,35),(50,1,30),(50,1,30),(36,.6,25),(36,.6,25),(26,.4,20),(26,.4,20),(18,.3,16),(18,.3,16),(13,.3,12),(13,.3,12),(10,.3,10),(10,.3,10)]):
        # normals follow approximately: re-estimate by the local field through finite differences
        e=X0+2*n0
        for c_,W_,s_ in seq:e=deform(c_,W_,s_,e)
        n=np.nan_to_num(e-X);n/=np.maximum(np.linalg.norm(n,axis=1),1e-6)[:,None]
        nw=kk*.8;D=[];G=[]
        for i in range(3):
            a=lk==i;b=L==i
            tr=cKDTree(np.c_[Y[b],N[b]*nw]);_,j=tr.query(np.c_[X[a],n[a]*nw])
            goal=Y[b][j].copy()
            # reverse pull: target points that nobody reaches
            t2=cKDTree(np.c_[X[a],n[a]*nw]);_,q=t2.query(np.c_[Y[b],N[b]*nw])
            S_=np.zeros((a.sum(),3));C_=np.zeros(a.sum());np.add.at(S_,q,Y[b]);np.add.at(C_,q,1)
            m=C_>0;goal[m]=.6*goal[m]+.4*S_[m]/C_[m][:,None]
            D.append(X[a]);G.append(goal-X[a])
        D=np.concatenate(D);G=np.concatenate(G)
        Q=np.r_[mir(D),mir(Fx)];U=np.r_[mir(G),mir(FT-Fx)]
        # sacrum and coccyx are already on both sides
        ctr=[Q[0]];step=s*.75;tree=set();key=np.floor(Q/step).astype(int);_,u=np.unique(key,axis=0,return_index=True);ctr=Q[u]
        if len(ctr)>2600:ctr=ctr[rng.permutation(len(ctr))[:2600]]
        K=np.zeros((len(ctr),)*2);R=np.zeros((len(ctr),3))
        for i in range(0,len(Q),4000):
            k=np.exp(-((Q[i:i+4000,None]-ctr[None])**2).sum(2)/(2*s*s));K+=k.T@k;R+=k.T@U[i:i+4000]
        W=np.linalg.solve(K+lam*len(Q)/len(ctr)*np.eye(len(ctr))*.3,R)*.9
        seq.append((ctr,W,s));X=deform(ctr,W,s,X);Fx=deform(ctr,W,s,Fx)
        if log:print(it,s,len(ctr),'atl->fem %.2f'%cKDTree(Y).query(X)[0].mean(),'fem->atl %.2f'%cKDTree(np.r_[X[lk==0]]).query(Y[L==0])[0].mean(),'fixed %.2f'%np.linalg.norm(Fx-FT,axis=1).mean(),flush=True)
    return seq,c1,r1
def apply(seq,x):
    for c,W,s in seq:x=deform(c,W,s,x)
    return x
def side(name):return run(targets(tilt)[name])[0]
H=6.;lo=np.array([0,-840.,-186]);hi=np.array([228,-150.,162]);n=np.ceil((hi-lo)/H).astype(int)+1
def shift(args):
    # Both halves of the donor count the same.
    seqs,x=args;return sum(apply(s,x) for s in seqs)/2-x
ss=lambda a:(lambda q:q*q*(3-2*q))(np.clip(a,0,1))
if __name__=='__main__':
    tilt=min((tiltcost(a),a) for a in np.arange(-20,20.5,.5))[1];print('tilt',tilt)
    # The tilt has to be known before the workers start.
    with Pool(2) as p:seqs=p.map(side,'LR')
    g=np.stack(np.meshgrid(*[lo[i]+H*np.arange(n[i]) for i in range(3)],indexing='ij'),-1).reshape(-1,3)
    with Pool(4) as p:d=np.concatenate(p.map(shift,[(seqs,q) for q in np.array_split(g,60)])).reshape(*n,3)
    d[0,:,:,0]=0
    x,y,z=[lo[i]+H*np.arange(n[i]) for i in range(3)]
    d*=ss((x[-1]-x)/40)[:,None,None,None]*(ss((y-y[0])/30)*ss((y[-1]-y)/30))[None,:,None,None]*(ss((z-z[0])/40)*ss((z[-1]-z)/40))[None,None,:,None]
    J=np.linalg.det(np.stack(np.gradient(d,H,axis=(0,1,2)),-1)+np.eye(3));print('smallest volume change',J.min());assert J.min()>.1
    q=np.round(d/.05).astype('<i2');r=np.diff(np.moveaxis(q,3,0),axis=3,prepend=0).astype('<i2')
    open(ROOT+'/docs/female.bin','wb').write(gzip.compress(n.astype('<u4').tobytes()+np.array([*lo,H,.05],'<f4').tobytes()+r.tobytes(),9,mtime=0))
