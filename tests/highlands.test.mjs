import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {track, Drive, length, chunk, bridge, starts} from '../src/track.js'
import {generate} from '../src/geometry.js'

test('open road does not repeat the landmark route or the last 6.144 km',()=>{
  assert.equal(bridge(365),0)
  assert.equal(bridge(length+365),0)
  const profiles=new Set()
  for(let i=0;i<15;i++){
    const sample=Array.from({length:64},(_,j)=>track(i*length+chunk*j))
    profiles.add(sample.map(p=>p.k.toFixed(5)).join())
  }
  assert.equal(profiles.size,15)
})

test('every block connects after out-of-order queries in either direction',()=>{
  const first=[-29042,6240,77777,15523,-19,850112].map(s=>[s,track(s)])
  let straight=0,longest=0,left=0,right=0,gentle=0
  for(let s=-14000;s<120000;s++){
    const p=track(s), q=track(s+1)
    assert.ok(Math.abs(Math.hypot(q.x-p.x,q.z-p.z)-1)<1e-6)
    assert.ok(Math.abs(q.a-p.a)<.028&&Math.abs(q.slope-p.slope)<.009)
    assert.ok(Math.abs(q.bank-p.bank)<.009&&Math.abs(q.y-p.y)<.31)
    if(s<length)continue
    straight=Math.abs(p.k)<1e-7?straight+1:0
    longest=Math.max(straight,longest)
    if(p.k<-.016)left++
    if(p.k>.016)right++
    if(Math.abs(p.k)>.001&&Math.abs(p.k)<.005)gentle++
  }
  assert.ok(longest>130&&left>500&&right>500&&gentle>2000)
  for(const [s,p] of first)assert.deepEqual(track(s),p)
})

test('the worker can regenerate the same geometry and local coordinates stay precise',()=>{
  const start=chunk*4278
  const a=generate(start,2)
  generate(-chunk*86,0)
  const b=generate(start,2)
  assert.deepEqual(b,a)
  for(const {mesh} of b){
    assert.ok(mesh.pos.every(n=>Number.isFinite(n)&&Math.abs(n)<800))
    assert.ok(mesh.spec.every(Number.isFinite))
  }
  const c=generate(start+chunk,0)
  const p=track(start),q=track(start+chunk)
  for(const lane of [-4.72,4.72]){
    const seam=(data,atEnd)=>{
      const {spec,pos}=data[0].mesh
      const i=spec.findIndex((v,i)=>i%3===0&&v===0&&Math.abs(spec[i+1]-lane)<.001&&
        Math.abs(spec[i+2]-(start+chunk)%576)<.001)
      assert.ok(i>=0)
      const origin=atEnd?p:q
      return [origin.x+pos[i],pos[i+1],origin.z+pos[i+2]]
    }
    const edge=seam(a,true),next=seam(c,false)
    assert.ok(edge.every((v,i)=>Math.abs(v-next[i])<.0001))
  }
})

test('speed and weather change turning radius and stopping distance',()=>{
  const brake=[],turn=[]
  for(const [wet,snow] of [[0,0],[1,0],[0,1]]){
    const d=new Drive()
    d.surface(wet,snow);d.jump(starts[6]);d.speed=100/3.6
    for(let i=0;i<1200&&d.speed>0;i++)d.step(1/120,0,1,0)
    assert.equal(d.speed,0)
    brake.push(d.distance)
    d.jump(starts[6]);d.speed=25
    const offset=d.offset
    for(let i=0;i<90;i++)d.step(1/120,0,0,-1)
    turn.push(offset-d.offset)
    assert.ok(d.skid>.6&&d.roll<0)
    d.jump(starts[6])
    assert.equal(d.roll+d.pitch+d.slip+d.yawRate+d.lateral+d.skid,0)
  }
  assert.ok(brake[0]<brake[1]&&brake[1]<brake[2]&&brake[2]>1.7*brake[0])
  assert.ok(turn[0]>turn[1]&&turn[1]>turn[2])
  console.log('100-0 km/h, dry / rain / snow in metres',brake.map(x=>x.toFixed(1)))
  const radius=speed=>{
    const d=new Drive()
    d.jump(starts[6]);d.speed=speed
    for(let i=0;i<60;i++)d.step(1/120,0,0,-1)
    return d.speed**2/Math.abs(d.sideForce)
  }
  assert.ok(radius(30)>radius(15)*2.5)
})

test('countersteering after a short handbrake slide recovers grip',()=>{
  const d=new Drive()
  d.jump(0,true);d.speed=19
  for(let i=0;i<43;i++)d.step(1/120,0,0,-1,1)
  assert.ok(d.slip>.09)
  for(let i=0;i<18;i++)d.step(1/120,0,0,1)
  for(let i=0;i<120;i++)d.step(1/120,0,0,0)
  assert.ok(Math.abs(d.slip)<.03&&Math.abs(d.yawRate)<.05)
  assert.ok(d.impact===0&&d.speed>5)
})

test('autopilot holds its lane for 20 km of generated bends on snow',()=>{
  const d=new Drive()
  d.setAuto(true);d.jump(starts[6]);d.surface(0,1);d.cruise=125
  for(let i=0;i<170000&&d.s<starts[6]+20000;i++){
    d.step(1/90,0,0,0)
    assert.ok(d.offset>1.2&&d.offset<2.1&&d.impact===0&&d.speed>0)
  }
  assert.ok(d.s>=starts[6]+20000)
})
