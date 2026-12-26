# Trains the small male/female network on the crops from crops.py.
#   python face/train.py EPOCHS OUT.keras [START.keras]
import os;os.environ['TF_CPP_MIN_LOG_LEVEL']='3'
import numpy as np,tensorflow as tf,time,sys
K=tf.keras;N=112;EP=float(sys.argv[1]);OUT=sys.argv[2];BS=96
L=lambda f:(np.load(f'data/{f}.npy',mmap_mode='r'),np.load(f'data/{f}.meta.npz')['g'])
D=[L(f't{i}') for i in range(4)];g=np.concatenate([d[1] for d in D]);off=np.cumsum([0]+[len(d[1]) for d in D])
def get(ix):
    o=np.empty((len(ix),144,144,3),'u1')
    for k,i in enumerate(ix):
        s=np.searchsorted(off,i,'right')-1;o[k]=D[s][0][i-off[s]]
    return o
def gen():
    rng=np.random.default_rng(3+len(sys.argv))
    while True:
        p=rng.permutation(len(g))
        for b in range(0,len(p)-BS,BS):
            i=np.sort(p[b:b+BS]);yield get(i),(g[i]==0).astype('f4')
@tf.function
def aug(x,y):
    n=tf.shape(x)[0];x=tf.cast(x,tf.float32)
    R=lambda a,b:tf.random.uniform([n],a,b)
    s=R(.6,.98);a=R(-.4,.4);f=tf.where(R(0,1)<.5,-1.,1.);tx=R(-8,8);ty=R(-8,8);k=s*144/N
    c,d=tf.cos(a)*k,tf.sin(a)*k;h=N/2.
    M=tf.stack([c*f,-d,72+tx-(c*f*h-d*h),d*f,c,72+ty-(d*f*h+c*h),0*s,0*s],1)
    x=tf.raw_ops.ImageProjectiveTransformV3(images=x,transforms=M,output_shape=[N,N],fill_value=0.,interpolation='BILINEAR',fill_mode='NEAREST')
    lo=tf.random.uniform([],24,N+1,tf.int32)  # small, blurred faces
    if tf.random.uniform([])<.35:x=tf.image.resize(tf.image.resize(x,[lo,lo],antialias=True),[N,N])
    B=lambda v:v[:,None,None,None]
    x=(x-128)*B(R(.6,1.35))+128+B(R(-45,45));x*=tf.random.uniform([n,1,1,3],.85,1.15)
    gr=tf.reduce_mean(x,3,keepdims=True);w=B(R(0,1))
    x=x*w+gr*(1-w)+tf.random.normal(tf.shape(x),0,1)*B(R(0,6))
    return tf.clip_by_value(x,0,255)/127.5-1,y
ds=tf.data.Dataset.from_generator(gen,output_signature=(tf.TensorSpec([None,144,144,3],tf.uint8),tf.TensorSpec([None],tf.float32))).map(aug,num_parallel_calls=2).prefetch(4)
base=K.applications.MobileNetV2((N,N,3),alpha=1.0,include_top=False,weights='imagenet',pooling='avg')
z=K.layers.Dropout(.2)(base.output);m=K.Model(base.input,K.layers.Dense(1)(z))
if len(sys.argv)>3:m=K.models.load_model(sys.argv[3],compile=False)
# The default of .999 is too slow for a run this short.
for l in m.layers:
    if isinstance(l,K.layers.BatchNormalization):l.momentum=.98
steps=int(EP*len(g)/BS);lr=K.optimizers.schedules.CosineDecay(1e-5,steps,alpha=.01,warmup_target=6e-4 if len(sys.argv)<4 else 3e-4,warmup_steps=min(200,steps//5))
opt=K.optimizers.AdamW(lr,weight_decay=1e-4);bce=K.losses.BinaryCrossentropy(from_logits=True,label_smoothing=.05)
@tf.function
def step(x,y):
    with tf.GradientTape() as t:l=bce(y[:,None],m(x,training=True))
    G=t.gradient(l,m.trainable_variables);opt.apply_gradients(zip(G,m.trainable_variables));return l
vx,vg=L('v125');vi=np.random.default_rng(5).permutation(len(vg))[:1500];vi.sort()
def val(s=.8):
    x=tf.image.resize(tf.cast(vx[vi][:,int(72-72*s):int(72+72*s),int(72-72*s):int(72+72*s)],tf.float32),[N,N])/127.5-1
    p=np.concatenate([m(x[i:i+250],training=False).numpy()[:,0] for i in range(0,1500,250)]);ok=(p>0)==(vg[vi]==0);return ok.mean()
t=time.time();a=[]
for i,(x,y) in enumerate(ds.take(steps)):
    a.append(float(step(x,y)))
    if i%50==0:print(i,steps,'%.3f'%np.mean(a[-50:]),'%.0f img/s'%(BS*(i+1)/(time.time()-t)),flush=True)
    if i and i%200==0:print('  val %.4f'%val(),flush=True);m.save(OUT)
m.save(OUT);print('done val',val(),val(.65),val(1.))
