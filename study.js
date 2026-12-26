// The page for studying: every scenario of all regions, and the unknown case. In the camera view of a region the tool
// Tình huống has those of that region only.
import {startCase,startMystery} from './cases-panel.js'
import {finder,finderFrame} from './finder.js'
import {setLayers,regionName} from './trauma.js'
export const studyHome=finderFrame('Tìm tình huống, ví dụ: bàn tay rủ, ACL, gãy xương','<button class="mystery">Ca bí ẩn: đoán chẩn đoán</button>','Tình huống giả định để dạy và học, đã được AI đối chiếu với tài liệu y khoa, chưa được bác sĩ duyệt.')
export function wireStudy(){
 const root=document.querySelector('#study'),secret=root.querySelector('.mystery')
 const list=finder(root,{
  pick:c=>[['Mở','',()=>{setLayers([0]);startCase(c.id)}]],
  second:c=>c.aka||'',
  changed:region=>{secret.textContent='Ca bí ẩn'+(region>=0?' vùng '+regionName(region).toLowerCase():'')+': đoán chẩn đoán'}
 })
 secret.onclick=()=>{setLayers([0]);startMystery(list.region)}
}
