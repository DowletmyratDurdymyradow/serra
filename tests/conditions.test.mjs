import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Drive} from '../src/track.js'
import {savedClimates,choices,climate} from '../src/climate.js'
import {weather,uniforms,updateSky} from '../src/sky.js'

test('light, rain and snow blend continuously even during a second weather change',()=>{
  weather({time:2,weather:4,season:1},true)
  weather({time:4,weather:5,season:3})
  updateSky(.9)
  const {rain,snowfall,night,sun,haze}=uniforms
  assert.ok(rain.value>.4&&rain.value<.6&&snowfall.value>.4&&snowfall.value<.6)
  const color=haze.value.clone(),r=rain.value
  weather({time:5,weather:5,season:3})
  assert.equal(rain.value,r)
  assert.deepEqual(haze.value,color)
  for(let i=0;i<120;i++){
    updateSky(1/60)
    assert.ok(Math.abs(sun.value.length()-1)<1e-6)
  }
  assert.equal(snowfall.value,1);assert.equal(rain.value,0);assert.equal(night.value,1)
  const clear=climate({time:5,weather:0,season:3})
  assert.ok(haze.value.b>clear.palette[2][2])
  assert.ok(uniforms.density.value>clear.values.density)
})

test('144 combinations preserve independent light, precipitation and ground cover',()=>{
  const car=new Drive(),seen=new Set()
  for(const time of choices.time.keys())for(const season of choices.season.keys())for(const weather of choices.weather.keys()){
    const {values:v,palette}=climate({time,season,weather})
    assert.equal(v.night>.5,time>=4)
    assert.equal(v.midnight,+(time===5))
    assert.equal(v.autumn,+(season===2))
    assert.equal(v.spring,+(season===0))
    assert.equal(v.snow,+(season===3))
    assert.equal(v.snowfall,+(weather===5))
    assert.equal(v.rain>0,weather===3||weather===4)
    assert.ok(Object.values(v).every(Number.isFinite))
    assert.ok(palette.flat().every(c=>c>=0&&c<=1))
    car.surface(v.wet,v.snow)
    assert.ok(car.grip>=.33&&car.grip<=1)
    seen.add(JSON.stringify(v))
  }
  assert.equal(seen.size,144)
})
test('invalid preferences fall back per setting and per route',()=>{
  const defaults=savedClimates(),saved=savedClimates([{time:5,weather:90,season:'3',aurora:0}])
  assert.deepEqual(saved[0],{...defaults[0],time:5})
  assert.deepEqual(saved.slice(1),defaults.slice(1))
  assert.equal(saved.length,11)
})
test('automatic gears follow load with hysteresis and recover after stopping',()=>{
  const car=new Drive(),gears=new Set(),drops=[]
  for(let i=0;i<1450;i++){
    car.speed=Math.min(45,i/25)
    const previous=car.gear
    car.transmission(1/120,1)
    assert.ok(car.rpm>=850&&car.rpm<6750)
    if(car.gear!==previous)drops.push(car.rpm)
    gears.add(car.gear)
  }
  assert.ok(drops.every(r=>r>5450))
  for(let i=0;i<200;i++){car.transmission(1/120,0);gears.add(car.gear)}
  assert.equal(gears.size,6)
  for(let i=0;i<750;i++){
    car.speed=24+Math.sin(i*.09)*.16
    car.transmission(1/120,.24)
    if(i===200)car.held=car.gear
    if(i>200)assert.equal(car.gear,car.held)
  }
  car.jump(6240,false)
  assert.equal(car.gear,1);assert.equal(car.rpm,850);assert.equal(car.throttle,0)
  for(let i=0;i<120;i++)car.step(1/120,0,1,0)
  assert.ok(car.speed<0&&car.rpm>1200&&car.throttle>.3)
})
