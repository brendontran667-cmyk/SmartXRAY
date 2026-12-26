// Every muscle the lens calls superficial exists in the atlas under that name, and the rest counts as deep.
import assert from 'node:assert/strict'
import catalog from './catalog.js'
import {superficial,tierOf} from './lens.js'
import {MUSCLE} from './layers.js'
const names=new Set(Object.entries(catalog).filter(([k])=>/^(pecs|trap|glute|cuff|handM|handT|footM|deep|lat|scap|neckM|abs|hipM|armM|foreM|thighM|legM)\./.test(k)).flatMap(([,l])=>l.map(n=>n.replace(/\.[lr]$/,''))))
assert.deepEqual(superficial.filter(n=>!names.has(n)),[])
assert.equal(new Set(superficial).size,superficial.length)
const deep=[...names].filter(n=>tierOf(n,MUSCLE)===2)
for(const n of ['Supraspinatus muscle','Brachialis muscle','Flexor digitorum profundus','Gluteus medius muscle','Tibialis posterior muscle'])assert(deep.includes(n),n)
assert.equal(tierOf('Humerus',0),0);assert.equal(tierOf('Median nerve',4),3)
console.log(superficial.length+' superficial and '+deep.length+' deep muscles. OK')
