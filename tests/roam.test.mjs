import test from 'node:test'
import assert from 'node:assert/strict'
import {Drive,sections} from '../src/track.js'
import {fleet} from '../src/fleet.js'
import {network,destination,cut,nearest} from '../src/network.js'
import {obstacle} from '../src/sites.js'
const maps=sections.map((_,i)=>i).filter(m=>m!==6),dt=1/120
test('each district connects to the start, both ends of every road meet their junctions',()=>{
  for(const m of maps){
    const net=network(m)
    assert.ok(net.length>20000&&net.nodes.filter(p=>p.links.length>=3).length>=30)
    assert.ok(destination(net,0,0).distances.every(Number.isFinite))
    for(const edge of net.edges){
      for(const [p,q] of [[edge.points[0],edge.u],[edge.points.at(-1),edge.v]])
        assert.ok(Math.hypot(p.x-q.x,p.z-q.z)<.00001)
    }
  }
})
test('truck clearance on road samples at centre and both lane offsets',()=>{
  const truck=fleet.find(c=>c.key==='truck')
  for(const m of maps){
    const net=network(m)
    for(const e of net.edges)for(const p of e.points)for(const off of [0,-1.65,1.65]){
      const hit=obstacle(net,p.x+off*p.dx,p.z+off*p.dz,p.a,truck)
      if(hit)assert.fail(sections[m]+' edge '+e.id+' blocked by '+hit.type)
    }
  }
})
test('manual steering takes either branch of the same junction and enters the coastal bridge',()=>{
  for(const [m,sign,turnZ] of [[0,-1,-80],[0,1,-80],[5,-1,-80],[4,1,-76]]){
    const d=new Drive()
    d.jump(0,m);d.speed=7
    for(let i=0;i<2000&&d.roam.z>turnZ;i++)d.step(dt,.04,0,0)
    for(let i=0;i<700;i++)d.step(dt,.124,0,d.heading*sign<(m===4?1.455:1.48)?sign:0)
    const r=d.roam
    assert.ok(!d.auto&&!r.dirt&&!r.blocked&&r.local.e!==r.net.spawn)
    assert.ok(r.x*sign>27&&Math.abs(r.z+88)<3&&d.speed>5)
    if(m===4)assert.ok(r.onBridge&&cut(m,r.x,r.z)>0)
  }
})
test('manual off-road travel, stopping at a building, reverse and nearest-road reset',()=>{
  const d=new Drive();d.jump(0,0)
  const r=d.roam
  // The centre of a tower faces this stretch of sidewalk.
  const q=r.net.spawn, z=q.u.z-15-(q.length-30)*.5/Math.floor((q.length-30)/26)
  r.z=z;r.update(d)
  d.heading=Math.PI/2;d.speed=10
  let dirt=false
  for(let i=0;i<550&&!r.blocked;i++){d.step(dt,.5,0,0);dirt||=r.dirt}
  assert.ok(dirt&&r.blocked&&d.speed===0)
  const x=r.x
  for(let i=0;i<120;i++)d.step(dt,0,1,0)
  assert.ok(d.speed<0&&r.x<x-1)
  const near=nearest(r.net,r.x,r.z,true)
  d.recover()
  assert.ok(!r.dirt&&!r.blocked&&d.speed===0&&Math.hypot(r.x-near.x,r.z-near.z)<2)
})
test('autopilot follows multi-turn itineraries and parks near the destination on all ten maps',()=>{
  for(const m of maps){
    const d=new Drive();d.jump(0,m)
    const r=d.roam
    const target=r.net.nodes.filter(p=>p.links.length>=3).sort((a,b)=>Math.hypot(b.x,b.z)-Math.hypot(a.x,a.z))[0]
    r.plan(target.x,target.z,d)
    const route=r.route()
    assert.ok(route.roads.length>=4&&route.distance>1400)
    d.setAuto(true)
    for(let j=0;j<65000&&d.auto;j++){
      const {x,z}=r
      d.step(dt,0,0,0)
      assert.ok(Math.hypot(x-r.x,z-r.z)<.5,'discontinuous turn '+m)
    }
    assert.ok(!d.auto&&r.completed&&!r.goal&&d.speed===0&&Math.hypot(r.x-target.x,r.z-target.z)<3)
    assert.ok(Math.abs(d.distance-route.distance)<8)
  }
})
test('leaving a route updates the path and cancelling a destination restores free driving',()=>{
  const d=new Drive();d.jump(0,0)
  const r=d.roam
  r.plan(-522,-88,d)
  const length=r.route().distance
  d.speed=12
  for(let i=0;i<1200;i++)d.step(dt,.05,0,0)
  assert.ok(r.z<-112&&Math.abs(r.x-1.92)<.001)
  assert.ok(r.route().distance>length-88&&r.route().roads[0].dir===-1)
  r.plan(null,null,d)
  assert.equal(r.route(),null)
})
