import assert from 'node:assert/strict'
import {similarity} from './motion.js'
const grid=Array.from({length:9},(_,i)=>({x:i%3*14,y:Math.floor(i/3)*14}))
const project=({x,y})=>({x:1.06*x-.08*y+4,y:.08*x+1.06*y-5})
const moved=grid.map(project)
moved[1]=null;moved[3]={x:-80,y:22}
const fit=similarity(grid,moved)
assert(Math.abs(fit.turn-Math.atan2(.08,1.06))<1e-6)
assert(Math.abs(fit.map(grid[3]).x-project(grid[3]).x)<1e-6)
assert.equal(similarity(grid,moved.slice(0,3)),null)
console.log('Similarity fit OK')
