import bpy,numpy as np,pickle
names=['Bones of hand']
with bpy.data.libraries.load('/tmp/z.blend') as (a,b): b.objects=[n for n in a.objects if n.endswith(".r") and ("metacarpal bone." in n or ("phalanx" in n and "of hand." in n))]
data=[]
for i in [0]:
 for o in b.objects:
  if o.type!='MESH':continue
  m=o.data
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
pickle.dump(data,open('/tmp/fingers','wb'))
