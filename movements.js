// What a movement is called, how far the joint goes and which muscles do it. Plain data, checked by
// movement-test.mjs. Ranges: American Academy of Orthopaedic Surgeons as listed by Physiopedia, "Range of
// Motion Normative Values" (the upper value where a span is given); fingers after the same academy.
// Joints are the letters of living.js, plus v for the hand turned aside at the wrist.
// A muscle is an id of knowledge.js, or id|part|name where only one part takes part.
const FRONT='delta|Clavicular part of deltoid muscle|cơ delta phần đòn',MIDDLE='delta|Acromial part of deltoid muscle|cơ delta phần cùng vai',BACK='delta|Scapular spinal part of deltoid muscle|cơ delta phần gai vai'
const UPPER='nguc-lon|Clavicular head of pectoralis major muscle|cơ ngực lớn phần đòn'
const biceps='nhi-dau',quads='thang-dui rong-trong rong-ngoai rong-giua',hams='ban-gan ban-mang nhi-dau-dui'
const split=s=>Array.isArray(s)?s:s.split(' ')
const two=(joint,place,plus,minus,groups)=>({joint,place,plus:{...plus,muscles:split(plus.muscles)},minus:{...minus,muscles:split(minus.muscles)},groups})
// name: the movement; state: how the joint stands on that side of neutral; range: normal end of it in degrees.
// groups: what the muscles of each side are called together.
export const movements={
 e:two('e','khuỷu',{name:'Gấp khuỷu',state:'gấp',range:150,muscles:['canh-tay',biceps,'canh-tay-quay']},{name:'Duỗi khuỷu',state:'duỗi',range:0,muscles:['tam-dau','khuyu']},['cơ gấp khuỷu','cơ duỗi khuỷu']),
 p:two('p','cẳng tay',{name:'Sấp cẳng tay',state:'sấp',range:80,muscles:'sap-tron sap-vuong'},{name:'Ngửa cẳng tay',state:'ngửa',range:80,muscles:['ngua',biceps]},['cơ sấp','cơ ngửa']),
 f:two('f','vai',{name:'Gấp vai (đưa tay ra trước)',short:'Gấp vai',state:'gấp',range:180,muscles:[FRONT,UPPER,'qua-canh-tay',biceps]},{name:'Duỗi vai (đưa tay ra sau)',short:'Duỗi vai',state:'duỗi',range:60,muscles:['lung-rong','tron-lon',BACK]},['cơ gấp vai','cơ duỗi vai']),
 a:two('a','vai',{name:'Dạng vai (đưa tay sang bên)',short:'Dạng vai',state:'dạng',range:180,muscles:[MIDDLE,'tren-gai']},{name:'Khép vai',state:'khép',range:30,muscles:'nguc-lon lung-rong tron-lon'},['cơ dạng vai','cơ khép vai']),
 w:two('w','cổ tay',{name:'Gấp cổ tay',state:'gấp',range:80,muscles:'gap-co-tay-quay gap-co-tay-tru gan-tay-dai'},{name:'Duỗi cổ tay',state:'duỗi',range:70,muscles:'duoi-co-tay-quay-dai duoi-co-tay-quay-ngan duoi-co-tay-tru'},['cơ gấp cổ tay','cơ duỗi cổ tay']),
 v:two('v','cổ tay',{name:'Nghiêng cổ tay về phía quay',short:'Nghiêng quay',state:'nghiêng quay',range:20,muscles:'gap-co-tay-quay duoi-co-tay-quay-dai duoi-co-tay-quay-ngan'},{name:'Nghiêng cổ tay về phía trụ',short:'Nghiêng trụ',state:'nghiêng trụ',range:30,muscles:'gap-co-tay-tru duoi-co-tay-tru'},['cơ nghiêng quay','cơ nghiêng trụ']),
 c:two('c','ngón tay',{name:'Gấp các ngón tay',state:'gấp',range:100,muscles:'gap-ngon-nong gap-ngon-sau'},{name:'Duỗi các ngón tay',state:'duỗi',range:0,muscles:'duoi-ngon duoi-tro duoi-ut giun-tay'},['cơ gấp ngón','cơ duỗi ngón']),
 h:two('h','hông',{name:'Gấp hông',state:'gấp',range:120,muscles:'that-lung-lon chau thang-dui may'},{name:'Duỗi hông',state:'duỗi',range:20,muscles:'mong-lon '+hams},['cơ gấp hông','cơ duỗi hông']),
 o:two('o','hông',{name:'Dạng hông',state:'dạng',range:40,muscles:'mong-nho mong-be cang-mac-dui'},{name:'Khép hông',state:'khép',range:20,muscles:'khep-dai khep-ngan khep-lon thon luoc'},['cơ dạng hông','cơ khép hông']),
 k:two('k','gối',{name:'Gấp gối',state:'gấp',range:135,muscles:hams+' bung-chan'},{name:'Duỗi gối',state:'duỗi',range:0,muscles:quads},['cơ gấp gối','cơ tứ đầu đùi']),
 d:two('d','cổ chân',{name:'Gập mặt mu bàn chân',short:'Gập mu chân',state:'gập mu',range:20,muscles:'chay-truoc duoi-ngon-chan-dai duoi-cai-chan-dai mac-ba'},{name:'Gập mặt lòng bàn chân (nhón gót)',short:'Gập lòng chân',state:'gập lòng',range:50,muscles:'bung-chan dep chay-sau'},['cơ gập mu chân','cơ gập lòng chân'])
}
// Joints to follow in each region, by region number. The trunk is not measured.
export const watched=['fa','efa','ep','pe','c','ho','hk','k','kd','d','','wv','d']
