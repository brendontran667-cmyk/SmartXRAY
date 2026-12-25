const names={
 'Manubrium of sternum':'Cán ức','Body of sternum':'Thân xương ức','Xiphoid process':'Mỏm mũi kiếm',
 'Right atrium':'Tâm nhĩ phải','Left atrium':'Tâm nhĩ trái','Right ventricle':'Tâm thất phải','Left ventricle':'Tâm thất trái',
 'Ascending aorta':'Động mạch chủ lên','Aortic arch':'Cung động mạch chủ','Superior vena cava':'Tĩnh mạch chủ trên','Pulmonary trunk':'Thân động mạch phổi',
 'Trachea':'Khí quản','Liver':'Gan','Gallbladder':'Túi mật','Stomach':'Dạ dày','Pancreas':'Tụy','Spleen':'Lá lách','Diaphragm':'Cơ hoành',
 'Clavicle':'Xương đòn','Scapula':'Xương bả vai','Duodenum':'Tá tràng','Jejunum':'Hỗng tràng',
 'Ascending colon':'Đại tràng lên','Transverse colon':'Đại tràng ngang','Descending colon':'Đại tràng xuống','Sigmoid colon':'Đại tràng sigma','Vermiform appendix':'Ruột thừa',
 'Kidney':'Thận','Suprarenal gland':'Tuyến thượng thận','Renal pelvis':'Bể thận','Ureter':'Niệu quản',
 'External intercostal muscles':'Cơ gian sườn ngoài','Internal intercostal muscles':'Cơ gian sườn trong',
 'Clavicular head of pectoralis major muscle':'Cơ ngực lớn · phần đòn','Sternocostal head of pectoralis major muscle':'Cơ ngực lớn · phần ức sườn','(Abdominal part of pectoralis major muscle)':'Cơ ngực lớn · phần bụng','Pectoralis minor muscle':'Cơ ngực bé','Rectus abdominis muscle':'Cơ thẳng bụng',
 'Bile duct':'Ống mật','Pancreatic duct':'Ống tụy','renal vein':'Tĩnh mạch thận','renal artery':'Động mạch thận','main bronchus':'Phế quản chính','pulmonary artery':'Động mạch phổi','coronary artery':'Động mạch vành'
}
const ordinal='first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth'.split(' ')
export function label(name){
 const side=/\.r$|^Right |right lung/.test(name)?' phải':/\.l$|^Left |left lung/.test(name)?' trái':''
 const key=name.replace(/\.[rl]$/,'').replace(/^(Right|Left) /,'')
 if(names[name])return names[name]
 if(names[key])return names[key]+side
 if(key.endsWith(' rib')){
  const number=ordinal.indexOf(key.toLowerCase().split(' ').at(-2))+1
  return (key.startsWith('Costal')?'Sụn sườn ':'Xương sườn ')+number+side
 }
 if(key.endsWith(' lung'))return 'Thùy '+({Superior:'trên',Middle:'giữa',Inferior:'dưới'})[key.split(' ')[0]]+' phổi'+side
 return name.replace('Intervertebral disc','Đĩa đệm').replace('Vertebra','Đốt sống')
}
export const presets=[
 ['Tổng quan',[0,1,2,3,4,5,6,7,8,9,10,12,13,14]],
 ['Xương và sụn',[0,8,9,10]],['Cơ ngực và bụng',[7,15,16,17]],
 ['Tim và phổi',[1,2,7]],['Tiêu hóa',[3,4,5,12,13,18]],['Thận và mạch thận',[11,14]],
 ['Ngoại tổng quát',[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18]],
 ['Lồng ngực · tim phổi',[0,1,2,7,8,9,10,15,16]],
 ['Bụng tổng quát',[3,4,5,6,11,12,13,14,17,18]],
 ['Bụng trên · gan mật tụy',[3,4,5,6,18]],
 ['Bụng dưới · ruột và chậu',[12,13]],
 ['Thận · tiết niệu',[11,14]],
 ['Mạch lớn',[1,11]],
 ['Thành bụng',[17]],
 ['Cơ hoành',[7]]
]
