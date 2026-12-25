import { random, clamp, smooth, bridge } from './track.js'
import bank from '../assets/powertrain.json'

// Mono PCM at 32 kHz. Each region was pitch-tracked from a different
// passage of Performance Cars (muted.io, CC0), then looped in crank phase.
function instruments(ctx){
  const bytes=atob('SERRA_ASSET_POWERTRAIN')
  const pcm=Int16Array.from({length:(bytes.length-44)/2},(_,i)=>
    bytes.charCodeAt(i*2+44)|(bytes.charCodeAt(i*2+45)<<8))
  let j=0
  return bank.map(([hz,size])=>{
    const buffer=ctx.createBuffer(1,size,32000),data=buffer.getChannelData(0)
    for(let i=0;i<size;i++)data[i]=pcm[j++]/32768
    return {hz,buffer}
  })
}
const noiseSeed=random(14701)
function texture(ctx,duration,drops=false){
  const sr=ctx.sampleRate,b=ctx.createBuffer(2,Math.ceil(duration*sr),sr)
  for(let c=0;c<2;c++){
    const x=b.getChannelData(c)
    if(!drops){
      for(let j=0;j<x.length;j++)x[j]=noiseSeed()*2-1
      continue
    }
    // A sparse layer of rain impacts. Each one has its own size and decay.
    for(let i=0;i<duration*160;i++){
      const start=Math.floor(noiseSeed()*x.length),size=noiseSeed()
      const freq=820+2700*(1-size),decay=325-199*size,amp=.51*noiseSeed()**3
      for(let j=0;j<sr*.057;j++){
        const t=j/sr
        x[(start+j)%x.length]+=amp*Math.exp(-t*decay)*(.21*Math.sin(6.28*freq*t)+noiseSeed()-.5)
      }
    }
  }
  return b
}

export class Sound {
  volume=.7
  engineLevel=.85
  roadLevel=.72
  ambienceLevel=.75
  musicLevel=.3
  music=false
  enabled=false
  start(){
    if(this.ctx)return
    const ctx=this.ctx=new AudioContext(),rand=random(245)
    const gain=(out,v=0)=>{
      const g=ctx.createGain()
      g.gain.value=v;g.connect(out);return g
    }
    const filter=(out,type,f,q=.64)=>{
      const node=ctx.createBiquadFilter()
      node.type=type;node.frequency.value=f;node.Q.value=q;node.connect(out);return node
    }
    const pan=(out,v)=>{
      const node=ctx.createStereoPanner();node.pan.value=v;node.connect(out);return node
    }
    const sample=(out,b,rate=1,loop=true,when=0)=>{
      const s=ctx.createBufferSource()
      s.buffer=b;s.playbackRate.value=rate;s.loop=loop
      s.connect(out);s.start(when);return s
    }
    this.master=gain(ctx.destination)
    const limiter=ctx.createDynamicsCompressor()
    limiter.threshold.value=-8;limiter.knee.value=9;limiter.ratio.value=10
    limiter.attack.value=.003;limiter.release.value=.16;limiter.connect(this.master)
    const mix=filter(limiter,'highpass',33)
    const engine=gain(mix),road=gain(mix),outside=gain(mix),music=gain(mix)
    const exhaust=filter(engine,'lowpass',1900)
    const note=gain(exhaust)
    const air=gain(outside,1)
    // Short, asymmetric early reflections from road, walls and railings.
    const echo=gain(filter(engine,'lowpass',2400))
    for(const [time,side,amount] of [[.009,-.68,.28],[.018,.61,.21],[.078,-.94,.134],[.124,.93,.09]]){
      const d=ctx.createDelay(.2);d.delayTime.value=time
      exhaust.connect(d);d.connect(gain(pan(echo,side),amount))
    }
    const samples=instruments(ctx)
    const trim=[.84,1,.84,.99,1,.89,.93,.83,.71]
    const loops=samples.slice(0,9).map(({buffer,hz},i)=>{
      const env=gain(note),s=sample(env,buffer)
      return {level:env.gain,pitch:s.playbackRate,hz,center:i===0?41:hz}
    })
    // Low exhaust orders underneath the field recordings keep the body
    // of the sound continuous when crossing between adjacent RPM bands.
    const crank=ctx.createOscillator(),rumble=gain(filter(engine,'lowpass',590))
    crank.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(13),
      Float32Array.of(0,.07,.48,-.17,.88,.2,-.25,.1,.24,.04,.13,.06,.12)))
    crank.connect(rumble);crank.start()
    const rubber=gain(road),squeal=sample(rubber,samples[9].buffer)
    const noise=texture(ctx,4.35)
    const layer=(out,f,type='bandpass',q=.72,src=noise)=>{
      const v=gain(out),eq=filter(v,type,f,q)
      const s=sample(eq,src,.94+rand()*.13)
      return {level:v.gain,freq:eq.frequency,rate:s.playbackRate}
    }
    const wind=layer(road,450,'lowpass'),roll=layer(road,213,'bandpass',1.5)
    const grit=layer(road,1090,'bandpass',1.3),scrub=layer(road,760,'bandpass',2)
    const spray=layer(road,3850),intake=layer(note,620,'bandpass',1.4)
    const drizzle=layer(air,2640),drops=layer(air,2480,'lowpass',.7,texture(ctx,5.17,true))
    const gust=layer(air,405,'bandpass',1.29),surf=layer(air,1020)
    const street=layer(air,150,'bandpass',1.9)
    const metal=pan(road,0),rub=layer(metal,625,'bandpass',2.6)
    const roof=layer(air,1090,'bandpass',1.05,texture(ctx,6.05,true))
    const wash=layer(air,485,'lowpass')
    const hit=(out,vol,pitch=1,delay=0,side=0)=>{
      sample(gain(pan(out,side),vol),samples[10].buffer,pitch,false,ctx.currentTime+delay)
    }
    const tone=(out,when,from,to,vol,attack,length,side)=>{
      const osc=ctx.createOscillator(),env=gain(pan(out,side)),g=env.gain
      osc.frequency.setValueAtTime(from,when)
      osc.frequency.exponentialRampToValueAtTime(to,when+length)
      g.setValueAtTime(0,when);g.linearRampToValueAtTime(vol,when+attack)
      g.exponentialRampToValueAtTime(.00001,when+length)
      osc.connect(env);osc.start(when);osc.stop(when+length+.01)
    }
    const thump=(vol,side,delay=0)=>{
      const t=ctx.currentTime+delay
      tone(road,t,125,42,vol,.005,.26,side)
      hit(road,vol*.65,.54+rand()*.18,delay,side)
    }
    let previousGear=0,lastImpact=0,lastPedal=0,nextBird=.7,lastJoint=null,lastHand=0
    const motor=gain(mix),inverter=ctx.createOscillator()
    motor.gain.value=0;inverter.connect(motor);inverter.start()
    const score=musicScore(ctx,music,tone,gain,rand)
    this.mixFrame=(car,u,paused,camera)=>{
      if(!this.enabled)return
      const t=ctx.currentTime
      const set=(param,x,tau=.056)=>param.setTargetAtTime(x,t,tau)
      set(this.master.gain,this.volume*(paused?.35:1),.027)
      set(engine.gain,(car.model.electric?0:1)*this.engineLevel*(camera===2?.68:camera===1?.84:1))
      set(road.gain,this.roadLevel*(camera===1?1.23:1))
      set(outside.gain,this.ambienceLevel)
      set(music.gain,this.music?this.musicLevel:0)
      if(this.music)score(t)
      const speed=paused?0:Math.abs(car.speed),v=speed/42,move=clamp(speed/7)
      const city=+car.urban,wet=u.wet.value,snow=u.snow.value,rain=u.rain.value
      const night=u.night.value,coast=+(car.map===4||car.map===10),flakes=u.snowfall.value
      const shifting=paused?0:smooth(0,.135,car.shift),load=paused?0:car.throttle*(1-.89*shifting)
      set(motor.gain,car.model.electric?move*(.024+.048*load)*this.engineLevel:0)
      set(inverter.frequency,86+speed*14)
      const rpm=(paused||car.model.electric?850:car.rpm)*(car.model.bike?1.43:car.model.mass>3000?.78:1)+Math.sin(t*6.2)*14+Math.sin(t*3.3)*8
      const hz=rpm/20,high=clamp((rpm-850)/5400)
      const weights=loops.map((s,i)=>Math.exp(-.5*(Math.log(hz/s.center)/(i<3?.22:.173))**2))
      const power=1/Math.hypot(...weights)
      loops.forEach(({pitch,level,hz:base},i)=>{
        set(pitch,clamp(hz/(i===0?41:base),.59,1.79),.026)
        set(level,weights[i]*power*trim[i],.035)
      })
      set(note.gain,(.19+.128*high+.56*load)*(1-.34*shifting)*(1-.11*flakes),.027)
      set(crank.frequency,hz*.25,.029)
      set(rumble.gain,.068+.15*load+.044*high)
      set(intake.freq,430+high*890)
      set(intake.level,load*(.033+.095*high))
      set(exhaust.frequency,(camera===1?.72:1)*(790+920*high+load*(3330+2180*high)))
      set(echo.gain,.45+city*.94+.16*coast)
      if(!paused&&previousGear&&previousGear!==car.gear&&speed>5&&car.shift>0){
        hit(engine,.13,.69+rand()*.09)
        if(car.gear>previousGear&&car.throttle>.62)hit(engine,.18,1.06,.054,-.3)
      }
      if(!paused&&lastPedal>.65&&car.throttle<=.65&&high>.58&&!car.shift){
        hit(engine,.15,.89,.06,.25);hit(engine,.085,.71,.17,-.3)
      }
      previousGear=car.gear;lastPedal=car.throttle
      const slip=move*clamp(Math.max(car.handbrake,car.skid,Math.abs(car.slip)*2.3))
      const shoulder=car.roam?Math.max(car.roam.verge,car.map===1?.9:0):smooth(2.86,3.44,Math.abs(car.offset))
      set(wind.level,v**1.42*.52);set(wind.freq,230+v*390)
      set(roll.level,move*(.18+v*.48+shoulder*.24)*(1-.29*snow))
      set(roll.freq,154+v*160);set(roll.rate,.68+v*.62)
      set(grit.level,move*(.027+v*.083+shoulder*.063+snow*.068))
      set(grit.freq,920+speed*10+snow*730)
      set(spray.level,move*wet*(.037+.087*v))
      set(scrub.level,slip*(.22+.07*snow));set(scrub.freq,870-310*snow+70*Math.sin(t*22))
      set(rubber.gain,slip**1.4*.53*(1-.82*snow)*(1-.47*wet))
      set(squeal.playbackRate,.67+.27*v+.12*slip+.035*Math.sin(t*25))
      set(metal.pan,.74*Math.sign(car.offset))
      set(rub.level,move*car.scrape*(.45+.4*v)*(.88+.12*Math.sin(t*75)),.026)
      set(rub.freq,421+v*555+111*Math.sin(t*19))
      if(!paused&&car.impact>lastImpact+.023)thump(.19+car.impact*.69,Math.sign(car.offset)*.64)
      if(!paused&&car.handbrake>.35&&lastHand<=.35)hit(road,.13,1.57,0,-.26)
      lastImpact=car.impact;lastHand=car.handbrake
      const joint=car.roam?.onBridge?Math.floor(car.s/32):null
      if(joint!==null&&lastJoint!==null&&Math.abs(joint-lastJoint)===1&&speed>3){
        thump(.055+.08*v,-.24);thump(.045+.06*v,.19,car.model.base/speed)
      }
      lastJoint=joint
      const swell=.86+.095*Math.sin(t*.91)+.076*Math.sin(t*.29)
      set(drizzle.level,rain*(.085+.068*rain)*swell)
      set(drops.level,rain*(.72-.31*v));set(drops.freq,2390+rain*670-490*v)
      set(roof.rate,.57+.125*rain);set(roof.level,rain**2*(camera===1?1.1:.74))
      set(wash.level,rain**2*(.168+.21*v)*swell)
      set(gust.level,(.103+.06*snow+.13*flakes+.04*rain)*(.77+.19*Math.sin(t*1.44)+.16*Math.sin(t*.41)))
      set(gust.freq,270+snow*74+flakes*117+71*Math.sin(t*.85))
      set(street.level,.25*city)
      set(surf.level,coast*(.049+.024*Math.sin(t*1.23))*(1-.55*move))
      if(t>nextBird){
        const p=rand()*1.75-.875,f=1610+rand()*960
        const level=.02*(1-city)*(1-rain)*(1-snow)*(1-flakes)*(1-v*.78)*(1+.5*u.spring.value)
        if(level>.003){
          if(night<.5){
            tone(air,t,f,f*1.41,level,.048,.31,p)
            tone(air,t+.17,f*1.28,f*.79,level*.73,.03,.27,p)
            if(rand()<.52)tone(air,t+.36,f*1.18,f*1.5,level*.61,.025,.145,p)
          }else for(let i=0;i<5;i++)tone(air,t+i*.087,3880,4060,level*.33,.013,.074,p)
        }
        nextBird=t+2.16+rand()*5.6
      }
    }
  }
  toggle(){
    this.start();this.enabled=!this.enabled
    if(this.enabled)this.ctx.resume()
    else this.master.gain.setTargetAtTime(0,this.ctx.currentTime,.018)
  }
  update(...args){this.mixFrame?.(...args)}
}

// Soft electric piano, stereo taps and a low held fifth. No network playback.
function musicScore(ctx,bus,tone,gain,rand){
  const delay=ctx.createDelay(.7);delay.delayTime.value=.53
  const input=gain(bus,1)
  input.connect(delay);delay.connect(gain(bus,.28));delay.connect(gain(delay,.23))
  const chords=[[38,45,54,61,64,69],[33,45,52,59,61,68],[35,42,50,57,61,66],[31,43,50,54,59,66],
    [38,45,52,54,62,66],[37,45,52,56,59,64],[35,42,50,54,57,64],[31,43,50,57,59,62]]
  let next=0,n=0
  return t=>{
    if(next>t+.45)return
    next=Math.max(next,t+.035)
    const chord=chords[n++%chords.length]
    chord.forEach((k,i)=>{
      const f=440*2**((k-69)/12)
      tone(input,next+i*.055,f,f*1.002,.094-i*.009,.55,8,i*.25-.63)
      tone(input,next+i*.055,f*2.004,f*2,.024,.072,3.65,.61-i*.22)
    })
    for(let j=0;j<6;j++){
      if(j&&rand()<.45)continue
      const f=440*2**((chord[2+Math.floor(rand()*4)]-69)/12)
      const side=rand()-.5
      tone(input,next+j*.8,f,f,.093,.024,3.9,side)
      tone(input,next+j*.8,f*3.01,f*3,.016,.008,.7,side)
    }
    next+=4.8
  }
}
