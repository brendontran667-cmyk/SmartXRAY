# Bone landmarks of the Z-Anatomy source file: where each of its label lines touches the bone.
import bpy,json
with bpy.data.libraries.load('/tmp/z.blend') as (a,b):
 names=set(a.objects)
 b.objects=[n for n in a.objects if n[-2:]=='.t' or n[-2:]=='.j' and n[:-2]+'.t' in names]
objects={o.name:o for o in b.objects}
# A hook ties the far end of most lines to the bone, so only the evaluated line is right.
for o in b.objects:bpy.context.scene.collection.objects.link(o)
bpy.context.view_layer.update()
graph=bpy.context.evaluated_depsgraph_get()
marks={}
for name,text in objects.items():
 line=objects.get(name[:-2]+'.j')
 if name[-2:]!='.t' or not text.parent or not line or line.type!='MESH':continue
 line=line.evaluated_get(graph);start=text.matrix_world.translation
 # The line runs from the text to the bone.
 x,y,z=max((line.matrix_world@v.co for v in line.data.vertices),key=lambda p:(p-start).length)
 marks[text.parent.name+'|'+name[:-2]]=[1000*x,1000*z-1270,-1000*y]
json.dump(marks,open('/tmp/marks.json','w'),indent=0)
print(len(marks))
