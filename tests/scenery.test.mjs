import {test} from 'node:test'
import assert from 'node:assert/strict'
import {district} from '../src/world.js'
import {network} from '../src/network.js'
import {sites} from '../src/sites.js'

function renderTile(map,level){
  const groups=district(-1,level,map),materials=new Set(),flora=new Set()
  for(const {mesh,foliage,glow} of groups){
    assert.equal(mesh.color.length,mesh.pos.length)
    assert.equal(mesh.spec.length,mesh.pos.length)
    assert.ok(mesh.pos.every(Number.isFinite)&&mesh.spec.every(Number.isFinite))
    if(glow)continue
    assert.equal(mesh.pos.length%9,0)
    for(let i=foliage?2:0;i<mesh.spec.length;i+=3)(foliage?flora:materials).add(mesh.spec[i])
  }
  return {materials,flora,draws:groups.length}
}
test('city blocks have glazing, doors, fountains and separate leaf clusters',()=>{
  for(const map of [0,5]){
    const {materials,flora,draws}=renderTile(map,4)
    for(const id of [25,26,27,28,29,30])assert.ok(materials.has(id))
    for(const id of [40,41,42,43])assert.ok(flora.has(id))
    if(map===5)assert.ok(materials.has(17)&&renderTile(map,1).materials.has(17))
    assert.ok(draws<=4,'geometry must remain batched by tile')
  }
})
test('near trees use separate branch clusters without changing collision geometry',()=>{
  for(const map of [1,3,7]){
    const objects=sites(network(map),-1).out
    const positions=()=>objects.map(({type,x,y,z,w,d})=>[type,x,y,z,w,d])
    const before=positions()
    const near=renderTile(map,4),far=renderTile(map,0)
    assert.ok(near.flora.has(map===1?40:44))
    assert.ok(![...far.flora].some(v=>v>=40))
    assert.deepEqual(positions(),before)
  }
})
