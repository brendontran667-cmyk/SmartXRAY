// Picks the landmarks worth a label, names them in Vietnamese and moves each to the nearest
// point of the mesh used by the app. Writes landmarks.js.
import fs from 'node:fs'
import z from 'node:zlib'
import catalog from './catalog.js'
// Rank 1 is shown first, 3 only where there is room.
const chosen={
 'Scapula':`Acromion=Mỏm cùng vai|1
Coracoid process=Mỏm quạ|1
Spine of scapula=Gai xương bả vai|1
Glenoid fossa=Ổ chảo|1
Inferior angle of scapula=Góc dưới xương bả vai|1
Supraspinous fossa=Hố trên gai|2
Infraspinous fossa=Hố dưới gai|2
Subscapular fossa=Hố dưới vai|2
Superior angle of scapula=Góc trên xương bả vai|2
Medial border of scapula=Bờ trong xương bả vai|2
Lateral border of scapula=Bờ ngoài xương bả vai|2
Scapular notch=Khuyết vai|3
Neck of scapula=Cổ xương bả vai|3
Supraglenoid tubercle=Củ trên ổ chảo|3
Infraglenoid tubercle=Củ dưới ổ chảo|3
Acromial angle=Góc mỏm cùng vai|3`,
 'Clavicle':`Acromial end=Đầu cùng vai xương đòn|2
Sternal end=Đầu ức xương đòn|2
Conoid tubercle=Củ nón xương đòn|3
Trapezoid line=Đường thang xương đòn|3`,
 'Humerus':`Head of humerus=Chỏm xương cánh tay|1
Greater tubercle=Củ lớn|1
Lesser tubercle=Củ bé|1
Surgical neck of humerus=Cổ phẫu thuật xương cánh tay|1
Medial epicondyle of humerus=Mỏm trên lồi cầu trong|1
Lateral epicondyle of humerus=Mỏm trên lồi cầu ngoài|1
Trochlea of humerus=Ròng rọc xương cánh tay|1
Capitulum of humerus=Chỏm con xương cánh tay|1
Anatomical neck of humerus=Cổ giải phẫu xương cánh tay|2
Intertubercular sulcus=Rãnh gian củ|2
Deltoid tuberosity=Lồi củ delta|2
Radial groove=Rãnh thần kinh quay|2
Olecranon fossa=Hố mỏm khuỷu|2
Coronoid fossa=Hố vẹt|2
Groove for ulnar nerve=Rãnh thần kinh trụ|2
Radial fossa=Hố quay|3
Medial supracondylar ridge=Mào trên lồi cầu trong|3
Lateral supracondylar ridge=Mào trên lồi cầu ngoài|3`,
 'Radius':`Head of radius=Chỏm xương quay|1
Radial tuberosity=Lồi củ quay|1
Radial styloid process=Mỏm trâm quay|1
Neck of radius=Cổ xương quay|2
Dorsal radial tubercle=Củ Lister xương quay|2
Ulnar notch=Khuyết trụ xương quay|3
Pronator tuberosity=Lồi củ cơ sấp|3`,
 'Ulna':`Olecranon=Mỏm khuỷu|1
Coronoid process of ulna=Mỏm vẹt xương trụ|1
Head of ulna=Chỏm xương trụ|1
Ulnar styloid process=Mỏm trâm trụ|1
Trochlear notch=Khuyết ròng rọc|2
Tuberosity of ulna=Lồi củ xương trụ|2
Radial notch=Khuyết quay xương trụ|3`,
 'Scaphoid bone':'Tubercle of scaphoid bone=Củ xương thuyền|3',
 'Trapezium bone':'Tubercle of trapezium bone=Củ xương thang|3',
 'Hamate bone':'Hook of hamate bone=Móc của xương móc|2',
 'Hip bone':`Iliac crest=Mào chậu|1
Anterior superior iliac spine=Gai chậu trước trên|1
Anterior inferior iliac spine=Gai chậu trước dưới|1
Posterior superior iliac spine=Gai chậu sau trên|1
Acetabulum=Ổ cối|1
Ischial tuberosity=Ụ ngồi|1
Ischial spine=Gai ngồi|1
Pubic tubercle=Củ mu|1
Obturator foramen=Lỗ bịt|1
Posterior inferior iliac spine=Gai chậu sau dưới|2
Iliac fossa=Hố chậu|2
Ala of ilium=Cánh chậu|2
Greater sciatic notch=Khuyết ngồi lớn|2
Superior pubic ramus=Ngành trên xương mu|2
Inferior pubic ramus=Ngành dưới xương mu|2
Lesser sciatic notch=Khuyết ngồi bé|3
Ramus of ischium=Ngành xương ngồi|3
Iliopubic eminence=Gò chậu mu|3
Arcuate line of ilium=Đường cung xương chậu|3
Iliac tubercle=Củ mào chậu|3
Pecten pubis=Lược xương mu|3
Anterior gluteal line=Đường mông trước|3
Posterior gluteal line=Đường mông sau|3`,
 'Sacrum':`Promontory=Ụ nhô|1
Ala of sacrum=Cánh xương cùng|2
Anterior sacral foramina=Lỗ cùng trước|2
Posterior sacral foramina=Lỗ cùng sau|2
Median sacral crest=Mào cùng giữa|2
Sacral hiatus=Khe cùng|2
Sacral horn=Sừng cùng|3
Superior articular process of sacrum=Mỏm khớp trên xương cùng|3
Apex of sacrum=Đỉnh xương cùng|3`,
 'Femur':`Head of femur=Chỏm xương đùi|1
Neck of femur=Cổ xương đùi|1
Greater trochanter=Mấu chuyển lớn|1
Lesser trochanter=Mấu chuyển bé|1
Medial condyle of femur=Lồi cầu trong xương đùi|1
Lateral condyle of femur=Lồi cầu ngoài xương đùi|1
Medial epicondyle of femur=Mỏm trên lồi cầu trong|1
Lateral epicondyle of femur=Mỏm trên lồi cầu ngoài|1
Intertrochanteric line=Đường gian mấu|2
Intertrochanteric crest=Mào gian mấu|2
Linea aspera=Đường ráp|2
Adductor tubercle=Củ cơ khép|2
Patellar surface of femur=Diện bánh chè xương đùi|2
Intercondylar fossa=Hố gian lồi cầu|2
Popliteal surface of femur=Diện khoeo xương đùi|2
Fovea for ligament of head of femur=Hõm chỏm đùi|3
Trochanteric fossa=Hố mấu chuyển|3
Gluteal tuberosity=Lồi củ cơ mông|3`,
 'Tibia':`Tibial tuberosity=Lồi củ chày|1
Medial condyle of tibia=Lồi cầu trong xương chày|1
Lateral condyle of tibia=Lồi cầu ngoài xương chày|1
Medial malleolus=Mắt cá trong|1
Intercondylar eminence=Gò gian lồi cầu|2
Tubercle of iliotibial tract=Củ Gerdy|2
Soleal line=Đường cơ dép|2
Anterior border of tibia=Bờ trước xương chày|2
Posterior malleolus=Mắt cá sau|2
Medial surface of tibia=Mặt trong xương chày|3
Medial intercondylar tubercle=Củ gian lồi cầu trong|3
Lateral intercondylar tubercle=Củ gian lồi cầu ngoài|3`,
 'Fibula':`Head of fibula=Chỏm xương mác|1
Neck of fibula=Cổ xương mác|1
Lateral malleolus=Mắt cá ngoài|1
Malleolar fossa=Hố mắt cá ngoài|3`,
 'Talus':`Trochlea of talus=Ròng rọc xương sên|1
Neck of talus=Cổ xương sên|2
Head of talus=Chỏm xương sên|2
Posterior process of talus=Mỏm sau xương sên|2
Lateral process of talus=Mỏm ngoài xương sên|3`,
 'Calcaneus':`Calcaneal tuberosity=Lồi củ gót|1
Sustentaculum tali=Mỏm chân đế sên|2
Tarsal sinus=Xoang cổ chân|2
Medial process of calcaneal tuberosity=Mỏm trong lồi củ gót|3
Lateral process of calcaneal tuberosity=Mỏm ngoài lồi củ gót|3
Anterior process of calcaneus=Mỏm trước xương gót|3`,
 'Navicular bone':'Tuberosity of navicular bone=Lồi củ xương ghe|2',
 'Cuboid bone':'Tuberosity of cuboid bone=Lồi củ xương hộp|3',
 'Atlas (C1)':`Anterior arch of atlas=Cung trước đốt đội|3
Posterior arch of atlas=Cung sau đốt đội|3
Lateral mass=Khối bên đốt đội|3`,
 'Axis (C2)':'Dens axis=Mỏm răng đốt trục|2',
 'Vertebra L3':`Spinous process=Mỏm gai đốt L3|2
Transverse process=Mỏm ngang đốt L3|2
Vertebral body=Thân đốt L3|2
Lamina of vertebral arch=Mảnh cung đốt L3|3
Pedicle of vertebral arch=Cuống cung đốt L3|3
Superior articular process of vertebra=Mỏm khớp trên đốt L3|3`,
 'Body of sternum':'Sternal angle=Góc ức|2',
 'Manubrium of sternum':'Clavicular notch=Khuyết đòn xương ức|3'
}
const bones=new Map()
{
 const d=z.gunzipSync(fs.readFileSync('docs/full.bin')),seen={}
 for(let p=0;p<d.length;){
  const [l,n,f]=[0,4,8].map(o=>d.readUInt32LE(p+o)),set=d.toString('utf8',p+12,p+12+l);p+=12+l
  seen[set]??=0
  bones.set(catalog[set][seen[set]++],Float32Array.from({length:3*n},(_,i)=>d.readInt16LE(p+2*i)/25))
  p+=8*n+2*f
 }
 const b=z.gunzipSync(fs.readFileSync('docs/trauma-body.bin'))
 for(let p=0;p<b.length;){
  const [,l,n,f]=[0,4,8,12].map(o=>b.readUInt32LE(p+o)),name=b.toString('utf8',p+16,p+16+l);p+=16+l
  bones.set(name,Float32Array.from({length:3*n},(_,i)=>b.readInt16LE(p+2*i)/50))
  p+=7*n+2*f
 }
}
const marks=JSON.parse(fs.readFileSync('/tmp/marks.json')),out={}
// Two marks of the source are misplaced: the hiatus at the upper end of the sacral canal, the apex on a sacral horn.
marks['Sacrum|Sacral hiatus']=[0,-397,-84]
marks['Sacrum|Apex of sacrum']=[0,-404,-76]
for(const [bone,list] of Object.entries(chosen))for(const line of list.split('\n')){
 const [source,rest]=line.split('='),[name,rank]=rest.split('|'),pair=bones.has(bone+'.l')
 const mark=marks[bone+(pair?'.r|':'|')+source],p=bones.get(pair?bone+'.l':bone)
 if(!mark||!p){console.log('missing',bone,source);continue}
 // The source marks the right side; the left one is its mirror image.
 const [x,y,h]=[pair?-mark[0]:mark[0],mark[1],mark[2]]
 let best=Infinity,at
 for(let i=0;i<p.length;i+=3){const d=Math.hypot(p[i]-x,p[i+1]-y,p[i+2]-h);if(d<best){best=d;at=[p[i],p[i+1],p[i+2]]}}
 // A hole has no surface of its own.
 const hole=/foramen$/.test(source)
 if(best>4)console.log(best.toFixed(1)+' mm',bone,source,hole?'(hole)':'')
 ;(out[pair?bone+'.l':bone]??=[]).push([name,+rank,...(hole?[x,y,h]:at).map(v=>+v.toFixed(1)),...hole?[1]:[]])
}
// Below the kneecap the source has no ligament, only the end of the thigh muscles.
out['Rectus femoris muscle.l']=[['Dây chằng bánh chè',1,84.2,-871.8,9.8]]
fs.writeFileSync('landmarks.js','// Written by pack_marks.mjs: name, rank, position in atlas mm, 1 for a hole.\nexport default '+JSON.stringify(out).replace(/("[^"]*":)/g,'\n$1').replace(/\]\]/g,']]')+'\n')
console.log(Object.values(out).flat().length)
