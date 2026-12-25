import {track,lap,widths,TAU,mix,smooth,clamp,random,wrapAngle,mod} from './road.js'
const {abs,cos,sin,hypot,floor,min,max}=Math
export const tileSize=160
export const key=(x,z)=>x*10000+z
export const tile=(x,z)=>key(floor(x/tileSize),floor(z/tileSize))
export const origin=id=>[Math.round(id/10000)*tileSize,(id-Math.round(id/10000)*10000)*tileSize]
const cache=new Map()
const cell=48
const add=(index,k,v)=>{
  let list=index.get(k)
  if(!list)index.set(k,list=[])
  list.push(v)
}
// Coordinates are metres. The XZ convention is shared by the mesh, the map,
// vehicle contacts and route planner. Y is measured above sea level.
export function gradeAt(m,x,z){
  switch(m){
    case 0:return 7
    case 1:return 8+2.5*sin(x*.012)+1.8*cos(z*.017)
    case 2:return 27+9*sin(.007*x+.002*z)+6*sin(.009*z)+3*cos((x-z)*.014)
    case 3:return 114+36*sin(.0036*x)+18*sin(z*.0055)+6*cos(.01*x+.008*z)
    case 4:return 16+4*sin(z*.011)+4*sin(x*.009)+32*smooth(50,700,-x)
    case 5:return 9
    case 7:return 16+6*sin(.009*x)+4*sin(.011*z)+2*sin(.012*(x-z))
    case 8:return 44+8*sin(.007*x)+3*cos(.012*z+x*.009)
    case 9:return 21+2*(cos(.005*x)-1)+1.5*sin(.01*z)*smooth(8,95,abs(x))
    case 10:return 4
  }
}
// Positive inside the river, sea, lake or gorge. Decks cross the same
// cutaway surface used by the map. No hidden roads under the water.
export function cut(m,x,z){
  switch(m){
    case 0:return 39-abs(z+304+17*sin(x*.006))
    case 1:return 14-abs(z+232+21*sin(x*.011))
    case 2:return max(22-abs(z-387+42*cos(.006*x)),121-hypot(x-275,z+364))
    case 3:return 47-abs(z+298+34*sin(x*.009))
    case 4:{
      const bank=x-9.4-2.5*sin(.027*z)-4.2*cos(z*.009)-58*smooth(.72,1,cos((z+320)*.007))
      // Coastal causeway and the rocky outcrop beyond its last turn.
      return min(bank,hypot(x-146,(z+88)*1.22)-33,hypot(x-87,z+46)-13)
    }
    case 5:return 39-abs(z+347-16*sin(.008*x))
    case 7:return max(165-hypot(x-246,z+380),18-abs(z-380+60*sin(x*.006)))
    case 8:return 76-abs(z+414+70*sin(x*.005))
    case 10:{
      const apron=max(...[0,-5,4].map(j=>smooth(123,113,abs(z-(j*191+7.5)))))
      return -x-24-166*apron-32*smooth(.35,.68,sin(z*.016))
    }
    default:return -9999
  }
}
export function roadPoint(e,s){
  const list=e.points
  const i=clamp(floor(s/e.length*(list.length-1)),0,list.length-2)
  let j=i
  while(j>0&&list[j].s>s)j--
  while(j<list.length-2&&list[j+1].s<s)j++
  const a=list[j],b=list[j+1],t=clamp((s-a.s)/(b.s-a.s))
  const angle=a.a+wrapAngle(b.a-a.a)*t
  return {x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),s,a:angle,dx:cos(angle),dz:sin(angle)}
}
// Bend whole districts together before measuring the roads, so the branch
// endpoints still meet and the navigator and collision mesh agree.
function shape(m,x,z){
  const amp=[0,86,159,224,178,0,0,122,191,0,0][m]
  if(!amp)return {x,z}
  const reach=smooth(163,870,hypot(x,z))
  const coast=m===4?smooth(12,681,-x):1
  x+=amp*reach*coast*(.78*sin(z*.0037+m)+.29*sin(z*.0073))
  z+=amp*reach*coast*(.73*cos(x*.0031-m)+.22*cos(x*.008))
  return {x,z}
}
function addRoad(net,u,v,coords,main=false,raceStart=null){
  const points=coords.map(([x,z])=>shape(net.m,x,z))
  const e={id:net.edges.length,u,v,points,main,raceStart,w:main?widths[net.m]:min(4.15,widths[net.m]*.88)}
  net.edges.push(e)
  u.links.push(e);v.links.push(e)
  let d=0
  for(let i=0;i<points.length;i++){
    const a=points[max(0,i-1)],p=points[i],b=points[min(i+1,points.length-1)]
    d+=hypot(p.x-a.x,p.z-a.z)
    p.s=d
    p.a=Math.atan2(b.x-a.x,a.z-b.z)
    p.dx=cos(p.a);p.dz=sin(p.a)
    if(!i)continue
    const dx=p.x-a.x,dz=p.z-a.z
    const seg={e,a,b:p,dx,dz,inv:1/(dx*dx+dz*dz)}
    net.segments.push(seg)
    add(net.tiles,tile(a.x,a.z),seg)
    const ix=floor((a.x+p.x)*.5/cell),iz=floor((a.z+p.z)*.5/cell)
    for(let x=ix-1;x<=ix+1;x++)for(let z=iz-1;z<=iz+1;z++)add(net.bins,key(x,z),seg)
  }
  net.length+=d;e.length=d
  return e
}
function node(net,x,z){
  const p={x,z,id:net.nodes.length,links:[]}
  net.nodes.push(p)
  return p
}
function lane(net,u,v,bend,main){
  const dx=v.x-u.x,dz=v.z-u.z,l=hypot(dx,dz),steps=Math.ceil(l/5)
  const coords=[]
  for(let i=0;i<=steps;i++){
    const t=i/steps,offset=bend*(.5-.5*cos(t*TAU))
    coords.push([u.x+t*dx+offset*dz/l,u.z+t*dz-offset*dx/l])
  }
  return addRoad(net,u,v,coords,main)
}
function circuit(net){
  const nodes=[]
  for(let s=0;s<lap;s+=144){
    const {x,z}=track(s,9)
    nodes.push(node(net,x,z))
  }
  for(let i=0;i<nodes.length;i++){
    const pts=Array.from({length:37},(_,j)=>{const p=track(144*i+4*j,9);return [p.x,p.z]})
    addRoad(net,nodes[i],nodes[(i+1)%nodes.length],pts,true,i*144)
  }
  const extras=[[-380,-288],[-670,-570],[-740,160],[-330,390],[-239,990],[470,1160],
    [1130,977],[1370,448],[1275,0],[1410,-750],[660,-1040],[-120,-920],
    [334,-280],[445,120],[562,415],[360,515]]
  for(const [x,z] of extras)node(net,x,z)
  for(const path of [[32,33,43,42,41,40,39,38,37,36,35,34,32],[33,34],[2,32],[31,35],[26,36],[24,37],[19,38],[17,39],[15,40],[10,41],[8,42],[4,43],[3,44,45,46,47,28],[6,44,12],[0,45,16],[20,46,22]]){
    for(let i=1;i<path.length;i++)lane(net,net.nodes[path[i-1]],net.nodes[path[i]],25*sin(path[i]*3.13+.7),false)
  }
  net.spawn=net.edges[0]
}
const layouts=[
  // west/east columns, rows per side, block size and curving-road amplitude
  [8,8,9,174,144,0],[5,5,6,298,278,23],[4,4,5,428,352,46],
  [4,4,5,466,376,79],[6,0,6,384,316,37],[9,9,8,149,172,0],
  null,[5,5,5,323,386,39],[4,4,4,528,471,56],null,[0,8,8,266,191,0]]
function roads(net){
  const m=net.m,[west,east,n,sx,sz,curve]=layouts[m],grid=new Map()
  const urban=m===0||m===5
  const rng=random(m*58487+5365)
  for(let i=-west;i<=east;i++)for(let j=-n;j<=n;j++){
    const inner=i===0&&(j===0||j===1)
    let x=i*sx,z=j*sz-88
    if(!inner){
      if(curve){
        x+=curve*(sin(j*1.65+i*.32)+.8*cos(i*1.24+j*.44))
        z+=curve*(.65*cos(i*1.54+j)+.5*sin(j*1.65))
        if(m===4&&i===0)x=-22+18*cos(z*.012)
      }else if(m===5){
        x+=j*27
        z+=i*7
      }else if(m===10&&i>0)z+=min(i,3)*13
    }
    grid.set(key(i,j),node(net,x,z))
  }
  const get=(i,j)=>grid.get(key(i,j))
  // Every row connects the two perimeter routes. Local connectors thin out
  // away from the urban centres without ever producing isolated districts.
  for(let i=-west;i<=east;i++)for(let j=-n;j<=n;j++){
    const p=get(i,j),q=get(i,j-1),right=get(i+1,j)
    const main=i===0||i%3===0||i===-west||i===east
    if(q&&(main||rng()<(urban?.86:m===3?.18:.5))){
      const start=i===0&&j===1
      const bend=start?0:curve*(rng()-.5)*1.7
      const road=lane(net,p,q,bend,main)
      if(start)net.spawn=road
    }
    if(right)lane(net,p,right,curve*(rng()-.5)*1.57,j%3===0)
    if(q&&right&&i!==0&&i!==-1&&abs(j)>1&&rng()<(urban?.045:.11))
      lane(net,p,get(i+1,j-1),curve*.13,false)
  }
  // A scenic detour leading onto the headland and two loops on working piers.
  if(m===4){
    const pier=node(net,155,-88)
    lane(net,get(0,0),pier,0,false)
    const lower=node(net,88,-46)
    lane(net,lower,pier,4,false);lane(net,get(0,0),lower,3,false)
  }
  if(m===10)for(const j of [0,4,-5]){
    const p=get(0,j),q=get(0,j+1)
    const a=node(net,-163,p.z),b=node(net,-163,q.z)
    lane(net,p,a,0,false);lane(net,a,b,0,false);lane(net,b,q,0,false)
  }
}
export function network(m){
  if(cache.has(m))return cache.get(m)
  const net={m,edges:[],nodes:[],segments:[],bins:new Map(),tiles:new Map(),length:0}
  if(m===9)circuit(net)
  else roads(net)
  for(const p of net.nodes){
    Object.assign(p,shape(m,p.x,p.z))
    p.radius=max(...p.links.map(e=>e.w))+2.4
  }
  const x=net.nodes.map(p=>p.x),z=net.nodes.map(p=>p.z)
  net.bounds=[min(...x)-185,min(...z)-185,max(...x)+185,max(...z)+185]
  cache.set(m,net)
  return net
}
// Most queries inspect a single pre-indexed neighbourhood. A full search is
// needed only for navigation from remote fields, never for terrain vertices.
export function nearest(net,x,z,global=false){
  const list=net.bins.get(key(floor(x/cell),floor(z/cell)))
  let best=Infinity,hit,t,margin=-Infinity
  function search(segments){
    for(let i=0;i<segments.length;i++){
      const seg=segments[i],X=x-seg.a.x,Z=z-seg.a.z
      const f=clamp((X*seg.dx+Z*seg.dz)*seg.inv)
      const d=(X-f*seg.dx)**2+(Z-f*seg.dz)**2
      if(d<196){
        // Physics uses the union of all approaches, even when the closest
        // centreline changes from a broad avenue to a narrow side street.
        const {e}=seg
        margin=max(margin,e.w-Math.sqrt(d))
        if(seg.a.s===0&&(net.m!==9||e.u.links.length>2))
          margin=max(margin,e.u.radius-Math.sqrt(X*X+Z*Z))
        if(seg.b.s===e.length&&(net.m!==9||e.v.links.length>2))
          margin=max(margin,e.v.radius-Math.sqrt((x-e.v.x)**2+(z-e.v.z)**2))
      }
      if(d<best){best=d;t=f;hit=seg}
    }
  }
  if(list)search(list)
  if(global&&best>40*40)search(net.segments)
  if(!hit)return null
  const {e,a,b}=hit
  const h=a.a+wrapAngle(b.a-a.a)*t,px=mix(a.x,b.x,t),pz=mix(a.z,b.z,t)
  const distance=Math.sqrt(best)
  return {e,x:px,z:pz,a:h,s:mix(a.s,b.s,t),distance,margin:max(margin,e.w-distance),side:(x-px)*cos(h)+(z-pz)*sin(h)}
}
export function ground(net,x,z,near=nearest(net,x,z)){
  const m=net.m,y=gradeAt(m,x,z),c=cut(m,x,z)
  if(c>0){
    const level=m===8?6:m===3?26:-3
    return mix(y,level,smooth(0,m===10?3:m===4?6:m===8?24:12,c))
  }
  if(m===0||m===5||m===9||m===10)return y
  const d=near?near.distance-near.e.w:100
  if(d<7)return y
  const f=smooth(7,40,d)*smooth(0,25,-c)
  const low=sin(x*.027+z*.013)+cos(z*.023-x*.014)+.41*sin(x*.067+z*.036)
  const detail=.39*sin(x*.134+z*.118)+.13*cos(x*.3-z*.24)
  let h=low*1.26+detail
  if(m===3)h=21+14*low+detail*4+54*smooth(.1,1.7,sin(x*.009)+cos(z*.012))
  if(m===4)h=5+low*2.1+detail+smooth(2,46,-x)*(18+8*low)+smooth(50,145,-x)*(13+7*low)
  if(m===7)h=low*3.6+detail*2
  if(m===8)h=4+low*2+detail+41*smooth(.48,1.23,cos(x*.012)+sin(z*.021))
  return max(.8,y+f*h)
}
export function rideHeight(net,x,z,n=nearest(net,x,z)){
  const d=n?-n.margin:Infinity
  // The mesh has a small render offset. Round this lip across the shoulder
  // instead of interpreting it as an instantaneous change of road pitch.
  if(d<=0)return gradeAt(net.m,x,z)+.065
  if(d<6.1){
    const h=gradeAt(net.m,x,z)
    // Extend the deck over the outer wheel probes, including the approach.
    const city=net.m===0||net.m===5
    const lip=.065*(1-smooth(0,city?5.9:2.4,d))
    const curb=city?.077*smooth(0,1.3,d)*(1-smooth(3.7,5.8,d)):0
    const deck=smooth(-3,0,cut(net.m,x,z))
    const surface=h+mix(lip+curb,.065,deck)
    return d<=3.8?surface:mix(surface,ground(net,x,z,n),smooth(3.8,6.1,d))
  }
  return ground(net,x,z,n)
}
export const other=(e,p)=>e.u===p?e.v:e.u
export function nextRoad(e,goal,dir){
  const node=dir>0?e.v:e.u
  if(goal&&goal.target!==node){
    const step=goal.via?.[node.id]
    if(step&&step!==e)return step
  }
  const incoming=e.points.at(dir>0?-1:0).a+(dir<0?Math.PI:0)
  let best=Infinity,pick=e
  for(const candidate of node.links){
    if(candidate===e)continue
    const leaving=candidate.u===node?candidate.points[0].a:candidate.points.at(-1).a+Math.PI
    const score=abs(wrapAngle(leaving-incoming))+(e.raceStart!==null&&candidate.raceStart===null?4:0)
    if(score<best){best=score;pick=candidate}
  }
  return pick
}
export function destination(net,x,z){
  let target=net.nodes[0]
  for(const p of net.nodes)if(hypot(x-p.x,z-p.z)<hypot(x-target.x,z-target.z))target=p
  const distances=net.nodes.map(()=>Infinity),via=[],open=new Set(net.nodes)
  distances[target.id]=0
  while(open.size){
    let p
    for(const n of open)if(!p||distances[n.id]<distances[p.id])p=n
    open.delete(p)
    for(const e of p.links){
      const q=other(e,p),d=distances[p.id]+e.length
      if(d<distances[q.id]){distances[q.id]=d;via[q.id]=e}
    }
  }
  return {target,distances,via}
}
export function toward(n,goal){
  const {u,v,length}=n.e
  return goal.distances[u.id]+n.s<goal.distances[v.id]+length-n.s?-1:1
}
