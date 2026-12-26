// What a student should know about each muscle: origin, insertion, action, nerve and blood supply.
// Plain data without a page, checked by knowledge-test.mjs. Structures go by their atlas name without a side.
// Written from standard anatomy and compared, muscle by muscle, with the tables of Texas Tech University
// (anatomy.ttuhscep.edu/anatomytables). Roots vary a little between textbooks; the usual ones are given.
const ORDER=['First','Second','Third','Fourth','Fifth','Sixth','Seventh','Eighth','Ninth','Tenth','Eleventh','Twelfth']
const range=(a,b=a)=>Array.from({length:b-a+1},(_,i)=>a+i)
const ribs=(a,b)=>range(a,b).map(i=>ORDER[i-1]+' rib')
const costal=(a,b)=>range(a,b).map(i=>'Costal cartilage of '+ORDER[i-1].toLowerCase()+' rib')
const meta=(limb,...list)=>list.map(i=>ORDER[i-1]+' meta'+(limb==='hand'?'carpal':'tarsal')+' bone')
const toe=(row,limb,...list)=>list.map(i=>row+' phalanx of '+ORDER[i-1].toLowerCase()+' finger of '+limb)
const spine=(part,a,b)=>range(a,b).map(i=>part==='C'&&i<3?['Atlas (C1)','Axis (C2)'][i-1]:'Vertebra '+part+i)
const NECK=spine('C',1,7),STERNUM=['Manubrium of sternum','Body of sternum']
const list=v=>!v?[]:Array.isArray(v)?v:[v]
export const muscles=[]
// texts: origin, insertion, action, nerve, blood
function add(id,name,heads,[origin,insertion,action,nerve,blood],from,to,nerves,arteries){
 muscles.push({id,name,heads:list(heads),origin,insertion,action,nerve,blood,from:list(from),to:list(to),nerves:list(nerves),arteries:list(arteries)})
}
const ulnarDeep=['Ulnar nerve','Deep branch of ulnar nerve'],PIN=['Radial nerve','Deep branch of radial nerve','Posterior interosseous nerve of forearm']
const AIN=['Median nerve','Anterior interosseous nerve of forearm'],lateralPlantar=['Tibial nerve','Lateral plantar nerve'],medialPlantar=['Tibial nerve','Medial plantar nerve']
const deepFibular=['Common fibular nerve','Deep fibular nerve'],obturator=['Obturator nerve','Anterior branch of obturator nerve']

// ---- Shoulder and arm
add('delta','Cơ delta',['Clavicular part of deltoid muscle','Acromial part of deltoid muscle','Scapular spinal part of deltoid muscle'],
 ['1/3 ngoài xương đòn, mỏm cùng vai, gai xương bả vai','Lồi củ delta xương cánh tay','Dạng cánh tay (phần cùng vai). Phần đòn gấp và xoay trong, phần gai vai duỗi và xoay ngoài','Thần kinh nách (C5, C6)','Động mạch mũ cánh tay sau, động mạch cùng vai ngực'],
 ['Clavicle','Scapula'],'Humerus','Axillary nerve',['Posterior circumflex humeral artery','Thoraco-acromial artery'])
add('nhi-dau','Cơ nhị đầu cánh tay',['Long head of biceps brachii','Short head of biceps brachii'],
 ['Đầu dài: củ trên ổ chảo. Đầu ngắn: mỏm quạ','Lồi củ quay và cân cơ nhị đầu','Gấp khuỷu, ngửa cẳng tay mạnh nhất khi khuỷu gấp, phụ gấp vai','Thần kinh cơ bì (C5, C6)','Động mạch cánh tay'],
 'Scapula','Radius','Musculocutaneous nerve','Brachial artery')
add('canh-tay','Cơ cánh tay','Brachialis muscle',
 ['Nửa dưới mặt trước xương cánh tay','Lồi củ xương trụ và mỏm vẹt','Gấp khuỷu ở mọi tư thế cẳng tay, cơ gấp khuỷu chính','Thần kinh cơ bì (C5, C6), một phần nhỏ từ thần kinh quay','Động mạch cánh tay, động mạch quặt ngược quay'],
 'Humerus','Ulna','Musculocutaneous nerve','Brachial artery')
add('qua-canh-tay','Cơ quạ cánh tay','Coracobrachialis muscle',
 ['Mỏm quạ','1/3 giữa mặt trong xương cánh tay','Gấp và khép cánh tay','Thần kinh cơ bì (C5 đến C7)','Động mạch cánh tay'],
 'Scapula','Humerus','Musculocutaneous nerve','Brachial artery')
add('tam-dau','Cơ tam đầu cánh tay',['Long head of triceps brachii','Lateral head of triceps brachii','Medial head of triceps brachii'],
 ['Đầu dài: củ dưới ổ chảo. Đầu ngoài: mặt sau xương cánh tay, trên rãnh thần kinh quay. Đầu trong: mặt sau xương cánh tay, dưới rãnh này','Mỏm khuỷu xương trụ','Duỗi khuỷu. Đầu dài phụ duỗi và khép cánh tay','Thần kinh quay (C6 đến C8)','Động mạch cánh tay sâu'],
 ['Scapula','Humerus'],'Ulna','Radial nerve','Deep brachial artery')
add('khuyu','Cơ khuỷu','Anconeus muscle',
 ['Mỏm trên lồi cầu ngoài xương cánh tay','Mặt ngoài mỏm khuỷu và phần trên mặt sau xương trụ','Phụ duỗi khuỷu, giữ vững khớp khuỷu','Thần kinh quay (C7, C8)','Động mạch gian cốt quặt ngược'],
 'Humerus','Ulna','Radial nerve','Recurrent interosseous artery')
add('tren-gai','Cơ trên gai','Supraspinatus muscle',
 ['Hố trên gai xương bả vai','Diện trên của củ lớn xương cánh tay','Khởi động dạng cánh tay, giữ chỏm xương cánh tay trong ổ chảo','Thần kinh trên vai (C5, C6)','Động mạch trên vai'],
 'Scapula','Humerus','Suprascapular nerve','Suprascapular artery')
add('duoi-gai','Cơ dưới gai','Infraspinatus muscle',
 ['Hố dưới gai xương bả vai','Diện giữa của củ lớn xương cánh tay','Xoay ngoài cánh tay, giữ vững khớp vai','Thần kinh trên vai (C5, C6)','Động mạch trên vai, động mạch mũ vai'],
 'Scapula','Humerus','Suprascapular nerve',['Suprascapular artery','Circumflex scapular artery'])
add('tron-be','Cơ tròn bé','Teres minor muscle',
 ['Phần trên bờ ngoài xương bả vai','Diện dưới của củ lớn xương cánh tay','Xoay ngoài cánh tay, giữ vững khớp vai','Thần kinh nách (C5, C6)','Động mạch mũ vai'],
 'Scapula','Humerus','Axillary nerve','Circumflex scapular artery')
add('duoi-vai','Cơ dưới vai','Subscapularis muscle',
 ['Hố dưới vai, mặt trước xương bả vai','Củ bé xương cánh tay','Xoay trong và khép cánh tay, giữ vững phía trước khớp vai','Thần kinh dưới vai trên và dưới (C5, C6)','Động mạch dưới vai'],
 'Scapula','Humerus',['Superior subscapular nerve','Inferior subscapular nerve'],'Subscapular artery')
add('tron-lon','Cơ tròn lớn','Teres major muscle',
 ['Mặt sau góc dưới xương bả vai','Mép trong rãnh gian củ (mào củ bé) xương cánh tay','Khép, xoay trong và duỗi cánh tay','Thần kinh dưới vai dưới (C5, C6)','Động mạch mũ vai, động mạch ngực lưng'],
 'Scapula','Humerus','Inferior subscapular nerve',['Circumflex scapular artery','Thoracodorsal artery'])
add('nguc-lon','Cơ ngực lớn',['Clavicular head of pectoralis major muscle','Sternocostal head of pectoralis major muscle','(Abdominal part of pectoralis major muscle)'],
 ['Nửa trong xương đòn, xương ức, sụn sườn 1 đến 6, bao cơ thẳng bụng','Mép ngoài rãnh gian củ (mào củ lớn) xương cánh tay','Khép và xoay trong cánh tay. Phần đòn gấp vai','Thần kinh ngực ngoài và ngực trong (C5 đến T1)','Nhánh ngực của động mạch cùng vai ngực'],
 ['Clavicle',...STERNUM,...costal(1,6)],'Humerus',['Lateral pectoral nerve','Medial pectoral nerve'],['Thoraco-acromial artery','Pectoral branches of thoraco-acromial artery'])
add('nguc-be','Cơ ngực bé','Pectoralis minor muscle',
 ['Mặt trước xương sườn 3 đến 5','Mỏm quạ','Kéo xương bả vai ra trước và xuống dưới','Thần kinh ngực trong (C8, T1)','Nhánh ngực của động mạch cùng vai ngực, động mạch ngực ngoài'],
 ribs(3,5),'Scapula','Medial pectoral nerve',['Thoraco-acromial artery','Pectoral branches of thoraco-acromial artery','Lateral thoracic artery'])
add('duoi-don','Cơ dưới đòn','Subclavius muscle',
 ['Chỗ nối xương sườn 1 và sụn sườn 1','Mặt dưới 1/3 giữa xương đòn','Hạ và cố định xương đòn','Thần kinh dưới đòn (C5, C6)','Nhánh đòn của động mạch cùng vai ngực'],
 ['First rib',...costal(1)],'Clavicle','Subclavian nerve','Thoraco-acromial artery')
add('rang-truoc','Cơ răng trước','Serratus anterior muscle',
 ['Mặt ngoài xương sườn 1 đến 8 hoặc 9','Mặt sườn bờ trong xương bả vai','Kéo xương bả vai ra trước, áp sát thành ngực, xoay lên trên khi giơ tay','Thần kinh ngực dài (C5 đến C7)','Động mạch ngực ngoài, động mạch ngực lưng'],
 ribs(1,9),'Scapula','Long thoracic nerve',['Lateral thoracic artery','Thoracodorsal artery'])
add('thang','Cơ thang',['Ascending part of trapezius muscle','Transverse part of trapezius muscle','Descending part of trapezius muscle'],
 ['Ụ chẩm ngoài, 1/3 trong đường gáy trên, dây chằng gáy, mỏm gai C7 đến T12','1/3 ngoài xương đòn, mỏm cùng vai, gai xương bả vai','Phần trên nâng vai, phần giữa kéo xương bả vai vào trong, phần dưới hạ vai. Phần trên và dưới cùng xoay xương bả vai lên trên','Thần kinh phụ (XI). Cảm giác bản thể từ C3, C4','Động mạch ngang cổ'],
 ['Nuchal ligament',...spine('C',7,7),...spine('T',1,12)],['Clavicle','Scapula'],'Accessory nerve (XI)','Transverse cervical artery')
add('lung-rong','Cơ lưng rộng','Latissimus dorsi muscle',
 ['Mỏm gai T7 đến xương cùng, mào chậu, xương sườn 9 đến 12, góc dưới xương bả vai','Đáy rãnh gian củ xương cánh tay','Duỗi, khép và xoay trong cánh tay','Thần kinh ngực lưng (C6 đến C8)','Động mạch ngực lưng'],
 [...spine('T',7,12),...spine('L',1,5),'Sacrum','Hip bone',...ribs(9,12)],'Humerus','Thoracodorsal nerve','Thoracodorsal artery')
add('tram-lon','Cơ trám lớn','Rhomboid major muscle',
 ['Mỏm gai T2 đến T5','Bờ trong xương bả vai, dưới gai vai','Kéo xương bả vai vào trong và lên trên, xoay ổ chảo xuống dưới','Thần kinh lưng vai (C4, C5)','Động mạch lưng vai hoặc nhánh sâu động mạch ngang cổ'],
 spine('T',2,5),'Scapula','Dorsal scapular nerve','(Deep branch of transverse cervical artery)')
add('tram-be','Cơ trám bé','Rhomboid minor muscle',
 ['Phần dưới dây chằng gáy, mỏm gai C7 và T1','Bờ trong xương bả vai, ngang mức gai vai','Kéo xương bả vai vào trong và lên trên','Thần kinh lưng vai (C4, C5)','Động mạch lưng vai hoặc nhánh sâu động mạch ngang cổ'],
 ['Nuchal ligament','Vertebra C7','Vertebra T1'],'Scapula','Dorsal scapular nerve','(Deep branch of transverse cervical artery)')
add('nang-vai','Cơ nâng vai','Levator scapulae',
 ['Mỏm ngang C1 đến C4','Góc trên và phần trên bờ trong xương bả vai','Nâng xương bả vai, nghiêng cổ cùng bên','Thần kinh lưng vai (C5) và nhánh từ C3, C4','Động mạch lưng vai hoặc nhánh sâu động mạch ngang cổ'],
 spine('C',1,4),'Scapula','Dorsal scapular nerve','(Deep branch of transverse cervical artery)')

// ---- Forearm
add('canh-tay-quay','Cơ cánh tay quay','Brachioradialis muscle',
 ['2/3 trên mào trên lồi cầu ngoài xương cánh tay','Mặt ngoài đầu dưới xương quay, nền mỏm trâm quay','Gấp khuỷu, mạnh nhất khi cẳng tay nửa sấp','Thần kinh quay (C5, C6)','Động mạch quặt ngược quay, nhánh của động mạch quay'],
 'Humerus','Radius','Radial nerve','Radial artery')
add('sap-tron','Cơ sấp tròn',['Superficial head of pronator teres','Deep head of pronator teres'],
 ['Đầu nông: mỏm trên lồi cầu trong. Đầu sâu: mỏm vẹt xương trụ','Giữa mặt ngoài xương quay','Sấp cẳng tay, phụ gấp khuỷu','Thần kinh giữa (C6, C7)','Động mạch trụ, động mạch quặt ngược trụ'],
 ['Humerus','Ulna'],'Radius','Median nerve',['Ulnar artery','(Ulnar recurrent artery)'])
add('gap-co-tay-quay','Cơ gấp cổ tay quay','Flexor carpi radialis',
 ['Mỏm trên lồi cầu trong xương cánh tay','Nền xương đốt bàn tay II và III','Gấp cổ tay, nghiêng cổ tay về phía quay','Thần kinh giữa (C6, C7)','Động mạch trụ và động mạch quay'],
 'Humerus',meta('hand',2,3),'Median nerve',['Ulnar artery','Radial artery'])
add('gan-tay-dai','Cơ gan tay dài','Palmaris longus muscle',
 ['Mỏm trên lồi cầu trong xương cánh tay','Mạc giữ gân gấp và cân gan tay','Gấp cổ tay, căng cân gan tay. Một số người không có cơ này','Thần kinh giữa (C7, C8)','Động mạch trụ'],
 'Humerus','Flexor retinaculum of wrist','Median nerve','Ulnar artery')
add('gap-co-tay-tru','Cơ gấp cổ tay trụ',['Humeral head of flexor carpi ulnaris','Ulnar head of flexor carpi ulnaris'],
 ['Mỏm trên lồi cầu trong, mỏm khuỷu và bờ sau xương trụ','Xương đậu, móc xương móc, nền xương đốt bàn tay V','Gấp cổ tay, nghiêng cổ tay về phía trụ','Thần kinh trụ (C7 đến T1)','Động mạch trụ'],
 ['Humerus','Ulna'],['Pisiform bone','Hamate bone',...meta('hand',5)],'Ulnar nerve','Ulnar artery')
add('gap-ngon-nong','Cơ gấp các ngón nông',['Humero-ulnar head of flexor digitorum superficialis','Radial head of flexor digitorum superficialis'],
 ['Mỏm trên lồi cầu trong, mỏm vẹt, bờ trước xương quay','Hai bên đốt giữa ngón II đến V','Gấp khớp gian đốt gần, gấp khớp bàn đốt và cổ tay','Thần kinh giữa (C7 đến T1)','Động mạch trụ, động mạch quay'],
 ['Humerus','Ulna','Radius'],toe('Middle','hand',2,3,4,5),'Median nerve',['Ulnar artery','Radial artery'])
add('gap-ngon-sau','Cơ gấp các ngón sâu','Flexor digitorum profundus',
 ['Mặt trước và trong xương trụ, màng gian cốt','Nền đốt xa ngón II đến V','Gấp khớp gian đốt xa, phụ gấp các khớp phía trên','Ngón II, III: thần kinh gian cốt trước (nhánh thần kinh giữa). Ngón IV, V: thần kinh trụ (C8, T1)','Động mạch gian cốt trước, động mạch trụ'],
 ['Ulna','Interosseous membrane of forearm'],toe('Distal','hand',2,3,4,5),[...AIN,'Ulnar nerve'],['Ulnar artery','Common interosseous artery'])
add('gap-cai-dai','Cơ gấp ngón cái dài','Flexor pollicis longus',
 ['Mặt trước xương quay, màng gian cốt','Nền đốt xa ngón cái','Gấp khớp gian đốt ngón cái','Thần kinh gian cốt trước, nhánh thần kinh giữa (C8, T1)','Động mạch gian cốt trước'],
 ['Radius','Interosseous membrane of forearm'],toe('Distal','hand',1),AIN,'Common interosseous artery')
add('sap-vuong','Cơ sấp vuông','Pronator quadratus',
 ['1/4 dưới mặt trước xương trụ','1/4 dưới mặt trước xương quay','Sấp cẳng tay, giữ xương quay và xương trụ sát nhau','Thần kinh gian cốt trước, nhánh thần kinh giữa (C8, T1)','Động mạch gian cốt trước'],
 'Ulna','Radius',AIN,'Common interosseous artery')
add('duoi-co-tay-quay-dai','Cơ duỗi cổ tay quay dài','Extensor carpi radialis longus',
 ['1/3 dưới mào trên lồi cầu ngoài xương cánh tay','Mặt mu nền xương đốt bàn tay II','Duỗi cổ tay, nghiêng cổ tay về phía quay','Thần kinh quay (C6, C7)','Động mạch quay, động mạch quặt ngược quay'],
 'Humerus',meta('hand',2),'Radial nerve','Radial artery')
add('duoi-co-tay-quay-ngan','Cơ duỗi cổ tay quay ngắn','Extensor carpi radialis brevis',
 ['Mỏm trên lồi cầu ngoài xương cánh tay (gân duỗi chung)','Mặt mu nền xương đốt bàn tay III','Duỗi cổ tay, nghiêng cổ tay về phía quay','Nhánh sâu thần kinh quay (C7, C8)','Động mạch quay, động mạch quặt ngược quay'],
 'Humerus',meta('hand',3),['Radial nerve','Deep branch of radial nerve'],'Radial artery')
add('duoi-ngon','Cơ duỗi các ngón','Extensor digitorum',
 ['Mỏm trên lồi cầu ngoài xương cánh tay (gân duỗi chung)','Mũ gân duỗi ngón II đến V, tới đốt giữa và đốt xa','Duỗi khớp bàn đốt và các ngón tay, phụ duỗi cổ tay','Thần kinh gian cốt sau, từ thần kinh quay (C7, C8)','Động mạch gian cốt sau, động mạch gian cốt quặt ngược'],
 'Humerus',[...toe('Middle','hand',2,3,4,5),...toe('Distal','hand',2,3,4,5)],PIN,['Posterior interosseous artery','Recurrent interosseous artery'])
add('duoi-ut','Cơ duỗi ngón út','Extensor digiti minimi',
 ['Mỏm trên lồi cầu ngoài xương cánh tay (gân duỗi chung)','Mũ gân duỗi ngón út','Duỗi ngón út','Thần kinh gian cốt sau, từ thần kinh quay (C7, C8)','Động mạch gian cốt sau, động mạch gian cốt quặt ngược'],
 'Humerus',[...toe('Middle','hand',5),...toe('Distal','hand',5)],PIN,['Posterior interosseous artery','Recurrent interosseous artery'])
add('duoi-co-tay-tru','Cơ duỗi cổ tay trụ',['Humeral head of extensor carpi ulnaris','Ulnar head of extensor carpi ulnaris'],
 ['Mỏm trên lồi cầu ngoài xương cánh tay, bờ sau xương trụ','Nền xương đốt bàn tay V','Duỗi cổ tay, nghiêng cổ tay về phía trụ','Thần kinh gian cốt sau, từ thần kinh quay (C7, C8)','Động mạch trụ, động mạch gian cốt sau'],
 ['Humerus','Ulna'],meta('hand',5),PIN,['Ulnar artery','Posterior interosseous artery'])
add('ngua','Cơ ngửa','Supinator',
 ['Mỏm trên lồi cầu ngoài, mào cơ ngửa xương trụ, dây chằng bên quay và dây chằng vòng quay','Mặt ngoài 1/3 trên xương quay','Ngửa cẳng tay ở mọi tư thế khuỷu','Nhánh sâu thần kinh quay (C6, C7)','Động mạch gian cốt quặt ngược'],
 ['Humerus','Ulna','Radial collateral ligament','Annular ligament of radius'],'Radius',['Radial nerve','Deep branch of radial nerve'],'Recurrent interosseous artery')
add('dang-cai-dai','Cơ dạng ngón cái dài','Abductor pollicis longus',
 ['Mặt sau xương trụ, xương quay và màng gian cốt','Nền xương đốt bàn tay I','Dạng và duỗi ngón cái tại khớp cổ tay đốt bàn','Thần kinh gian cốt sau, từ thần kinh quay (C7, C8)','Động mạch gian cốt sau'],
 ['Ulna','Radius','Interosseous membrane of forearm'],meta('hand',1),PIN,'Posterior interosseous artery')
add('duoi-cai-ngan','Cơ duỗi ngón cái ngắn','Extensor pollicis brevis',
 ['Mặt sau xương quay và màng gian cốt','Nền đốt gần ngón cái','Duỗi khớp bàn đốt ngón cái','Thần kinh gian cốt sau, từ thần kinh quay (C7, C8)','Động mạch gian cốt sau'],
 ['Radius','Interosseous membrane of forearm'],toe('Proximal','hand',1),PIN,'Posterior interosseous artery')
add('duoi-cai-dai','Cơ duỗi ngón cái dài','Extensor pollicis longus',
 ['1/3 giữa mặt sau xương trụ và màng gian cốt','Nền đốt xa ngón cái','Duỗi khớp gian đốt ngón cái','Thần kinh gian cốt sau, từ thần kinh quay (C7, C8)','Động mạch gian cốt sau'],
 ['Ulna','Interosseous membrane of forearm'],toe('Distal','hand',1),PIN,'Posterior interosseous artery')
add('duoi-tro','Cơ duỗi ngón trỏ','Extensor indicis',
 ['Phần dưới mặt sau xương trụ và màng gian cốt','Mũ gân duỗi ngón trỏ','Duỗi riêng ngón trỏ','Thần kinh gian cốt sau, từ thần kinh quay (C7, C8)','Động mạch gian cốt sau'],
 ['Ulna','Interosseous membrane of forearm'],[...toe('Middle','hand',2),...toe('Distal','hand',2)],PIN,'Posterior interosseous artery')

// ---- Hand
add('gian-cot-gan-tay','Các cơ gian cốt gan tay','Palmar interossei muscles',
 ['Thân xương đốt bàn tay II, IV, V (một số tài liệu tính cả ngón cái)','Nền đốt gần và mũ gân duỗi cùng ngón','Khép các ngón về phía ngón giữa, gấp khớp bàn đốt, duỗi khớp gian đốt','Nhánh sâu thần kinh trụ (C8, T1)','Các động mạch gan đốt bàn tay'],
 meta('hand',2,4,5),toe('Proximal','hand',2,4,5),ulnarDeep,'Palmar metacarpal arteries')
add('gian-cot-mu-tay','Các cơ gian cốt mu tay','Dorsal interossei muscles of hand',
 ['Hai xương đốt bàn tay kề nhau','Nền đốt gần và mũ gân duỗi ngón II đến IV','Dạng các ngón khỏi ngón giữa, gấp khớp bàn đốt, duỗi khớp gian đốt','Nhánh sâu thần kinh trụ (C8, T1)','Các động mạch mu và gan đốt bàn tay'],
 meta('hand',1,2,3,4,5),toe('Proximal','hand',2,3,4),ulnarDeep,['Dorsal metacarpal arteries','Palmar metacarpal arteries'])
add('giun-tay','Các cơ giun bàn tay','Lumbrical muscles of hand',
 ['Gân cơ gấp các ngón sâu','Bờ quay mũ gân duỗi ngón II đến V','Gấp khớp bàn đốt và duỗi khớp gian đốt','Cơ giun 1, 2: thần kinh giữa. Cơ giun 3, 4: nhánh sâu thần kinh trụ (C8, T1)','Cung động mạch gan tay nông'],
 'Flexor digitorum profundus',toe('Proximal','hand',2,3,4,5),['Median nerve',...ulnarDeep],'Common palmar digital arteries')
add('doi-cai','Cơ đối chiếu ngón cái','Opponens pollicis muscle',
 ['Mạc giữ gân gấp, củ xương thang','Bờ ngoài xương đốt bàn tay I','Đối chiếu ngón cái với các ngón khác','Nhánh quặt ngược thần kinh giữa (C8, T1)','Nhánh gan tay nông của động mạch quay'],
 ['Trapezium bone','Flexor retinaculum of wrist'],meta('hand',1),'Median nerve','Radial artery')
add('dang-cai-ngan','Cơ dạng ngón cái ngắn','Abductor pollicis brevis',
 ['Mạc giữ gân gấp, xương thuyền, xương thang','Bờ ngoài nền đốt gần ngón cái','Dạng ngón cái, đưa ngón cái ra trước gan tay','Nhánh quặt ngược thần kinh giữa (C8, T1)','Nhánh gan tay nông của động mạch quay'],
 ['Scaphoid bone','Trapezium bone','Flexor retinaculum of wrist'],toe('Proximal','hand',1),'Median nerve','Radial artery')
add('khep-cai','Cơ khép ngón cái',['Transverse head of adductor pollicis','Oblique head of adductor pollicis'],
 ['Đầu chéo: xương cả, nền xương đốt bàn tay II, III. Đầu ngang: thân xương đốt bàn tay III','Bờ trong nền đốt gần ngón cái','Khép ngón cái về phía gan tay','Nhánh sâu thần kinh trụ (C8, T1)','Cung động mạch gan tay sâu'],
 ['Capitate bone',...meta('hand',2,3)],toe('Proximal','hand',1),ulnarDeep,'Palmar metacarpal arteries')
add('gap-cai-ngan','Cơ gấp ngón cái ngắn',['Superficial head of flexor pollicis brevis','Deep head of flexor pollicis brevis'],
 ['Mạc giữ gân gấp, xương thang (đầu nông), xương thê và xương cả (đầu sâu)','Nền đốt gần ngón cái','Gấp khớp bàn đốt ngón cái','Đầu nông: nhánh quặt ngược thần kinh giữa. Đầu sâu: nhánh sâu thần kinh trụ (C8, T1)','Nhánh gan tay nông của động mạch quay'],
 ['Trapezium bone','Trapezoid bone','Capitate bone','Flexor retinaculum of wrist'],toe('Proximal','hand',1),['Median nerve',...ulnarDeep],'Radial artery')
add('dang-ut','Cơ dạng ngón út','Abductor digiti minimi of hand',
 ['Xương đậu','Bờ trụ nền đốt gần ngón út','Dạng ngón út','Nhánh sâu thần kinh trụ (C8, T1)','Động mạch trụ'],
 'Pisiform bone',toe('Proximal','hand',5),ulnarDeep,'Ulnar artery')
add('gap-ut-ngan','Cơ gấp ngón út ngắn','Flexor digiti minimi of hand',
 ['Móc xương móc, mạc giữ gân gấp','Nền đốt gần ngón út','Gấp khớp bàn đốt ngón út','Nhánh sâu thần kinh trụ (C8, T1)','Động mạch trụ'],
 ['Hamate bone','Flexor retinaculum of wrist'],toe('Proximal','hand',5),ulnarDeep,'Ulnar artery')
add('doi-ut','Cơ đối chiếu ngón út','Opponens digiti minimi muscle of hand',
 ['Móc xương móc, mạc giữ gân gấp','Bờ trong xương đốt bàn tay V','Đưa ngón út về phía ngón cái','Nhánh sâu thần kinh trụ (C8, T1)','Động mạch trụ'],
 ['Hamate bone','Flexor retinaculum of wrist'],meta('hand',5),ulnarDeep,'Ulnar artery')

// ---- Hip
add('chau','Cơ chậu','Iliacus muscle',
 ['Hố chậu, cánh xương cùng','Mấu chuyển bé xương đùi, chung gân với cơ thắt lưng lớn','Gấp hông, cơ gấp hông mạnh nhất cùng cơ thắt lưng lớn','Thần kinh đùi (L2, L3)','Động mạch chậu thắt lưng'],
 ['Hip bone','Sacrum'],'Femur','Femoral nerve',['Iliolumbar artery','Iliacus branch of iliolumbar artery'])
add('that-lung-lon','Cơ thắt lưng lớn','Psoas major',
 ['Thân đốt sống T12 đến L5, các đĩa đệm ở giữa và mỏm ngang L1 đến L5','Mấu chuyển bé xương đùi','Gấp hông, gập thân khi chân cố định','Nhánh trước các thần kinh thắt lưng (L1 đến L3)','Các động mạch thắt lưng, động mạch chậu thắt lưng'],
 ['Vertebra T12',...spine('L',1,5)],'Femur',[],['Lumbar arteries','Iliolumbar artery'])
add('mong-lon','Cơ mông lớn','Gluteus maximus muscle',
 ['Mặt ngoài xương chậu sau đường mông sau, xương cùng, xương cụt, dây chằng cùng ụ ngồi','Dải chậu chày và lồi củ cơ mông xương đùi','Duỗi hông mạnh (đứng dậy, lên cầu thang), xoay ngoài đùi','Thần kinh mông dưới (L5 đến S2)','Động mạch mông dưới và mông trên'],
 ['Hip bone','Sacrum','Coccyx','Sacrotuberous ligament'],['Femur','Iliotibial tract'],[],['Inferior gluteal artery','Superior gluteal artery'])
add('mong-nho','Cơ mông nhỡ','Gluteus medius muscle',
 ['Mặt ngoài xương chậu, giữa đường mông trước và sau','Mặt ngoài mấu chuyển lớn xương đùi','Dạng và xoay trong đùi, giữ chậu thăng bằng khi đứng một chân','Thần kinh mông trên (L4 đến S1)','Động mạch mông trên'],
 'Hip bone','Femur','Superior gluteal nerve','Superior gluteal artery')
add('mong-be','Cơ mông bé','Gluteus minimus muscle',
 ['Mặt ngoài xương chậu, giữa đường mông trước và dưới','Mặt trước mấu chuyển lớn xương đùi','Dạng và xoay trong đùi, giữ chậu thăng bằng khi đứng một chân','Thần kinh mông trên (L4 đến S1)','Động mạch mông trên'],
 'Hip bone','Femur','Superior gluteal nerve','Superior gluteal artery')
add('cang-mac-dui','Cơ căng mạc đùi','Tensor fasciae latae',
 ['Gai chậu trước trên, phần trước mào chậu','Dải chậu chày, tới củ Gerdy xương chày','Gấp, dạng và xoay trong đùi, giữ vững gối khi duỗi','Thần kinh mông trên (L4 đến S1)','Động mạch mông trên, động mạch mũ đùi ngoài'],
 'Hip bone',['Iliotibial tract','Tibia'],'Superior gluteal nerve',['Superior gluteal artery','Lateral circumflex femoral artery'])
add('hinh-le','Cơ hình lê','Piriformis muscle',
 ['Mặt trước xương cùng (S2 đến S4)','Bờ trên mấu chuyển lớn xương đùi','Xoay ngoài đùi khi duỗi hông, dạng đùi khi gấp hông','Thần kinh cơ hình lê (S1, S2)','Động mạch mông trên và mông dưới'],
 'Sacrum','Femur','Nerve to piriformis muscle',['Superior gluteal artery','Inferior gluteal artery'])
add('sinh-doi-tren','Cơ sinh đôi trên','Superior gemellus muscle',
 ['Gai ngồi','Mặt trong mấu chuyển lớn, cùng gân cơ bịt trong','Xoay ngoài đùi','Thần kinh cơ bịt trong (L5, S1)','Động mạch mông dưới'],
 'Hip bone','Femur',[],'Inferior gluteal artery')
add('sinh-doi-duoi','Cơ sinh đôi dưới','Inferior gemellus muscle',
 ['Ụ ngồi','Mặt trong mấu chuyển lớn, cùng gân cơ bịt trong','Xoay ngoài đùi','Thần kinh cơ vuông đùi (L5, S1)','Động mạch mông dưới'],
 'Hip bone','Femur','Nerve to quadratus femoris muscle','Inferior gluteal artery')
add('bit-trong','Cơ bịt trong','Obturator internus',
 ['Mặt trong màng bịt và bờ lỗ bịt','Mặt trong mấu chuyển lớn xương đùi','Xoay ngoài đùi, giữ chỏm đùi trong ổ cối','Thần kinh cơ bịt trong (L5, S1)','Động mạch bịt, động mạch thẹn trong'],
 ['Hip bone','Obturator membrane'],'Femur',[],['Obturator artery','Internal pudendal artery'])
add('bit-ngoai','Cơ bịt ngoài','Obturator externus',
 ['Mặt ngoài màng bịt và bờ lỗ bịt','Hố mấu chuyển xương đùi','Xoay ngoài đùi, giữ chỏm đùi trong ổ cối','Thần kinh bịt (L3, L4)','Động mạch bịt'],
 ['Hip bone','Obturator membrane'],'Femur','Obturator nerve','Obturator artery')
add('vuong-dui','Cơ vuông đùi','Quadratus femoris muscle',
 ['Bờ ngoài ụ ngồi','Mào gian mấu xương đùi','Xoay ngoài đùi','Thần kinh cơ vuông đùi (L5, S1)','Động mạch mông dưới, động mạch mũ đùi trong'],
 'Hip bone','Femur','Nerve to quadratus femoris muscle',['Inferior gluteal artery','Medial circumflex femoral artery'])

// ---- Thigh
const quad='qua xương bánh chè và dây chằng bánh chè tới lồi củ chày'
add('thang-dui','Cơ thẳng đùi','Rectus femoris muscle',
 ['Gai chậu trước dưới và bờ trên ổ cối','Nền xương bánh chè, '+quad,'Duỗi gối, phụ gấp hông','Thần kinh đùi (L2 đến L4)','Động mạch mũ đùi ngoài'],
 'Hip bone',['Patella','Tibia'],'Femoral nerve',['Lateral circumflex femoral artery','Descending branch of lateral circumflex femoral artery'])
add('rong-trong','Cơ rộng trong','Vastus medialis muscle',
 ['Đường gian mấu, mép trong đường ráp','Bờ trong xương bánh chè, '+quad,'Duỗi gối, giữ xương bánh chè không trượt ra ngoài','Thần kinh đùi (L2 đến L4)','Động mạch đùi, động mạch đùi sâu'],
 'Femur',['Patella','Tibia'],'Femoral nerve',['Femoral artery','Deep femoral artery'])
add('rong-ngoai','Cơ rộng ngoài','Vastus lateralis muscle',
 ['Mấu chuyển lớn, mép ngoài đường ráp','Bờ ngoài xương bánh chè, '+quad,'Duỗi gối','Thần kinh đùi (L2 đến L4)','Động mạch mũ đùi ngoài, các động mạch xiên'],
 'Femur',['Patella','Tibia'],'Femoral nerve',['Lateral circumflex femoral artery','Descending branch of lateral circumflex femoral artery','Perforating femoral arteries'])
add('rong-giua','Cơ rộng giữa','Vastus intermedius muscle',
 ['Mặt trước và ngoài thân xương đùi','Nền xương bánh chè, '+quad,'Duỗi gối','Thần kinh đùi (L2 đến L4)','Động mạch mũ đùi ngoài, động mạch đùi sâu'],
 'Femur',['Patella','Tibia'],'Femoral nerve',['Lateral circumflex femoral artery','Deep femoral artery'])
add('may','Cơ may','Sartorius muscle',
 ['Gai chậu trước trên','Phần trên mặt trong xương chày (chân ngỗng)','Gấp, dạng và xoay ngoài đùi, gấp gối (tư thế bắt chéo chân)','Thần kinh đùi (L2, L3)','Các nhánh của động mạch đùi'],
 'Hip bone','Tibia','Femoral nerve','Femoral artery')
add('luoc','Cơ lược','Pectineus muscle',
 ['Lược xương mu','Đường lược xương đùi, dưới mấu chuyển bé','Khép và gấp đùi','Thần kinh đùi (L2, L3), đôi khi thêm thần kinh bịt','Động mạch mũ đùi trong, động mạch bịt'],
 'Hip bone','Femur','Femoral nerve',['Medial circumflex femoral artery','Obturator artery'])
add('thon','Cơ thon','Gracilis muscle',
 ['Thân và ngành dưới xương mu','Phần trên mặt trong xương chày (chân ngỗng)','Khép đùi, gấp gối, xoay trong cẳng chân','Nhánh trước thần kinh bịt (L2, L3)','Động mạch đùi sâu, động mạch bịt'],
 'Hip bone','Tibia',obturator,['Deep femoral artery','Obturator artery'])
add('khep-dai','Cơ khép dài','Adductor longus',
 ['Thân xương mu, dưới mào mu','1/3 giữa đường ráp xương đùi','Khép đùi, phụ gấp hông','Nhánh trước thần kinh bịt (L2 đến L4)','Động mạch đùi sâu, động mạch bịt'],
 'Hip bone','Femur',obturator,['Deep femoral artery','Obturator artery'])
add('khep-ngan','Cơ khép ngắn','Adductor brevis',
 ['Thân và ngành dưới xương mu','Đường lược và phần trên đường ráp xương đùi','Khép đùi, phụ gấp hông','Thần kinh bịt (L2 đến L4)','Động mạch đùi sâu, động mạch bịt'],
 'Hip bone','Femur',obturator,['Deep femoral artery','Obturator artery'])
add('khep-lon','Cơ khép lớn',['Adductor magnus','(Adductor minimus)'],
 ['Ngành dưới xương mu, ngành xương ngồi, ụ ngồi','Đường ráp và củ cơ khép xương đùi','Khép đùi. Phần ụ ngồi duỗi hông','Nhánh sau thần kinh bịt (L2 đến L4), phần ụ ngồi do phần chày của thần kinh ngồi (L4)','Động mạch đùi sâu, các động mạch xiên, động mạch bịt'],
 'Hip bone','Femur',['Obturator nerve','Posterior branch of obturator nerve','Sciatic nerve'],['Deep femoral artery','Perforating femoral arteries','Obturator artery'])
add('ban-gan','Cơ bán gân','Semitendinosus muscle',
 ['Ụ ngồi','Phần trên mặt trong xương chày (chân ngỗng)','Gấp gối, duỗi hông, xoay trong cẳng chân khi gối gấp','Phần chày của thần kinh ngồi (L5 đến S2)','Các động mạch xiên của động mạch đùi sâu'],
 'Hip bone','Tibia','Sciatic nerve',['Deep femoral artery','Perforating femoral arteries'])
add('ban-mang','Cơ bán màng','Semimembranosus muscle',
 ['Ụ ngồi','Mặt sau lồi cầu trong xương chày','Gấp gối, duỗi hông, xoay trong cẳng chân khi gối gấp','Phần chày của thần kinh ngồi (L5 đến S2)','Các động mạch xiên của động mạch đùi sâu'],
 'Hip bone','Tibia','Sciatic nerve',['Deep femoral artery','Perforating femoral arteries'])
add('nhi-dau-dui','Cơ nhị đầu đùi',['Long head of biceps femoris','Short head of biceps femoris'],
 ['Đầu dài: ụ ngồi. Đầu ngắn: mép ngoài đường ráp xương đùi','Chỏm xương mác','Gấp gối, xoay ngoài cẳng chân khi gối gấp. Đầu dài duỗi hông','Đầu dài: phần chày của thần kinh ngồi. Đầu ngắn: phần mác chung (L5 đến S2)','Các động mạch xiên của động mạch đùi sâu'],
 ['Hip bone','Femur'],'Fibula','Sciatic nerve',['Deep femoral artery','Perforating femoral arteries'])
add('dai-chau-chay','Dải chậu chày','Iliotibial tract',
 ['Mào chậu, nhận sợi từ cơ mông lớn và cơ căng mạc đùi','Củ Gerdy, lồi cầu ngoài xương chày','Dải mạc dày, không phải cơ. Giữ vững mặt ngoài hông và gối khi đứng','',''],
 ['Hip bone','Gluteus maximus muscle','Tensor fasciae latae'],'Tibia',[],[])

// ---- Leg
add('bung-chan','Cơ bụng chân',['Medial head of gastrocnemius','Lateral head of gastrocnemius'],
 ['Mặt sau lồi cầu trong và lồi cầu ngoài xương đùi','Mặt sau xương gót, qua gân gót','Gập mặt lòng bàn chân, phụ gấp gối','Thần kinh chày (S1, S2)','Các động mạch cơ bụng chân từ động mạch khoeo'],
 'Femur',['Calcaneal tendon','Calcaneus'],'Tibial nerve','Popliteal artery')
add('dep','Cơ dép','Soleus muscle',
 ['Chỏm và mặt sau xương mác, đường cơ dép xương chày','Mặt sau xương gót, qua gân gót','Gập mặt lòng bàn chân, giữ thăng bằng khi đứng','Thần kinh chày (S1, S2)','Động mạch chày sau, động mạch mác, động mạch khoeo'],
 ['Fibula','Tibia'],['Calcaneal tendon','Calcaneus'],'Tibial nerve',['Posterior tibial artery','Fibular artery','Popliteal artery'])
add('gan-got','Gân gót (Achilles)','Calcaneal tendon',
 ['Cơ bụng chân và cơ dép','Mặt sau xương gót','Truyền lực gập mặt lòng bàn chân khi đi, chạy, nhón gót','','Động mạch chày sau, động mạch mác'],
 ['Medial head of gastrocnemius','Lateral head of gastrocnemius','Soleus muscle'],'Calcaneus',[],['Posterior tibial artery','Fibular artery'])
add('gan-chan','Cơ gan chân','Plantaris muscle',
 ['Phía trên lồi cầu ngoài xương đùi','Mặt sau xương gót, phía trong gân gót','Phụ yếu cho cơ bụng chân','Thần kinh chày (S1, S2)','Động mạch khoeo'],
 'Femur','Calcaneus','Tibial nerve','Popliteal artery')
add('khoeo','Cơ khoeo','Popliteus muscle',
 ['Mặt ngoài lồi cầu ngoài xương đùi','Mặt sau xương chày, trên đường cơ dép','Mở khóa gối đang duỗi thẳng, xoay trong cẳng chân','Thần kinh chày (L4 đến S1)','Động mạch khoeo và các động mạch gối dưới'],
 'Femur','Tibia','Tibial nerve',['Popliteal artery','Inferior medial genicular artery','Inferior lateral genicular artery'])
add('chay-truoc','Cơ chày trước','Tibialis anterior muscle',
 ['Lồi cầu ngoài và nửa trên mặt ngoài xương chày, màng gian cốt','Xương chêm trong, nền xương đốt bàn chân I','Gập mặt mu bàn chân, nghiêng trong bàn chân','Thần kinh mác sâu (L4, L5)','Động mạch chày trước'],
 ['Tibia','Interosseous membrane of leg'],['Medial cuneiform bone',...meta('foot',1)],deepFibular,'Anterior tibial artery')
add('chay-sau','Cơ chày sau','Tibialis posterior muscle',
 ['Mặt sau xương chày, xương mác và màng gian cốt','Lồi củ xương ghe, các xương chêm, nền xương đốt bàn chân II đến IV','Nghiêng trong và gập mặt lòng bàn chân, nâng vòm dọc trong','Thần kinh chày (L4, L5)','Động mạch chày sau, động mạch mác'],
 ['Tibia','Fibula','Interosseous membrane of leg'],['Navicular bone','Medial cuneiform bone','Intermediate cuneiform bone','Lateral cuneiform bone',...meta('foot',2,3,4)],'Tibial nerve',['Posterior tibial artery','Fibular artery'])
add('duoi-ngon-chan-dai','Cơ duỗi các ngón chân dài',['Extensor digitorum longus','Tendon of extensor digitorum longus'],
 ['Lồi cầu ngoài xương chày, mặt trước xương mác, màng gian cốt','Đốt giữa và đốt xa ngón chân II đến V','Duỗi ngón chân II đến V, gập mặt mu bàn chân','Thần kinh mác sâu (L5, S1)','Động mạch chày trước'],
 ['Tibia','Fibula','Interosseous membrane of leg'],[...toe('Middle','foot',2,3,4,5),...toe('Distal','foot',2,3,4,5)],deepFibular,'Anterior tibial artery')
add('duoi-cai-chan-dai','Cơ duỗi ngón chân cái dài','Extensor hallucis longus',
 ['Giữa mặt trước xương mác, màng gian cốt','Nền đốt xa ngón chân cái','Duỗi ngón chân cái, gập mặt mu bàn chân','Thần kinh mác sâu (L5, S1)','Động mạch chày trước'],
 ['Fibula','Interosseous membrane of leg'],toe('Distal','foot',1),deepFibular,'Anterior tibial artery')
add('mac-ba','Cơ mác ba','Fibularis tertius muscle',
 ['Phần dưới mặt trước xương mác','Mặt mu xương đốt bàn chân V','Gập mặt mu và nghiêng ngoài bàn chân','Thần kinh mác sâu (L5, S1)','Động mạch chày trước'],
 'Fibula',meta('foot',5),deepFibular,'Anterior tibial artery')
add('mac-dai','Cơ mác dài','Fibularis longus muscle',
 ['Chỏm và 2/3 trên mặt ngoài xương mác','Xương chêm trong, nền xương đốt bàn chân I (vòng dưới gan chân)','Nghiêng ngoài và gập mặt lòng bàn chân, giữ vòm ngang','Thần kinh mác nông (L5 đến S2)','Động mạch mác, động mạch chày trước'],
 'Fibula',['Medial cuneiform bone',...meta('foot',1)],['Common fibular nerve','Superficial fibular nerve'],['Fibular artery','Anterior tibial artery'])
add('mac-ngan','Cơ mác ngắn','Fibularis brevis muscle',
 ['2/3 dưới mặt ngoài xương mác','Lồi củ nền xương đốt bàn chân V','Nghiêng ngoài và gập mặt lòng bàn chân','Thần kinh mác nông (L5 đến S2)','Động mạch mác'],
 'Fibula',meta('foot',5),['Common fibular nerve','Superficial fibular nerve'],'Fibular artery')
add('gap-ngon-chan-dai','Cơ gấp các ngón chân dài','Flexor digitorum longus',
 ['Mặt sau xương chày, dưới đường cơ dép','Nền đốt xa ngón chân II đến V','Gấp ngón chân II đến V, gập mặt lòng bàn chân','Thần kinh chày (S2, S3)','Động mạch chày sau'],
 'Tibia',toe('Distal','foot',2,3,4,5),'Tibial nerve','Posterior tibial artery')
add('gap-cai-chan-dai','Cơ gấp ngón chân cái dài','Flexor hallucis longus',
 ['2/3 dưới mặt sau xương mác','Nền đốt xa ngón chân cái','Gấp ngón chân cái, đẩy người tới trước khi bước, gập mặt lòng bàn chân','Thần kinh chày (S2, S3)','Động mạch mác, động mạch chày sau'],
 'Fibula',toe('Distal','foot',1),'Tibial nerve',['Fibular artery','Posterior tibial artery'])

// ---- Foot
add('gian-cot-gan-chan','Các cơ gian cốt gan chân','Plantar interossei muscles',
 ['Bờ trong xương đốt bàn chân III đến V','Bờ trong nền đốt gần ngón chân III đến V','Khép ngón III đến V về phía ngón II, gấp khớp bàn đốt','Thần kinh gan chân ngoài (S2, S3)','Các động mạch gan đốt bàn chân'],
 meta('foot',3,4,5),toe('Proximal','foot',3,4,5),lateralPlantar,'Plantar metatarsal arteries')
add('gian-cot-mu-chan','Các cơ gian cốt mu chân','Dorsal interossei muscles of foot',
 ['Hai xương đốt bàn chân kề nhau','Nền đốt gần ngón chân II đến IV','Dạng ngón chân II đến IV, gấp khớp bàn đốt','Thần kinh gan chân ngoài (S2, S3)','Các động mạch mu đốt bàn chân'],
 meta('foot',1,2,3,4,5),toe('Proximal','foot',2,3,4),lateralPlantar,'Dorsal metatarsal arteries')
add('giun-chan','Các cơ giun bàn chân','Lumbrical muscles of foot',
 ['Gân cơ gấp các ngón chân dài','Bờ trong đốt gần và mũ gân duỗi ngón chân II đến V','Gấp khớp bàn đốt, duỗi khớp gian đốt','Cơ giun 1: thần kinh gan chân trong. Ba cơ còn lại: thần kinh gan chân ngoài (S2, S3)','Động mạch gan chân trong và ngoài'],
 'Flexor digitorum longus',toe('Proximal','foot',2,3,4,5),[...medialPlantar,'Lateral plantar nerve'],['Medial plantar artery','Lateral plantar artery'])
add('dang-cai-chan','Cơ dạng ngón chân cái','Abductor hallucis',
 ['Mỏm trong lồi củ gót','Bờ trong nền đốt gần ngón chân cái','Dạng và gấp ngón chân cái, nâng vòm dọc trong','Thần kinh gan chân trong (S2, S3)','Động mạch gan chân trong'],
 'Calcaneus',toe('Proximal','foot',1),medialPlantar,'Medial plantar artery')
add('duoi-cai-chan-ngan','Cơ duỗi ngón chân cái ngắn','Extensor hallucis brevis',
 ['Mặt trên ngoài xương gót','Mặt mu nền đốt gần ngón chân cái','Duỗi khớp bàn đốt ngón chân cái','Thần kinh mác sâu (L5, S1)','Động mạch mu chân'],
 'Calcaneus',toe('Proximal','foot',1),deepFibular,'Dorsalis pedis artery')
add('gap-cai-chan-ngan','Cơ gấp ngón chân cái ngắn',['Medial head of flexor hallucis brevis','Lateral head of flexor hallucis brevis'],
 ['Xương hộp, xương chêm ngoài','Hai bên nền đốt gần ngón chân cái, qua hai xương vừng','Gấp khớp bàn đốt ngón chân cái','Thần kinh gan chân trong (S2, S3)','Động mạch gan chân trong'],
 ['Cuboid bone','Lateral cuneiform bone'],toe('Proximal','foot',1),medialPlantar,'Medial plantar artery')
add('gap-ngon-chan-ngan','Cơ gấp các ngón chân ngắn','Flexor digitorum brevis',
 ['Mỏm trong lồi củ gót, cân gan chân','Đốt giữa ngón chân II đến V','Gấp khớp gian đốt gần ngón chân II đến V','Thần kinh gan chân trong (S2, S3)','Động mạch gan chân trong và ngoài'],
 'Calcaneus',toe('Middle','foot',2,3,4,5),medialPlantar,['Medial plantar artery','Lateral plantar artery'])
add('duoi-ngon-chan-ngan','Cơ duỗi các ngón chân ngắn','Extensor digitorum brevis',
 ['Mặt trên ngoài xương gót','Gân duỗi dài của ngón chân II đến IV','Phụ duỗi ngón chân II đến IV','Thần kinh mác sâu (L5, S1)','Động mạch mu chân, động mạch cổ chân ngoài'],
 'Calcaneus',toe('Middle','foot',2,3,4),deepFibular,['Dorsalis pedis artery','Lateral tarsal artery'])
add('dang-ut-chan','Cơ dạng ngón chân út','Abductor digiti minimi of foot',
 ['Hai mỏm lồi củ gót','Bờ ngoài nền đốt gần ngón chân út','Dạng và gấp ngón chân út','Thần kinh gan chân ngoài (S1 đến S3)','Động mạch gan chân ngoài'],
 'Calcaneus',toe('Proximal','foot',5),lateralPlantar,'Lateral plantar artery')
add('gap-ut-chan','Cơ gấp ngón chân út ngắn','Flexor digiti minimi of foot',
 ['Nền xương đốt bàn chân V','Nền đốt gần ngón chân út','Gấp khớp bàn đốt ngón chân út','Thần kinh gan chân ngoài (S2, S3)','Động mạch gan chân ngoài'],
 meta('foot',5),toe('Proximal','foot',5),lateralPlantar,'Lateral plantar artery')
add('khep-cai-chan','Cơ khép ngón chân cái',['Oblique head of adductor hallucis','Transverse head of adductor hallucis'],
 ['Đầu chéo: nền xương đốt bàn chân II đến IV. Đầu ngang: các khớp bàn đốt ngón III đến V','Bờ ngoài nền đốt gần ngón chân cái','Khép ngón chân cái, giữ vòm ngang','Nhánh sâu thần kinh gan chân ngoài (S2, S3)','Cung động mạch gan chân sâu'],
 meta('foot',2,3,4),toe('Proximal','foot',1),lateralPlantar,['Lateral plantar artery','Plantar metatarsal arteries'])
add('vuong-gan-chan','Cơ vuông gan chân','Quadratus plantae muscle',
 ['Mặt trong và bờ ngoài xương gót','Gân cơ gấp các ngón chân dài','Chỉnh hướng kéo của cơ gấp các ngón chân dài','Thần kinh gan chân ngoài (S1 đến S3)','Động mạch gan chân ngoài'],
 'Calcaneus','Flexor digitorum longus',lateralPlantar,'Lateral plantar artery')

// ---- Neck, back and belly
const dorsal='Nhánh sau các thần kinh gai sống ',segments='Các nhánh lưng của động mạch gian sườn sau và động mạch thắt lưng'
add('uc-don-chum','Cơ ức đòn chũm','Sternocleidomastoid muscle',
 ['Cán ức và 1/3 trong xương đòn','Mỏm chũm và nửa ngoài đường gáy trên','Một bên: nghiêng đầu cùng bên, quay mặt sang bên đối diện. Hai bên: gấp cổ','Thần kinh phụ (XI). Cảm giác bản thể từ C2, C3','Nhánh của động mạch chẩm và động mạch giáp trên'],
 ['Manubrium of sternum','Clavicle'],[],'Accessory nerve (XI)','Occipital artery')
add('bac-thang-truoc','Cơ bậc thang trước','Scalenus anterior muscle',
 ['Củ trước mỏm ngang C3 đến C6','Củ cơ bậc thang xương sườn 1','Nâng xương sườn 1, nghiêng cổ. Đám rối cánh tay đi sau cơ này','Nhánh trước C4 đến C6','Động mạch cổ lên, từ động mạch giáp dưới'],
 spine('C',3,6),'First rib','Roots of brachial plexus','Inferior thyroid artery')
add('bac-thang-giua','Cơ bậc thang giữa','Scalenus medius muscle',
 ['Củ sau mỏm ngang C2 đến C7','Mặt trên xương sườn 1, sau động mạch dưới đòn','Nâng xương sườn 1, nghiêng cổ','Nhánh trước C3 đến C8','Động mạch cổ lên, từ động mạch giáp dưới'],
 spine('C',2,7),'First rib','Roots of brachial plexus','Inferior thyroid artery')
add('bac-thang-sau','Cơ bậc thang sau','Scalenus posterior muscle',
 ['Củ sau mỏm ngang C5 đến C7','Mặt ngoài xương sườn 2','Nâng xương sườn 2, nghiêng cổ','Nhánh trước C6 đến C8','Động mạch cổ lên, từ động mạch giáp dưới'],
 spine('C',5,7),'Second rib','Roots of brachial plexus','Inferior thyroid artery')
add('dai-co','Cơ dài cổ','Longus colli muscle',
 ['Thân và mỏm ngang C3 đến T3','Cung trước đốt đội, thân C2 đến C4, mỏm ngang C5, C6','Gấp và nghiêng cổ','Nhánh trước C2 đến C6','Động mạch cổ lên và động mạch đốt sống'],
 [...spine('C',3,7),...spine('T',1,3)],spine('C',1,6),[],'Vertebral artery')
add('dai-dau','Cơ dài đầu','Longus capitis muscle',
 ['Củ trước mỏm ngang C3 đến C6','Phần nền xương chẩm','Gấp đầu','Nhánh trước C1 đến C3','Động mạch cổ lên và động mạch đốt sống'],
 spine('C',3,6),[],[],'Vertebral artery')
add('dai-nhat','Cơ dài nhất',['Longissimus thoracis muscle','Longissimus colli muscle','Longissimus capitis muscle'],
 ['Xương cùng, mào chậu, mỏm gai thắt lưng, mỏm ngang T1 đến T5 (phần cổ và đầu)','Mỏm ngang các đốt ngực và cổ, xương sườn, mỏm chũm','Duỗi cột sống, nghiêng cùng bên khi co một bên',dorsal+'(C1 đến L5)',segments],
 ['Sacrum','Hip bone',...spine('L',1,5),...spine('T',1,5)],[...spine('T',1,12),...ribs(3,12),...spine('C',2,6)],[],['Posterior intercostal arteries','Lumbar arteries'])
add('chau-suon','Cơ chậu sườn',['Iliocostalis lumborum muscle','Iliocostalis thoracis muscle'],
 ['Xương cùng, mào chậu, góc xương sườn 7 đến 12','Góc các xương sườn','Duỗi cột sống, nghiêng cùng bên khi co một bên',dorsal+'(C4 đến L5)',segments],
 ['Sacrum','Hip bone'],ribs(1,12),[],['Posterior intercostal arteries','Lumbar arteries'])
add('gai','Cơ gai',['Spinalis thoracis muscle','Spinalis colli muscle'],
 ['Mỏm gai T11 đến L2 (phần ngực), C7 đến T1 (phần cổ)','Mỏm gai T1 đến T8 (phần ngực), C2 đến C4 (phần cổ)','Duỗi cột sống',dorsal+'(C2 đến L3)',segments],
 [...spine('T',11,12),...spine('L',1,2)],[...spine('T',1,8),...spine('C',2,4)],[],['Posterior intercostal arteries'])
add('ban-gai','Cơ bán gai',['Semispinalis thoracis muscle','Semispinalis colli muscle'],
 ['Mỏm ngang T1 đến T10','Mỏm gai C2 đến T4','Duỗi cột sống ngực và cổ, xoay sang bên đối diện',dorsal+'(C1 đến T12)',segments],
 spine('T',1,10),[...spine('C',2,7),...spine('T',1,4)],[],['Posterior intercostal arteries'])
add('nhieu-chan','Cơ nhiều chân',['Multifidus lumborum muscle','Multifidus thoracis muscle','Multifidus colli muscle'],
 ['Xương cùng, gai chậu sau trên, mỏm vú thắt lưng, mỏm ngang ngực, mỏm khớp C4 đến C7','Mỏm gai cách 2 đến 4 đốt phía trên','Giữ vững từng đốt sống, duỗi và xoay sang bên đối diện',dorsal+'(C3 đến L5)',segments],
 ['Sacrum','Hip bone',...spine('L',1,5),...spine('T',1,12),...spine('C',4,7)],[...spine('C',2,7),...spine('T',1,12),...spine('L',1,5)],[],['Posterior intercostal arteries','Lumbar arteries'])
add('xoay','Các cơ xoay','Rotatores',
 ['Mỏm ngang các đốt sống','Nền mỏm gai của 1 đến 2 đốt phía trên','Xoay đốt sống sang bên đối diện, cảm nhận tư thế cột sống',dorsal+'cùng mức',segments],
 spine('T',1,12),spine('T',1,11),[],['Posterior intercostal arteries'])
add('goi-dau','Cơ gối đầu','Splenius capitis muscle',
 ['Nửa dưới dây chằng gáy, mỏm gai C7 đến T3','Mỏm chũm, 1/3 ngoài đường gáy trên','Duỗi đầu và cổ, xoay mặt về cùng bên',dorsal+'(C2 đến C6)','Động mạch chẩm, động mạch cổ sâu'],
 ['Nuchal ligament','Vertebra C7',...spine('T',1,3)],[],[],['Occipital artery','Deep cervical artery'])
add('goi-co','Cơ gối cổ','Splenius colli muscle',
 ['Mỏm gai T3 đến T6','Mỏm ngang C1 đến C3','Duỗi cổ, xoay về cùng bên',dorsal+'(vùng cổ dưới)','Động mạch cổ sâu, động mạch gian sườn sau'],
 spine('T',3,6),spine('C',1,3),[],['Deep cervical artery','Posterior intercostal arteries'])
add('vuong-that-lung','Cơ vuông thắt lưng','Quadratus lumborum muscle',
 ['Mào chậu, dây chằng chậu thắt lưng','Xương sườn 12, mỏm ngang L1 đến L4','Nghiêng thân cùng bên, cố định xương sườn 12 khi hít vào','Nhánh trước T12 đến L4','Động mạch dưới sườn, các động mạch thắt lưng'],
 ['Hip bone','Iliolumbar ligament'],['Twelfth rib',...spine('L',1,4)],[],['Subcostal artery','Lumbar arteries'])
add('cheo-dau-duoi','Cơ chéo đầu dưới','Obliquus inferior capitis muscle',
 ['Mỏm gai đốt trục (C2)','Mỏm ngang đốt đội (C1)','Xoay đầu về cùng bên','Thần kinh dưới chẩm (nhánh sau C1)','Động mạch đốt sống, động mạch chẩm'],
 'Axis (C2)','Atlas (C1)',[],['Vertebral artery','Occipital artery'])
add('cheo-dau-tren','Cơ chéo đầu trên','Obliquus superior capitis muscle',
 ['Mỏm ngang đốt đội (C1)','Xương chẩm, giữa đường gáy trên và dưới','Duỗi và nghiêng đầu cùng bên','Thần kinh dưới chẩm (nhánh sau C1)','Động mạch đốt sống, động mạch chẩm'],
 'Atlas (C1)',[],[],['Vertebral artery','Occipital artery'])
add('thang-dau-sau-lon','Cơ thẳng đầu sau lớn','Rectus posterior major capitis muscle',
 ['Mỏm gai đốt trục (C2)','Phần ngoài đường gáy dưới','Duỗi đầu, xoay đầu về cùng bên','Thần kinh dưới chẩm (nhánh sau C1)','Động mạch đốt sống, động mạch chẩm'],
 'Axis (C2)',[],[],['Vertebral artery','Occipital artery'])
add('thang-dau-sau-be','Cơ thẳng đầu sau bé','Rectus posterior minor capitis muscle',
 ['Củ sau đốt đội (C1)','Phần trong đường gáy dưới','Duỗi đầu','Thần kinh dưới chẩm (nhánh sau C1)','Động mạch đốt sống, động mạch chẩm'],
 'Atlas (C1)',[],[],['Vertebral artery','Occipital artery'])
add('cheo-bung-ngoai','Cơ chéo bụng ngoài','External abdominal oblique muscle',
 ['Mặt ngoài xương sườn 5 đến 12','Đường trắng, củ mu, mào chậu','Gập và nghiêng thân, xoay thân sang bên đối diện, tăng áp lực ổ bụng','Thần kinh gian sườn T7 đến T11, thần kinh dưới sườn (T12)','Các động mạch gian sườn sau, động mạch dưới sườn'],
 ribs(5,12),'Hip bone','Intercostal nerves',['Posterior intercostal arteries','Subcostal artery'])
add('thang-bung','Cơ thẳng bụng','Rectus abdominis muscle',
 ['Mào mu và khớp mu','Mỏm mũi kiếm, sụn sườn 5 đến 7','Gập thân, tăng áp lực ổ bụng','Thần kinh gian sườn T7 đến T11, thần kinh dưới sườn (T12)','Động mạch thượng vị trên và dưới'],
 ['Hip bone','Pubic symphysis'],['Xiphoid process',...costal(5,7)],'Intercostal nerves',['Superior epigastric artery','Inferior epigastric artery'])

const plain=source=>source.replace(/\.[lr]$/,'').replace(/^(Left|Right) (.)/,(_,side,c)=>c.toUpperCase())
export const sideOf=source=>/\.l$|^Left /.test(source)?'l':/\.r$|^Right /.test(source)?'r':''
export {plain}
const byHead=new Map(muscles.flatMap(m=>m.heads.map(h=>[h,m]))),byId=new Map(muscles.map(m=>[m.id,m]))
export const muscleOf=source=>byHead.get(plain(source))||null
export const muscleById=id=>byId.get(id)||null
// Muscles that a bone, nerve, vessel or ligament has to do with.
export function usedBy(source){
 const name=plain(source),pick=key=>muscles.filter(m=>m[key].includes(name))
 return {from:pick('from'),to:pick('to'),nerve:pick('nerves'),artery:pick('arteries')}
}
