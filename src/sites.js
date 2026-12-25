import {random,clamp} from './road.js'
import {cut,ground,key,tile,tileSize,origin,nearest,roadPoint} from './network.js'
const {sin,cos,abs,floor,ceil,hypot,min,max}=Math
// Generate the same permanent objects in the worker and the physics thread.
// Their footprints do not depend on graphics quality, camera angle or time.
const storage=new WeakMap()
function roadside(net){
  const groups=new Map(),m=net.m,urban=m===0||m===5
  function place(type,x,z,a,w,d,seed,h=0){
    const id=tile(x,z)
    if(!groups.has(id))groups.set(id,[])
    groups.get(id).push({type,x,z,a,w,d,seed,h})
  }
  for(const e of net.edges){
    const ring=e.raceStart!==null
    const spacing=urban?26:m===10?19:m===1?32:m===2?44:ring?24:34
    const count=Math.max(1,floor((e.length-30)/spacing))
    // Continuous guardrails across exposed cliff sections. Keep side
    // roads and both ends clear, including the two ramps onto the island.
    if(m===4&&e.main)for(let t=16;t<e.length-14;t+=4){
      const p=roadPoint(e,t)
      const x=p.x+p.dx*(e.w+.53),z=p.z+p.dz*(e.w+.53)
      if(p.dx>.75&&cut(m,x,z)>-13&&cut(m,x,z)<-1)
        place('rail',x,z,p.a,.12,1.99,e.id)
    }
    // Open-sided avalanche galleries follow the mountain road. Their piers
    // use the same contact grid as the other roadside architecture.
    if(m===3&&e.main&&(e===net.spawn||e.id%4===1)){
      const t0=e===net.spawn?e.length-59:41
      for(let i=0;i<9&&t0+i*5<e.length-18;i++){
        const p=roadPoint(e,t0+i*5)
        if(cut(m,p.x,p.z)>-9)continue
        for(const j of [-1,1]){
          const x=p.x+j*p.dx*(e.w+.93),z=p.z+j*p.dz*(e.w+.93)
          const n=nearest(net,x,z)
          if(n&&n.e===e)place('gallery',x,z,p.a,.47,.63,e.id,j)
        }
      }
    }
    if(ring&&e.id%4===0){
      for(let t=16;t<e.length-14;t+=3){
        const p=roadPoint(e,t),x=p.x-p.dx*(e.w+3.4),z=p.z-p.dz*(e.w+3.4)
        const n=nearest(net,x,z)
        if(n?.e===e)place('tyres',x,z,p.a,.46,1.5,e.id,t)
      }
    }
    for(let i=0;i<count;i++){
      const t=15+(e.length-30)*(i+.5)/count
      const p=roadPoint(e,t)
      for(const j of [-1,1]){
        const seed=73487*e.id+51*i+11*j+317*m
        const r=random(seed)
        function at(type,off,w,d,h=0,along=0,turn=0){
          const x=p.x+j*p.dx*off+along*p.dz,z=p.z+j*p.dz*off-along*p.dx
          const n=nearest(net,x,z)
          if(n&&n.distance<n.e.w+Math.max(w,d)+.65||cut(m,x,z)>-max(w,d)-2)return
          if(w>3&&n&&n.distance<n.e.w+hypot(w,d)+.3)return
          place(type,x,z,p.a+turn,w,d,seed,h)
        }
        const b=e.w
        if(urban){
          if(r()<.85)at('tower',b+14.5,8,9.5,16+r()**2*(m===5?97:72))
          else at('plaza',b+14,4.6,5)
          at('lamp',b+1.5,.13,.13,j,-6)
          at('oak',b+3.5,.3,.3,5+r()*4,6)
          if(r()<.25)at('bench',b+3,.58,1.72,0,1)
        }else if(m===10){
          if(j<0&&e.main&&abs(p.x)<5&&i%3===0)at('crane',15,4.6,6.6)
          else if(r()<.75)at('cargo',b+7,4.2,6,1+floor(r()*3))
          else at('warehouse',b+14,10,8,9+r()*5)
          if(i%2===0)at('lamp',b+1.45,.15,.15,j)
        }else if(m===1||m===2){
          if(r()<(m===1?.7:.21)){
            at('house',b+12,5.5,5.2,0,0,r()*.25-.125)
            for(const side of [-1,1])at('fence',b+3.95,.13,4.52,side,side*6.45)
          }else if(i%2===0)at('wall',b+3,.35,4.1)
          if(r()<.68)at('oak',b+5.4,.34,.34,6+r()*6,9)
          if(m===1&&r()<.32)at('well',b+6,1.2,1.2,0,-7)
          if(m===2&&i%5===1&&j===1)at('tractor',b+6,1.5,2,0,-8,.47)
          if(m===2&&i%8===3&&j<0)at('mill',b+31,4.2,5)
          if(i%3===0)at('bales',b+4,1.1,2.8,0,-11)
        }else if(m===9){
          const k=t+(e.raceStart??10000)
          if(k<240){
            if(j>0)at('stand',b+13,6.5,11,0,0,0)
            else at('pits',b+13,6.7,11)
          }else if(r()<.14)at('watch',b+10,2.3,2.3)
          if(i%3===0)at('flood',b+2,.18,.18)
          if(ring&&j===1&&abs(k-392)<68)at('board',b+2.2,1.1,.1,Math.round((492-k)/50)*50)
        }else if(m===4&&j>0&&p.x>-26){
          if(r()>.57)at('palm',b+2.9,.3,.3)
        }else if(m===4&&abs(p.x)<28){
          if(i%2===1)at('palm',b+3.5,.3,.3)
          else at('rock',b+7.6,5,5,5+r()*5)
        }else if(m===8){
          if(r()<.55)at('cactus',b+5+r()*6,.48,.48)
          if(i%3===0)at('sign',b+1.4,.15,.15,j)
        }else{
          if(m===3&&e.main&&(e===net.spawn||e.id%4===1)&&Math.abs(t-(e===net.spawn?e.length-39:61))<34)continue
          if(m===7&&i%6===2&&j===-1)at('house',b+13,4.6,4.9)
          if(i%8===3&&j>0)at('watch',b+11,2.2,2.2)
          if(r()<.72)at('pine',b+4+r()*4,.36,.36,8+r()*12,-9)
          if(i%4===2&&e.main)at('sign',b+1.3,.14,.14,j)
        }
      }
    }
  }
  if(m===10)for(const z of [-295,314,-615,1174])place('ship',-82,z,0,0,0,351+z)
  if(m===8){
    place('arch',91,-196,-.38,0,0,5875)
    place('arch',-179,68,.83,0,0,134)
  }
  if(m===4){
    place('beacon',54,-174,4.2,5,5,29)
    place('sail',55,-26,0,0,0,49)
    place('sail',110,-188,0,0,0,20)
    place('beacon',51,825,0,5,5,61)
    place('beacon',48,-1340,0,5,5,28)
  }
  return groups
}
export function sites(net,id){
  let state=storage.get(net)
  if(!state){state={groups:roadside(net),cells:new Map()};storage.set(net,state)}
  if(state.cells.has(id))return state.cells.get(id)
  const m=net.m,urban=m===0||m===5,[x0,z0]=origin(id)
  const out=[],r=random(Math.imul(57059,id)^((m+17)*887))
  const extra=(type,x,z,w,d,h=0,a=0)=>out.push({type,x,z,w,d,a,h,seed:floor(r()*1e8)})
  for(const o of state.groups.get(id)||[])out.push(o)
  // An interior grove, orchard, industrial yard or outcrop per parcel.
  const samples=urban?57:m===9?105:m===10?27:m===7?860:m===3?386:m===8?94:214
  for(let i=0;i<samples;i++){
    const x=x0+r()*tileSize,z=z0+r()*tileSize
    const c=cut(m,x,z)
    if(c>-4){
      if(i===0&&c>78&&m===4&&r()<.37)extra('sail',x,z,0,0)
      continue
    }
    const n=nearest(net,x,z)
    const dist=n?n.distance-n.e.w:100
    if(dist<10||m===4&&x>5)continue
    const cluster=sin(x*.058)+cos(z*.038)+.6*sin((x+z)*.088)
    if(urban){
      if(dist>27&&i<10&&out.every(o=>o.w<3||hypot(x-o.x,z-o.z)>26))
        extra('tower',x,z,8,9.5,37+r()*80)
      else if(dist>24&&cluster>.24)extra('oak',x,z,.32,.32,6+r()*9)
    }else if(m===10){
      if(dist>28&&out.every(o=>hypot(x-o.x,z-o.z)>23))extra('tank',x,z,8,8,14+r()*14)
    }else if(m===8){
      if(dist>35&&i<13&&cluster>.1){
        const size=7+r()*9
        extra('mesa',x,z,size*1.14,size*1.14,13+r()*44)
      }else if(r()<.28)extra('cactus',x,z,.54,.54)
      else if(r()<.45)extra('rock',x,z,1.45,1.45,1+r()*3)
    }else if(m===9){
      if(dist>28&&cluster>.47)extra('pine',x,z,.26,.26,6+r()*9)
    }else if(m===1||m===2){
      if(cluster>.59&&dist>17)extra('oak',x,z,.28,.28,5+r()*10)
    }else{
      if(dist>14&&r()<(m===3?.16:m===4?.28:.044)){
        const size=1+r()**2*(m===3||m===4?7:4)
        extra('rock',x,z,size,size,size*(.9+1.9*r()))
      }else if(cluster>-.69||m===7)extra('pine',x,z,.29,.29,7+r()*15)
    }
  }
  const bins=new Map()
  for(const o of out){
    const n=nearest(net,o.x,o.z)
    o.y=ground(net,o.x,o.z,n)
    o.dx=cos(o.a);o.dz=sin(o.a)
    if(!o.w)continue
    const radius=hypot(o.w,o.d)+5
    for(let i=floor((o.x-radius)/20);i<=floor((o.x+radius)/20);i++)
      for(let j=floor((o.z-radius)/20);j<=floor((o.z+radius)/20);j++){
        const k=key(i,j)
        if(!bins.has(k))bins.set(k,[])
        bins.get(k).push(o)
      }
  }
  const result={out,bins}
  if(state.cells.size>160)state.cells.delete(state.cells.keys().next().value)
  state.cells.set(id,result)
  return result
}
// Three circles along the vehicle centreline approximate its swept footprint.
// Obstacles are oriented in the same local frame as the rendered objects.
export function obstacle(net,x,z,angle,model){
  const r=model.bike?.31:model.width*.48,l=model.length*.49-r
  const dx=sin(angle)*l,dz=-cos(angle)*l,k=key(floor(x/20),floor(z/20))
  for(let i=floor((x-27)/tileSize);i<=floor((x+27)/tileSize);i++)
    for(let j=floor((z-27)/tileSize);j<=floor((z+27)/tileSize);j++){
      const group=sites(net,key(i,j)).bins.get(k)
      if(!group)continue
      for(const o of group)for(let t=-1;t<=1;t++){
        const X=x+t*dx-o.x,Z=z+t*dz-o.z
        const u=X*o.dx+Z*o.dz,v=Z*o.dx-X*o.dz
        const a=u-clamp(u,-o.w,o.w),b=v-clamp(v,-o.d,o.d)
        if(a*a+b*b>=r*r)continue
        const inv=1/max(.00001,hypot(a,b))
        return {x:(a*o.dx-b*o.dz)*inv,z:(a*o.dz+b*o.dx)*inv,type:o.type}
      }
    }
  return null
}
