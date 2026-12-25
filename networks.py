import bpy,numpy as np,re,pickle
def kind(n):
 for i,pattern in enumerate(['artery|arteries|aorta|aortic arch|arterial|celiac trunk|pulmonary trunk|brachiocephalic trunk|arterial arch|arterial circle','vein|venous|vena cava|sagittal sinus|sigmoid sinus|transverse sinus|cavernous sinus|straight sinus|coronary sinus|petrosal sinus','nerve|nerves|sympathetic trunk|brachial plexus|lumbar plexus|sacral plexus|cervical plexus|spinal ganglion|sympathetic ganglion|spinal cord']):
  if re.search(r'\b('+pattern+r')\b',n,re.I):return i
 return -1
with bpy.data.libraries.load('/tmp/z.blend') as (a,b):
 b.objects=[n for n in a.objects if kind(n)>=0 and not re.search('nucleus|groove|canal|impression|foramen|ligament|fossa|notch|sheath|opening|hilum|valve|sulcus|region|tract|matter|cistern',n,re.I)]
data=[]
for o in b.objects:
 if not o or o.type not in ('CURVE','MESH'):continue
 i=kind(o.name)
 if o.type=='CURVE':
  o.data.resolution_u=min(o.data.resolution_u,5)
  o.data.bevel_resolution=min(o.data.bevel_resolution,1)
 m=o.data if o.type=='MESH' else o.to_mesh()
 if not m.polygons:continue
 v=np.empty(len(m.vertices)*3,'f')
 m.vertices.foreach_get('co',v)
 A=np.array(o.matrix_basis)
 v=v.reshape(-1,3)@A[:3,:3].T+A[:3,3]
 m.calc_loop_triangles()
 t=np.empty(len(m.loop_triangles)*3,'i')
 m.loop_triangles.foreach_get('vertices',t)
 data.append((i,o.name,v,t))
pickle.dump(data,open('/tmp/net','wb'));print(len(data))
