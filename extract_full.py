# Limbs, girdles and the muscles around them, taken from the Z-Anatomy source file.
# Both sides of the source are exact mirror images, so only the left one is stored.
import bpy,numpy as np,pickle
ordinals=['First','Second','Third','Fourth','Fifth','Sixth','Seventh','Eighth','Ninth','Tenth','Eleventh','Twelfth']
middle={
 'neck':'Atlas (C1)|Axis (C2)|'+'|'.join('Vertebra C'+str(i) for i in range(3,8)),
 'sacrum':'Sacrum|Coccyx',
 'spineL':'Anterior longitudinal ligament|Posterior longitudinal ligament|Ligamenta flava|Interspinous ligaments|Supraspinous ligament|Nuchal ligament',
 'hipL':'Pubic symphysis|Superior pubic ligament|Inferior pubic ligament'}
sides={
 'shoulder':'Superior glenohumeral ligament|Middle glenohumeral ligament|Inferior glenohumeral ligament|Coracohumeral ligament|Transverse humeral ligament',
 'girdleL':'Acromioclavicular ligament|Articular disc of acromioclavicular joint|Conoid ligament|Trapezoid ligament|Coraco-acromial ligament|Superior transverse scapular ligament|Inferior transverse scapular ligament|Glenoid labrum|Anterior sternoclavicular ligament|Posterior sternoclavicular ligament|Costoclavicular ligament|Interclavicular ligament',
 'elbow':'Annular ligament of radius|Quadrate ligament|Ulnar collateral ligament|Radial collateral ligament',
 'foreL':'Interosseous membrane of forearm',
 'wrist':'Dorsal radiocarpal ligament|Radial collateral ligament of wrist joint|Ulnar collateral ligament of wrist joint|Dorsal radio-ulnar ligament|Palmar radio-ulnar ligament|Dorsal ulnocarpal ligament|Dorsal scaphotriquetral ligament|Dorsal intercarpal ligaments|Radiocapitate ligament|Radioscaphocapitate ligament|Radiate carpal ligament|Ulnocapitate ligament|Ulnolunate ligament|Ulnotriquetral ligament|Ulnopisiform ligament|Scaphocapitate ligament|Scapholunate interosseous ligament|Scaphotrapeziotrapezoidal ligament|Lunotriquetral interosseous ligament|Capitohamate interosseous ligament|Trapeziotrapezoidal interosseous ligament|Trapezoideocapitate interosseous ligament|Triquetrocapitate ligament|Triquetrohamate ligament|Palmar capitohamate ligament|Palmar lunotriquetral ligament|Palmar scaphotriquetral ligament|Palmar trapezoideocapitate ligament|Pisohamate ligament|Pisotriquetral ligament|Flexor retinaculum of wrist|Pisometacarpal ligament|Dorsal carpometacarpal ligaments|Palmar carpometacarpal ligaments',
 'handL':'Dorsal metacarpal ligaments|Palmar metacarpal ligaments|Interosseous metacarpal ligaments|Deep transverse metacarpal ligament|Collateral metacarpophalangeal ligaments|Collateral interphalangeal ligaments of hand|Palmar interphalangeal ligaments',
 'pelvic':'Transverse part of iliofemoral ligament|Descending part of iliofemoral ligament|Ischiofemoral ligament|Pubofemoral ligament|Zona orbicularis|Ligament of head of femur',
 'hipL':'Anterior sacro-iliac ligament|Posterior sacro-iliac ligament|Interosseous sacro-iliac ligament|Sacrospinous ligament|Sacrotuberous ligament|Iliolumbar ligament|Inguinal ligament|Obturator membrane|Acetabular labrum|Transverse acetabular ligament',
 'knee':'Anterior cruciate ligament|Posterior cruciate ligament|Fibular collateral ligament|Deep part of tibial collateral ligament|Superficial part of tibial collateral ligament|Popliteofibular ligament|Oblique popliteal ligament|Arcuate popliteal ligament|Transverse ligament of knee|Meniscopatellar ligament|Anterior meniscotibial ligament (Lateral meniscus)|Posterior meniscotibial ligament (Lateral meniscus)|Anterior meniscotibial ligament (Medial meniscus)|Posterior meniscotibial ligament (Medial meniscus)|Anterior ligament of fibular head|Posterior ligament of fibular head',
 'cartilage':'Medial meniscus|Lateral meniscus',
 'legL':'Interosseous membrane of leg|Anterior tibiofibular ligament|Posterior tibiofibular ligament|Transverse tibiofibular ligament',
 'ankle':'Anterior talofibular ligament|Posterior talofibular ligament|Calcaneofibular ligament|Tibiocalcaneal ligament|Tibionavicular ligament|Posterior tibiotalar ligament|Talocalcaneal interosseous ligament|Anterior talocalcaneal ligament|Posterior talocalcaneal ligament|Medial talocalcaneal ligament|Lateral talocalcaneal ligament|Talonavicular ligament|Calcaneonavicular ligament|Calcaneocuboid ligament|Plantar calcaneonavicular ligament|Plantar calcaneocuboid ligament|Dorsal calcaneocuboid ligament|Long plantar ligament|Dorsal cuboideonavicular ligament|Plantar cuboideonavicular ligament|Dorsal cuneocuboid ligament|Plantar cuneocuboid ligament|Cuneocuboid interosseous ligament|Dorsal cuneonavicular ligaments|Plantar cuneonavicular ligaments|Dorsal intercuneiform ligaments|Plantar intercuneiform ligaments|Intercuneiform interosseous ligaments|Dorsal tarsometatarsal ligaments|Plantar tarsometatarsal ligaments|Cuneometatarsal interosseous ligaments|Dorsal metatarsal ligaments|Plantar metatarsal ligaments|Metatarsal interosseous ligaments|Deep transverse metatarsal ligament|Collateral metatarsophalangeal ligaments|Collateral interphalangeal ligaments of foot|Plantar metatarsophalangeal ligaments|Plantar interphalangeal ligaments',
 'spineL':'Intertransverse ligaments',
 'hip':'Hip bone','arm':'Humerus','fore':'Radius|Ulna','thigh':'Femur|Patella','leg':'Tibia|Fibula',
 'hand':'Scaphoid bone|Lunate bone|Triquetrum bone|Pisiform bone|Trapezium bone|Trapezoid bone|Capitate bone|Hamate bone',
 'foot':'Talus|Calcaneus|Navicular bone|Cuboid bone|Medial cuneiform bone|Intermediate cuneiform bone|Lateral cuneiform bone',
 'ribs':'|'.join(n+' rib' for n in ordinals)+'|'+'|'.join('Costal cartilage of '+n.lower()+' rib' for n in ordinals[:10]),
 'pecs':'Clavicular head of pectoralis major muscle|Sternocostal head of pectoralis major muscle|(Abdominal part of pectoralis major muscle)|Pectoralis minor muscle',
 'trap':'Transverse part of trapezius muscle|Descending part of trapezius muscle|Ascending part of trapezius muscle',
 'lat':'Latissimus dorsi muscle',
 'scap':'Serratus anterior muscle|Rhomboid major muscle|Rhomboid minor muscle|Levator scapulae|Subclavius muscle',
 'neckM':'Sternocleidomastoid muscle|Scalenus anterior muscle|Scalenus medius muscle|Scalenus posterior muscle',
 'deep':'Longissimus thoracis muscle|Longissimus colli muscle|Longissimus capitis muscle|Iliocostalis lumborum muscle|Iliocostalis thoracis muscle|Spinalis thoracis muscle|Spinalis colli muscle|Semispinalis thoracis muscle|Semispinalis colli muscle|Multifidus lumborum muscle|Multifidus thoracis muscle|Multifidus colli muscle|Rotatores|Splenius capitis muscle|Splenius colli muscle|Longus colli muscle|Longus capitis muscle|Quadratus lumborum muscle|Obliquus inferior capitis muscle|Obliquus superior capitis muscle|Rectus posterior major capitis muscle|Rectus posterior minor capitis muscle',
 'abs':'External abdominal oblique muscle|Rectus abdominis muscle',
 'glute':'Gluteus maximus muscle|Gluteus medius muscle',
 'hipM':'Iliacus muscle|Psoas major|Gluteus minimus muscle|Tensor fasciae latae|Piriformis muscle|Superior gemellus muscle|Inferior gemellus muscle|Obturator internus|Obturator externus|Quadratus femoris muscle',
 'cuff':'Subscapularis muscle|Teres minor muscle|Infraspinatus muscle|Supraspinatus muscle|Teres major muscle',
 'armM':'Acromial part of deltoid muscle|Clavicular part of deltoid muscle|Scapular spinal part of deltoid muscle|Long head of biceps brachii|Short head of biceps brachii|Long head of triceps brachii|Lateral head of triceps brachii|Medial head of triceps brachii|Brachialis muscle|Coracobrachialis muscle',
 'foreM':'Brachioradialis muscle|Superficial head of pronator teres|Deep head of pronator teres|Flexor carpi radialis|Palmaris longus muscle|Humeral head of flexor carpi ulnaris|Ulnar head of flexor carpi ulnaris|Humero-ulnar head of flexor digitorum superficialis|Radial head of flexor digitorum superficialis|Flexor digitorum profundus|Flexor pollicis longus|Pronator quadratus|Extensor carpi radialis longus|Extensor carpi radialis brevis|Extensor digitorum|Extensor digiti minimi|Humeral head of extensor carpi ulnaris|Ulnar head of extensor carpi ulnaris|Anconeus muscle|Supinator|Abductor pollicis longus|Extensor pollicis brevis|Extensor pollicis longus|Extensor indicis',
 'handM':'Palmar interossei muscles|Dorsal interossei muscles of hand|Lumbrical muscles of hand|Opponens pollicis muscle|Abductor pollicis brevis|Transverse head of adductor pollicis|Oblique head of adductor pollicis|Superficial head of flexor pollicis brevis|Deep head of flexor pollicis brevis|Abductor digiti minimi of hand|Flexor digiti minimi of hand|Opponens digiti minimi muscle of hand',
 'thighM':'Vastus medialis muscle|Vastus lateralis muscle|Vastus intermedius muscle|Rectus femoris muscle|Sartorius muscle|Gracilis muscle|Pectineus muscle|Adductor magnus|(Adductor minimus)|Adductor longus|Adductor brevis|Semitendinosus muscle|Semimembranosus muscle|Long head of biceps femoris|Short head of biceps femoris|Iliotibial tract',
 'legM':'Medial head of gastrocnemius|Lateral head of gastrocnemius|Soleus muscle|Calcaneal tendon|Plantaris muscle|Popliteus muscle|Tibialis anterior muscle|Tibialis posterior muscle|Extensor digitorum longus|Tendon of extensor digitorum longus|Extensor hallucis longus|Fibularis longus muscle|Fibularis brevis muscle|Fibularis tertius muscle|Flexor digitorum longus|Flexor hallucis longus',
 'footM':'Plantar interossei muscles|Dorsal interossei muscles of foot|Lumbrical muscles of foot|Abductor hallucis|Extensor hallucis brevis|Medial head of flexor hallucis brevis|Lateral head of flexor hallucis brevis|Flexor digitorum brevis|Extensor digitorum brevis|Abductor digiti minimi of foot|Flexor digiti minimi of foot|Oblique head of adductor hallucis|Transverse head of adductor hallucis|Quadratus plantae muscle'}
ligaments=('shoulder','girdleL','elbow','foreL','wrist','handL','pelvic','hipL','knee','cartilage','legL','ankle','spineL')
groups={}
with bpy.data.libraries.load('/tmp/z.blend') as (a,b):
 for key,items in middle.items():
  for n in items.split('|'):groups[n]=key
 for key,items in sides.items():
  for n in items.split('|'):groups[n+'.l']=key+'.l'
 for n in a.objects:
  if not n.endswith('.l'):continue
  if 'metacarpal bone.' in n or ('phalanx' in n and 'of hand.' in n):groups[n]='hand.l'
  if 'metatarsal bone.' in n or ('phalanx' in n and 'of foot.' in n):groups[n]='foot.l'
 missing=set(groups)-set(a.objects)
 assert not missing,missing
 b.objects=list(groups)
for o in b.objects:
 if groups[o.name].split('.')[0] in ligaments:bpy.context.scene.collection.objects.link(o)
graph=bpy.context.evaluated_depsgraph_get()
data=[]
for o in b.objects:
 if o.type!='MESH':print('skipped',o.name,o.type);continue
 m=o.evaluated_get(graph).data if o.users_collection else o.data
 if not m.polygons:print('empty',o.name);continue
 v=np.empty(len(m.vertices)*3,'f')
 m.vertices.foreach_get('co',v)
 A=np.array(o.matrix_basis)
 v=v.reshape(-1,3)@A[:3,:3].T+A[:3,3]
 m.calc_loop_triangles()
 t=np.empty(len(m.loop_triangles)*3,'i')
 m.loop_triangles.foreach_get('vertices',t)
 # The source marks tendon and joint cartilage face by face.
 pale=np.array([bool(x and x.name.split('.')[0] in ('Tendon','Cartilage')) for x in m.materials] or [False])
 mat=np.empty(len(m.loop_triangles),'i')
 m.loop_triangles.foreach_get('material_index',mat)
 mark=np.repeat(pale[np.minimum(mat,len(pale)-1)],3).astype('f')
 mark=np.bincount(t,mark,minlength=len(v))/np.maximum(np.bincount(t,minlength=len(v)),1)
 data.append((groups[o.name],o.name,v,t,mark.astype('f')))
pickle.dump(data,open('/tmp/limbs','wb'))
