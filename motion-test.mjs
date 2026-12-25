import assert from 'node:assert/strict'
import {smoothPose,similarity} from './motion.js'
let old=[],maxLag=0
for(const dt of [16,33,67])for(const x of [.21,.23,.30,.45,.42,.35,.34]){
 const actual=[{x,y:.4,z:0,visibility:1}]
 old=smoothPose(actual,old,dt,960,720)
 maxLag=Math.max(maxLag,Math.abs(old[0].x-x)*960)
}
assert(maxLag<2.89)
assert.equal(smoothPose([{x:.5,y:.4,z:0}],[{x:.2,y:.3,z:0,visibility:0}],16,960,720)[0].x,.5)
const grid=Array.from({length:9},(_,i)=>({x:i%3*14,y:Math.floor(i/3)*14}))
const project=({x,y})=>({x:1.06*x-.08*y+4,y:.08*x+1.06*y-5})
const moved=grid.map(project)
moved[1]=null;moved[3]={x:-80,y:22}
const fit=similarity(grid,moved)
assert(Math.abs(fit.turn-Math.atan2(.08,1.06))<1e-6)
assert(Math.abs(fit.map(grid[3]).x-project(grid[3]).x)<1e-6)
assert.equal(similarity(grid,moved.slice(0,3)),null)
console.log('Max synthetic screen lag in px:',maxLag)
