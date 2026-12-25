import {Roam} from './roam.js'
import {fleet} from './fleet.js'
import {track,starts,roadLimit,wrapAngle,smooth,damp,clamp,mix,widths} from './road.js'
export * from './road.js'
const {cos,sin}=Math
// Wheel speed to crankshaft rpm, including the final drive.
const ratios=[422,292,217,169,138,115]
export class Drive {
  model=fleet[0]; map=6
  get urban(){return this.map===0||this.map===5}
  select(index){
    this.model=fleet[index]||fleet[0]
    this.speed=0
    this.gear=1;this.rpm=this.model.electric?0:850;this.throttle=this.shift=this.blip=0
    this.recover()
  }
  gear=1; rpm=850; throttle=0; shift=0; blip=0
  transmission(dt,pedal){
    const v=Math.abs(this.speed), previous=this.gear
    this.throttle=damp(this.throttle,clamp(pedal),pedal>this.throttle?14:8,dt)
    if(this.model.electric){
      this.shift=0;this.gear=1;this.rpm=240*v
      return
    }
    const ratioScale=190/this.model.max
    this.shift=Math.max(0,this.shift-dt)
    if(v<.7)this.gear=1
    else if(!this.shift&&this.speed>0){
      const revs=v*ratioScale*ratios[previous-1]
      const up=3050+this.throttle*3040
      if(revs>up&&previous<6)this.gear++
      else if(previous>1&&revs<1410+this.throttle*1590&&v*ratioScale*ratios[previous-2]<up-350)this.gear--
      if(previous!==this.gear)this.shift=this.model.shiftTime
    }
    const coupled=v*(this.speed<0?346:ratioScale*ratios[this.gear-1])
    const launch=850+this.throttle*(1390+Math.min(540,v*108))
    if(previous>this.gear&&v>4)this.blip=390
    this.blip=damp(this.blip,0,10,dt)
    const target=Math.min(6710,Math.max(launch,coupled)+this.blip)
    this.rpm=damp(this.rpm,target,12,dt)
  }
  s=0; speed=0; offset=1.62; heading=0; steer=0; auto=false
  brake=0; roll=0; cruise=72; distance=0; sensitivity=1; slip=0; wheel=0
  reverseDelay=0; handbrake=0; impact=0; acceleration=0
  yawRate=0; lateral=0; sideForce=0; skid=0; rollSpeed=0; pitch=0; pitchSpeed=0
  grip=1; scrape=0; water=0; powder=0
  surface(wet,snow){
    const car=this.model,dirt=this.map===1
    const dry=car.grip*(dirt?(car.snow>.6?.91:.73):1)
    this.grip=mix(dry*(1-.29*wet),car.snow*(1-.17*wet),snow)
    this.water=wet*(1-snow)
    this.powder=snow
  }
  // Speed for a bend using the current surface, leaving some grip for
  // corrections. This advice never supplies steering or pedals in manual.
  cornerSpeed(k){
    return Math.sqrt(7.42*this.grip/(Math.abs(k)+.0001))
  }
  at(s){return this.roam?this.roam.pose(this,s):track(s,this.map)}
  jump(s,map=this.map) {
    this.map=typeof map==='boolean'?(map?0:6):map
    this.s=s;this.offset=this.urban?1.92:this.map===9?0:!this.auto&&s===starts[6]?2.48:1.62
    this.clearDynamics()
    this.roam=this.map===6?null:new Roam(this.map,s,this)
  }
  recover(){
    if(!this.roam)return this.jump(this.s)
    const yaw=this.heading
    this.clearDynamics()
    this.heading=yaw
    this.roam.recover(this)
  }
  clearDynamics(){
    this.heading=this.steer=this.roll=this.wheel=this.slip=0
    this.brake=this.reverseDelay=this.handbrake=this.impact=this.acceleration=0
    this.yawRate=this.lateral=this.sideForce=this.skid=this.scrape=0
    this.rollSpeed=this.pitch=this.pitchSpeed=0
    if(!this.auto){this.gear=1;this.rpm=this.model.electric?0:850;this.throttle=this.shift=this.blip=0}
    if(!this.auto)this.speed=0
  }
  setAuto(on){
    this.auto=on
    this.reverseDelay=this.steer=this.slip=this.yawRate=this.lateral=this.skid=0
    if(on){
      this.speed=Math.max(0,this.speed)
      if(this.roam)this.roam.engage(this)
      else this.heading=clamp(this.heading,-.44,.44)
    }
  }
  contact(dt,travel){
    const side=Math.sign(this.offset)
    const p=this.at(this.s)
    const limit=roadLimit(p,this.urban,side,this.heading,this.model)
    if(Math.abs(this.offset)<limit)return travel
    this.offset=side*limit
    // Resolve the velocity in the road frame. The barrier absorbs the
    // normal component. Friction can only reduce motion along the rail.
    const h=this.heading,c=cos(h),s=sin(h)
    const normal=side*(this.speed*s+this.lateral*c)
    if(normal<0)return travel
    const direction=Math.sign(this.speed)
    const tangent=this.speed*c-this.lateral*s
    const closing=Math.max(0,normal)
    const blow=smooth(.65,11,closing)
    if(blow>this.impact){
      this.rollSpeed-=side*(blow-this.impact)*.51
      this.pitchSpeed-=direction*(blow-this.impact)*Math.abs(s)*.57
      this.impact=blow
    }
    const drag=(.24-.08*this.water-.10*this.powder)*closing
    const pressing=clamp(side*this.steer*c)*smooth(1,9,Math.abs(tangent))
    const along=Math.max(0,Math.abs(tangent)-drag-(1.75+pressing*3.6+.085*Math.abs(tangent))*dt)
    if(Math.abs(c)<.5||direction*c*tangent<=0||along<=0){
      this.speed=this.lateral=this.yawRate=this.slip=0
      return 0
    }
    this.scrape=Math.max(this.scrape,smooth(.6,13,along)*(.26+.74*Math.max(.61*pressing,smooth(0,2.3,closing))))
    // The front or rear corner trails along the fence. Rotate towards
    // parallel at a bounded rate, never across it. Keep steering away free.
    const error=wrapAngle(h-(c<0?Math.PI:0))
    const turn=clamp(error*(1-Math.exp(-Math.min(7,along*1.7)*dt)),-1.75*dt,1.75*dt)
    this.heading=wrapAngle(h-turn)
    if(this.yawRate*side*direction*c>0)this.yawRate=0
    this.offset=side*Math.min(roadLimit(p,this.urban,side,this.heading,this.model),limit+along*dt*.16)
    const slide=clamp(error-turn,-.61,.61)
    this.speed=direction*along*cos(slide)
    this.lateral=-direction*along*sin(slide)
    this.slip=-slide
    return Math.min(travel,along*dt)
  }
  step(dt,gas,brake,input,hand=0) {
    if(this.auto&&(gas||brake||input||hand))this.setAuto(false)
    const p=this.at(this.s),old=this.speed,v=Math.abs(old)
    let yawRate=0,stopping=!!hand,pedal=0
    const car=this.model,edge=widths[this.map]
    const verge=this.roam?this.roam.verge:smooth(edge-1.24,edge-.57,Math.abs(this.offset))
    const drag=.16+.613*car.area*v*v/car.mass+(this.map===1?.27:0)+verge*(this.urban?.21:car.snow>.6?.71:1.28)
    const force=Math.min(car.launch,1000*car.power/(car.mass*Math.max(1,v)))
    const traction=force*(1-.46*smooth(0,car.shiftTime,this.shift))
    const grip=this.grip*(1-verge*((this.urban?0:.29)+.15*this.powder))
      *(1-.20*this.water**2*smooth(28,45,v))
    const limit=10.6*grip*(1+car.downforce*v*v)
    this.impact=damp(this.impact,0,8,dt)
    this.scrape=damp(this.scrape,0,12,dt)
    this.handbrake=damp(this.handbrake,hand,16,dt)
    if(this.auto){
      const bend=this.at(this.s+v*1.1).k
      let targetSpeed=this.roam?this.roam.limit(this):Math.min(car.max,this.cruise)/3.6
      if(!this.roam)for(let metres=0;metres<=120;metres+=15){
        const curve=Math.abs(metres?this.at(this.s+metres).k:p.k)
        targetSpeed=Math.min(targetSpeed,Math.sqrt(this.cornerSpeed(curve)**2+metres*9*grip))
      }
      const accel=clamp((targetSpeed-old)*1.8,-Math.min(6,limit),Math.max(.2,Math.min(limit,traction)-drag))
      this.speed+=accel*dt
      pedal=clamp((accel+drag+9.81*p.slope)/force)
      stopping=accel<-2.2
      if(!this.roam){
      const lane=this.urban?1.92:this.map===9?0:1.62
      const aim=clamp((lane-this.offset-bend*5)*.083,-.39,.39)
      this.heading=damp(this.heading,aim,4.5,dt)
      yawRate=p.k*this.speed;this.sideForce=yawRate*this.speed
      this.wheel=damp(this.wheel,Math.atan(p.k*car.base),10,dt)
      }
    }else{
      // Signed longitudinal velocity. Static friction holds the car at rest.
      // S first brakes to a stop, then selects reverse after a short hold.
      const grade=9.81*p.slope*(this.roam?1:cos(this.heading))
      const sign=Math.sign(old)
      let thrust=0
      if(hand||gas&&brake||gas&&old<0||brake&&old>0){
        thrust=-sign*limit*(hand?.78:brake&&!gas?brake:1)
        this.reverseDelay=brake&&old>0&&!hand?.26:0
        stopping=true
      }else if(gas){
        this.reverseDelay=0
        pedal=gas
        const transfer=car.cg*this.acceleration/(9.81*car.base)
        const driven=car.bias===1?car.weight-transfer:car.bias===0?1-car.weight+transfer:1
        thrust=Math.min(limit*clamp(driven,.32,1),gas*traction)
      }else if(brake){
        if(this.reverseDelay>0){
          this.reverseDelay=Math.max(0,this.reverseDelay-dt);stopping=true
        }else {pedal=.55*brake;thrust=-Math.min(Math.min(4,car.launch)*brake,limit*.68)}
      }else{
        this.reverseDelay=0
        const coast=car.regen||(.72+.033*v)
        thrust=-sign*Math.min(limit*.65,coast)
        stopping=car.electric&&v>1
      }

      const response=input*this.steer<0?16:input?10.4:13.2
      this.steer=damp(this.steer,input,response*car.steer,dt)
      if(!input&&Math.abs(this.steer)<.0001)this.steer=0
      const lock=.536/(1+.011*v*v)+.036
      this.wheel=clamp(lock*car.steer*this.sensitivity*this.steer,-.61,.61)

      // Dynamic bicycle in body coordinates. Forces are divided by mass,
      // Izz/m is in m². No lane or road curvature enters either tyre angle.
      const L=car.base,b=L*car.weight,a=L-b,inertia=.207*L*L
      const dynamic=smooth(3,8,v)
      const frontLoad=clamp(b/L-car.cg*this.acceleration/(9.81*L),.33,.74)
      const rearLoad=1-frontLoad
      const bias=hand?.05:stopping?.73:car.bias
      const capacity=(weight,fx)=>Math.sqrt(Math.max(.055,(limit*weight)**2-(fx*.91)**2))
      const front=capacity(frontLoad,thrust*bias)
      const rear=capacity(rearLoad,thrust*(1-bias))*(1-.92*this.handbrake)
      const alphaF=sign*this.wheel-Math.atan2(this.lateral+a*this.yawRate,Math.max(4,v))
      const alphaR=-Math.atan2(this.lateral-b*this.yawRate,Math.max(4,v))
      const fyF=front*Math.tanh((122*car.weight)*alphaF/front)*cos(this.wheel)
      const fyR=rear*Math.tanh((154*(1-car.weight))*alphaR/rear)
      const slow=old*Math.tan(this.wheel)/L
      const yawAccel=(a*fyF-b*fyR)/inertia
      // Stability control resists excess sideslip, but releases with the handbrake.
      const sliding=this.handbrake*smooth(.03,.55,Math.abs(this.steer))
      const stabilise=(1-sliding)*smooth(.022,.16,Math.abs(this.slip))
      const freeYaw=this.yawRate+dt*(yawAccel-this.yawRate*(.45+2.1*stabilise)
        +this.slip*stabilise*9*sign)
      yawRate=this.yawRate=mix(slow,clamp(freeYaw,-1.65,1.65),dynamic**(dt*16))
      this.sideForce=mix(old*slow,fyF+fyR,dynamic)
      const sideVelocity=this.lateral+dt*(fyF+fyR-old*yawRate)
      this.lateral=mix(slow*b,clamp(sideVelocity,-v*.71,v*.71),dynamic**(dt*12))
      this.slip=sign*Math.atan2(this.lateral,Math.max(.01,v))
      const scrub=Math.abs(fyF*Math.tan(this.wheel))+Math.max(0,-this.lateral*yawRate)
      const demand=Math.max(Math.abs(alphaF)*66/front,Math.abs(alphaR)*78/rear)
      this.skid=damp(this.skid,dynamic*Math.max(hand,smooth(.81,2.45,demand)),10,dt)
      const rolling=drag+scrub*dynamic
      let next=old+(thrust-grade*smooth(0,3,v)-sign*rolling)*dt
      if(stopping||!gas&&!brake)next=sign*Math.max(0,sign*next)
      this.speed=clamp(next,car.bike?-1.2:-9,car.max/3.6)||0
    }
    this.acceleration=damp(this.acceleration,(this.speed-old)/dt,9,dt)
    this.brake=damp(this.brake,stopping?1:0,18,dt)
    if(this.roam)this.roam.move(this,dt,yawRate)
    else {
    // Only coordinates are relative to the route. Subtract its full rotation
    // so that an unattended wheel preserves the car's absolute world heading.
    const rotation=this.auto?0:yawRate*dt
    const angle=this.heading+this.slip+rotation*.5
    const groundSpeed=this.speed/cos(this.slip)
    const ds=groundSpeed*cos(angle)*dt/((1-p.k*this.offset)*(p.metric||1))
    this.s+=ds
    this.offset+=groundSpeed*sin(angle-p.k*ds*(p.metric||1)*.5*(this.auto?0:1))*dt
    if(!this.auto)this.heading=wrapAngle(this.heading+rotation+p.a-this.at(this.s).a)
    const travel=this.contact(dt,Math.abs(groundSpeed)*dt)
    if(!travel&&ds){
      if(!this.auto)this.heading=wrapAngle(this.heading+this.at(this.s).a-p.a)
      this.s-=ds
      const side=Math.sign(this.offset)
      this.offset=side*Math.min(Math.abs(this.offset),roadLimit(p,this.urban,side,this.heading,this.model))
    }
    this.distance+=travel
    }
    this.transmission(dt,pedal)
    // Damped suspension, independent of the rendering frame rate.
    this.rollSpeed+=dt*(137*((car.bike?-Math.atan(this.sideForce/9.81):clamp(this.sideForce*.011*car.cg,-.12,.12))-this.roll)-16*this.rollSpeed)
    this.roll+=dt*this.rollSpeed
    this.pitchSpeed+=dt*(163*(clamp(this.acceleration*.006*car.cg,-.049,.039)-this.pitch)-17*this.pitchSpeed)
    this.pitch+=dt*this.pitchSpeed
  }
}
