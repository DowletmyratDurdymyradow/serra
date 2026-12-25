import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Drive,sections} from '../src/track.js'
import {fleet} from '../src/fleet.js'
import {gradeAt,rideHeight,nearest} from '../src/network.js'

test('all wheelbases enter and leave a shoulder continuously, both directions',()=>{
  for(const m of sections.keys()){
    if(m===6)continue
    for(const [index,model] of fleet.entries()){
      const d=new Drive();d.select(index);d.jump(0,m)
      const r=d.roam,w=r.net.spawn.w
      for(const side of [-1,1])for(const dir of [-1,1]){
        d.heading=dir*side*Math.PI/2
        let old,oldVerge,exits=0
        for(let i=-60;i<=60;i++){
          r.x=side*(w+i*.05*dir);r.z=m===9?-41:0
          r.update(d)
          const rig=r.cameraPlane(.01,i===-60),p=r.pose(d,0)
          const y=rig.y-8.18*rig.bank*side*dir
          if(old){
            if(old.dirt!==r.dirt)exits++
            const key=model.key+' on '+sections[m]
            assert.ok(Math.abs(p.y-old.y)<.018,key)
            assert.ok(Math.abs(y-old.camera)<.022,key)
            assert.ok(Math.abs(p.slope-old.slope)<.01,key)
            assert.ok(Math.abs(r.verge-oldVerge)<.09,key)
          }
          old={y:p.y,camera:y,slope:p.slope,dirt:r.dirt}
          oldVerge=r.verge
        }
        assert.equal(exits,1)
        assert.ok(dir===1?r.verge>.95:r.verge<.05,model.key+" map "+m+" side "+side)
      }
    }
  }
})
test('outer wheel on a bridge never samples the sea floor',()=>{
  const d=new Drive();d.select(7);d.jump(0,4)
  const r=d.roam
  r.x=62;r.z=-88;d.heading=Math.PI/2
  const n=nearest(r.net,r.x,r.z)
  r.z+=n.e.w-.05;r.update(d)
  assert.ok(r.onBridge&&!r.dirt&&Math.abs(r.y-gradeAt(4,r.x,r.z))<.11)
  assert.ok(Math.abs(r.bank)<.1&&Math.abs(r.slope)<.1)
})
test('intersections use the full width of overlapping approaches',()=>{
  const d=new Drive();d.jump(0,0)
  const net=d.roam.net
  const junction=net.nodes.find(p=>p.links.length===4&&new Set(p.links.map(e=>e.w)).size===2)
  const n=nearest(net,junction.x+6,junction.z+6)
  assert.ok(n.margin>0)
  assert.equal(rideHeight(net,junction.x+6,junction.z+6,n),7.065)
})
test('the camera holds its pose on pause and resets immediately with a new vehicle position',()=>{
  const d=new Drive();d.jump(0,3)
  const r=d.roam,p={...r.cameraPlane(1/60,true)}
  r.x+=1;r.update(d)
  assert.deepEqual(r.cameraPlane(0,false),p)
  const next=r.cameraPlane(0,true)
  assert.equal(next.y,r.y);assert.notEqual(next.x,p.x)
})


test('chase camera stays stable at 30 Hz when tyres hit the edge in succession',()=>{
  for(const map of sections.keys()){
    if(map===6)continue
    for(const model of fleet.keys()){
      const d=new Drive();d.select(model);d.jump(0,map)
      const r=d.roam
      for(const side of [-1,1])for(const dir of [-1,1]){
        for(const speed of [8,22])for(const angle of [.24,.62,1.1]){
          d.heading=side*dir*angle
          let last
          for(let t=-3.5;t<3.5;t+=speed*Math.sin(angle)/30){
            r.x=side*(r.net.spawn.w+t*dir)
            r.z=(map===9?-41:0)-t/Math.tan(angle)
            r.update(d)
            const p=r.cameraPlane(1/30,!last)
            const pitch=p.slope*Math.cos(d.heading)+p.bank*Math.sin(d.heading)
            const y=p.y-pitch*8.18
            if(last){
              // Allow steady vertical travel along a mountain slope.
              const rise=(p.x-last.x)*last.bank-(p.z-last.z)*last.slope
              assert.ok(Math.abs(y-last.y-rise)<.03,sections[map]+' '+fleet[model].key)
            }
            last={...p,y}
          }
        }
      }
    }
  }
})
