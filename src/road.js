import {fleet} from './fleet.js'
export const TAU = Math.PI * 2
export const clamp = (x, a=0, b=1) => Math.max(a,Math.min(b,x))
export const mix = (a,b,t) => a+(b-a)*t
export const mod = (s,n) => s - Math.floor(s/n)*n
export const damp = (a,b,k,dt) => mix(a,b,1-Math.exp(-k*dt))
export function smooth(a,b,x) {
  const v=clamp((x-a)/(b-a))
  return v*v*(3-2*v)
}
export function random(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = t + Math.imul(t ^ (t >>> 7), 61 | t) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const sections=['Речной квартал','Старая деревня','Виноградники','Серебряный перевал','Мыс Аврора','Ночной мегаполис','Берёзовый тракт','Зимний лес','Красный каньон','Автодром','Морской порт']
export const firstMap=4
export const starts=sections.map((_,i)=>i===6?6240:0)
export const widths=[7.6,3.85,4.4,4.25,4.65,8.1,4.72,4.16,5.1,7,6.4]
export const length=6144,chunk=96,lap=4608
const {sin,cos,floor}=Math
const block=8*chunk
const cache=new Map()
function noiseAt(t,salt){
  const n=floor(t)
  const v=i=>random(Math.imul(i,16807)^salt)()*2-1
  return mix(v(n),v(n+1),smooth(0,1,t-n))
}
function profile(id){
  const rng=random(Math.imul(id,94199)^0x35c2af)
  const entry=i=>i===0||i===8||i===9?0:noiseAt(i,612)*.36
  if(id===8)return [[0,0],[152,0],[231,.145],[254,.145],[329,-.24],[400,.53],
    [425,.53],[499,-.39],[535,-.39],[658,.13],[724,0],[block,0]]
  let t=0,heading=entry(id)
  const keys=[[0,heading]]
  const speedway=rng()<.31
  while(t<block-230){
    const straight=Math.round(rng()**1.6*(speedway?205:102))
    if(straight>8){t+=straight;keys.push([t,heading])}
    const next=(rng()>.32?-Math.sign(heading||1):1)*(.08+rng()*(speedway?.27:.61))
    // Smooth entry and exit. Cap peak curvature even for opposed bends.
    const turn=Math.ceil(Math.max(64*Math.abs(next-heading),46+rng()*83))
    if(t+turn>block-108)break
    heading=next;t+=turn;keys.push([t,heading])
  }
  if(t>block-100)keys.pop()
  keys.push([block,entry(id+1)])
  return keys
}

// A heading spline integrated over distance keeps the measured speed independent
// of bends and elevation. The second half of the circuit turns through another
// 180 degrees, cancelling the horizontal displacement exactly.
const raceKeys=[[0,0],[475,0],[639,1.78],[783,1.78],[935,.61],[1075,1.61],[1350,1.61],
  [1550,3.83],[1687,3.83],[1860,2.39],[1984,2.39],[2110,Math.PI],[lap/2,Math.PI]]
function angle(keys,t){
  let i=1
  while(t>keys[i][0])i++
  const [l,a]=keys[i-1],[r,b]=keys[i]
  return mix(a,b,smooth(l,r,t))
}
function direction(m,s){
  if(m===9)return angle(raceKeys,mod(s,lap/2))+floor(s/(lap/2))*Math.PI
  // Long boulevards, broad sweepers and short mountain switchbacks.
  const spacing=[235,86,152,104,133,182,0,119,212,0,250][m]
  const size=[.38,.43,.62,.94,.61,.46,0,.62,.57,0,.27][m]
  const t=(s-[75,8,29,8,20,57,0,18,95,0,82][m])/spacing
  const key=i=>{
    if(i===0||i===-1)return 0
    if(m===4&&i===1)return -.33
    const r=random(Math.imul(i,71117)+m*12347)
    const heading=(i%2?1:-1)*size*(.31+.69*r())
    if(Math.abs(i)<3)return heading
    // Break up the succession of hairpins with occasional long straight sections.
    if(mod(i,13)<2)return 0
    return r()<.26?-heading:heading
  }
  const n=floor(t)
  return mix(key(n),key(n+1),smooth(.055,.94,t-n))
}
function elevation(m,s){
  const hill=noiseAt(s/355,m*31),ripple=noiseAt(s/159,19)
  switch(m){
    case 0:return 6+5*smooth(.22,.84,hill)
    case 1:return 13+4*hill+1.8*ripple
    case 2:return 34+16*hill+3*ripple
    case 3:return 112+44*sin(s*.0028)+11*hill+4*ripple
    case 4:return 16+7*hill+2.8*ripple
    case 5:return 14+5*sin(s*.005)+1.8*ripple
    case 7:return 12+6*hill+2.1*ripple
    case 8:return 52+8*hill+1.4*ripple
    case 9:return 21+4*sin(TAU*s/lap*3)+1.5*cos(TAU*s/lap*5)
    case 10:return 4
  }
}
function trace(m,id,detailed){
  const keys=m===6?profile(id):null,rows=[]
  let X=0,Z=0,a=0
  for(let i=0;i<=block;i++){
    const s=id*block+i,prev=a
    a=keys?angle(keys,i):direction(m,s)
    if(i){X+=sin((a+prev)*.5);Z-=cos((a+prev)*.5)}
    if(!detailed)continue
    let pass=0,y
    if(keys){
      const dist=s-length
      pass=smooth(730,1280,Math.abs(dist))*smooth(-.3,.75,noiseAt(s/690,17))
      const hills=13*noiseAt(s/330,18)+4*noiseAt(s/154,19)+1.1*noiseAt(s/83,20)
      y=mix(56,60+hills+21*pass,smooth(310,960,Math.abs(dist)))
        -11*smooth(103,300,dist)*smooth(760,310,dist)
    }else y=elevation(m,s)
    rows.push({x:X,z:Z,a,y,pass})
  }
  return {rows,X,Z}
}
const anchors=sections.map(()=>({forward:[[0,0]],backward:[[0,0]]}))
function sample(i,m){
  const id=floor(i/block),key=m+':'+id
  if(!cache.has(key)){
    const back=id<0,list=back?anchors[m].backward:anchors[m].forward,index=back?-1-id:id
    while(list.length<=index){
      const [x,z]=list.at(-1)
      const {X,Z}=trace(m,back?-list.length:list.length-1,false)
      list.push(back?[x-X,z-Z]:[x+X,z+Z])
    }
    const {rows,X,Z}=trace(m,id,true)
    const [baseX,baseZ]=list[index]
    for(const p of rows){p.x+=baseX-(back?X:0);p.z+=baseZ-(back?Z:0)}
    if(cache.size>=24)cache.delete(cache.keys().next().value)
    cache.set(key,rows)
  }
  return cache.get(key)[i-id*block]
}
export function track(s,map=6){
  const i=floor(s),f=s-i
  const p=sample(i,map),q=sample(i+1,map),a=mix(p.a,q.a,f)
  const m=sample(i-3,map),n=sample(i+3,map),o=sample(i-2,map),r=sample(i+4,map)
  const k=mix(n.a-m.a,r.a-o.a,f)/6
  return {x:mix(p.x,q.x,f),y:mix(p.y,q.y,f),z:mix(p.z,q.z,f),map,
    a,dx:cos(a),dz:sin(a),k,bank:-k*(map===9?4:map===6?3.24:1.7),
    moor:map===6||map===8||map===10?1:map===3?0:.58,
    slope:mix(n.y-m.y,r.y-o.y,f)/6,pass:mix(p.pass,q.pass,f),valley:+(map===2)}
}
export function point(p,u,h=0) {
  return [p.x+u*p.dx,p.y+p.bank*u+h,p.z+u*p.dz]
}
export function bridge(s,map=6){
  if(![0,1,2,3,7,8].includes(map))return 0
  const size=[124,22,54,96,0,0,0,42,134][map],t=mod(s-32,[960,672,1152,864,0,0,0,768,1248][map])
  return smooth(0,12,t)*smooth(size+18,size+6,t)
}
export const wrapAngle=a=>Math.atan2(sin(a),cos(a))
// Inner face of the W-beam, including the taper where the verge narrows.
export const railOffset=p=>mix(4.72,4.34,smooth(.51,.66,p.moor))
export const lampSpacing=48,lampPhase=10
export const lampPosition=p=>point(p,-3.74,5.34)
export function roadLimit(p,urban,side,heading,car=fleet[0]){
  const edge=p.map===6?(side>0?railOffset(p)-.16:4.54):widths[p.map]-.08
  const radius=Math.min(.24,car.width*.22)
  return Math.max(.02,edge-((car.width/2-radius)*Math.abs(cos(heading))+
    (car.length/2-radius)*Math.abs(sin(heading))+radius))
}
