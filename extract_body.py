import bpy,numpy as np,pickle
groups=[
['Manubrium of sternum','Body of sternum','Xiphoid process'],
['Right atrium','Left atrium','Right ventricle','Left ventricle','Ascending aorta','Aortic arch','Superior vena cava','Left pulmonary artery','Right pulmonary artery','Pulmonary trunk','Right coronary artery','Left coronary artery'],
['Trachea','Right main bronchus','Left main bronchus'],
['Liver','Gallbladder'],['Stomach'],['Pancreas'],['Spleen'],['Diaphragm']]
with bpy.data.libraries.load('/tmp/z.blend') as (a,b):
 groups[0]+=[n for n in a.objects if n.endswith((' rib.r',' rib.l')) and ('ligament' not in n)]
 groups[2]+=[n for n in a.objects if n.endswith(('lobe of left lung','lobe of right lung'))]
 b.objects=sum(groups,[])
data=[]
for o in b.objects:
 if not o or o.type not in ('MESH','CURVE'):continue
 i=next(i for i,g in enumerate(groups) if o.name in g)
 m=o.data if o.type=='MESH' else o.to_mesh()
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
pickle.dump(data,open('/tmp/organs','wb'))
