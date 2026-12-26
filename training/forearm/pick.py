# python pick.py person_keypoints_train2017.json train.json 65 : forearms with a visible wrist and elbow
import json,math,sys
d=json.load(open(sys.argv[1]));im={i['id']:i for i in d['images']};o=[]
for a in d['annotations']:
    if a['iscrowd'] or not a['num_keypoints']:continue
    k=a['keypoints'];I=im[a['image_id']]
    for s,(e,w) in {'L':(7,9),'R':(8,10)}.items():
        ex,ey,ev=k[3*e:3*e+3];wx,wy,wv=k[3*w:3*w+3]
        if ev!=2 or wv!=2:continue
        L=math.hypot(ex-wx,ey-wy)
        if L<float(sys.argv[3]):continue
        hx,hy=wx+.6*(wx-ex),wy+.6*(wy-ey)
        if not(0<hx<I['width'] and 0<hy<I['height']):continue
        o.append((a['image_id'],a['id'],s,L,ex,ey,wx,wy))
print(len(o),len({x[0] for x in o}),*[(t,sum(x[3]>t for x in o)) for t in(80,100,130)]);json.dump(o,open(sys.argv[2],'w'))
