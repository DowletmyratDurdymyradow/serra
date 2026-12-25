import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {track, Drive, length, starts, roadLimit} from '../src/track.js'
import {DriveKeys,readControls} from '../src/controls.js'

function atEdge(urban,side,angle,speed){
  const d=new Drive()
  d.jump(urban?-24:6180,urban)
  d.heading=side*angle*Math.sign(speed)
  d.offset=side*(roadLimit(d.at(d.s),urban,side,d.heading)-.001)
  d.speed=speed
  return d
}
test('glancing impacts scrub speed and slide along either edge without bouncing',()=>{
  for(const urban of [false])for(const side of [-1,1])for(const speed of [25,-9]){
    const d=atEdge(urban,side,.21,speed)
    const start=d.s,offset=Math.abs(d.offset)
    for(let i=0;i<90;i++){
      const before=d.heading,energy=Math.hypot(d.speed,d.lateral)
      d.step(1/120,0,0,0)
      assert.ok(Math.abs(before-d.heading)<.03)
      assert.ok(Math.hypot(d.speed,d.lateral)<=energy+.001)
      assert.ok(d.offset*side>=offset-.06)
      assert.ok(Math.abs(d.offset)<=roadLimit(d.at(d.s),urban,side,d.heading)+.0001)
      if(!i)assert.ok(d.scrape>0&&d.impact>0&&Math.abs(d.speed)>.78*Math.abs(speed))
    }
    assert.ok((d.s-start)*Math.sign(speed)>Math.abs(speed)*.32)
    assert.ok(Math.abs(d.heading)<.07)
  }
})
test('a square impact stops, never creeps under power and releases in reverse',()=>{
  for(const side of [-1,1]){
    const d=atEdge(false,side,1.4,28)
    d.step(1/120,1,0,0)
    const start=d.s,offset=d.offset,dist=d.distance
    assert.ok(d.impact>.95&&d.speed===0)
    for(let i=0;i<240;i++)d.step(1/120,1,0,0)
    assert.ok(Math.abs(d.s-start)<.0001&&d.distance===dist&&d.speed===0)
    for(let i=0;i<90;i++)d.step(1/120,0,1,0)
    assert.ok(d.speed<0&&(offset-d.offset)*side>.7)
    d.jump(6240)
    assert.equal(d.scrape+d.impact,0)
  }
})
test('steering off the rail works in rain and snow without an automatic kick',()=>{
  for(const [wet,snow] of [[1,0],[0,1]]){
    const d=atEdge(false,1,.1,16)
    d.surface(wet,snow)
    for(let i=0;i<36;i++)d.step(1/120,1,0,1)
    const offset=d.offset
    for(let i=0;i<145;i++)d.step(1/120,0,0,-1)
    assert.ok(d.offset<offset-.45&&d.speed>4&&d.scrape<.01)
  }
})
test('holding throttle and steering into an edge slows the car without launching it across the road',()=>{
  for(const side of [-1,1])for(const surface of [[0,0],[1,0],[0,1]]){
    const d=new Drive()
    d.jump(6175);d.offset=side*1.65;d.speed=36;d.surface(...surface)
    let hit=false
    for(let frame=0;frame<360;frame++){
      const before=d.heading
      d.step(1/120,1,0,side)
      hit ||= d.impact>.04
      if(hit){
        assert.ok(d.offset*side>2.65)
        assert.ok(Math.abs(d.heading-before)<.025)
      }
    }
    assert.ok(hit&&d.speed<30&&d.speed>10&&d.scrape>.1)
    assert.ok(Math.abs(d.heading)<.01)
  }
})

test('a tap entirely between frames counts once, and blur discards it',()=>{
  const keys=new DriveKeys()
  keys.add('KeyA');keys.delete('KeyA')
  assert.deepEqual(readControls(keys,null),[0,0,-1,0])
  keys.pending.clear()
  assert.deepEqual(readControls(keys,null),[0,0,0,0])
  keys.add('Space');keys.clear()
  assert.deepEqual(readControls(keys,null),[0,0,0,0])
})

test('standard gamepad dead zone, analog steering, triggers and handbrake',()=>{
  const keys=new DriveKeys()
  const pad={mapping:'standard',axes:[.08],buttons:Array.from({length:8},()=>({value:.01,pressed:false}))}
  assert.deepEqual(readControls(keys,pad),[0,0,0,0])
  pad.axes[0]=-.66;pad.buttons[7].value=.52
  let [gas,brake,turn]=readControls(keys,pad)
  assert.ok(Math.abs(gas-.5)<.001&&brake===0&&turn<-.4&&turn>-.6)
  pad.buttons[7].value=0;pad.buttons[6].value=1;pad.buttons[0].pressed=true
  assert.deepEqual(readControls(keys,pad),[0,1,turn,1])
})

test('road joins stay smooth in both directions',()=>{
  let p=track(-2*length)
  for(let i=-2*length+1;i<=length*2;i++){
    const q=track(i)
    assert.ok(Math.abs(Math.hypot(q.x-p.x,q.z-p.z)-1)<.00001)
    assert.ok(Math.abs(p.a-q.a)<.028)
    assert.ok(q.y>8 && Math.abs(p.y-q.y)<.3)
    assert.ok(Math.abs(p.slope-q.slope)<.009)
    p=q
  }
  starts.forEach((v,i)=>assert.equal(track(v,i).map,i))
})
test('autopilot passes the generated road at all cruise settings',()=>{
  for(const cruise of [35,72,125]){
    const d=new Drive()
    d.cruise=cruise;d.setAuto(true)
    for(let i=0;i<80000&&d.s<length+1;i++){
      d.step(1/90,0,0,0)
      assert.ok(d.offset>1.25&&d.offset<2.1)
      assert.ok(d.speed>0&&Number.isFinite(d.s))
    }
    assert.ok(d.s>length)
  }
})
test('manual starts and resets stay stationary, even on downhill slopes',()=>{
  const d=new Drive()
  assert.equal(d.auto,false)
  for(const urban of [false,true])for(const start of [0,130,468,2350,5361]){
    d.speed=26;d.jump(start,urban)
    const heading=d.heading
    for(let i=0;i<360;i++)d.step(1/90,0,0,-1)
    assert.equal(d.s,start);assert.equal(d.speed,0);assert.equal(d.heading,heading)
  }
})
test('a straight wheel preserves world yaw and line on a winding road',()=>{
  const d=new Drive()
  for(const urban of [false]){
    d.jump(urban?190:6420,urban);d.offset=0
    const p=d.at(d.s),x=p.x+p.dx*d.offset,z=p.z+p.dz*d.offset
    d.speed=16
    for(let i=0;i<90;i++)d.step(1/90,1,0,0)
    const q=d.at(d.s)
    assert.ok(Math.abs(q.a+d.heading-p.a)<1e-8)
    const error=(q.x+q.dx*d.offset-x)*p.dx+(q.z+q.dz*d.offset-z)*p.dz
    assert.ok(Math.abs(error)<.065, 'cross-track error '+error)
    assert.ok(Math.abs(q.a-p.a)>.02)
  }
})
test('direct steering, coasting, handbrake, reverse and manual takeover',()=>{
  const d=new Drive();d.jump(0,true)
  d.setAuto(true)
  for(let i=0;i<210;i++)d.step(1/90,0,0,0)
  const v=d.speed
  d.step(1/90,0,0,-1)
  assert.ok(!d.auto&&d.steer<0&&d.heading<0)
  for(let i=0;i<36;i++)d.step(1/90,0,0,-1)
  assert.ok(d.offset<1.7&&d.speed<v)
  for(let i=0;i<240;i++)d.step(1/90,0,0,0,1)
  assert.equal(d.speed,0)
  const s=d.s
  for(let i=0;i<60;i++)d.step(1/90,0,1,0)
  assert.ok(d.s<s&&d.speed<0)
  for(let i=0;i<400;i++)d.step(1/90,0,0,0)
  assert.equal(d.speed,0)
})
test('manual release runs out of momentum and button S stops before reverse',()=>{
  const d=new Drive();d.jump(0,true);d.speed=20
  for(let i=0;i<1500;i++)d.step(1/90,0,0,0)
  assert.equal(d.speed,0)
  d.speed=15
  for(let i=0;i<129;i++)d.step(1/90,0,1,0)
  assert.equal(d.speed,0)
  for(let i=0;i<40;i++)d.step(1/90,0,1,0)
  assert.ok(d.speed<0)
})
test('manual car can drive off the street onto a sidewalk',()=>{
  const d=new Drive()
  d.jump(0,0)
  d.speed=8; d.heading=Math.PI/2
  for(let i=0;i<120;i++)d.step(1/120,0,0,0)
  assert.ok(d.roam.x>8&&d.roam.dirt)
  assert.equal(d.heading,Math.PI/2)
  assert.equal(d.auto,false)
})
test('handbrake increases yaw and tyre slip while slowing the car',()=>{
  const turn=hand=>{
    const d=new Drive();d.jump(0,true);d.speed=19
    for(let i=0;i<54;i++)d.step(1/120,0,0,1,hand)
    return d
  }
  const grip=turn(0),slide=turn(1)
  assert.ok(slide.heading>grip.heading&&slide.speed<grip.speed)
  assert.ok(Math.abs(slide.slip)>Math.abs(grip.slip)+.1)
})
test('autopilot is opt-in and handles the river district',()=>{
  const d=new Drive();d.jump(0,true);d.setAuto(true);d.cruise=125
  for(let i=0;i<24000;i++){
    d.step(1/90,0,0,0)
    // A smooth right turn cuts inside the meeting of two centrelines.
    const {local,blocked}=d.roam
    assert.ok(!blocked&&local.distance+d.model.width/2<local.e.w)
    if(local.s>10&&local.e.length-local.s>10)assert.ok(local.distance<2.1)
  }
  assert.ok(d.s>6200)
})
