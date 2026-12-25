import * as T from 'three'
import {point,Drive,starts,widths,firstMap,clamp,damp,smooth,bridge,wrapAngle,lampSpacing,lampPhase,lampPosition} from './track.js'
import {uniforms,uniform,makeSky,updateSky,weather} from './sky.js'
import {sites} from './sites.js'
import {key,tileSize} from './network.js'
import {visitWeather} from './climate.js'
import {Landscape} from './land.js'
import {shadowRenderer} from './shaders.js'
import {createCar,repaint} from './car.js'
import {Sound} from './sound.js'
import {setup} from './ui.js'
import {precipitation,flock,driftingLeaves,tyreSpray,tyreTracks} from './fx.js'
import {reflections,roofReflection,bodyReflection} from './reflections.js'


import {grade} from './grade.js'
import {DriveKeys,readControls} from './controls.js'
const canvas=document.querySelector('#game')
async function init(){
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
renderer.autoClear=true
const scene=new T.Scene(), camera=new T.PerspectiveCamera(52,1,.34,1800)
camera.rotation.order='YXZ'
camera.layers.enable(1)
camera.layers.enable(2)
uniform('frameHeight',720)
const view=new T.Vector3()
const drive=new Drive()
drive.jump(starts[firstMap],firstMap)
// Keep the car, cameras and all GPU geometry close to zero on long trips.
// Integer 2 km steps retain the phases of the repeated terrain textures.
let anchorX=0,anchorZ=0
const track=s=>{
  const p=drive.at(s)
  p.x-=anchorX;p.z-=anchorZ
  return p
}
weather(visitWeather[firstMap],true)
const loader=new T.TextureLoader()
const maps={canopy:'SERRA_ASSET_CANOPY',blades:'SERRA_ASSET_VERGE',birches:'SERRA_ASSET_BIRCH',turf:'SERRA_ASSET_TURF',stones:'SERRA_ASSET_WALL',bark:'SERRA_ASSET_BARK',grit:'SERRA_ASSET_GRIT',cloudsMap:'SERRA_ASSET_CLOUDS',signs:'SERRA_ASSET_SIGNS',front:'SERRA_ASSET_FRONT',leaves:'SERRA_ASSET_TREES',rockTex:'SERRA_ASSET_ROCK',strata:'SERRA_ASSET_NORMAL',grassTex:'SERRA_ASSET_GROUND',asphalt:'SERRA_ASSET_ASPHALT'}
const [peaks]=await Promise.all([
  loader.loadAsync('data:image/png;base64,PEAKSMAP'),
  ...Object.entries(maps).map(async([key,b64])=>{
    const t=await loader.loadAsync('data:image/webp;base64,'+b64)
    t.wrapS=t.wrapT=T.RepeatWrapping
    if(['turf','stones','bark','grit','cloudsMap'].includes(key))t.wrapS=t.wrapT=T.MirroredRepeatWrapping
    t.anisotropy=['asphalt','stones','turf','grit','birches'].includes(key)?4:1
    uniform(key,t)
  })])
let car=createCar(drive.model)
const garage=new Map([[0,car]])
const landscape=new Landscape(),audio=new Sound(),particles=precipitation(),birds=flock()
landscape.map=firstMap
const shadows=shadowRenderer(renderer,landscape.scene)
const reflection=reflections(renderer,landscape.scene)
const leaves=driftingLeaves(),spray=tyreSpray(),tracks=tyreTracks()
const sky=makeSky(peaks),renderFrame=grade(renderer)
const roof=roofReflection(renderer,landscape.scene,sky)
const bodyProbe=bodyReflection(renderer,landscape.scene,sky)
scene.add(landscape.scene,car.root,sky,particles,birds.birds,leaves,spray.points,tracks.mesh)
// Warm shared shader programs and texture uploads before the first frame.
function prepareRoutes(){
  const preview=new T.Scene()
  const g=new T.BufferGeometry()
  preview.add(new T.Mesh(g,landscape.material),new T.Mesh(g,landscape.foliage),
    new T.Points(g,landscape.glows),new T.Mesh(sky.geometry,sky.material),birds.birds.clone())
  renderer.compileAsync(preview,camera).catch(e=>console.warn('Shader warm-up',e))
    .finally(()=>g.dispose())
  for(const name of ['peaks','leaves','grassTex','rockTex','strata'])renderer.initTexture(uniforms[name].value)
}
let mode=0, quality=2, scale=1, still=false, yaw, orbit=0,elevation=0, refreshing=true
let last=0, time=0, keys=new DriveKeys(), automatic=true, look=0, photo=false
let samples=0, duration=0, start=true, cooldown=1, steady=0
let baseFov=48
let film=false, shot=0, fly=0, opening=true
let limited=false, nextFrame=0, speedFov=0, actuallyMoved=false
const filmAim=new T.Vector3(),filmPos=new T.Vector3(),filmRotation=new T.Quaternion(),filmEuler=new T.Euler(0,0,0,'YXZ')
function flyCamera(p,dt,rig){
  shot+=dt
  const t=shot*Math.PI/30
  const wave=.5-.5*Math.cos(t)
  const lift=smooth(.09,1,wave)
  const dist=6.45+Math.max(0,drive.model.length-4.6)+14*wave+.8*Math.sin(3*t)
  const u=track(drive.s-dist)
  if(rig){u.y=rig.y-rig.forward*dist;u.bank=rig.across}
  fly=damp(fly,drive.roam?.onBridge?1:0,1.36,dt)
  const span=drive.urban||drive.map===3||drive.map===9?1:0
  const lean=Math.sin(1.5*t+.32)
  const side=(lean*(1.86+lift*2.3)+fly*14.5)*(1-span)+span*(-1.57+lean*1.95)
  const height=2.04+Math.max(0,drive.model.height-1.53)+(lift*15.5+fly*7.6)*(1-span)+span*(1.3*lift+.78*fly)
  filmPos.set(...point(u,1.3+side,height))
  const weight=smooth(0,2.4,shot)
  camera.position.lerp(filmPos,weight)
  const focus=track(drive.s+2.1*lift)
  if(rig)focus.y=rig.y+rig.forward*2.1*lift
  filmAim.set(...point(focus,drive.roam?0:drive.offset,drive.model.height*.44))
  const pitch=Math.atan2(camera.position.y-filmAim.y,Math.hypot(camera.position.x-filmAim.x,camera.position.z-filmAim.z))
  const roll=.22*(rig?.across??p.bank)+.018*Math.sin(t*2)
  const yaw=Math.atan2(filmAim.x-camera.position.x,camera.position.z-filmAim.z)
  filmEuler.set(-pitch+.19-.062*lift+.055*span,-yaw,roll,'YXZ')
  camera.quaternion.slerp(filmRotation.setFromEuler(filmEuler),weight)
}
function resize(){
  camera.aspect=innerWidth/innerHeight
  const pixels=innerWidth*innerHeight
  // Base the adaptive step on the actual buffer, even on a 4K or Retina display.
  const dpi=quality===4?Math.min(devicePixelRatio*1.36,Math.sqrt(8294400/pixels))*scale/1.36
    :Math.min(devicePixelRatio*scale,Math.sqrt([900000,1450000,2800000,8294400][quality]/pixels))
  renderer.setSize(Math.round(innerWidth*dpi),Math.round(innerHeight*dpi),false)
  uniforms.frameHeight.value=canvas.height
  camera.fov=baseFov+speedFov+clamp((1.39-camera.aspect)*28,0,30)
  camera.updateProjectionMatrix()
}
resize()
addEventListener('resize',resize)
function jump(s,map=drive.map){
  if(typeof map==='boolean')map=map?0:6
  if(map!==drive.map){landscape.clear();landscape.map=map}
  opening=false
  actuallyMoved=true
  drive.jump(s,map)
  baseFov=drive.urban?52:48;speedFov=0;resize()
  spray.reset();tracks.reset()
  yaw=undefined;refreshing=true
  cooldown=1.5;samples=duration=steady=0
  orbit=elevation=0
}
function setMode(i){ mode=i;orbit=elevation=0;opening=false }
const ui=setup(drive,keys,audio,{
  camera:setMode,jump,
  vehicle(i){
    scene.remove(car.root)
    drive.select(i)
    if(!garage.has(i))garage.set(i,createCar(drive.model))
    car=garage.get(i)
    scene.add(car.root)
    yaw=undefined;orbit=elevation=0
    tracks.reset();spray.reset();refreshing=true
  },
  film(v){film=v;shot=fly=0;if(!v)orbit=elevation=0},
  pause(v){still=v;last=0},
  recover(){
    drive.recover();yaw=undefined;refreshing=true;orbit=elevation=0
    spray.reset();tracks.reset()
  },
  quality(q,cap){
    automatic=q===0
    limited=q===5||cap
    quality=automatic?2:q-1
    scale=[.64,.85,1,1.28,1.36][quality]
    nextFrame=0
    samples=duration=steady=0;cooldown=2
    refreshing=true;resize()
  },
  photo(){photo=true},
  orbit(a,h){
    opening=false
    orbit=(orbit+a)%(Math.PI*2)
    if(Math.abs(orbit)>Math.PI)orbit-=Math.sign(orbit)*2*Math.PI
    elevation=clamp(elevation+h,mode===1?-.6:-.108,mode===1?.65:1.05)
    look=time+.9
  }
})
function checkSpeed(dt){
  if((!automatic&&quality!==4)||still||!dt)return
  if(cooldown>0){cooldown-=dt;return}
  duration+=dt;samples++
  if(duration<(quality===4?1.65:2.2))return
  const fps=samples/duration*(limited?2:1)
  samples=duration=0
  if(quality===4){
    // Preserve the lighting model on slower devices. Only reduce the
    // supersampling rate after sustained misses of the 33 ms deadline.
    const floor=Math.min(1,scale*Math.sqrt(1843200/(canvas.height*canvas.width)))
    if(fps<57&&scale>floor+.01){
      scale=Math.max(floor,scale*(fps<50?.805:.91))
      resize();cooldown=1.2
    }
    return
  }
  // Different thresholds on the way up and down avoid repeatedly resizing
  // the WebGL buffer when a scene is just on the edge of the frame budget.
  steady=fps>59.2?steady+1:0
  if(fps<54.5&&scale>.78&&quality>0){
    scale=Math.max(.78,scale-.11)
    resize();cooldown=3.2
  }else if(fps<49&&quality){
    quality--;refreshing=true;resize();cooldown=4
  }else if(fps<47&&scale>.6){
    scale=Math.max(.6,scale-.09)
    resize();cooldown=4
  }else if(steady>=6){
    steady=0
    if(quality<2&&scale>=.78){quality++;refreshing=true;resize()}
    else if(scale<1){scale=Math.min(1,scale+.055);resize()}
    cooldown=4
  }
}
function savePhoto(){
  canvas.toBlob(blob=>{
    if(!blob)return
    const a=document.createElement('a')
    a.href=URL.createObjectURL(blob)
    a.download='SERRA-'+Date.now()+'.png'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),20000)
    ui.notify('Кадр сохранён')
  },'image/png')
}
function step(dt){
  const input=readControls(keys)
  drive.surface(uniforms.wet.value,uniforms.snow.value)
  if(dt&&input.some(Boolean)&&film)ui.exitFilm()
  if(dt&&(drive.auto||input.some(Boolean)))actuallyMoved=true
  for(let left=dt;left>0;left-=1/120)drive.step(Math.min(1/120,left),...input)
  const urban=drive.urban
  const absolute=drive.at(drive.s)
  if(Math.abs(absolute.z-anchorZ)>7200||Math.abs(absolute.x-anchorX)>7200||refreshing){
    const x=Math.round(absolute.x/2000)*2000
    const z=Math.round(absolute.z/2000)*2000
    if(x!==anchorX||z!==anchorZ){
      anchorX=x;anchorZ=z
      landscape.scene.position.set(-x,0,-z)
      spray.reset();tracks.reset();refreshing=true
    }
  }
  const model=drive.model
  uniforms.routeId.value=drive.map
  uniforms.roadWidth.value=widths[drive.map]
  uniforms.footprint.value.set(model.bike?.34:model.width*.59,model.length*.56,model.base*.5)
  uniforms.urban.value=+(drive.map===5)
  uniforms.reverse.value=+(drive.speed<0)
  uniforms.velocity.value=Math.abs(drive.speed)
  const fov=damp(speedFov,smooth(4,46,Math.abs(drive.speed))*8,4,dt)
  if(Math.abs(fov-speedFov)>.007){
    camera.fov+=fov-speedFov;speedFov=fov;camera.updateProjectionMatrix()
  }
  time+=dt
  const p=track(drive.s)
  uniforms.moor.value=p.moor||0
  const pos=point(p,drive.roam?0:drive.offset)
  car.root.position.set(...pos)
  const relative=drive.roam?0:drive.heading
  const heading=p.a+relative
  const gradeAlong=p.slope*Math.cos(relative)+p.bank*Math.sin(relative)
  const gradeAcross=p.bank*Math.cos(relative)-p.slope*Math.sin(relative)
  car.root.rotation.set(gradeAlong,-heading,gradeAcross,'YXZ')
  uniforms.carPos.value.copy(car.root.position)
  uniforms.ahead.value.set(Math.sin(heading),gradeAlong,-Math.cos(heading)).normalize()
  uniforms.braking.value=drive.brake
  uniforms.clock.value=time
  uniforms.detail.value=quality
  if(drive.roam&&urban){
    const lights=[]
    for(let ix=Math.floor((p.x-54)/tileSize);ix<=Math.floor((p.x+54)/tileSize);ix++)
      for(let iz=Math.floor((p.z-54)/tileSize);iz<=Math.floor((p.z+54)/tileSize);iz++)
        for(const o of sites(drive.roam.net,key(ix,iz)).out)if(o.type==='lamp')
          lights.push({o,d:(o.x-p.x)**2+(o.z-p.z)**2})
    lights.sort((a,b)=>a.d-b.d)
    uniforms.lamps.value.forEach((v,i)=>{
      const o=lights[i]?.o
      if(o)v.set(o.x-o.dx*o.h*2.4-anchorX,o.y+7.75,o.z-o.dz*o.h*2.4-anchorZ)
      else v.set(0,-500,0)
    })
  }else{
  const nearest=Math.round((drive.s-lampPhase)/lampSpacing)
  uniforms.lamps.value.forEach((v,i)=>{
    const s=(nearest+i-1)*lampSpacing+lampPhase
    if(drive.map===6)v.set(...lampPosition(track(s)))
    else if(urban)v.set(...point(track(s),-4,7))
    else v.set(0,-500,0)
  })
  }
  spray.update(drive,dt)
  tracks.update(drive,track)
  car.update(drive.speed,drive.brake,drive.roll,dt,drive.wheel,drive.pitch)
  if(actuallyMoved)opening=false
  if(opening){
    orbit=(urban?.208:0)*smooth(.51,1.28,camera.aspect)
  }else if(!ui.dragging&&time>look&&(!debug||!still)){
    orbit=damp(orbit,0,actuallyMoved?3.8:4.5,dt);elevation=damp(elevation,0,4.5,dt)
  }
  const rig=drive.roam?.cameraPlane(dt,yaw===undefined)
  if(rig){
    rig.forward=rig.slope*Math.cos(heading)+rig.bank*Math.sin(heading)
    rig.across=rig.bank*Math.cos(heading)-rig.slope*Math.sin(heading)
  }
  const lookTurn=track(drive.s+10).k
  const target=drive.auto?p.a+relative*.43+lookTurn*1.7:heading+drive.slip*.44
  yaw=yaw===undefined?target:yaw+wrapAngle(target-yaw)*(1-Math.exp(-dt*(drive.auto?5.8:8.6)))
  const backwards=keys.active('ShiftLeft')||keys.active('ShiftRight')
  if(dt)keys.pending.clear()
  const angle=yaw+orbit+(backwards?Math.PI:0)
  const angleMode=film?0:mode
  const extra=Math.max(0,model.height-1.52)
  // Tighten the two chase views for the detailed models, easing back at speed.
  const close=quality===4&&!film&&drive.roam&&!model.bike?smooth(1.15,1.65,camera.aspect)*(1-.57*smooth(0,8,speedFov)):0
  let dist=[8.18-close*1.18,0,11.8,6.42-close*.67][angleMode]+(model.length-4.7)*.58+extra*1.29+clamp(1.28-camera.aspect,0,1)*2.3
  const h=[2.84-.44*close,1.26,5.14,1.91-.18*close][angleMode]+extra*1.17
  car.root.visible=angleMode!==1
  const camY=rig?rig.y-car.root.position.y:0
  const grade=rig?rig.slope*Math.cos(angle)+rig.bank*Math.sin(angle):track(drive.s-dist*.5*Math.cos(angle-p.a)).slope*Math.cos(angle-p.a)+p.bank*Math.sin(angle-p.a)
  if(angleMode===1){
    camera.position.copy(car.root.position).addScaledVector(uniforms.ahead.value,1.14)
    camera.position.y+=h+camY+(rig?1.14*(rig.forward-uniforms.ahead.value.y):0)
    camera.rotation.set((rig?.forward??gradeAlong)-.056+elevation,-heading-orbit-(backwards?Math.PI:0),(rig?.across??gradeAcross)*.7-drive.roll*.36,'YXZ')
  }else{
    const shift=Math.sin(elevation)*dist
    dist*=Math.cos(elevation)
    camera.position.copy(car.root.position)
    camera.position.x-=Math.sin(angle)*dist
    camera.position.y+=h+camY-grade*dist+shift+drive.impact*.058*Math.sin(time*52)
    camera.position.z+=Math.cos(angle)*dist
    const shoulder=angleMode===0&&!film?(urban?(drive.auto?.63-lookTurn*38:.42):drive.auto?-.13-lookTurn*22:-.1)*Math.cos(orbit)*clamp(camera.aspect-.48):0
    camera.position.x-=Math.cos(angle)*shoulder
    camera.position.z-=Math.sin(angle)*shoulder
    const lift=angleMode===0&&innerHeight<510&&camera.aspect>1.3?.048:0
    const pitch=[.143-.025*close,0,.218,.065-.007*close][angleMode]+extra*.044+.97*elevation-drive.pitch*.21+lift
    camera.rotation.set(grade-pitch,-angle-Math.atan(shoulder/dist)*.78,(rig?.across??p.bank)*.26+drive.roll*.21,'YXZ')
  }
  if(film)flyCamera(p,dt,rig)
  particles.setQuality(quality)
  if(drive.roam)landscape.updateArea(drive.roam,quality,refreshing)
  else landscape.update(drive.s,quality,refreshing)
  landscape.animate(time)
  uniforms.valley.value=(1-uniforms.snowfall.value)*Math.max(p.valley*(1-Number(!!drive.roam?.onBridge)),(uniforms.autumn.value*.64+uniforms.spring.value*.49)*(1-.65*Number(!!drive.roam?.onBridge)))
  leaves.visible=uniforms.valley.value>.005
  birds.birds.visible=uniforms.night.value<.4&&uniforms.rain.value<.5&&uniforms.snowfall.value<.5
  if(birds.birds.visible)birds.update(p,time)
  view.copy(car.root.position).addScaledVector(uniforms.ahead.value,31)
  const direct=(1-uniforms.night.value)*(1-uniforms.overcast.value)
  shadows(view,quality>=1&&direct>.15,refreshing||landscape.shadeDirty,quality,car.root)
  landscape.shadeDirty=false
  reflection(camera,car.root,quality>=2,refreshing)
  roof(car.root,quality===1&&car.root.visible,refreshing)
  // The cube is only 384 px per face. Omit room parallax and the outer
  // PCF ring there, retaining both on the full-size camera pass.
  if(quality===4)uniforms.detail.value=3
  bodyProbe(car.root,quality,refreshing)
  uniforms.detail.value=quality
  refreshing=false
}
const debug=location.hash.startsWith('#test')
const frames=[]
function frame(now){
  if(document.hidden){
    last=nextFrame=0
    requestAnimationFrame(frame)
    return
  }
  if(limited||ui.paused){
    const interval=1000/(ui.paused?15:30)
    if(now<nextFrame-2&&!photo&&last){
      requestAnimationFrame(frame)
      return
    }
    nextFrame=Math.max(now-interval*.55,Math.min(now+2,nextFrame))+interval
    if(!last)nextFrame=now+interval
  }else nextFrame=0
  const elapsed=last?(now-last)*.001:0
  last=now
  const dt=Math.min(.1,elapsed)
  checkSpeed(Math.min(.25,elapsed))
  updateSky(ui.paused?0:dt*ui.skyRate)
  step(still?0:dt)
  renderFrame(scene,camera,quality)
  if(photo){photo=false;savePhoto()}
  ui.update(now,still?0:elapsed)
  if(start){
    start=false
    document.getElementById('start').remove()
    document.getElementById('hud').hidden=false
    last=0
  }
  audio.update(drive,uniforms,ui.paused,film?0:mode)
  if(debug){
    frames.push(elapsed*1000)
    window.test={drive,frames,jump,weather:ui.changeSky,setMode,repaint,renderer,camera,uniforms,ui,audio,scale,quality,limited,car,landscape,shot(t,b=0){film=true;shot=t;fly=b},orbit(a){orbit=a},get still(){return still},set still(v){still=v}}
  }
  requestAnimationFrame(frame)
}
still=debug
document.addEventListener('visibilitychange',()=>{
  last=0;keys.clear()
  if(document.hidden)audio.ctx?.suspend()
  else if(audio.enabled)audio.ctx?.resume()
})
canvas.addEventListener('webglcontextrestored',()=>{refreshing=true;prepareRoutes()})
prepareRoutes()
requestAnimationFrame(frame)
}
init().catch(e=>{console.error(e); document.body.innerText='Не удалось запустить игру. Проверьте аппаратное ускорение WebGL 2 в браузере.'})
