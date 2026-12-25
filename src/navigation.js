import {cut,gradeAt,roadPoint} from './network.js'
import {clamp,sections} from './road.js'
const {cos,sin,abs,min,max,hypot}=Math
const $=id=>document.getElementById(id)
const maps=new WeakMap()
// Places are attached to real junctions so selecting a name always
// produces a reachable target, including on the two small port loops.
const places=[
  [['Набережная',-858,-250],['Восточный квартал',1050,540],['Северный проспект',349,-1080]],
  [['Северная слобода',828,-1200],['Заречье',-835,-420],['Сады',285,1040]],
  [['Озеро',336,-364],['Южные склоны',-828,1310],['Дальние поля',-1055,-1460]],
  [['Виадук',0,-488],['Западный перевал',-1500,745],['Верхняя долина',1271,-1184]],
  [['Мыс',155,-88],['Северный маяк',-12,-1340],['Западные скалы',-1900,-365],['Горная дорога',-1080,1280]],
  [['Деловой центр',600,-1010],['Западный мост',-1043,-370],['Южное кольцо',290,881]],
  [],
  [['Замёрзшее озеро',248,-368],['Сосновый бор',-1350,-820],['Южный лес',712,1385]],
  [['Ущелье',-310,-526],['Красное плато',1200,-1448],['Долина кактусов',-1240,1310]],
  [['Западный въезд',-668,-579],['Восточная дуга',1370,448],['Южная петля',470,1160]],
  [['Северный пирс',-163,-1043],['Южный пирс',-163,868],['Склады',1731,-270]]
]
const km=d=>(d/1000).toFixed(2).replace('.',',')+' км'
function diagram(net){
  if(maps.has(net))return maps.get(net)
  const [west,north,east,south]=net.bounds
  const W=east-west,H=south-north,m=net.m
  const canvas=document.createElement('canvas'),size=1300
  const k=size/max(W,H)
  canvas.width=Math.round(W*k);canvas.height=Math.round(H*k)
  const g=canvas.getContext('2d')
  g.scale(k,k);g.translate(-west,-north)
  g.fillStyle='#17292b';g.fillRect(west,north,W,H)
  const step=9
  for(let z=north;z<south;z+=step)for(let x=west;x<east;x+=step){
    const h=gradeAt(m,x,z)
    const rise=(h-gradeAt(m,x-8,z-8))*.14
    const land=m===8?'#754634':m===7?'#607583':m===0||m===5||m===10?'#354451':'#3d624e'
    g.fillStyle=cut(m,x,z)>0?(m===3||m===8?'#181d24':'#135069'):land
    g.globalAlpha=clamp(.68+rise+.08*cos(h*1.3)+.076*sin(x*.017)*cos(z*.024),.38,1)
    g.fillRect(x,z,step+.6,step+.6)
  }
  g.globalAlpha=1
  g.lineWidth=1/k;g.strokeStyle='#efffff0d'
  g.beginPath()
  for(let x=west;x<east;x+=250){g.moveTo(x,north);g.lineTo(x,south)}
  for(let z=north;z<south;z+=250){g.moveTo(west,z);g.lineTo(east,z)}
  g.stroke()
  g.lineCap=g.lineJoin='round'
  for(const isMain of [false,true])for(const edge of [true,false]){
    g.beginPath()
    for(const e of net.edges){
      if(isMain!==e.main)continue
      g.moveTo(e.u.x,e.u.z)
      for(const p of e.points)g.lineTo(p.x,p.z)
    }
    g.lineWidth=((isMain?4.6:2.7)+(edge?3:0))/k
    g.strokeStyle=edge?'#152730':isMain?'#f0ddb4':'#a9bfbb'
    g.stroke()
  }
  const labels=places[m].map(([label,x,z])=>{
    let node=net.nodes[0]
    for(const p of net.nodes)if(hypot(x-p.x,z-p.z)<hypot(x-node.x,z-node.z))node=p
    return {label,node}
  })
  const result={canvas,west,north,W,H,labels}
  maps.set(net,result)
  return result
}
function routePath(g,route,scale){
  if(!route)return
  g.beginPath()
  for(const {e,dir,s} of route.roads){
    if(s!=null){
      const p=roadPoint(e,s)
      g.moveTo(p.x,p.z)
    }else{
      const node=dir>0?e.u:e.v
      g.moveTo(node.x,node.z)
    }
    const n=e.points.length
    for(let i=0;i<n;i++){
      const p=e.points[dir>0?i:n-1-i]
      if(s==null||(p.s-s)*dir>0)g.lineTo(p.x,p.z)
    }
  }
  g.lineCap=g.lineJoin='round'
  g.strokeStyle='#064044';g.lineWidth=7/scale;g.stroke()
  g.strokeStyle='#59ffca';g.lineWidth=4.1/scale;g.stroke()
  g.beginPath();g.arc(route.target.x,route.target.z,7/scale,0,Math.PI*2)
  g.fillStyle='#ff955e';g.fill();g.strokeStyle='white';g.lineWidth=2/scale;g.stroke()
}
function marker(g,x,y,angle){
  g.save();g.translate(x,y);g.rotate(angle)
  g.beginPath();g.arc(0,0,10,0,Math.PI*2)
  g.fillStyle='#132832';g.fill();g.lineWidth=1.7;g.strokeStyle='#eaffff';g.stroke()
  g.beginPath();g.moveTo(0,-7);g.lineTo(5.4,5);g.lineTo(0,2.8);g.lineTo(-5.4,5);g.closePath()
  g.fillStyle='#77ffcd';g.fill();g.restore()
}
export function miniMap(g,d){
  const r=d.roam,scale=.43
  const route=r.route()
  g.save();g.setTransform(2,0,0,2,0,0)
  g.clearRect(0,0,200,132)
  g.beginPath();g.roundRect(11,4,178,123,29);g.clip()
  g.fillStyle='#0e1e28b3';g.fillRect(0,0,200,132)
  g.save()
  g.translate(100,83);g.rotate(-d.heading);g.scale(scale,scale);g.translate(-r.x,-r.z)
  g.lineCap=g.lineJoin='round'
  for(const main of [false,true]){
    g.beginPath()
    for(const e of r.net.edges){
      if(main!==e.main||abs(e.u.x-r.x)>340+e.length||abs(e.u.z-r.z)>340+e.length)continue
      g.moveTo(e.u.x,e.u.z)
      for(const p of e.points)g.lineTo(p.x,p.z)
    }
    g.strokeStyle=main?'#f7edd8':'#adc6c8';g.lineWidth=(main?4.9:3.1)/scale;g.stroke()
  }
  routePath(g,route,scale)
  g.restore()
  marker(g,100,83,0)
  if(route){
    g.fillStyle='#153635';g.fillRect(53,101,94,25)
    g.fillStyle='#a6ffdc';g.font='600 13px Onest';g.textAlign='center'
    g.fillText(km(route.distance),100,119)
  }
  g.fillStyle='#11212c';g.beginPath();g.arc(165,24,13,0,Math.PI*2);g.fill()
  g.strokeStyle='#d7ffef';g.lineWidth=1.8
  g.beginPath();g.moveTo(159,24);g.lineTo(171,24);g.moveTo(165,18);g.lineTo(165,30);g.stroke()
  g.restore()
}
export function openMap(d,done){
  const r=d.roam,net=r.net,chart=diagram(net)
  const planner=$('planner'),g=$('overview').getContext('2d'),canvas=g.canvas
  planner.hidden=false
  $('zone').textContent=sections[d.map]
  $('roadTotal').textContent=(net.length/1000).toFixed(1).replace('.',',')+' км дорог  ·  '+net.nodes.filter(p=>p.links.length>=3).length+' перекрёстков'
  const original=r.goal
  let hits=[],scale,left,top,zoom=1,cx=chart.west+chart.W*.5,cz=chart.north+chart.H*.5
  function paint(){
    const {width:w,height:h}=canvas.getBoundingClientRect()
    const dpi=min(2,devicePixelRatio)
    canvas.width=Math.round(w*dpi);canvas.height=Math.round(h*dpi)
    g.setTransform(dpi,0,0,dpi,0,0)
    scale=min((w-18)/chart.W,(h-18)/chart.H)*zoom
    left=w/2-cx*scale;top=h/2-cz*scale
    g.imageSmoothingQuality='high'
    g.drawImage(chart.canvas,left+chart.west*scale,top+chart.north*scale,chart.W*scale,chart.H*scale)
    g.save();g.translate(left,top);g.scale(scale,scale)
    const route=r.route()
    routePath(g,route,scale)
    g.restore()
    hits=[]
    g.font='600 11px Onest'
    g.textAlign='center'
    for(const {label,node} of chart.labels){
      const x=left+node.x*scale,y=top+node.z*scale
      if(x<0||y<0||x>w||y>h)continue
      const width=g.measureText(label).width+14
      const X=clamp(x,width/2+6,w-width/2-6),Y=y<36?y+24:y-23
      const selected=node===route?.target
      g.fillStyle=selected?'#ffad76':'#f8edc6'
      g.beginPath();g.arc(x,y,3.5,0,Math.PI*2);g.fill()
      g.fillStyle=selected?'#7c3521':'#11232de8'
      g.beginPath();g.roundRect(X-width/2,Y-10,width,20,7);g.fill()
      g.fillStyle='#fff6df';g.fillText(label,X,Y+3.6)
      hits.push({X,Y,width,node})
    }
    const distance=scale>.34?100:scale>.16?250:500
    const bar=distance*scale
    g.fillStyle='#0b1823da';g.beginPath();g.roundRect(8,h-42,bar+20,34,8);g.fill()
    g.fillStyle='#dcece8';g.fillText(distance+' м',18+bar*.5,h-24)
    g.fillRect(18,h-18,bar,1.6);g.fillRect(18,h-21,1.6,4);g.fillRect(17+bar,h-21,1.6,4)
    marker(g,left+r.x*scale,top+r.z*scale,d.heading)
    $('navStatus').textContent=route?'До цели '+km(route.distance):'Нажмите на дорогу, чтобы выбрать перекрёсток'
    $('clearTrip').hidden=!route
    $('followTrip').hidden=!route
    $('startTrip').textContent=route?'Поеду сам':'К поездке'
    $('mapMinus').disabled=zoom<=1
    $('mapPlus').disabled=zoom>=4
  }
  function close(reset=false){
    if(reset)r.goal=original
    planner.hidden=true
    removeEventListener('resize',paint)
    done()
  }
  function rescale(value){
    zoom=clamp(value,1,4)
    if(zoom===1){cx=chart.west+chart.W/2;cz=chart.north+chart.H/2}
    else if(zoom===2){cx=r.x;cz=r.z}
    paint()
  }
  let drag=null
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId)
    drag={x:e.clientX,y:e.clientY,cx,cz}
  }
  canvas.onpointermove=e=>{
    if(!drag||zoom===1)return
    cx=clamp(drag.cx-(e.clientX-drag.x)/scale,chart.west,chart.west+chart.W)
    cz=clamp(drag.cz-(e.clientY-drag.y)/scale,chart.north,chart.north+chart.H)
    paint()
  }
  canvas.onpointerup=e=>{
    if(!drag)return
    if(hypot(e.clientX-drag.x,e.clientY-drag.y)<6){
      const rect=canvas.getBoundingClientRect()
      const x=e.clientX-rect.left,y=e.clientY-rect.top
      const hit=hits.find(p=>abs(p.X-x)<p.width/2&&abs(p.Y-y)<12)
      if(hit)r.plan(hit.node.x,hit.node.z,{auto:false})
      else r.plan((x-left)/scale,(y-top)/scale,{auto:false})
      paint()
    }
    drag=null
  }
  canvas.onpointercancel=()=>{drag=null}
  canvas.onwheel=e=>{e.preventDefault();rescale(zoom*(e.deltaY>0?.5:2))}
  $('mapMinus').onclick=()=>rescale(zoom*.5)
  $('mapPlus').onclick=()=>rescale(zoom*2)
  $('clearTrip').onclick=()=>{r.goal=null;paint()}
  $('navClose').onclick=()=>close(true)
  $('startTrip').onclick=()=>{if(original!==r.goal||r.goal)d.setAuto(false);close()}
  $('followTrip').onclick=()=>{d.setAuto(true);close()}
  addEventListener('resize',paint)
  paint()
  $('navClose').focus({preventScroll:true})
  return ()=>close(true)
}
