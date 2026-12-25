import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Drive,track,lap,sections,widths,starts,roadLimit} from '../src/track.js'
import {fleet} from '../src/fleet.js'
import {generate} from '../src/geometry.js'
import {district} from '../src/world.js'
import {tile,network} from '../src/network.js'
import {obstacle} from '../src/sites.js'
const dt=1/120
function vehicle(index,snow=0){
  const d=new Drive()
  d.select(index);d.jump(0,9);d.surface(0,snow)
  return d
}
test('all twelve vehicles have distinct acceleration, braking and turn response',()=>{
  assert.equal(fleet.length,12)
  const results=fleet.map((m,i)=>{
    const d=vehicle(i)
    let ticks=0
    for(;d.speed<100/3.6&&ticks<4800;ticks++)d.step(dt,1,0,0)
    assert.ok(d.speed>=100/3.6&&d.s<475)
    if(m.electric)assert.equal(d.gear,1)
    const braking=snow=>{
      const car=vehicle(i,snow)
      car.speed=100/3.6
      for(let j=0;j<2400&&car.speed>0;j++)car.step(dt,0,1,0)
      assert.equal(car.speed,0)
      return car.distance
    }
    const turn=vehicle(i);turn.speed=17
    for(let j=0;j<45;j++)turn.step(dt,0,0,.43)
    return {model:m.key,seconds:+(ticks*dt).toFixed(3),dry:+braking(0).toFixed(2),
      snow:+braking(1).toFixed(2),yaw:+turn.heading.toFixed(5)}
  })
  console.table(results)
  for(const k of ['seconds','yaw','dry'])assert.equal(new Set(results.map(x=>x[k])).size,12)
  assert.ok(results[11].seconds<results[3].seconds&&results[3].seconds<results[0].seconds)
  assert.ok(results[0].seconds<results[7].seconds)
  assert.ok(results.every(x=>x.dry<x.snow))
  assert.equal(Math.min(...results.map(x=>x.snow)),results[2].snow)
})
test('EV uses regenerative deceleration and no shifts, bike leans into bends',()=>{
  const [gas,ev,bike]=[0,1,8].map(i=>vehicle(i))
  for(const d of [gas,ev,bike]){
    d.speed=20
    for(let i=0;i<55;i++)d.step(dt,0,0,.28)
  }
  assert.ok(ev.speed<gas.speed&&ev.brake>.8&&ev.shift===0)
  assert.ok(bike.roll<-.08&&gas.roll>0)
})
test('each model has collision dimensions and can recover from a slide on every map',()=>{
  for(const i of fleet.keys())for(const m of sections.keys()){
    const d=vehicle(i)
    d.jump(starts[m],m);d.surface(.45,m===7?1:0)
    d.speed=24
    for(let j=0;j<390;j++){
      d.step(dt,j<80?1:0,0,j<140?-1:1,+(j>66&&j<120))
      assert.ok(Number.isFinite(d.s+d.offset+d.heading+d.speed))
      if(d.roam)assert.ok(!obstacle(d.roam.net,d.roam.x,d.roam.z,d.heading,d.model))
      else assert.ok(Math.abs(d.offset)<=roadLimit(d.at(d.s),d.urban,Math.sign(d.offset),d.heading,d.model)+.001)
    }
    d.recover()
    assert.equal(d.speed,0)
    if(d.roam)assert.ok(!d.roam.dirt&&d.roam.local.distance<2)
    else assert.equal(d.heading,0)
  }
})
test('map profiles, terrain buffers and road boundaries are independent and finite',()=>{
  assert.equal(sections.length,11)
  const profiles=new Set()
  for(let m=0;m<11;m++){
    const net=m===6?null:network(m)
    profiles.add(net?net.length:Infinity)
    for(const id of net?[tile(0,-48),tile(net.nodes[3].x,net.nodes[3].z)]:[-96,0,96,960,6720]){
      const pieces=net?district(id,1,m):generate(id,1)
      for(const {mesh} of pieces)assert.ok(mesh.pos.every(Number.isFinite)&&mesh.spec.every(Number.isFinite))
      const v=pieces[0].mesh.spec
      if(net&&id!==tile(0,-48))continue
      assert.ok(v.some((k,i)=>i%3===0&&k===0&&Math.abs(v[i+1]-widths[m])<.001))
    }
  }
  assert.equal(profiles.size,11)
})
test('circuit closes in both directions and scenery repeats at the line',()=>{
  for(let i=-4;i<lap;i+=17){
    const a=track(i,9),b=track(i+lap,9)
    for(const k of ['x','y','z','slope','bank','dx','dz','k'])assert.ok(Math.abs(a[k]-b[k])<1e-7)
  }
  const start=tile(0,-32)
  assert.deepEqual(district(start,1,9),district(start,1,9))
  const d=vehicle(11);d.jump(lap-50,9);d.setAuto(true)
  for(let i=0;i<700;i++)d.step(dt,0,0,0)
  assert.ok(d.s>lap&&d.impact===0&&d.roam.laps===1)
})
