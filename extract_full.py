import bpy,numpy as np,pickle
groups={}
with bpy.data.libraries.load('/tmp/z.blend') as (a,b):
 def add(key,items,side=''):
  for n in items.split('|'):
   assert n+side in a.objects,n
   groups[n+side]=key
 add('neck','Atlas (C1)|Axis (C2)|'+'|'.join('Vertebra C'+str(i) for i in range(3,8)))
 add('hip','Sacrum|Coccyx')
 for s in ['.l','.r']:
  for k,v in {
  'shoulder':'Superior glenohumeral ligament|Middle glenohumeral ligament|Inferior glenohumeral ligament|Acromioclavicular ligament|Articular disc of acromioclavicular joint',
  'elbow':'Annular ligament of radius|Ulnar collateral ligament|Radial collateral ligament',
  'wrist':'Dorsal radiocarpal ligament|Radial collateral ligament of wrist joint|Ulnar collateral ligament of wrist joint',
  'pelvic':'Transverse part of iliofemoral ligament|Descending part of iliofemoral ligament|Ischiofemoral ligament|Pubofemoral ligament',
  'knee':'Anterior cruciate ligament|Posterior cruciate ligament|Fibular collateral ligament|Deep part of tibial collateral ligament|Superficial part of tibial collateral ligament',
  'cartilage':'Medial meniscus|Lateral meniscus',
  'ankle':'Anterior talofibular ligament|Posterior talofibular ligament|Calcaneofibular ligament|Talocalcaneal interosseous ligament|Medial talocalcaneal ligament|Lateral talocalcaneal ligament|Long plantar ligament',
  'cuff':'Subscapularis muscle|Teres minor muscle|Infraspinatus muscle|Supraspinatus muscle|Teres major muscle',
  'handM':'Palmar interossei muscles|Dorsal interossei muscles of hand|Lumbrical muscles of hand|Opponens pollicis muscle|Abductor pollicis brevis|Transverse head of adductor pollicis|Oblique head of adductor pollicis|Superficial head of flexor pollicis brevis|Deep head of flexor pollicis brevis',
  'footM':'Plantar interossei muscles|Dorsal interossei muscles of foot|Lumbrical muscles of foot|Abductor hallucis|Extensor hallucis brevis|Medial head of flexor hallucis brevis|Lateral head of flexor hallucis brevis|Flexor digitorum brevis|Extensor digitorum brevis',
  'hip':'Hip bone','arm':'Humerus','fore':'Radius|Ulna',
  'hand':'Scaphoid bone|Lunate bone|Triquetrum bone|Pisiform bone|Trapezium bone|Trapezoid bone|Capitate bone|Hamate bone',
  'thigh':'Femur|Patella','leg':'Tibia|Fibula','foot':'Talus|Calcaneus|Navicular bone|Cuboid bone|Medial cuneiform bone|Intermediate cuneiform bone|Lateral cuneiform bone',
  'back':'Sternocleidomastoid muscle|Transverse part of trapezius muscle|Descending part of trapezius muscle|Ascending part of trapezius muscle|Latissimus dorsi muscle|External abdominal oblique muscle|Gluteus maximus muscle|Gluteus medius muscle',
  'armM':'Acromial part of deltoid muscle|Clavicular part of deltoid muscle|Scapular spinal part of deltoid muscle|Long head of biceps brachii|Short head of biceps brachii|Long head of triceps brachii|Lateral head of triceps brachii|Medial head of triceps brachii|Brachialis muscle',
  'foreM':'Brachioradialis muscle|Flexor carpi radialis|Extensor digitorum|Extensor carpi radialis longus|Flexor digitorum profundus|Humeral head of flexor carpi ulnaris|Ulnar head of flexor carpi ulnaris',
  'thighM':'Vastus medialis muscle|Vastus lateralis muscle|Vastus intermedius muscle|Rectus femoris muscle|Sartorius muscle|Gracilis muscle|Adductor magnus|Adductor longus|Semitendinosus muscle|Semimembranosus muscle|Long head of biceps femoris|Short head of biceps femoris',
  'legM':'Medial head of gastrocnemius|Lateral head of gastrocnemius|Tibialis anterior muscle|Soleus muscle|Fibularis longus muscle|Fibularis brevis muscle|Calcaneal tendon|Extensor digitorum longus'
  }.items():add(k+(s if k not in ('hip','back') else ''),v,s)
  for n in a.objects:
   if not n.endswith(s):continue
   if 'metacarpal bone.' in n or ('phalanx' in n and 'of hand.' in n):groups[n]='hand'+s
   if 'metatarsal bone.' in n or ('phalanx' in n and 'of foot.' in n):groups[n]='foot'+s
 b.objects=list(groups)
data=[]
for obj in b.objects:
 if groups[obj.name].split(".")[0] in ("shoulder","elbow","wrist","pelvic","knee","cartilage","ankle"):
  bpy.context.scene.collection.objects.link(obj)
graph=bpy.context.evaluated_depsgraph_get()
for o in b.objects:
 if o.type!='MESH':continue
 i=groups[o.name]
 m=o.evaluated_get(graph).data if o.users_collection else o.data
 if not m.polygons:continue
 v=np.empty(len(m.vertices)*3,'f')
 m.vertices.foreach_get('co',v)
 A=np.array(o.matrix_basis)
 v=v.reshape(-1,3)@A[:3,:3].T+A[:3,3]
 m.calc_loop_triangles()
 t=np.empty(len(m.loop_triangles)*3,'i')
 m.loop_triangles.foreach_get('vertices',t)
 print(i,o.name,len(v),v.mean(0).round(4),[x.type for x in o.modifiers],flush=True)
 data.append((i,o.name,v,t))
pickle.dump(data,open('/tmp/limbs','wb'))
