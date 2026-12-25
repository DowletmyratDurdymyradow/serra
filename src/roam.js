import {clamp,mix,damp,smooth,wrapAngle,lap} from './road.js'
import {network,nearest,gradeAt,cut,rideHeight,roadPoint,other,nextRoad,toward,destination} from './network.js'
import {obstacle} from './sites.js'
const {atan2,sin,cos,abs,hypot,max,min,PI}=Math
const heading=(e,dir,t)=>roadPoint(e,t).a+(dir<0?PI:0)
const exit=(e,dir)=>dir>0?e.v:e.u
function walk(c,ds,goal){
  let {e,dir,s,prev}=c
  s+=ds*dir
  while(s<0||s>e.length){
    const node=exit(e,dir)
    const rest=s<0?-s:s-e.length
    if(node===goal?.target)return {e,dir,s:dir>0?e.length:0,arrived:true}
    const next=nextRoad(e,goal,dir)
    prev=e
    dir=next.u===node?1:-1
    e=next;s=dir>0?rest:e.length-rest
  }
  return {e,dir,s,prev}
}
// Replace a sharp join by a short quadratic arc on either side of the
// junction. Its tangent rotates the lane offset and the front wheels.
function steeringLine(c,goal){
  const {e,dir,s,prev}=c,left=dir>0?e.length-s:s,from=e.length-left
  const entering=left<10
  const joint=exit(e,entering?dir:-dir)
  const next=entering?nextRoad(e,goal,dir):prev
  const start=entering?e:prev, end=entering?next:e
  const delta=entering?-left:from
  if(next&&next!==e&&Math.abs(delta)<10&&goal?.target!==joint){
    const cut=Math.min(9,1.9*Math.min(e.w,next.w))
    if(Math.abs(delta)<cut){
      const a=roadPoint(start,start.u===joint?cut:start.length-cut)
      const b=roadPoint(end,end.u===joint?cut:end.length-cut)
      const t=.5+.5*delta/cut
      const u=mix(a.x,joint.x,t),v=mix(a.z,joint.z,t)
      const x=mix(joint.x,b.x,t),z=mix(joint.z,b.z,t)
      return {x:mix(u,x,t),z:mix(v,z,t),a:atan2(x-u,v-z)}
    }
  }
  const p=roadPoint(e,s)
  return {x:p.x,z:p.z,a:p.a+(dir<0?PI:0)}
}
function forward(c,ds,goal){
  const k=walk(c,ds,goal)
  return heading(k.e,k.dir,k.s)
}
export class Roam{
  goal=null
  cursor=null
  laps=0
  gate=0
  completed=false
  constructor(map,start,drive){
    const net=this.net=network(map)
    const edge=net.spawn
    let p=roadPoint(edge,edge.length-88)
    if(map===9){
      const t=((start%lap)+lap)%lap
      const e=net.edges[Math.floor(t/144)]
      p=roadPoint(e,(t%144)/144*e.length)
      this.laps=Math.floor(start/lap)
      this.gate=Math.floor(t/(lap/4))
    }else if(start!==0){
      let cur=walk({e:edge,dir:1,s:p.s},Math.max(0,start),null)
      p=roadPoint(cur.e,cur.s)
    }
    const off=map===9?0:drive.offset
    this.x=p.x+off*p.dx;this.z=p.z+off*p.dz
    drive.heading=p.a
    this.update(drive)
    if(drive.auto)this.engage(drive)
  }
  locate(){return this.local&&this.local.distance<39?this.local:nearest(this.net,this.x,this.z,true)}
  update(drive,n=nearest(this.net,this.x,this.z)){
    this.local=n
    this.blocked=null
    const {net,x,z}=this,m=net.m
    this.surfaceY=rideHeight(net,x,z,n)
    this.onBridge=cut(m,x,z)>0
    this.dirt=!n||n.margin<0
    drive.offset=n?n.side:0
    // Fit the chassis plane to the tyre contact patches. Widen narrow bike
    // samples a little to keep the cross slope stable, even at low speed.
    const c=cos(drive.heading),s=sin(drive.heading)
    const L=drive.model.base/2,W=drive.model.bike?.18:drive.model.width*.414
    let verge=0
    const tyre=(u,v)=>{
      const X=x+u*c+v*s,Z=z+u*s-v*c
      const q=nearest(net,X,Z)
      verge+=q?smooth(-.62,.62,-q.margin):1
      const y=rideHeight(net,X,Z,q)
      return clamp(y,this.surfaceY-1.15,this.surfaceY+1.15)
    }
    const fl=tyre(-W,L),fr=tyre(W,L),rl=tyre(-W,-L),rr=tyre(W,-L)
    this.verge=verge*.25
    this.y=(fl+fr+rl+rr)*.25
    const forward=(fl+fr-rl-rr)/(4*L),right=(fr+rr-fl-rl)/(4*W)
    this.slope=clamp(c*forward-s*right,-.45,.45)
    this.bank=clamp(s*forward+c*right,-.45,.45)
  }
  // Stabilise the horizon independently of suspension and steering. The
  // camera follows the grade of the road beyond the tyre contact patches.
  cameraPlane(dt,reset){
    const {x,z,net}=this,m=net.m
    const mixRoad=smooth(-6,-2,this.local?.margin??-10)
    const slope=mix(this.slope,(gradeAt(m,x,z-2)-gradeAt(m,x,z+2))*.25,mixRoad)
    const bank=mix(this.bank,(gradeAt(m,x+2,z)-gradeAt(m,x-2,z))*.25,mixRoad)
    const p=this.camera
    if(reset||!p||hypot(x-p.x,z-p.z)>14)return this.camera={x,z,y:this.y,slope,bank}
    if(!dt)return p
    // Predict translation on a steady incline so damping doesn't leave
    // the camera behind the vehicle as it climbs at speed.
    const advance=p.bank*(x-p.x)-p.slope*(z-p.z)
    p.y=damp(p.y+advance,this.y,12,dt)
    p.slope=damp(p.slope,slope,8,dt)
    p.bank=damp(p.bank,bank,8,dt)
    p.x=x;p.z=z
    return p
  }
  pose(drive,s){
    // Local camera and tyre helpers are tangent to the actual heading, even
    // while the car is crossing an intersection or on open ground.
    const a=drive.heading,d=s-drive.s,dx=cos(a),dz=sin(a),m=drive.map
    const slope=this.slope*dx+this.bank*dz,bank=this.bank*dx-this.slope*dz
    return {x:this.x+d*dz,z:this.z-d*dx,y:this.y+d*slope,a,dx,dz,slope,bank,
      k:drive.yawRate/max(4,abs(drive.speed)),moor:m===3?.05:m===4?.68:1,valley:+(m===2),map:m}
  }
  recover(drive){
    const n=this.locate()
    const dir=cos(drive.heading-n.a)>0?1:-1
    const w=drive.map===9?0:min(1.86,n.e.w*.4)
    this.x=n.x+cos(n.a)*dir*w;this.z=n.z+sin(n.a)*dir*w
    drive.heading=wrapAngle(n.a+(dir<0?PI:0))
    drive.speed=0
    this.update(drive)
    if(drive.auto)this.engage(drive)
  }
  plan(x,z,drive){
    this.goal=x==null?null:destination(this.net,x,z)
    this.completed=false
    if(drive.auto)this.engage(drive)
  }
  route(){
    if(!this.goal)return null
    const n=this.locate(),dir=toward(n,this.goal)
    const p=exit(n.e,dir)
    const distance=(dir>0?n.e.length-n.s:n.s)+this.goal.distances[p.id]+n.distance
    const roads=[{e:n.e,dir,s:n.s}]
    let node=p
    while(node!==this.goal.target){
      const e=this.goal.via[node.id]
      if(!e)break
      roads.push({e,dir:e.u===node?1:-1})
      node=other(e,node)
    }
    return {roads,distance,target:this.goal.target}
  }
  engage(drive){
    const n=this.locate()
    const dir=this.goal?toward(n,this.goal):cos(drive.heading-n.a)>=0?1:-1
    this.cursor={e:n.e,dir,s:n.s}
    this.autoOffset=clamp(n.side*dir,-n.e.w*.55,n.e.w*.55)
    this.autoAngle=heading(n.e,dir,n.s)
    if(abs(wrapAngle(drive.heading-this.autoAngle))>1)drive.speed=0
    drive.heading=wrapAngle(this.autoAngle)
    this.preview=0
  }
  limit(drive){
    const c=this.cursor
    this.preview-=abs(drive.speed)/120
    if(this.preview<=0){
      let v=min(drive.model.max,drive.cruise)/3.6
      let a=heading(c.e,c.dir,c.s)
      for(let d=6;d<=126;d+=6){
        const b=forward(c,d,this.goal),k=abs(wrapAngle(b-a))/6
        v=min(v,Math.sqrt(6.4*drive.grip/(k+.0001)+max(0,d-8)*8*drive.grip))
        a=b
      }
      this.target=v
      this.preview=2
    }
    if(this.goal&&exit(c.e,c.dir)===this.goal.target){
      const remaining=c.dir>0?c.e.length-c.s:c.s
      return min(this.target,Math.sqrt(7*remaining))
    }
    return this.target
  }
  moveAuto(drive,dt){
    const ds=drive.speed*dt
    const c=this.cursor=walk(this.cursor,ds,this.goal)
    const p=steeringLine(c,this.goal)
    const old=drive.heading
    const target=p.a
    this.autoAngle+=wrapAngle(target-this.autoAngle)*(1-Math.exp(-max(12,drive.speed*.87)*dt))
    drive.heading=wrapAngle(this.autoAngle)
    this.autoOffset=damp(this.autoOffset,drive.map===9?0:min(c.e.w*.42,1.92),3.2,dt)
    this.x=p.x+cos(this.autoAngle)*this.autoOffset
    this.z=p.z+sin(this.autoAngle)*this.autoOffset
    const yaw=wrapAngle(drive.heading-old)/dt
    drive.sideForce=clamp(yaw*drive.speed,-12,12)
    drive.wheel=damp(drive.wheel,Math.atan(drive.model.base*yaw/max(2,drive.speed)),12,dt)
    this.update(drive)
    if(c.arrived||this.goal&&hypot(this.x-this.goal.target.x,this.z-this.goal.target.z)<2.7){
      drive.speed=0;drive.setAuto(false)
      this.goal=null;this.completed=true
    }
    return ds
  }
  move(drive,dt,yaw){
    const oldZ=this.z
    let ds
    if(drive.auto)ds=this.moveAuto(drive,dt)
    else{
      const mid=drive.heading+drive.slip+yaw*dt*.5
      const a=wrapAngle(drive.heading+yaw*dt)
      const travel=drive.speed*dt/cos(drive.slip)
      const x=this.x+sin(mid)*travel,z=this.z-cos(mid)*travel
      const n=nearest(this.net,x,z),[west,north,east,south]=this.net.bounds
      const onRoad=n&&n.margin>=0
      let reason
      if(x<west||x>east||z<north||z>south)reason='Край карты'
      else if(!onRoad&&cut(drive.map,x,z)>1)reason='Берег или обрыв'
      else if(!onRoad&&abs(rideHeight(this.net,x,z,n)-this.surfaceY)>.14+abs(travel)*.66)reason='Крутой склон'
      const hit=reason||obstacle(this.net,x,z,a,drive.model)
      if(hit){
        drive.impact=max(drive.impact,smooth(.3,10,abs(drive.speed)))
        drive.speed=drive.lateral=drive.yawRate=drive.slip=0
        this.blocked=reason||'Препятствие'
        return
      }
      this.blocked=null
      this.x=x;this.z=z;drive.heading=a
      this.update(drive,n)
      ds=travel
      if(this.goal&&hypot(x-this.goal.target.x,z-this.goal.target.z)<9){
        this.goal=null;this.completed=true
      }
    }
    drive.distance+=abs(ds)
    drive.s+=ds
    if(drive.map===9&&this.local?.e.raceStart!==null&&this.local&&this.local.distance<8){
      const p=this.local.e.raceStart+this.local.s
      if(p>lap*.96&&this.gate===3)this.gate=4
      else if(p<40&&this.gate===4&&oldZ>this.z){this.laps++;this.gate=0}
      else if(this.gate<3&&abs(p-(this.gate+1)*lap/4)<24)this.gate++
    }
  }
}
