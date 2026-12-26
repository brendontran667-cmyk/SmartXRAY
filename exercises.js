// The 50 rehabilitation exercises a doctor picks from. Plain data, checked by exercise-test.mjs.
// Steps and doses follow the sources named with each exercise; `said` repeats the dose of the source, `dose` is
// what a plan starts with (a middle value where the source gives a span). Where a source gives no dose, `own` is
// true and the page says so. Cautions come from general knowledge, not from the source. Nothing here was
// approved by a doctor, and the doctor who prescribes decides about every number.
//  region  number of the group in `groups`          goal   key of `goals`
//  one     true: done with one side at a time       dose   sets, reps, hold in s, times a day, days a week
//  cam     what the camera counts, see exercise-math.js: joint angle at rest and at the goal, and how to stand
//  art     the drawing, see exercise-figure.js
export const groups=['Vai','Khuỷu và cẳng tay','Cổ tay và bàn tay','Cổ','Lưng và thân','Hông','Gối','Cổ chân và bàn chân','Thăng bằng']
export const goals={range:'Tầm vận động',stretch:'Kéo giãn',strength:'Mạnh cơ',balance:'Thăng bằng'}
const aaos='https://www.orthoinfo.org/recovery/'
export const sources={
 shoulder:['AAOS OrthoInfo, chương trình tập vai và chóp xoay',aaos+'rotator-cuff-and-shoulder-conditioning-program'],
 knee:['AAOS OrthoInfo, chương trình tập gối',aaos+'knee-conditioning-program'],
 hip:['AAOS OrthoInfo, chương trình tập hông',aaos+'hip-conditioning-program/'],
 foot:['AAOS OrthoInfo, chương trình tập bàn chân và cổ chân',aaos+'foot-and-ankle-conditioning-program/'],
 spine:['AAOS OrthoInfo, chương trình tập cột sống',aaos+'spine-conditioning-program/'],
 elbow:['AAOS, chương trình tập viêm lồi cầu khuỷu (bản của Stony Brook Medicine)','https://www.stonybrookmedicine.edu/sites/default/files/elbow.pdf'],
 carpal:['AAOS OrthoInfo, chương trình tập hội chứng ống cổ tay','https://www.orthoinfo.org/globalassets/pdfs/2022-therapeutic-exercise-program-for-carpal-tunnel.pdf'],
 tkr:['AAOS OrthoInfo, hướng dẫn tập sau thay khớp gối','https://www.orthoinfo.org/bodypart/kneelower-leg/total-knee-replacement-exercise-guide'],
 scope:['AAOS OrthoInfo, hướng dẫn tập sau nội soi gối','https://www.orthoinfo.org/bodypart/kneelower-leg/knee-arthroscopy-exercise-guide'],
 early:['Bệnh viện Đại học Leicester (NHS), bài tập vai sớm','https://www.uhleicester.nhs.uk/wp-content/uploads/2025/06/919_122023-Early-shoulder-exercises-for-injury-or-pain.pdf'],
 active:['Bệnh viện Đại học Cambridge (NHS), bài tập tầm vận động vai','https://cuh.nhs.uk/patient-information/shoulder-range-of-movement-exercises'],
 elbowbreak:['West Hertfordshire (NHS), bài tập sau gãy khuỷu','https://www.westhertshospitals.nhs.uk/patients-and-visitors/patient-information-leaflets/elbow-fracture-physiotherapy-advice'],
 wrist:['West Hertfordshire (NHS), bài tập sau gãy cổ tay','https://www.westhertshospitals.nhs.uk/patients-and-visitors/patient-information-leaflets/wrist-fracture'],
 neck:['Kaiser Permanente, bài tập sau căng cơ hoặc bong gân cổ','https://healthy.kaiserpermanente.org/health-wellness/health-encyclopedia/he.neck-strain-or-sprain-rehab-exercises.zp4468'],
 balance:['Ealing (Anh), sách bài tập sức mạnh và thăng bằng','https://www.ealing.gov.uk/download/downloads/id/17772/strength_and_balance_exercise_booklet.pdf']
}
// Said with every plan. The three hours are from the Vietnamese ministry's guide of physiotherapy techniques.
export const rules={
 ok:'Căng nhẹ hoặc mỏi cơ khi tập là bình thường.',
 less:'Đau kéo dài hơn 3 giờ sau khi tập là đã tập quá mức. Lần sau hãy tập nhẹ hơn hoặc ít hơn.',
 stop:'Dừng tập và báo bác sĩ khi đau tăng nhiều, khớp sưng nóng, tê hoặc yếu tay chân mới xuất hiện.',
 now:'Gọi cấp cứu 115 khi đau ngực, khó thở hoặc ngất.'
}
export const rulesFrom=['Bộ Y tế, hướng dẫn quy trình kỹ thuật phục hồi chức năng (bản cũ, đã được thay bằng Quyết định 3553, 3554 và 3555/QĐ-BYT năm 2025)','https://kcb.vn/upload/2005611/20210723//PHCN.pdf']
const dose=(sets,reps,hold,times,days)=>({sets,reps,hold,times,days})
export const exercises=[]
const add=(region,goal,id,name,more)=>exercises.push({id,name,region,goal,one:true,gear:'',...more})

// ---- Positions used again and again by the drawings. The floor is at y=180, a person looks to the right.
const F=180,stand={hip:[90,96],ln:{to:[90,F-4]},lf:{to:[94,F-4]}},sit={hip:[84,126],ln:{to:[124,F-4],b:1},lf:{to:[128,F-4],b:1}}
const back={hip:[104,170],t:-90,h:-90,ln:{to:[146,F-6],b:1},lf:{to:[150,F-6],b:1}},front={hip:[90,96],front:true}
const chair='chair 84 132',bed='floor'

// ---- 0 Shoulder
add(0,'range','con-lac','Đu đưa tay kiểu con lắc',{pos:'Đứng cúi người, tay lành vịn bàn',gear:'Bàn vững',dose:dose(2,10,0,1,6),said:'2 hiệp × 10 lần, 5 đến 6 ngày mỗi tuần',src:['shoulder','early'],
 steps:['Cúi người ra trước, tay lành vịn bàn, tay đau thả lỏng.','Đu nhẹ tay ra trước, ra sau.','Đu sang hai bên, rồi xoay thành vòng tròn nhỏ.'],
 wrong:['Dùng cơ vai để nhấc tay thay vì thả lỏng.','Cong lưng, khóa cứng gối.'],care:'Sau mổ khâu gân hoặc gãy xương chưa vững: chỉ tập khi phẫu thuật viên cho phép.',muscles:[],
 art:{props:['table 138 112'],go:'hn',poses:[{hip:[74,99],t:122,h:115,an:[-28,-28],af:{to:[140,108],b:1},ln:{to:[70,176]},lf:{to:[84,176]}},{hip:[74,99],t:122,h:115,an:[26,26],af:{to:[140,108],b:1},ln:{to:[70,176]},lf:{to:[84,176]}}]}})
add(0,'range','gap-vai-nam','Nằm ngửa đưa tay qua đầu, tay lành giúp',{pos:'Nằm ngửa, gối co',dose:dose(1,10,0,3,7),said:'Tối đa 10 lần, 3 đến 5 lần mỗi ngày',src:['early'],
 steps:['Nằm ngửa, duỗi thẳng khuỷu, tay lành nắm cổ tay đau.','Tay lành nâng tay đau lên và đưa dần qua đầu.','Dừng ở mức còn dễ chịu rồi hạ xuống từ từ.'],
 wrong:['Ưỡn lưng để đưa tay xa hơn.','Nín thở.'],care:'Sau mổ khâu chóp xoay: góc tối đa do phẫu thuật viên quy định.',muscles:['delta','nguc-lon'],
 art:{props:[bed],go:'hn',poses:[{...back,an:[100,100],af:{to:'hn',b:1}},{...back,an:[232,232],af:{to:'hn',b:1}}]}})
add(0,'range','truot-tuong','Trượt tay lên tường',{pos:'Đứng đối diện tường',dose:dose(1,10,0,3,7),said:'Tối đa 10 lần, 3 đến 5 lần mỗi ngày',src:['early'],
 steps:['Đứng đối diện tường, đặt lòng bàn tay đau lên tường.','Trượt tay lên cao hết mức còn dễ chịu.','Trượt tay xuống từ từ. Tay lành có thể đỡ cổ tay.'],
 wrong:['Nhún vai lên sát tai.','Ngả người ra sau.'],care:'Sau mổ khâu chóp xoay hoặc gãy đầu trên xương cánh tay: chỉ tập khi được phép.',muscles:['delta','rang-truoc'],
 cam:{joint:'vai',view:'side',from:40,to:140},
 art:{props:['wall 134'],go:'hn',poses:[{...stand,an:{to:[132,62],b:-1},af:[4,8]},{...stand,an:{to:[128,18],b:-1},af:[4,8]}]}})
add(0,'range','gap-vai','Đưa tay ra trước lên cao',{pos:'Đứng hoặc ngồi',dose:dose(1,10,0,3,7),own:true,said:'nguồn để trống, do bác sĩ ghi',src:['active'],
 steps:['Tay thả dọc thân, ngón cái hướng ra trước.','Đưa tay ra trước rồi lên cao, ngón cái dẫn đường.','Hạ xuống từ từ.'],
 wrong:['Nhún vai.','Ngả lưng ra sau để lên cao hơn.'],care:'Sau mổ khâu chóp xoay: chưa tập chủ động khi chưa được phép.',muscles:['delta','tren-gai','qua-canh-tay'],
 cam:{joint:'vai',view:'side',from:20,to:140},
 art:{props:['floor'],go:'hn',poses:[{...stand,an:[0,4],af:[2,8]},{...stand,an:[165,170],af:[2,8]}]}})
add(0,'range','dang-vai','Đưa tay sang bên lên cao',{pos:'Đứng hoặc ngồi',dose:dose(1,10,0,3,7),own:true,said:'nguồn để trống, do bác sĩ ghi',src:['active'],
 steps:['Tay thả dọc thân, lòng bàn tay hướng ra trước.','Đưa tay sang bên rồi lên cao, ngón cái dẫn đường.','Hạ xuống từ từ.'],
 wrong:['Nhún vai.','Nghiêng thân sang bên kia.'],care:'Nếu đau ở khoảng giữa tầm, chỉ đưa tới mức chưa đau và báo bác sĩ.',muscles:['delta','tren-gai'],
 cam:{joint:'vai',view:'front',from:20,to:130},
 art:{props:['floor'],go:'hn',poses:[{...front,an:[-6,-4],af:[6,4],ln:[-3,-2],lf:[3,2]},{...front,an:[-150,-155],af:[6,4],ln:[-3,-2],lf:[3,2]}]}})
add(0,'stretch','keo-vai-cheo','Kéo giãn vai ngang ngực',{pos:'Đứng hoặc ngồi, thả lỏng vai',dose:dose(1,4,30,1,6),said:'4 lần mỗi bên, giữ 30 giây, nghỉ 30 giây, 5 đến 6 ngày mỗi tuần',src:['shoulder'],
 steps:['Đưa tay cần giãn ngang qua ngực.','Tay kia giữ ở cánh tay trên và kéo nhẹ về phía ngực.','Giữ, rồi thả ra và nghỉ.'],
 wrong:['Kéo hoặc ấn lên khuỷu.','Xoay cả thân người.'],care:'Không tập khi đau khớp cùng đòn hoặc mới mổ vai.',muscles:['delta','duoi-gai','tron-be'],
 art:{props:['floor'],go:'hn',poses:[{...front,an:[12,60],af:[14,-100],ln:[-3,-2],lf:[3,2]},{...front,an:[82,92],af:[24,-140],ln:[-3,-2],lf:[3,2]}]}})
add(0,'stretch','xoay-ngoai-gay','Xoay ngoài vai với gậy',{pos:'Đứng, khuỷu sát thân',gear:'Gậy nhẹ',dose:dose(1,4,30,1,6),said:'4 lần mỗi bên, giữ 30 giây, nghỉ 30 giây, 5 đến 6 ngày mỗi tuần',src:['shoulder','early'],
 steps:['Hai tay cầm hai đầu gậy, khuỷu bên đau gấp 90 độ và sát thân.','Tay lành đẩy gậy ngang để đưa bàn tay bên đau ra ngoài.','Giữ ở mức căng nhẹ, rồi trở về.'],
 wrong:['Khuỷu rời khỏi thân.','Xoay hông theo gậy.'],care:'Sau trật khớp vai ra trước hoặc mổ khâu gân cơ dưới vai: góc xoay ngoài phải do bác sĩ giới hạn.',muscles:['duoi-vai','nguc-lon'],
 art:{props:['floor','stick hn hf'],go:'hn',poses:[{...front,an:[-2,-8,.5],af:[2,40,.5],ln:[-3,-2],lf:[3,2]},{...front,an:[-2,-82,.95],af:[2,-70,.8],ln:[-3,-2],lf:[3,2]}]}})
add(0,'stretch','xoay-trong-nam','Nằm nghiêng giãn phía sau vai',{pos:'Nằm nghiêng về bên đau, trên mặt phẳng cứng',gear:'Gối kê đầu',dose:dose(1,4,30,3,7),said:'4 lần, 3 lần mỗi ngày, giữ 30 giây, nghỉ 30 giây',src:['shoulder'],
 steps:['Nằm nghiêng lên bên cần giãn, cánh tay đưa ra trước, khuỷu gấp 90 độ.','Tay kia ấn nhẹ cẳng tay xuống phía giường.','Giữ khi thấy căng phía sau vai, rồi thả ra.'],
 wrong:['Ấn vào cổ tay.','Ấn mạnh tới mức đau.'],care:'Ngừng nếu đau ở phía trước vai.',muscles:['duoi-gai','tron-be'],
 art:{props:['floor','pillow 42 172'],go:'hn',poses:[{hip:[106,168],t:-90,h:-92,front:true,flat:true,an:{k:[74,176],to:[76,146]},af:{k:[82,142],to:[79,144]},ln:{k:[142,168],to:[170,175]},lf:{k:[140,162],to:[172,168]}},{hip:[106,168],t:-90,h:-92,front:true,flat:true,an:{k:[74,176],to:[101,164]},af:{k:[92,140],to:[97,158]},ln:{k:[142,168],to:[170,175]},lf:{k:[140,162],to:[172,168]}}]}})
add(0,'strength','keo-day-sau','Kéo dây ra sau',{pos:'Đứng, dây buộc phía trước',gear:'Dây thun tập',dose:dose(3,8,0,1,3),said:'3 hiệp × 8 lần, 3 ngày mỗi tuần',src:['shoulder'],
 steps:['Buộc dây vào điểm chắc chắn, đứng cầm dây, khuỷu gấp ở cạnh thân.','Kéo khuỷu thẳng ra sau, siết hai bả vai lại.','Trở về từ từ.'],
 wrong:['Nhún vai.','Để dây kéo tay về nhanh.'],care:'Kiểm tra dây không bị nứt và chỗ buộc chắc trước khi kéo.',muscles:['tram-lon','thang','lung-rong'],
 art:{props:['floor','wall 160','band 158 74 hn'],go:'en',poses:[{...stand,an:[38,86],af:[2,8]},{...stand,an:[-42,82],af:[2,8]}]}})
add(0,'strength','xoay-ngoai-day','Xoay ngoài vai với dây',{pos:'Đứng, khuỷu sát thân, gấp 90 độ',gear:'Dây thun tập',dose:dose(3,8,0,1,3),said:'3 hiệp × 8 lần, 3 ngày mỗi tuần',src:['shoulder'],
 steps:['Buộc dây ở phía bên tay lành, tay đau cầm dây, khuỷu sát thân.','Giữ khuỷu tại chỗ, xoay cẳng tay ra ngoài.','Trở về từ từ.'],
 wrong:['Khuỷu rời khỏi thân.','Xoay cả người.'],care:'Sau mổ khâu chóp xoay: chỉ tập kháng trở khi được phép.',muscles:['duoi-gai','tron-be'],
 art:{props:['floor','post 160','band 160 84 hn'],go:'hn',poses:[{...front,an:[-2,50,.7],af:[6,4],ln:[-3,-2],lf:[3,2]},{...front,an:[-2,-80,.95],af:[6,4],ln:[-3,-2],lf:[3,2]}]}})
add(0,'strength','xoay-trong-day','Xoay trong vai với dây',{pos:'Đứng, khuỷu sát thân, gấp 90 độ',gear:'Dây thun tập',dose:dose(3,8,0,1,3),said:'3 hiệp × 8 lần, 3 ngày mỗi tuần',src:['shoulder'],
 steps:['Buộc dây ở phía bên tay đau, tay đau cầm dây, khuỷu sát thân.','Giữ khuỷu tại chỗ, kéo cẳng tay ngang qua bụng.','Trở về từ từ.'],
 wrong:['Khuỷu rời khỏi thân.','Gập cổ tay để kéo.'],care:'Sau mổ khâu gân cơ dưới vai: chỉ tập khi được phép.',muscles:['duoi-vai','nguc-lon'],
 art:{props:['floor','post 16','band 16 84 hn'],go:'hn',poses:[{...front,an:[-2,-80,.95],af:[6,4],ln:[-3,-2],lf:[3,2]},{...front,an:[-2,72,.9],af:[6,4],ln:[-3,-2],lf:[3,2]}]}})
add(0,'strength','ep-ba-vai','Siết hai bả vai',{one:false,pos:'Ngồi hoặc đứng thẳng lưng',dose:dose(1,10,5,3,7),said:'10 lần, 3 lần mỗi ngày, giữ 1 đến 2 giây, tăng dần tới 5 đến 10 giây',src:['elbowbreak'],
 steps:['Ngồi hoặc đứng thẳng, thả lỏng cổ.','Kéo hai bả vai lại gần nhau và xuống dưới.','Giữ, rồi thả lỏng.'],
 wrong:['Nhún vai lên tai.','Ưỡn thắt lưng.'],care:'Hợp để tập sớm vì khớp vai gần như không di chuyển. Sau mổ, vẫn cần bác sĩ cho phép.',muscles:['tram-lon','tram-be','thang'],
 art:{props:['blades'],both:true,box:[38,0,104,104],go:'sn',poses:[{...front,rear:true,sw:19,an:[-8,-4],af:[8,4],ln:[-3,-2],lf:[3,2]},{...front,rear:true,sw:14,drop:4,an:[-16,-4],af:[16,4],ln:[-3,-2],lf:[3,2]}]}})

// ---- 1 Elbow and forearm
add(1,'range','khuyu-tro-giup','Gấp duỗi khuỷu, tay lành giúp',{pos:'Ngồi, đứng hoặc nằm',dose:dose(1,10,0,3,7),said:'10 lần, 3 lần mỗi ngày',src:['elbowbreak'],
 steps:['Tay lành đỡ cổ tay bên đau.','Gấp khuỷu nhẹ nhàng hết mức còn dễ chịu.','Duỗi khuỷu ra từ từ, hết mức còn dễ chịu.'],
 wrong:['Vai và thân di chuyển theo.','Giật mạnh để thêm góc.'],care:'Sau gãy hoặc trật khuỷu: tầm được phép do bác sĩ quy định. Không nắn kéo mạnh.',muscles:['canh-tay','nhi-dau','tam-dau'],
 cam:{joint:'khuyu',view:'side',from:35,to:110},
 art:{props:['floor',chair],go:'hn',poses:[{...sit,an:[0,18],af:{to:'hn',b:-1}},{...sit,an:[0,128],af:{to:'hn',b:-1}}]}})
add(1,'range','sap-ngua','Sấp ngửa cẳng tay',{pos:'Ngồi, khuỷu gấp 90 độ sát thân',dose:dose(1,10,2,3,7),said:'10 lần, 3 lần mỗi ngày, giữ 2 đến 3 giây',src:['elbowbreak','wrist'],
 steps:['Khuỷu gấp 90 độ, giữ sát thân.','Xoay lòng bàn tay ngửa lên hết mức.','Xoay lòng bàn tay úp xuống hết mức. Tay lành có thể giúp nhẹ.'],
 wrong:['Khuỷu rời thân, vai xoay theo.','Chỉ xoay cổ tay.'],care:'Sau gãy đầu dưới xương quay hoặc chỏm quay: chỉ tập khi bác sĩ cho phép.',muscles:['sap-tron','sap-vuong','ngua','nhi-dau'],
 art:{left:true,kind:'palm',poses:[{flip:-1},{flip:1}]}})
add(1,'strength','gap-khuyu-ta','Gấp khuỷu với tạ nhẹ',{pos:'Đứng thẳng, khuỷu sát thân',gear:'Tạ nhẹ',dose:dose(3,8,2,1,3),said:'3 hiệp × 8 lần, giữ 2 giây, 3 ngày mỗi tuần',src:['shoulder'],
 steps:['Đứng thẳng, cầm tạ, khuỷu sát thân.','Gấp khuỷu đưa tạ về phía vai, giữ.','Hạ xuống từ từ.'],
 wrong:['Đung đưa người lấy đà.','Khuỷu đưa ra trước.'],care:'Sau mổ gân nhị đầu hoặc tổn thương sụn viền trên: chỉ tập khi được phép.',muscles:['nhi-dau','canh-tay','canh-tay-quay'],
 cam:{joint:'khuyu',view:'side',from:35,to:115},
 art:{props:['floor','weight hn'],go:'hn',poses:[{...stand,an:[0,6],af:[2,8]},{...stand,an:[0,138],af:[2,8]}]}})
add(1,'strength','duoi-khuyu-ta','Duỗi khuỷu qua đầu với tạ nhẹ',{pos:'Đứng thẳng, tay lành đỡ cánh tay',gear:'Tạ nhẹ',dose:dose(3,8,2,1,3),said:'3 hiệp × 8 lần, giữ 2 giây, 3 ngày mỗi tuần',src:['shoulder'],
 steps:['Đưa cánh tay lên cao, khuỷu gấp, tạ ở sau đầu.','Tay kia đỡ cánh tay. Duỗi khuỷu lên trần, giữ.','Hạ xuống từ từ.'],
 wrong:['Ưỡn lưng.','Khuỷu xòe ra ngoài.'],care:'Không tập khi vai chưa đưa lên cao được mà không đau, hoặc sau mổ gân tam đầu.',muscles:['tam-dau','khuyu'],
 cam:{joint:'khuyu',view:'side',from:90,to:25},
 art:{props:['floor','weight hn'],go:'hn',box:[0,-32,180,216],poses:[{...stand,an:[176,308],af:{to:'en',b:1}},{...stand,an:[176,184],af:{to:'en',b:1}}]}})

// ---- 2 Wrist and hand. Drawn as a close-up: forearm, hand and three bones of the fingers.
const arm={at:[24,96],fore:90},still={...arm,f:[0,0,0]}
add(2,'stretch','gian-gap-co-tay','Giãn cơ gấp cổ tay',{pos:'Duỗi tay ra trước, lòng bàn tay úp',dose:dose(1,5,15,4,6),said:'5 lần, giữ 15 giây, 4 lần mỗi ngày, 5 đến 7 ngày mỗi tuần',src:['elbow','carpal'],
 steps:['Duỗi tay ra trước, bẻ cổ tay lên như ra hiệu dừng.','Tay kia ấn nhẹ lòng bàn tay về phía mình.','Giữ khi thấy căng ở mặt trong cẳng tay.'],
 wrong:['Khóa cứng khuỷu.','Kéo các ngón tay thay vì lòng bàn tay.'],care:'Sau gãy cổ tay: chỉ tập khi xương đã liền theo bác sĩ.',muscles:['gap-co-tay-quay','gap-co-tay-tru','gap-ngon-nong'],
 art:{kind:'hand',push:[-90,2],poses:[{...still,hand:96,thumb:60},{...still,hand:166,thumb:110}]}})
add(2,'stretch','gian-duoi-co-tay','Giãn cơ duỗi cổ tay',{pos:'Duỗi tay ra trước, lòng bàn tay úp',dose:dose(1,5,15,4,6),said:'5 lần, giữ 15 giây, 4 lần mỗi ngày, 5 đến 7 ngày mỗi tuần',src:['elbow','carpal'],
 steps:['Duỗi tay ra trước, gập cổ tay cho ngón tay chỉ xuống.','Tay kia kéo nhẹ mu bàn tay về phía mình.','Giữ khi thấy căng ở mặt ngoài cẳng tay.'],
 wrong:['Khóa cứng khuỷu.','Kéo mạnh gây tê tay.'],care:'Người có hội chứng ống cổ tay có thể tê tăng tạm thời. Ngừng nếu khó chịu.',muscles:['duoi-co-tay-quay-dai','duoi-co-tay-quay-ngan','duoi-ngon'],
 art:{kind:'hand',push:[-90,2],poses:[{...still,hand:88,thumb:60},{...still,hand:14,thumb:20}]}})
add(2,'strength','duoi-co-tay-ta','Nhấc cổ tay, lòng bàn tay úp',{pos:'Cẳng tay tựa bàn, bàn tay ra ngoài mép',gear:'Bàn, tạ 0,5 đến 1,5 kg',dose:dose(1,30,1,1,6),said:'30 lần mỗi ngày, lên 1 nhịp, xuống 3 nhịp, 5 đến 7 ngày mỗi tuần. Bắt đầu không tạ',src:['elbow'],
 steps:['Tựa cẳng tay lên bàn, bàn tay ra ngoài mép, lòng bàn tay úp.','Nhấc bàn tay lên hết mức, giữ 1 nhịp.','Hạ xuống chậm trong 3 nhịp.'],
 wrong:['Để tạ kéo tay rơi nhanh.','Nhấc cả cẳng tay khỏi bàn.'],care:'Bắt đầu không tạ. Chỉ tăng tạ khi làm đủ 30 lần trong 2 ngày liền mà không đau thêm.',muscles:['duoi-co-tay-quay-ngan','duoi-co-tay-quay-dai','duoi-ngon'],
 art:{kind:'hand',props:['edge','bar'],poses:[{...arm,hand:48,f:[-60,-150,-240],thumb:-20},{...arm,hand:132,f:[-60,-150,-240],thumb:-20}]}})
add(2,'strength','gap-co-tay-ta','Nhấc cổ tay, lòng bàn tay ngửa',{pos:'Cẳng tay tựa bàn, bàn tay ra ngoài mép',gear:'Bàn, tạ 0,5 đến 1,5 kg',dose:dose(1,30,1,1,6),said:'30 lần mỗi ngày, lên 1 nhịp, xuống 3 nhịp, 5 đến 7 ngày mỗi tuần. Bắt đầu không tạ',src:['elbow'],
 steps:['Tựa cẳng tay lên bàn, bàn tay ra ngoài mép, lòng bàn tay ngửa.','Nhấc bàn tay lên hết mức, giữ 1 nhịp.','Hạ xuống chậm trong 3 nhịp.'],
 wrong:['Để tạ kéo tay rơi nhanh.','Nhấc cả cẳng tay khỏi bàn.'],care:'Bắt đầu không tạ. Ngừng nếu tê các ngón tay tăng.',muscles:['gap-co-tay-quay','gap-co-tay-tru','gan-tay-dai'],
 art:{kind:'hand',props:['edge','bar'],poses:[{...arm,hand:48,f:[60,150,240],thumb:20},{...arm,hand:136,f:[60,150,240],thumb:20}]}})
const up={at:[88,178],fore:180,hand:180,thumb:-30}
add(2,'range','truot-gan','Trượt gân gấp ngón tay',{pos:'Ngồi, cổ tay thẳng',dose:dose(1,8,3,3,7),said:'5 đến 10 lần, 2 đến 3 lần mỗi ngày, giữ 3 giây mỗi tư thế',src:['carpal'],
 steps:['Duỗi thẳng tất cả các ngón.','Gập hai khớp ngón phía trên thành hình móc, các khớp bàn ngón vẫn thẳng.','Nắm chặt thành nắm đấm, ngón cái ở ngoài.'],
 wrong:['Gập cổ tay.','Làm nhanh, bỏ qua tư thế hình móc.'],care:'Sau mổ khâu gân gấp: chỉ tập theo phác đồ của phẫu thuật viên.',muscles:['gap-ngon-nong','gap-ngon-sau'],
 art:{kind:'hand',poses:[{...up,f:[0,0,0]},{...up,f:[5,-95,-170]},{...up,f:[-85,-180,-265],thumb:-50}]}})
add(2,'strength','nam-tay','Nắm mở bàn tay, bóp bóng mềm',{pos:'Ngồi, cẳng tay tựa bàn',gear:'Bóng mềm hoặc cuộn vớ',dose:dose(1,10,3,3,7),said:'10 lần, 3 lần mỗi ngày, giữ 2 đến 3 giây',src:['wrist'],
 steps:['Mở bàn tay hết mức.','Nắm lại, gập tất cả các khớp ngón. Khi quen, bóp bóng mềm.','Giữ, rồi mở ra.'],
 wrong:['Bóp mạnh gây đau.','Gập cổ tay khi nắm.'],care:'Sau mổ gân gấp hoặc gãy xương bàn chưa vững: chưa bóp bóng khi chưa được phép.',muscles:['gap-ngon-nong','gap-ngon-sau','gap-cai-dai'],
 art:{kind:'hand',props:['ball'],poses:[{...up,f:[-12,-28,-40]},{...up,f:[-42,-112,-170],thumb:-62}]}})
add(2,'range','doi-ngon-cai','Chạm ngón cái vào từng đầu ngón',{pos:'Ngồi, bàn tay mở',dose:dose(1,10,2,3,7),said:'10 lần, 3 lần mỗi ngày, giữ 2 đến 3 giây',src:['wrist'],
 steps:['Mở bàn tay, chạm đầu ngón cái vào đầu ngón trỏ.','Lần lượt chạm ngón giữa, ngón nhẫn, ngón út.','Ở ngón út, trượt ngón cái dần xuống gốc ngón.'],
 wrong:['Đưa ngón khác tới thay vì đưa ngón cái.','Gập cổ tay.'],care:'Sau mổ khớp hoặc gân ngón cái: chỉ tập khi được phép.',muscles:['doi-cai','dang-cai-ngan','gap-cai-ngan'],
 art:{left:true,kind:'palm',poses:[{touch:0},{touch:1},{touch:2},{touch:3},{touch:4}]}})

// ---- 3 Neck
const bust={hip:[90,95],front:true,an:[-8,-4],af:[8,4],ln:[-3,-2],lf:[3,2]},near=[42,0,96,96]
add(3,'range','xoay-co','Xoay cổ',{one:false,pos:'Ngồi ghế chắc hoặc đứng thẳng',dose:dose(1,3,15,1,7),said:'2 đến 4 lần mỗi bên, giữ 15 đến 30 giây',src:['neck'],
 steps:['Nhìn thẳng, cằm giữ ngang.','Quay đầu sang phải, giữ.','Quay đầu sang trái, giữ. Mỗi bên tính một lần.'],
 wrong:['Ngửa hoặc cúi cằm.','Xoay cả vai.'],care:'Ngừng ngay nếu chóng mặt, nhìn mờ hoặc tê tay. Không tập khi nghi gãy hay mất vững cột sống cổ.',muscles:['uc-don-chum','goi-dau'],
 art:{both:true,box:near,poses:[{...bust,turn:0},{...bust,turn:-1},{...bust,turn:0},{...bust,turn:1}]}})
add(3,'stretch','nghieng-co','Nghiêng cổ sang bên',{one:false,pos:'Ngồi hoặc đứng thẳng',dose:dose(1,3,15,1,7),said:'2 đến 4 lần mỗi bên, giữ 15 đến 30 giây',src:['neck'],
 steps:['Nhìn thẳng ra trước.','Nghiêng tai về phía vai, vai bên kia không nhấc lên.','Giữ, rồi đổi bên. Mỗi bên tính một lần.'],
 wrong:['Nhấc vai lên tai.','Xoay mặt khi nghiêng.'],care:'Ngừng nếu đau hoặc tê lan xuống tay.',muscles:['thang','nang-vai','bac-thang-giua'],
 art:{both:true,box:near,poses:[{...bust,h:180},{...bust,h:212},{...bust,h:180},{...bust,h:148}]}})
add(3,'strength','gap-cam','Gập cằm khi nằm',{one:false,pos:'Nằm ngửa, khăn cuộn dưới cổ',gear:'Khăn cuộn',dose:dose(1,10,6,1,7),said:'8 đến 12 lần, giữ 6 nhịp đếm, nghỉ tới 10 giây',src:['neck'],
 steps:['Nằm ngửa, khăn cuộn dưới cổ, đầu chạm sàn.','Từ từ gật cằm về phía ngực.','Giữ, rồi thả lỏng.'],
 wrong:['Nhấc đầu khỏi sàn.','Nín thở, gồng cổ.'],care:'Ngừng nếu đau hoặc tê lan xuống tay.',muscles:['dai-co','dai-dau'],
 art:{both:true,props:['floor','roll 45 176'],box:[8,112,104,72],poses:[{...back,nod:-8,an:[90,90],af:[90,90]},{...back,nod:24,an:[90,90],af:[90,90]}]}})

// ---- 4 Back and trunk
add(4,'stretch','goi-nguc','Kéo gối về ngực',{pos:'Nằm ngửa',dose:dose(3,10,5,1,7),said:'3 hiệp × 10 lần, giữ 5 giây, hằng ngày',src:['spine'],
 steps:['Nằm ngửa, hai gối co.','Hai tay kéo một gối về phía ngực, ép lưng xuống sàn.','Giữ, rồi hạ xuống và đổi chân.'],
 wrong:['Nhấc đầu và vai.','Kéo ngay trên khớp gối đau.'],care:'Sau thay khớp háng: không gấp háng quá góc cho phép. Tránh khi lún đốt sống hoặc đau tăng khi cúi.',muscles:['mong-lon','dai-nhat'],
 art:{props:[bed],go:'kn',poses:[{...back,an:[88,88],af:[88,88]},{...back,ln:[212,58],an:{to:'kn',b:1},af:{to:'kn',b:1}}]}})
add(4,'range','lung-quy','Ngả trước, ngồi lùi khi quỳ bốn điểm',{one:false,pos:'Quỳ bốn điểm',gear:'Thảm',dose:dose(1,10,5,1,7),said:'10 lần, giữ 5 giây mỗi tư thế, hằng ngày',src:['spine'],
 steps:['Chống hai tay và hai gối.','Đưa người ra trước, để thắt lưng võng xuống, giữ.','Lùi mông về phía gót, hai tay duỗi thẳng, giữ.'],
 wrong:['Ngửa cổ. Hãy nhìn xuống sàn.','Làm nhanh.'],care:'Không tập khi không chống được cổ tay hoặc gối. Ngừng nếu đau lan xuống chân.',muscles:['dai-nhat','chau-suon'],
 art:{both:true,props:['floor'],go:'ho',poses:[{hip:[82,137],t:103,c:7,h:104,an:{to:[142,176],b:-1},af:{to:[146,176],b:-1},ln:{k:[72,175],to:[34,176],foot:-90},lf:{k:[76,175],to:[38,176],foot:-90}},{hip:[46,146],t:86,c:-5,h:76,an:{to:[142,176],b:-1},af:{to:[146,176],b:-1},ln:{k:[72,175],to:[34,176],foot:-90},lf:{k:[76,175],to:[38,176],foot:-90}}]}})
add(4,'strength','gong-bung','Gồng cơ bụng khi nằm',{one:false,pos:'Nằm ngửa, gối co',dose:dose(1,5,15,1,7),said:'5 lần, giữ 15 giây, hằng ngày',src:['spine'],
 steps:['Nằm ngửa, gối co, bàn chân đặt trên sàn.','Siết cơ bụng, kéo rốn về phía sàn, thắt lưng ép xuống.','Giữ và vẫn thở đều, rồi thả lỏng.'],
 wrong:['Nín thở.','Nhấc mông khỏi sàn.'],care:'Người tăng huyết áp chưa ổn định: không gồng lâu, không nín thở.',muscles:['thang-bung','cheo-bung-ngoai'],
 art:{both:true,props:[bed,'press 78 142'],poses:[{...back,c:5,an:[90,90],af:[90,90]},{...back,c:0,an:[90,90],af:[90,90]}]}})
add(4,'strength','chim-cho','Quỳ bốn điểm, duỗi tay và chân đối bên',{one:false,pos:'Quỳ bốn điểm',gear:'Thảm',dose:dose(1,5,15,1,7),said:'5 lần, giữ 15 giây, hằng ngày',src:['spine'],
 steps:['Chống hai tay và hai gối, siết bụng, lưng phẳng.','Đưa một tay ra trước và chân đối bên ra sau, giữ.','Hạ xuống rồi đổi bên.'],
 wrong:['Võng lưng.','Xoay hông khi nhấc chân.'],care:'Không tập khi không chống được cổ tay, vai hoặc gối.',muscles:['nhieu-chan','mong-lon','dai-nhat'],
 art:{hot:['ln','af'],box:[0,68,216,116],props:['floor'],go:'fn',poses:[{hip:[92,137],t:102,h:96,an:{to:[148,176],b:-1},af:{to:[152,176],b:-1},ln:{k:[90,176],to:[52,176],foot:-90},lf:{k:[94,176],to:[56,176],foot:-90}},{hip:[92,137],t:102,h:96,an:{to:[148,176],b:-1},af:[102,100],ln:[-96,-96],lf:{k:[94,176],to:[56,176],foot:-90}}]}})
add(4,'strength','bac-cau','Nằm ngửa nâng hông',{one:false,pos:'Nằm ngửa, gối co',gear:'Thảm',dose:dose(1,5,15,1,7),said:'5 lần, giữ 15 giây, hằng ngày',src:['spine'],
 steps:['Nằm ngửa, gối co, bàn chân rộng bằng hông.','Siết mông, nâng hông tới khi vai, hông và gối thẳng hàng.','Giữ, rồi hạ từ từ.'],
 wrong:['Ưỡn lưng quá mức.','Đẩy bằng cổ và vai.'],care:'Sau mổ cột sống hoặc gãy khung chậu: chỉ tập khi được phép.',muscles:['mong-lon','ban-gan','nhi-dau-dui'],
 art:{both:true,props:[bed],go:'ho',poses:[{...back,an:[86,88],af:[86,88]},{hip:[103,146],t:-64,h:-92,an:{to:[112,175],b:1},af:{to:[112,175],b:1},ln:{to:[146,174],b:1},lf:{to:[150,174],b:1}}]}})

// ---- 5 Hip
const side={hip:[100,164],t:-90,h:-90,front:true,flat:true,an:{k:[74,150],to:[92,172]},af:{k:[40,176],to:[28,166]}}
add(5,'strength','dang-hong-nam','Nằm nghiêng nhấc chân',{pos:'Nằm nghiêng, chân tập ở trên',dose:dose(3,10,5,1,3),said:'8 lần, tăng dần tới 12, giữ 5 giây, 2 đến 3 ngày mỗi tuần (trang gối của cùng nguồn: 3 hiệp × 20)',src:['hip','knee'],
 steps:['Nằm nghiêng, chân dưới co để giữ vững, chân trên duỗi thẳng.','Nhấc chân trên lên khoảng 45 độ, giữ.','Hạ xuống từ từ.'],
 wrong:['Xoay bàn chân ra ngoài để nhấc cao hơn.','Ngả người ra sau.'],care:'Sau thay khớp háng hoặc mổ cơ mông: chỉ tập khi được phép. Số hiệp ở đây là chọn giữa hai trang của nguồn.',muscles:['mong-nho','mong-be','cang-mac-dui'],
 art:{left:true,props:['floor'],go:'fn',poses:[{...side,ln:[90,90],lf:{k:[132,172],to:[106,177],foot:-90}},{...side,ln:[128,128],lf:{k:[132,172],to:[106,177],foot:-90}}]}})
add(5,'strength','vo-so','Mở gối khi nằm nghiêng (vỏ sò)',{pos:'Nằm nghiêng, gối gấp 90 độ',dose:dose(1,12,5,1,7),said:'10 đến 15 lần mỗi bên, giữ 5 giây, hằng ngày',src:['hip'],
 steps:['Nằm nghiêng, gối gấp khoảng 90 độ, hai bàn chân chạm nhau.','Giữ hai bàn chân sát nhau, mở gối trên lên.','Giữ, rồi khép xuống từ từ.'],
 wrong:['Lăn khung chậu ra sau.','Tách hai bàn chân.'],care:'Sau thay khớp háng: chỉ tập khi được phép.',muscles:['mong-nho','mong-lon','hinh-le'],
 art:{left:true,props:['floor'],go:'kn',poses:[{...side,ln:{k:[132,164],to:[108,173],foot:90},lf:{k:[133,172],to:[110,177],foot:90}},{...side,ln:{k:[126,134],to:[108,171],foot:90},lf:{k:[133,172],to:[110,177],foot:90}}]}})
add(5,'strength','dang-hong-dung','Đứng đưa chân sang bên',{pos:'Đứng vịn ghế hoặc bàn vững',gear:'Ghế vững',dose:dose(1,10,0,1,3),said:'10 lần mỗi chân, nâng trong 3 nhịp, hạ trong 5 nhịp, 3 ngày mỗi tuần',src:['balance'],
 steps:['Đứng thẳng, vịn chắc, chân rộng bằng hông.','Đưa chân sang bên trong 3 nhịp, thân vẫn thẳng.','Hạ xuống trong 5 nhịp.'],
 wrong:['Nghiêng thân sang bên kia.','Xoay mũi chân ra ngoài.'],care:'Người dễ ngã: có người đứng cạnh. Sau thay khớp háng: chỉ tập khi được phép.',muscles:['mong-nho','mong-be','cang-mac-dui'],
 cam:{joint:'hong',view:'front',from:8,to:25},
 art:{props:['floor','rail 142 92'],go:'fn',poses:[{...front,an:[-10,-6],af:{to:[140,90],b:1},ln:[-3,-3],lf:[2,1]},{...front,an:[-14,-10],af:{to:[140,90],b:1},ln:[-34,-34],lf:[2,1]}]}})
add(5,'stretch','gian-dui-sau','Nằm ngửa giãn cơ đùi sau',{pos:'Nằm ngửa',gear:'Khăn dài nếu cần',dose:dose(1,3,30,1,5),said:'2 đến 3 lần, giữ 30 đến 60 giây, 4 đến 5 ngày mỗi tuần',src:['knee','hip'],
 steps:['Nằm ngửa, gối co. Hai tay ôm sau đùi, đưa đùi lên.','Duỗi dần gối, kéo nhẹ chân về phía đầu.','Giữ khi thấy căng ở mặt sau đùi.'],
 wrong:['Đặt tay lên khớp gối để kéo.','Nhún giật.'],care:'Ngừng nếu đau hoặc tê lan từ lưng xuống chân, có thể do rễ thần kinh.',muscles:['ban-gan','ban-mang','nhi-dau-dui'],
 art:{props:[bed],go:'fn',poses:[{...back,ln:[178,85],an:{to:'tn',b:1},af:{to:'tn',b:1}},{...back,ln:[188,176],an:{to:'tn',b:1},af:{to:'tn',b:1}}]}})

// ---- 6 Knee
const long={hip:[64,166],t:-152,h:-170,an:[-30,-10],af:[-30,-10]}
add(6,'strength','go-goi','Gồng cơ đùi, ép gối xuống',{pos:'Nằm hoặc ngồi duỗi chân',gear:'Khăn cuộn',dose:dose(1,10,5,3,7),said:'khoảng 10 lần trong 2 phút, giữ 5 đến 10 giây, nghỉ 1 phút rồi lặp lại tới khi mỏi',src:['tkr'],
 steps:['Duỗi thẳng chân, có thể kê khăn cuộn dưới gối.','Siết cơ trước đùi, cố ép gối xuống.','Giữ, rồi thả lỏng.'],
 wrong:['Nhấc gót và cả chân lên.','Nín thở.'],care:'Hợp để tập sớm sau mổ. Báo bác sĩ nếu bắp chân sưng đau.',muscles:['thang-dui','rong-trong','rong-ngoai'],
 art:{props:['floor','roll 104 176','press 104 138'],poses:[{...long,ln:{k:[103,160],to:[142,174],foot:165},lf:{k:[106,170],to:[146,174],foot:165}},{...long,ln:{k:[104,167],to:[144,170],foot:180},lf:{k:[106,170],to:[146,174],foot:165}}]}})
add(6,'range','truot-got','Trượt gót gập gối',{pos:'Nằm ngửa trên giường',dose:dose(1,10,5,3,7),said:'lặp lại nhiều lần trong khoảng 2 phút, giữ 5 đến 10 giây',src:['tkr'],
 steps:['Nằm ngửa, chân duỗi thẳng.','Trượt gót về phía mông, gập gối hết mức còn chịu được, giữ.','Duỗi thẳng ra từ từ.'],
 wrong:['Để gối đổ vào trong hoặc ra ngoài.','Nhấc hông.'],care:'Sau mổ dây chằng, sụn chêm hoặc gãy quanh gối: góc gập tối đa do bác sĩ quy định.',muscles:['ban-gan','ban-mang','nhi-dau-dui'],
 art:{props:[bed],go:'kn',poses:[{...back,ln:{to:[184,174],b:1},lf:{to:[186,174],b:1},an:[90,90],af:[90,90]},{...back,ln:{to:[136,174],b:1},lf:{to:[186,174],b:1},an:[90,90],af:[90,90]}]}})
add(6,'strength','nang-chan-thang','Nâng thẳng chân',{pos:'Nằm ngửa, chân kia co',dose:dose(3,10,5,1,5),said:'3 hiệp × 10 lần, giữ 5 giây, 4 đến 5 ngày mỗi tuần',src:['knee','tkr'],
 steps:['Nằm ngửa, một chân co, chân tập duỗi thẳng.','Siết cơ đùi, nâng chân lên 15 đến 25 cm, giữ.','Hạ xuống từ từ.'],
 wrong:['Gối bị gập khi nâng.','Gồng cổ và vai.'],care:'Ngừng nếu đau thắt lưng.',muscles:['thang-dui','that-lung-lon'],
 art:{props:[bed],go:'fn',poses:[{...back,ln:[92,92],an:[90,90],af:[90,90]},{...back,ln:[118,118],an:[90,90],af:[90,90]}]}})
add(6,'strength','duoi-goi-ngoi','Ngồi duỗi gối',{pos:'Ngồi thẳng trên ghế',gear:'Ghế vững',dose:dose(3,10,5,1,5),said:'3 hiệp × 10 lần, giữ 5 giây, 4 đến 5 ngày mỗi tuần',src:['knee'],
 steps:['Ngồi thẳng lưng, đùi tựa hết lên ghế.','Siết cơ đùi, duỗi gối nâng bàn chân lên hết mức, giữ.','Hạ xuống từ từ.'],
 wrong:['Vung chân lấy đà.','Ngả lưng ra sau.'],care:'Sau mổ dây chằng chéo trước hoặc đau bánh chè: tầm duỗi có kháng trở do bác sĩ quy định.',muscles:['thang-dui','rong-trong','rong-ngoai','rong-giua'],
 cam:{joint:'goi',view:'side',from:65,to:20},
 art:{props:['floor',chair],go:'fn',poses:[{...sit,ln:[86,4],an:[8,30],af:[8,30]},{...sit,ln:[88,84],an:[8,30],af:[8,30]}]}})
add(6,'strength','ngoi-xom-nua','Ngồi xổm nửa chừng',{one:false,pos:'Đứng, chân rộng bằng vai, vịn nếu cần',gear:'Ghế để vịn',dose:dose(3,10,5,1,5),said:'3 hiệp × 10 lần, giữ 5 giây, 4 đến 5 ngày mỗi tuần',src:['knee'],
 steps:['Đứng chân rộng bằng vai, tay vịn hoặc đưa ra trước.','Hạ hông xuống khoảng 25 cm như sắp ngồi, dồn sức vào gót, giữ.','Đẩy qua gót để đứng lên.'],
 wrong:['Gối chụm vào trong.','Gập người ra trước quá nhiều.'],care:'Chỉ xuống tới mức gối không đau. Cần được phép chịu lực trên cả hai chân.',muscles:['thang-dui','rong-trong','rong-ngoai','mong-lon'],
 cam:{joint:'goi',view:'side',from:20,to:55},
 art:{both:true,props:['floor'],go:'ho',poses:[{...stand,an:[60,75],af:[60,75]},{hip:[73,116],t:158,h:165,an:[78,85],af:[78,85],ln:{to:[90,176],b:1},lf:{to:[94,176],b:1}}]}})
add(6,'strength','gap-goi-dung','Đứng gập gối ra sau',{pos:'Đứng vịn ghế',gear:'Ghế vững',dose:dose(3,10,5,1,5),said:'3 hiệp × 10 lần, giữ 5 giây, 4 đến 5 ngày mỗi tuần',src:['knee'],
 steps:['Đứng vịn ghế, hai gối sát nhau.','Gập gối, đưa gót về phía mông hết mức không đau, giữ.','Hạ xuống từ từ.'],
 wrong:['Đưa đùi ra trước.','Cúi người.'],care:'Sau mổ lấy gân đùi sau hoặc khâu sụn chêm: chỉ tập khi được phép.',muscles:['ban-gan','ban-mang','nhi-dau-dui','bung-chan'],
 cam:{joint:'goi',view:'side',from:20,to:75},
 art:{props:['floor','rail 134 92'],go:'fn',poses:[{...stand,an:{to:[132,90],b:-1},af:{to:[134,90],b:-1},ln:[0,-2]},{...stand,an:{to:[132,90],b:-1},af:{to:[134,90],b:-1},ln:[0,-88]}]}})
add(6,'strength','buoc-bac','Bước lên bậc',{pos:'Đứng trước bậc cao khoảng 15 cm',gear:'Bậc thấp, chỗ vịn',dose:dose(1,10,0,1,5),said:'10 lần trên bậc 15 cm, tăng độ cao khi khỏe hơn',src:['scope'],
 steps:['Đặt cả bàn chân bên tập lên bậc.','Đẩy qua chân đó để đứng lên bậc.','Bước xuống từ từ.'],
 wrong:['Bật bằng chân dưới sàn.','Gối chụm vào trong.'],care:'Cần được phép chịu hết lực trên chân này. Luôn có chỗ vịn.',muscles:['thang-dui','rong-trong','mong-lon'],
 art:{props:['floor','step 92 164'],go:'ho',box:[0,-20,180,206],poses:[{hip:[78,99],t:172,an:[10,22],af:[-6,8],ln:{to:[106,160],b:1},lf:{to:[70,176],b:1}},{hip:[106,81],t:180,an:[4,12],af:[4,12],ln:{to:[106,160],b:1},lf:{to:[112,160],b:1}}]}})

// ---- 7 Ankle and foot
add(7,'range','bom-co-chan','Gập duỗi cổ chân',{pos:'Nằm hoặc ngồi duỗi chân',dose:dose(1,30,0,5,7),said:'2 đến 3 phút, nhiều lần trong ngày, tới khi hết sưng',src:['tkr'],own:true,
 steps:['Nằm hoặc ngồi, thả lỏng chân.','Kéo mũi chân về phía mình hết mức.','Đạp mũi chân ra xa hết mức. Làm đều, không vội.'],
 wrong:['Chỉ cử động ngón chân.','Xoay cả chân.'],care:'Báo bác sĩ ngay nếu bắp chân sưng, đau, nóng một bên, có thể là cục máu đông.',muscles:['chay-truoc','bung-chan','dep'],
 art:{kind:'foot',poses:[{at:[18,120],shank:90,foot:196,toe:0},{at:[18,120],shank:90,foot:126,toe:0}]}})
add(7,'stretch','gian-bap-chan','Giãn bắp chân ở tường',{pos:'Đứng đối diện tường',dose:dose(2,4,30,1,6),said:'2 hiệp × 4 lần, giữ 30 giây, nghỉ 30 giây, 6 đến 7 ngày mỗi tuần',src:['knee','foot'],
 steps:['Chống tay lên tường, chân lành ở trước hơi gập, chân tập duỗi thẳng ở sau.','Giữ hai gót chạm sàn, đẩy hông về phía tường.','Giữ khi thấy căng bắp chân.'],
 wrong:['Nhấc gót sau.','Ưỡn lưng.'],care:'Sau mổ khâu gân gót: không giãn khi chưa được phép.',muscles:['bung-chan','dep'],
 art:{props:['floor','wall 156'],go:'ho',poses:[{hip:[88,102],t:170,h:172,an:{to:[152,66],b:-1},af:{to:[152,62],b:-1},ln:{to:[56,176],b:1},lf:{to:[114,176],b:1}},{hip:[98,106],t:166,h:168,an:{to:[152,66],b:-1},af:{to:[152,62],b:-1},ln:{to:[56,176],b:1},lf:{to:[114,176],b:1}}]}})
add(7,'strength','nhon-got','Nhón gót',{one:false,pos:'Đứng vịn ghế hoặc tường',gear:'Ghế vững',dose:dose(2,10,0,1,6),said:'2 hiệp × 10 lần, 6 đến 7 ngày mỗi tuần. Bắt đầu hai chân, sau đó một chân',src:['foot','knee'],
 steps:['Đứng vịn ghế, dồn đều lên hai chân.','Nhón gót lên cao hết mức.','Hạ gót từ từ. Khi khỏe hơn, tập một chân.'],
 wrong:['Ngả người ra trước.','Hạ gót rơi nhanh.'],care:'Sau khâu gân gót hoặc gãy cổ chân: chỉ tập khi được phép chịu lực.',muscles:['bung-chan','dep'],
 art:{both:true,props:['floor','rail 134 92'],go:'ho',poses:[{...stand,an:{to:[132,90],b:-1},af:{to:[134,90],b:-1}},{hip:[93,87],an:{to:[132,90],b:-1},af:{to:[134,90],b:-1},ln:{to:[93,166],foot:48},lf:{to:[97,166],foot:48}}]}})
add(7,'strength','keo-mui-chan-day','Kéo mũi chân với dây',{pos:'Ngồi duỗi thẳng chân',gear:'Dây thun tập',dose:dose(3,10,0,1,3),said:'3 hiệp × 10 lần, 3 ngày mỗi tuần',src:['foot'],
 steps:['Buộc dây vào chân bàn, vòng đầu kia qua mu bàn chân.','Giữ gối thẳng, kéo mũi chân về phía mình.','Trở về từ từ.'],
 wrong:['Gập gối để kéo.','Nhấc gót khỏi sàn.'],care:'Kiểm tra dây không bị nứt và chỗ buộc chắc.',muscles:['chay-truoc','duoi-ngon-chan-dai','duoi-cai-chan-dai'],
 art:{kind:'foot',props:['pull 178 104'],poses:[{at:[14,132],shank:90,foot:144,toe:0},{at:[14,132],shank:90,foot:196,toe:0}]}})
add(7,'strength','cuon-khan','Cuộn khăn bằng ngón chân',{pos:'Ngồi, bàn chân đặt phẳng',gear:'Khăn nhỏ',dose:dose(1,20,0,1,7),said:'20 lần, hằng ngày',src:['foot'],
 steps:['Ngồi, bàn chân đặt phẳng, khăn ở trước mũi chân.','Dùng các ngón chân bấu và cuộn khăn về phía mình.','Thả lỏng rồi làm tiếp.'],
 wrong:['Nhấc gót.','Kéo khăn bằng cả bàn chân.'],care:'Người mất cảm giác bàn chân: kiểm tra da sau khi tập.',muscles:['gap-ngon-chan-ngan','gap-ngon-chan-dai','giun-chan'],
 art:{kind:'foot',props:['towel'],poses:[{at:[66,24],shank:0,foot:90,toe:0},{at:[66,24],shank:0,foot:90,toe:-62}]}})

// ---- 8 Balance
add(8,'strength','ngoi-dung','Đứng lên ngồi xuống',{one:false,pos:'Ngồi giữa ghế, bàn chân đặt phẳng',gear:'Ghế vững tựa vào tường',dose:dose(1,10,0,1,3),said:'tối đa 10 lần, 3 ngày mỗi tuần. Dùng tay nếu cần',src:['balance'],
 steps:['Ngồi ra phía trước ghế, bàn chân hơi lùi vào.','Nghiêng người ra trước rồi đứng thẳng lên.','Chạm chân vào ghế rồi ngồi xuống từ từ.'],
 wrong:['Ngồi phịch xuống.','Gối chụm vào trong.'],care:'Người dễ ngã hoặc chóng mặt khi đứng: có người đứng cạnh.',muscles:['thang-dui','rong-ngoai','mong-lon'],
 cam:{joint:'goi',view:'side',from:65,to:20},
 art:{both:true,props:['floor','chair 78 132'],go:'ho',poses:[{hip:[78,126],t:172,an:[24,52],af:[24,52],ln:{to:[112,176],b:1},lf:{to:[116,176],b:1}},{hip:[110,97],t:180,an:[4,12],af:[4,12],ln:{to:[112,176],b:1},lf:{to:[116,176],b:1}}]}})
add(8,'balance','chan-noi-chan','Đứng chân trước chân sau',{pos:'Đứng cạnh chỗ vịn chắc',gear:'Bàn hoặc bệ bếp để vịn',dose:dose(1,1,10,1,3),said:'10 giây cho mỗi chân đứng trước, 3 ngày mỗi tuần',src:['balance'],
 steps:['Đứng cạnh chỗ vịn, nhìn thẳng.','Đặt một bàn chân ngay trước bàn chân kia, gót chạm mũi.','Giữ thăng bằng, rồi đổi chân.'],
 wrong:['Nhìn xuống chân.','Khóa cứng gối.'],care:'Người dễ ngã: có người đứng cạnh, luôn để tay gần chỗ vịn.',muscles:['mong-nho','dep','mac-dai'],
 art:{hot:['ln'],props:['floor','rail 134 92'],poses:[{hip:[88,97],an:[10,24],af:{to:[132,90],b:-1},ln:{to:[78,176]},lf:{to:[96,176]}},{hip:[88,97],an:[10,24],af:[30,60],ln:{to:[96,176]},lf:{to:[78,176]}}]}})
add(8,'balance','mot-chan','Đứng một chân',{pos:'Đứng cạnh chỗ vịn chắc',gear:'Ghế vững hoặc bệ bếp để vịn',dose:dose(1,3,10,1,6),said:'3 đến 5 lần, giữ tới 30 giây, 6 đến 7 ngày mỗi tuần. Sách thăng bằng bắt đầu ở 10 giây',src:['foot','balance'],
 steps:['Hai tay vịn, đứng thẳng.','Nhấc một chân khỏi sàn, đứng bằng chân cần tập.','Buông tay dần khi đã vững. Vịn lại ngay nếu chao đảo.'],
 wrong:['Nghiêng hông.','Tựa chân nhấc vào chân kia.'],care:'Người dễ ngã: có người đứng cạnh. Chỉ tập khi chân đứng được phép chịu hết lực.',muscles:['mong-nho','mac-dai','chay-sau'],
 art:{props:['floor','rail 142 92'],go:'ff',poses:[{...front,an:[-10,-6],af:{to:[140,90],b:1},ln:[-3,-2],lf:[3,2]},{...front,an:[-34,-40],af:{to:[138,88],b:1},ln:[2,1],lf:{k:[106,126],to:[104,152]}}]}})
export const byId=new Map(exercises.map(e=>[e.id,e]))
