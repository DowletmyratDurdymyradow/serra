import {Batch,move,plant,pine,oak,boulder,lighthouse,sailboat} from './batch.js'
import {point,random,TAU,clamp,smooth,mix} from './road.js'
import {network,cut,ground,gradeAt,tileSize,tile,origin,nearest,roadPoint} from './network.js'
import {offices,veranda} from './architecture.js'
import {broadleaf,fir} from './trees.js'
import {sites} from './sites.js'
const {sin,cos,abs,min,max,floor}=Math
const wood=0x704331,steel=0x404654,cream=0xf1e8cc,red=0xda3921
const neon=[0x00cbff,0xff1688,0x7966ff,0xff8221,0x3afad3]
const freight=[0xbb3924,0x236398,0x319490,0xb98a45,0x78281a,0xe49c23]
const pick=(r,list)=>list[floor(r()*list.length)]
// Local axes are the road normal, vertical and forward. Buildings remain plumb.
function site(b,base,a){
  const at=(x,y,z=0)=>move(base,x*cos(a)+z*sin(a),y,x*sin(a)-z*cos(a))
  const box=(x,y,z,w,h,d,c,k=3)=>b.box(at(x,y,z),w,h,d,c,a,k)
  const bar=(p,q,r,c,k=3)=>b.bar(at(...p),at(...q),r,c,k)
  return {at,box,bar}
}
function cottage(b,pos,a,r,winter,farm,close,seed){
  const {at,box,bar}=site(b,pos,a),w=farm?5.5:3.9,d=3+r()*1.7,h=3.2+r()*1.9
  if(close)veranda(b,{at,box,bar},h,w,d,winter,seed)
  const plaster=winter?0x916348:pick(r,[0xffedbd,0xe1b487,0xf0d8ba,0xd5976a])
  box(0,-2,0,2*w,h+2,2*d,plaster,winter?20:22)
  box(0,-1.8,0,2*w+.15,2.35,2*d+.15,0x948b7c,10)
  box(2,h+1,1,.75,2.45,.85,0x9e5943,10)
  box(2,h+3.4,1,.95,.2,1.05,steel)
  const roof=winter?0x583a32:farm?0xba5634:pick(r,[0xa47443,0x76523b,0x67473b])
  for(const j of [-1,1]){
    b.tri(at(j*w,h,-d),at(j*w,h,d),at(j*w,h+2.8,0),plaster)
    b.quad(at(-w-.68,h-.25,j*(d+.68)),at(w+.68,h-.25,j*(d+.68)),at(w+.68,h+3,0),at(-w-.68,h+3,0),roof,23)
    for(const k of [-1,1]){
      bar([j*(w+.68),h-.25,k*(d+.68)],[j*(w+.68),h+3,0],.13,wood)
      box(j*w,0,k*d,.22,h,.22,wood)
      box(j*w,1.2,k*1.99,.16,1.58,1.49,wood)
      box(j*w,1.32,k*1.99,.2,1.34,1.25,0xffb86b,13)
      box(j*w,1.32,k*1.99,.24,1.34,.09,wood)
      box(j*w,1.95,k*1.99,.24,.085,1.25,wood)
    }
    box(j*w,.09,0,.22,2.59,1.42,wood)
    box(j*w,h-.1,0,.23,.22,d*2,wood)
    box(j*w,h,0,.15,2.79,.21,wood)
    for(const side of [-1,1]){
      const tx=side*w*.51
      box(tx,1.08,j*d,1.61,1.75,.17,wood,20)
      box(tx,1.21,j*d,1.34,1.49,.19,0xffd691,13)
      box(tx,1.19,j*d,.086,1.64,.24,wood)
      box(tx,1.92,j*d,1.58,.09,.24,wood)
      box(tx,1.05,j*d,1.91,.17,.38,cream)
      for(const k of [-1,1])box(tx+k*1.06,1.1,j*d,.46,1.71,.12,farm?0x505c37:0x5b3731,20)
    }
    box(0,h-.19,j*d,2*w,.19,.34,wood,20)
    for(const k of [-1,1])bar([j*.68*w,h,k*d],[j*w,h-1.39,k*d],.088,wood,20)
    box(j*(w+.6),-.18,0,1.34,.39,1.77,0x857460,10)
    box(j*w,2.66,0,.42,.14,1.95,wood)
    box(j*(w+.14),1.19,.44,.086,.085,.072,0xf1ae44,3)
  }
}
function windmill(b,p,items){
  b.ring(move(p,0,-2,0),4.1,16,2.45,cream,14)
  b.ring(move(p,0,14,0),3.6,4,0,0x8f3223,14)
  const rotor=new Batch()
  for(let j=0;j<4;j++){
    const a=j*TAU/4,f=(x,y)=>[cos(a)*x-sin(a)*y,sin(a)*x+cos(a)*y,0]
    rotor.bar(f(0,0),f(0,10),.16,wood)
    rotor.quad(f(0,2),f(0,10),f(1.8,10),f(1.5,2),cream)
    for(let i=3;i<=10;i++)rotor.bar(f(0,i),f(1.8,i),.045,wood)
  }
  items.push({b:rotor,p:move(p,0,13,3.4),rot:.28})
}
function distantTower(b,pos,a,night,r,height){
  const {box,at}=site(b,pos,a)
  const w=15,d=18,h=height
  const c=pick(r,[0x8da7bc,0x50718a,0x303f57,0xb6af9e,0x768582])
  const accent=pick(r,neon)
  box(0,-3,0,w,h+3,d,c,16)
  box(0,h,0,w*.74,2+r()*4,d*.74,steel)
  box(0,h-.6,0,w+.42,.62,d+.42,night?accent:cream,night?5:3)
  box(0,h,0,.32,11,.32,steel)
  b.light(at(0,h+11),4,2)
}
function crane(b,pos,a,r){
  const {box,bar,at}=site(b,pos,a),c=r()<.65?0xe78828:0x4386ab
  for(const k of [-1,1]){
    for(const j of [-1,1]){
      bar([k*4,-1,j*6],[k*2.7,22,j*4],.58,c)
      bar([k*3,22,j*4],[-12,34,j*2],.18,c)
    }
    box(-5,21.8,4*k,45,1.35,.84,c)
    bar([-12,34,2*k],[17,23,4*k],.095,steel)
    bar([-12,34,2*k],[-27,23,4*k],.095,steel)
    bar([-14,22,k*2],[-14,13,k*2],.065,steel)
  }
  box(-12,33,0,1.6,1.6,5,c)
  box(-14,12,0,3,1,5,steel)
  box(2,17,0,4.2,4.5,9,steel,16)
  b.light(at(-12,35),5,2)
}
function container(b,pos,a,r,detail){
  const {box}=site(b,pos,a),c=pick(r,freight)
  box(0,0,0,2.5,2.64,11.9,c)
  box(0,.12,-5.96,2.26,2.41,.08,0x283234)
  for(const j of [-1,1]){
    box(j*.57,.16,-6,1.08,2.3,.09,c)
    box(j*.41,.17,-6.07,.055,2.32,.05,0xc1c3b9)
    if(detail)for(let i=-5.6;i<5.9;i+=.48)box(j*1.25,.14,i,.08,2.35,.145,c)
  }
}
function freighter(b,pos,a,r,detail){
  const {box,bar,at}=site(b,[pos[0],0,pos[2]],a)
  const hull=[[ -74,7],[-63,12],[48,12.3],[64,8],[81,.16]]
  for(const j of [-1,1]){
    for(let i=1;i<hull.length;i++){
      const [p,x]=hull[i-1],[q,y]=hull[i]
      for(const [lo,hi,c] of [[-.1,2.4,0x8a2e21],[2.4,10,0x1d2d37],[10,10.4,cream]]){
        const pt=(x,z,h)=>at(j*x*(.82+h*.018),h,z)
        b.quad(pt(x,p,lo),pt(y,q,lo),pt(y,q,hi),pt(x,p,hi),c)
      }
      b.quad(at(0,10.3,p),at(0,10.3,q),at(j*y,10.3,q),at(j*x,10.3,p),steel)
    }
    box(j*6,10,-57,3,23,5,red)
    box(j*6,33,-57,3,2,5,steel)
    bar([j*9,10,48],[0,28,67],.12,steel)
    for(let k=0;k<8;k++)box(j*10.1,14+k*1.8,-44,.1,.84,6,steel)
  }
  box(0,0,-74,14,10,.4,steel)
  box(0,10,-46,20,18,15,cream)
  box(0,28,-46,23,3,11,0x526679,16)
  box(0,31,-46,24,.65,11,cream)
  box(0,31,-46,.44,10,.44,steel)
  b.light(at(0,41,-46),6,2)
  box(0,10,67,.32,19,.32,cream)
  for(let z=-30;z<51;z+=12.35)for(let x=-4;x<=4;x++){
    const rows=2+floor(4*r())
    for(let i=0;i<rows;i++){
      const p=at(x*2.56,10.4+i*2.69,z)
      if(detail)container(b,p,a,r,false)
      else b.box(p,2.48,2.63,12,pick(r,freight),a)
    }
  }
}

function stoneArch(b,pos,a,r){
  const {at}=site(b,pos,a)
  // A chain of eroded sandstone ledges with a clear opening beneath.
  for(let i=0;i<=14;i++){
    const t=i*Math.PI/14
    boulder(b,at(22*cos(t),-6+33*sin(t)),9-3*sin(t),12-5*sin(t),7,0xe58c56,r,15,11)
  }
}
function palm(b,pos,r,close){
  const foliage=random(Math.floor(pos[0]*613+pos[2]*8192))
  const h=7+5*r(),lean=r()*2-1
  b.bar(pos,move(pos,lean,h,0),.21,0x936239,11)
  const top=move(pos,lean,h,0)
  for(let i=0;i<14;i++){
    const a=i*2.4,f=(x,y,z)=>move(top,x*cos(a)-z*sin(a),y,x*sin(a)+z*cos(a))
    const reach=2.6+r()*2.25,drop=-2.65+r()*4.1
    const stem=t=>f(t*reach,drop*t*t+3.9*t*(1-t),0)
    const green=pick(r,[0x48632b,0x657a32,0x869a41])
    if(close){
      let last=stem(0)
      for(let k=1;k<=8;k++){
        const next=stem(k*.125)
        b.bar(last,next,.031-.0029*k,0x716437)
        last=next
      }
      for(let k=0;k<42;k++){
        const t=.039+k*.022,wide=.59*sin(t*3.17)**.61*(.84+.28*foliage())
        for(const j of [-1,1]){
          const p=stem(t),q=stem(t+.021)
          const tip=move(stem(t+.08+.085*foliage()),-j*wide*sin(a),-wide*(.82+.79*foliage()),j*wide*cos(a))
          const mid=move(stem(t+.052),-j*wide*.61*sin(a),-.19*wide,j*wide*.61*cos(a))
          const edge=move(mid,.091*cos(a),-.035,.091*sin(a))
          b.quad(p,q,edge,mid,green)
          b.tri(mid,edge,tip,k%5===1?0x8b8b49:green)
        }
      }
      continue
    }
    for(let k=0;k<10;k++){
      const t=k/10,wide=.53*sin(t*2.94)
      const p=stem(t),q=stem(t+.1)
      b.bar(p,q,.036,0x505121)
      for(const j of [-1,1]){
        const tip=move(stem(t+.18),-j*wide*sin(a),-.86*wide,j*wide*cos(a))
        b.tri(p,q,tip,green,2)
        b.tri(q,tip,move(tip,.21*cos(a),-.06,.21*sin(a)),green,2)
      }
    }
  }
}
function cactus(b,p,r){
  const h=2+3*r()
  b.ring(p,.32,h,.19,0x4b652d,9)
  for(const j of [-1,1]){
    const q=move(p,j*.81,h*(.28+r()*.28),0)
    b.bar(move(q,-j*.8,0,0),q,.135,0x506434)
    b.ring(q,.18,h*.32,.12,0x65783b,8)
  }
}
function lookout(b,p,a){
  const {box,bar}=site(b,p,a)
  for(const j of [-1,1])for(const k of [-1,1]){
    box(j*1.62,-3,k*1.62,.32,12,.32,wood)
    bar([j*1.62,0,k*1.62],[-j*1.62,5,k*1.62],.11,wood)
  }
  box(0,5,0,5,.33,5,wood)
  box(0,5.33,0,3.46,1.7,3.46,0x875238,20)
  box(0,7,0,3.44,1.87,3.44,0x344457,16)
  box(0,8.88,0,4.75,.33,4.75,wood)
}
function grandstand(b,pos,a,r){
  const {box,bar}=site(b,pos,a)
  for(let i=0;i<10;i++){
    box(i,-1,0,1.12,1.94+i*.55,22,0xa6a5a1)
    for(let z=-10;z<=10;z++)box(i,.94+i*.55,z,.53,.32+r()*.47,.71,pick(r,[0x35649a,red,cream,0x373f4a]))
  }
  for(const z of [-10,0,10]){
    box(10,-1,z,.46,12,.46,steel)
    bar([10,8,z],[2,11,z],.19,steel)
  }
  box(5,11,0,13,.46,22.6,cream)
}
function gantry(b,p,w,race,close){
  const {box,at}=site(b,point(p,0),p.a)
  for(const j of [-1,1]){
    box(j*(w+.55),-.6,0,.46,8.5,.46,steel)
    if(!race&&close)signal(b,box,at,j*3.7,-.7,-1,.34)
    else if(!race){
      box(j*3.7,5.34,-.7,.63,1.74,.42,steel)
      for(let i=0;i<3;i++)box(j*3.7,5.56+i*.49,-.95,.34,.34,.15,i?0x392423:0x29f999,i?3:5)
    }
  }
  box(0,7,0,2*w+2,.4,.6,steel)
  if(race){
    box(0,5.48,0,7.3,1.7,.81,0x1e2125)
    for(let i=-2;i<=2;i++){
      box(i*1.15,5.71,-.44,.55,.55,.14,0x6afb7e,5)
      box(i*1.15,6.39,-.44,.55,.55,.14,0x72211b)
      b.light(at(i*1.15,6,-.63),1)
    }
  }else{
    box(0,7.5,0,2*w+9,.61,4.3,cream)
    box(0,8.1,0,2*w+9,2.83,3.95,0x506776,16)
    box(0,10.92,0,2*w+9,.4,4.3,steel)
    for(let i=-11;i<=11;i++){
      box(i,8.09,0,.075,2.8,4.067,0xb8b6ae)
      if(i%2===0)box(i,7.373,0,.124,.651,4.38,0x4a5860)
    }
    for(const j of [-1,1]){
      box(0,7.51,j*2.163,w*2+9,.093,.089,0x354145)
      box(0,9.156,j*2.021,w*2+9,.058,.061,0xb5c0ca)
      box(j*(w+.55),.092,0,1.06,1.27,1.07,0x8d9396,22)
    }
  }
}

function well(b,pos,a){
  const {box,at}=site(b,pos,a)
  b.ring(move(pos,0,-.35,0),1.1,1.42,1.16,0xc2b9a4,15,10)
  b.ring(move(pos,0,1.06,0),1.19,.16,1.2,0x978573,15)
  b.ring(move(pos,0,.94,0),1.04,.02,0,0x1c2631,15)
  for(const j of [-1,1]){
    box(j*.92,0,0,.18,3.34,.18,wood)
    b.quad(at(-1.47,2.86,1.16*j),at(1.47,2.86,1.16*j),at(1.47,3.62,0),at(-1.47,3.62,0),0x693828,20)
  }
  box(0,2.13,0,2.46,.23,.21,wood)
  box(0,1.38,0,.034,.79,.034,steel)
  b.ring(at(0,1.22),.21,.35,.27,steel,9)
}
function tractor(b,pos,a){
  const {box,at,bar}=site(b,pos,a)
  const c=0xb1341c
  box(0,.51,0,1.68,.64,3.76,c)
  box(0,1.12,1,1.37,.86,1.93,c)
  box(0,1.11,-.85,1.74,1.75,1.9,0x45677f,16)
  box(0,2.84,-.85,2,.16,2.28,cream)
  box(.58,1.9,.56,.13,1.02,.13,steel)
  for(const j of [-1,1])for(const k of [-1,1]){
    const r=k>0?.53:.92
    const v=(x,t)=>at(x*j,r+r*cos(t),k*1.24+r*sin(t))
    for(let i=0;i<14;i++){
      const s=i*TAU/14,t=(i+1)*TAU/14
      b.quad(v(.76,s),v(.76,t),v(1.27,t),v(1.27,s),0x16191e)
      b.tri(v(1.27,s),v(1.27,t),at(j*1.27,r,k*1.24),0x232022)
    }
    box(1.27*j,.71*r,k*1.24,.11,r*.58,r*.58,0xeac887)
    bar([j*.81,1.15,-.85+k*.91],[j*.81,2.91,-.85+k*.91],.056,steel)
  }
}
function pitBoard(b,p,j,w,n){
  const {box}=site(b,point(p,j*(w+1.65)),p.a)
  box(0,0,0,.15,2.2,.14,steel)
  box(0,1.39,0,2.14,1.31,.12,cream)
  const glyph={'0':[7,5,5,5,7],'1':[2,6,2,2,7],'5':[7,4,7,1,7]}
  const digits=String(n)
  for(let i=0;i<digits.length;i++)for(let row=0;row<5;row++)for(let col=0;col<3;col++)
    if(glyph[digits[i]][row]&(4>>col))box((i-(digits.length-1)/2)*.63+(col-1)*.16,2.31-row*.18,-.081,.16,.18,.044,0x22262a)
}


function streetlight(b,pos,a,j,night,r){
  const {box,bar,at}=site(b,pos,a)
  const c=night?0x1b2538:0x394552
  b.ring(pos,.134,7.6,.067,c,7)
  b.ring(pos,.244,.43,.17,c,7)
  bar([0,7.33,0],[-j*2.28,7.95,0],.064,c)
  bar([0,6.79,0],[-j*1.27,7.66,0],.036,c)
  box(-j*2.4,7.86,0,1.14,.16,.48,c)
  box(-j*2.4,7.83,0,1,.041,.36,night?0xa6ebff:0xffe6bc,13)
  b.light(at(-j*2.4,7.75),7,1)
  if(r()<.34){
    box(j*.5,3,0,.83,2.14,.039,night?pick(r,neon):0x037c80,night?5:3)
    for(let i=0;i<4;i++)box(j*.5,3.4+i*.2,0,.57,.066,.043,cream)
  }
}
// Tapered grass, seed heads and little stone chips around the foreground.
// A separate seed means extra detail never moves the permanent objects.
function vergeClump(b,p,r,dry){
  const height=(.17+.42*r()**2)*(dry?.71:1)
  const wind=.28*sin(.73*p[0]+.35*p[2])
  const tone=dry?0xb58c52:pick(r,[0x939038,0x63762d,0xa99d53,0xbcb15c,0x779347])
  const spike=r()<.35
  for(let i=0;i<10;i++){
    const a=i*2.4+r()*.29,x=sin(a),z=cos(a)
    const h=height*(.62+r()*.81),s=.037+r()*.13,lean=s+h*r()*.61,w=.011+r()*.014
    const root=move(p,s*x,-.087,s*z)
    const tip=move(p,x*lean+wind*h,h,z*lean)
    b.v(move(root,w*z,0,-w*x),0x353612,24,0,0)
    b.v(move(root,-w*z,0,w*x),0x444122,24,0,0)
    b.v(tip,tone,24,1,h)
    if(spike&&i<2){
      b.v(move(tip,-.013,-.041,0),tone,24,1,h)
      b.v(move(tip,.013,-.041,.015),tone,24,1,h)
      b.v(move(tip,x*.067,.096,z*.067),0xf8d691,24,1,h)
    }
  }
}
function outcrop(b,p,w,h,d,r){
  const steps=21,phase=TAU*r(),lean=(r()-.5)*.43
  let previous
  const profile=[[-.61,.76],[.04,.98],[.21,.93],[.25,.79],[.58,.72],[.65,.57],[.69,.61],[.86,.46],[.99,.24],[1,0]]
  for(const [rise,radius] of profile){
    const ring=[]
    for(let j=0;j<steps;j++){
      const a=TAU*j/steps
      const ridges=1+.127*sin(3*a+phase)+.074*sin(7*a+2*phase)+.048*cos(5*a+rise)
      const k=radius*ridges*(.94+.105*r())
      const y=rise+radius*(.083*cos(a+phase)+.031*sin(6*a+phase)+.034*r())
      ring.push(move(p,w*(cos(a)*k+lean*rise),y*h,d*(sin(a)*k-.18*rise)))
    }
    if(previous)for(let j=0;j<steps;j++){
      const i=(j+1)%steps
      const c=rise===.25||rise===.69?0x766559:0xd2b997
      if(radius)b.quad(previous[j],ring[j],ring[i],previous[i],c,6)
      else b.tri(previous[j],ring[j],previous[i],c,6)
    }
    previous=ring
  }
  for(let i=0;i<14;i++){
    const t=i*2.4,size=w*(.078+.18*r()**2)
    boulder(b,move(p,cos(t)*w*.92,-.15,sin(t)*d*.97),size,size*(.53+r()),size*.76,0xb09d84,r,6,7)
  }
}
function furniture(b,o,m,level,items){
  const {x,y,z,a,type,h,seed}=o,pos=[x,y,z],r=random(seed)
  const {box,at,bar}=site(b,pos,a)
  const near=level>0,detail=level>=2
  switch(type){
    case 'pine':
      if(level===4&&(o.w>.32||seed%9===0&&nearest(network(m),x,z)?.distance<29)){
        fir(b,pos,h,r)
        break
      }
      pine(b,pos,h,r)
      if(detail&&h>12)b.ring(move(pos,0,-.62,0),.224,h*.29,.12,wood,7,11)
      break
    case 'oak':
      if(level===4&&(o.w>=.3||seed%4===0)){
        broadleaf(b,pos,h,r,(m===0||m===5)&&o.w===.3)
        break
      }
      oak(b,pos,h,r)
      if(detail)b.ring(move(pos,0,-.2,0),.19,h*.24,.123,wood,7,11)
      break
    case 'ship':freighter(b,pos,a,r,detail);break
    case 'arch':stoneArch(b,pos,a,r);break
    case 'tyres':{
      const c=floor(h/6)%2?0xc8352a:0xdcdad3
      if(detail)for(const z of [-.98,0,.98]){
        for(let i=0;i<4;i++)b.ring(at(0,i*.26-.12,z),.485,.246,.48,i?c:steel,10)
        b.ring(at(0,.904,z),.48,.013,.28,c,10)
        b.ring(at(0,.709,z),.28,.2,.28,0x16181c,10)
      }else box(0,-.31,0,.94,1.24,3,c)
      break
    }
    case 'gallery':{
      // Reference both portals to the road centre, even on a cross slope.
      const offset=5.18
      const center=at(-h*offset,0)
      const roof=gradeAt(m,center[0],center[2])+6.1-y
      box(0,-.91,0,.95,roof+.96,1.26,0xb7ab92,22)
      box(0,-.31,0,1.12,1.38,1.51,0xaaa697)
      box(-h*.13,roof-.73,0,1.52,.91,1.65,0xa69e90)
      bar([0,roof-2.25,0],[-h*2.18,roof+.12,0],.33,0xc9bca2)
      box(h*.96,roof+.81,0,.33,.29,6.7,0x50473a)
      box(-h*2.4,roof-.13,0,.36,.12,1.8,0xffe7b3,13)
      if(near)b.light(at(-h*2.4,roof-.21),3.4,1)
      if(h>0){
        box(-offset,roof,0,12.5,.85,6.41,0xc9bfa8,22)
        b.quad(at(1.07,roof,-3.2),at(-11.43,roof,-3.2),at(-11.43,roof,3.2),at(1.07,roof,3.2),0x756d65)
      }
      break
    }
    case 'rail':{
      const p=at(0,0,-2.06),q=at(0,0,2.06)
      p[1]=gradeAt(m,p[0],p[2]);q[1]=gradeAt(m,q[0],q[2])
      if(level===4){
        const ribbon=(v,d,h)=>move(v,o.dx*d,h,o.dz*d)
        const profile=[[.036,.49],[-.074,.54],[-.084,.593],[.019,.66],[-.087,.73],[-.083,.784],[.04,.82]]
        for(let i=1;i<profile.length;i++){
          const a=profile[i-1],u=profile[i]
          b.quad(ribbon(p,...a),ribbon(q,...a),ribbon(q,...u),ribbon(p,...u),i%2?0xc0c3c7:0x939699,12)
        }
        for(const y of [.573,.765])box(-.09,y,0,.023,.042,.044,0x39424c)
      }else for(const h of [.58,.73])b.bar(move(p,0,h,0),move(q,0,h,0),.077,0xe2e0d5,12)
      box(.093,-.18,0,.122,.95,.18,steel)
      box(-.096,.69,0,.08,.12,.17,0xf89728,4)
      break
    }
    case 'wall':box(0,-.31,0,.68,1.14,8.2,0xb1aa95,10);box(0,.83,0,.75,.12,8.27,0xbeb69e,10);break
    case 'fence':
      if(near){
        for(let i=-2;i<=2;i++)box(0,-.52,2.24*i,.179,1.74,.18,0x935e35,20)
        for(let i=0;i<3;i++)box(.025,.23+i*.364,0,.118,.15,9,0xa97c51,20)
        if(detail)for(let j=0;j<34;j++){
          const size=.22+r()**2*.84
          plant(b.flora,at(r()-.5,-.14,9*r()-4.5),size*.73,size,6+floor(r()*4),0xf0ebb6)
        }
      }
      break
    case 'tower':
      if(level>0)offices(b,{at,box,bar},h,r,m===5,level,pick(r,neon))
      else distantTower(b,pos,a,m===5,r,h)
      break
    case 'plaza':
      b.ring(pos,4.1,.52,4.12,0xb7ad9d,20)
      b.ring(at(0,.5),4.12,.12,0,0x388291,20,21)
      b.ring(at(0,.55),.82,2.4,.25,0xcdc8b9,12)
      b.ring(at(0,2.5),2.3,.3,1.2,cream,16)
      if(level===4){
        b.ring(at(0,.5),4.19,.145,4.19,0xada294,32,22)
        b.ring(at(0,2.76),1.35,.086,0,0x496774,22,21)
        b.ring(at(0,2.835),.34,.57,.112,0x827263,10)
        for(let i=0;i<18;i++){
          const a=TAU*i/18,r=2.17+.84*(i%2)
          const jet=t=>at(r*t*cos(a),3.395+2.1*t-4.836*t*t,r*t*sin(a))
          for(let k=0;k<9;k++)b.bar(jet(k/9),jet((k+1)/9),.015+.002*k,0x8db6bf,30)
          b.ring(jet(1),.287,.071,.115,0x9ac6c9,7,30)
        }
      }
      break
    case 'lamp':if(near)streetlight(b,pos,a,h,m===5,r);break
    case 'bench':
      if(near){
        for(let i=0;i<5;i++)box(i*.13-.28,.46,0,.105,.08,2.8,wood,20)
        for(let i=0;i<3;i++)box(.26,.66+i*.14,0,.085,.1,2.8,wood,20)
        for(const j of [-1,1]){
          box(0,0,1.1*j,.42,.47,.1,steel)
          box(.26,0,1.1*j,.08,1,.1,steel)
        }
      }
      break
    case 'house':
      if(near)cottage(b,pos,a,r,m===7,m===2,level===4,o.seed)
      else{box(0,-2,0,8,6,7,cream);box(0,4,0,8.5,2,8,wood)}
      if(detail){
        for(const j of [-1,1]){
          box(j*4.19,.16,2.2,.47,.43,1.63,0x91492a)
          for(let k=0;k<7;k++)plant(b.flora,at(j*4.25,.43,1.56+.19*k),.35,.55,8,0xffb7af)
        }
      }
      break
    case 'watch':lookout(b,pos,a);break
    case 'well':if(near)well(b,pos,a);break
    case 'tractor':if(near)tractor(b,pos,a);break
    case 'bales':
      if(near)for(const k of [-1,0,1]){
        const q=at(0,-.25,k*1.62)
        b.ring(q,.77,1.64,.76,0xe4b660,14,20)
        b.ring(move(q,0,1.39,0),.76,.04,0,0xe4b660,14,20)
        for(const h of [.29,1.08])b.ring(move(q,0,h,0),.79,.033,.79,wood,14)
      }
      break
    case 'mill':windmill(b,pos,items);break
    case 'beacon':lighthouse(b,pos,r);break
    case 'sail':sailboat(b,pos,r);break
    case 'palm':palm(b,pos,r,level===4);break
    case 'cactus':if(near)cactus(b,pos,r);break
    case 'rock':
      if(level===4&&o.w>1.6&&m!==8)outcrop(b,pos,o.w,h,o.d,r)
      else boulder(b,pos,o.w,h,o.d,0xae6940,r,m===8?15:6,near?8:5)
      break
    case 'mesa':
      for(let i=0;i<4;i++){
        const size=o.w*(1.1-.17*i)
        boulder(b,at(0,h*i*.214),size,h*.35,size,i%2?0xd7794f:0xb95c36,r,15,near?14:7)
      }
      break
    case 'stand':if(near)grandstand(b,at(-5,0),a,r);else box(0,0,0,10,6,22,cream);break
    case 'pits':
      box(0,-1,0,12,5,22,cream)
      box(0,4,0,13,4,22,steel,16)
      box(0,8,0,15,.36,22,red)
      for(let i=-9;i<=9;i+=6)box(6,0,i,.18,3.57,5.39,steel)
      break
    case 'board':pitBoard(b,{x,y,z,a,dx:cos(a),dz:sin(a),bank:0},1,-1.65,h);break
    case 'flood':
      b.ring(pos,.16,16,.1,steel,6)
      box(0,16,0,3.2,1.22,.47,cream,13)
      break
    case 'sign':
      box(0,-.3,0,.09,2.42,.08,steel)
      box(0,1.48,0,.87,.81,.07,0xffb72f,4)
      for(const j of [-1,1])bar([-.19*h,1.91+j*.27,-.06],[.19*h,1.91,-.06],.061,steel)
      break
    case 'crane':crane(b,pos,a,r);break
    case 'cargo':
      for(let i=-1;i<=1;i++)for(let j=0;j<h;j++){
        const q=at(2.61*i,2.68*j)
        if(near)container(b,q,a,r,detail)
        else b.box(q,2.5,2.64,11.9,pick(r,freight),a)
      }
      break
    case 'tank':
      b.ring(pos,7.9,h,7.9,0xc4c4bf,20)
      b.ring(at(0,h),8,1.8,0,0x878e93,20)
      if(near)for(let i=0;i<4;i++)b.ring(at(0,h*i/4),8,.25,8,steel,20)
      break
    case 'warehouse':
      box(0,-1,0,20,h,16,0xb8b7ae,18)
      box(0,h-1,0,20.6,.6,16.6,steel)
      for(const j of [-1,1]){
        box(10*j,0,0,.18,5.45,7,steel)
        box(10*j,5.7,0,1,.21,8,cream)
      }
      break
  }
}
function pavement(b,net,seg,level){
  const {e,a,b:q}=seg,m=net.m,w=e.w
  const urban=m===0||m===5,race=e.raceStart!==null
  const t=(a.s+q.s)/2
  const cross=(e.u.links.length>2&&t<e.u.radius+.5)||(e.v.links.length>2&&e.length-t<e.v.radius+.5)
  const deck=cut(m,a.x,a.z)>-3||cut(m,q.x,q.z)>-3
  const at=(p,u,h=0)=>{
    const x=p.x+p.dx*u,z=p.z+p.dz*u
    return [x,gradeAt(m,x,z)+.065+h,z]
  }
  const encoded=(Math.round(w*25)<<16)+0xffff
  function quad(l,r,h,c,k){
    b.quad(at(a,l,h),at(q,l,h),at(q,r,h),at(a,r,h),c,k)
  }
  function emit(p,u){
    b.v(at(p,u),encoded,cross?-1:0,u,p.s)
  }
  const bands=level&&m!==0&&m!==5&&m!==10?4:1
  for(let i=0;i<bands;i++){
    const l=w*(2*i/bands-1),r=w*(2*(i+1)/bands-1)
    emit(a,l);emit(a,r);emit(q,r);emit(q,r);emit(q,l);emit(a,l)
  }
  if(cross)return
  if(deck)quad(-w,w,-.88,0x747986,3)
  if(deck&&floor(a.s/18)!==floor(q.s/18)){
    b.box(at(a,0,-gradeAt(m,a.x,a.z)-.3),w*1.55,gradeAt(m,a.x,a.z)-1,2.5,0x9a9891,a.a)
    // Match the crossfall of the deck at all four corners so a level
    // pier cap never protrudes through the asphalt on sloping bridges.
    const cap=(i,j,h)=>{
      const p={...a,x:a.x+j*1.65*a.dz,z:a.z-j*1.65*a.dx}
      return at(p,i*w,h)
    }
    for(const j of [-1,1]){
      b.quad(cap(-1,j,-.36),cap(1,j,-.36),cap(1,j,-1.96),cap(-1,j,-1.96),0x8b8c83)
      b.quad(cap(j,-1,-.36),cap(j,1,-.36),cap(j,1,-1.96),cap(j,-1,-1.96),0x98968b)
    }
    b.quad(cap(-1,-1,-1.96),cap(1,-1,-1.96),cap(1,1,-1.96),cap(-1,1,-1.96),0x706e6a)
  }
  for(const j of [-1,1]){
    const edge=w*j
    if(deck){
      b.quad(at(a,edge),at(q,edge),at(q,edge,-.94),at(a,edge,-.94),0x969188)
      b.bar(at(a,edge,.65),at(q,edge,.65),.106,0xb4b7b9,12)
      b.bar(at(a,edge,.39),at(q,edge,.39),.058,0x959b98,12)
      b.box(at(a,edge,-.13),.14,.91,.18,steel,a.a)
    }else if(urban){
      quad(edge,edge+4.7*j,.077,0xd1c9bd,18)
      b.bar(at(a,edge,.041),at(q,edge,.041),.063,0xe0dacf)
      if(level>0&&floor(a.s/8)!==floor(q.s/8))quad(edge,edge+j*.18,.115,0xffd36d)
    }else if(race){
      for(let i=0;i<2;i++){
        const p=roadPoint(e,mix(a.s,q.s,i*.5)),u=roadPoint(e,mix(a.s,q.s,.5+i*.5))
        b.quad(at(p,edge,.023),at(p,edge-j*.92,.023),at(u,edge-j*.92,.023),at(u,edge,.023),i?red:cream)
      }
      quad(edge,edge+j*2,-.018,0x457d68)
    }else if(level>0){
      const r=random(floor(a.s*187)+j*2761+e.id*321)
      if(m!==10&&m!==8){
        const count=level===4?86:level===3?54:level===2?26:4
        for(let k=0;k<count;k++){
          const u=edge+j*(.12+4*r()**2),p=at(a,u),q1=at(q,u),t=r()
          const pos=p.map((v,i)=>mix(v,q1[i],t))
          if(cut(m,pos[0],pos[2])>-2)continue
          pos[1]-=.18
          const height=.27+r()**2*.67
          plant(b.flora,pos,height*.79,height,12+floor(r()*2),r()>.52?0xeae6a7:0xf4efcc)
        }
      }
      if(level===4&&m!==10){
        const rng=random(floor(a.s*787)+j*10927+e.id*113)
        for(let k=0;k<(m===8?7:27);k++){
          const u=edge+j*(.19+3.8*rng()**2),t=rng()
          const x=mix(a.x+a.dx*u,q.x+q.dx*u,t),z=mix(a.z+a.dz*u,q.z+q.dz*u,t)
          if(cut(m,x,z)<-1)vergeClump(b.blades,[x,gradeAt(m,x,z)-.04,z],rng,m===8)
        }
      }
      if((m===3||m===4||m===7||m===8)&&floor(a.s/15)!==floor(q.s/15)){
        const x=edge+j*.64
        b.box(at(a,x,-.18),.125,1.11,.14,cream,a.a)
        b.box(at(a,x,.69),.138,.24,.15,steel,a.a)
        b.box(at(a,x,.73),.14,.091,.16,j===1?0xff711a:cream,a.a,4)
      }
    }
  }
}
function signal(b,box,at,x,z,side,dy=0){
  const shell=0x303436
  box(x,5.018+dy,z,.66,1.72,.331,0xf2ab42)
  box(x,5.061+dy,z+side*.129,.558,1.633,.157,shell)
  for(let i=0;i<3;i++){
    const y=5.362+dy+i*.503
    const edge=(t,r,h)=>at(x+r*cos(t),y+r*sin(t),z+side*h)
    const c=i===0?0x3bf49c:i===1?0x6c4217:0x651f19
    for(let n=0;n<14;n++){
      const a=n*TAU/14,q=(n+1)*TAU/14
      b.tri(edge(0,0,.238),edge(a,.159,.219),edge(q,.159,.219),c,i?3:5)
      if(n<7)b.quad(edge(a,.194,.216),edge(q,.194,.216),edge(q,.186,.424),edge(a,.186,.424),shell)
    }
  }
}
function junction(b,p,m,level){
  const city=m===0||m===5
  const h=gradeAt(m,p.x,p.z),r=p.radius
  const pt=(x,z,dy=0)=>[x,gradeAt(m,x,z)+.078+dy,z]
  // Continuous intersection apron with clear, unpainted turning space.
  const v=(a,d)=>{
    const x=p.x+sin(a)*d,z=p.z+cos(a)*d
    b.v(pt(x,z),(Math.round(r*25)<<16)+0xffff,-1,x,z)
  }
  if(p.links.length>2||m!==9)for(let j=0;j<24;j++){
    v(0,0);v(TAU*j/24,r);v(TAU*(j+1)/24,r)
  }
  if(p.links.length<3||!city||!level)return
  for(const e of p.links){
    const a=e.u===p?e.points[0].a:e.points.at(-1).a+Math.PI
    const {box,at,bar}=site(b,[p.x,h+.096,p.z],a)
    const w=e.w
    for(let k=0;k<floor((w-.5)*2);k++){
      const x=k-w+1
      b.quad(at(x,0,r+.1),at(x+.55,0,r+.1),at(x+.55,0,r+2.8),at(x,0,r+2.8),cream)
    }
    box(-w*.5,.01,r+4.1,w,.019,.3,cream)
    if(e.main){
      if(w>6&&level>=1){
        const lane=-w*.24
        // Left-turn arrows in the inner approach lanes.
        const arrow=(x,z)=>at(lane+x,.023,r+z)
        b.quad(arrow(-.115,7.2),arrow(.115,7.2),arrow(.115,10.9),arrow(-.115,10.9),cream)
        b.quad(arrow(-.1,7.45),arrow(.75,7.45),arrow(.75,7.18),arrow(-.1,7.18),cream)
        b.tri(arrow(.58,6.62),arrow(1.43,7.31),arrow(.58,8.),cream)
      }
      box(w+1.1,0,r+3,.18,6.8,.18,steel)
      bar([w+1.1,6.72,r+3],[w-5,6.72,r+3],.103,steel)
      if(level===4){
        bar([w+1.1,5.82,r+3],[w-1.24,6.72,r+3],.038,steel)
        box(w+1.1,.026,r+3,.387,.82,.388,0x60636b)
        box(w+1.1,1.675,r+3.19,.394,.375,.142,0xf5ba40)
        box(w+1.1,1.721,r+3.278,.279,.274,.05,0x242831)
      }
      for(const u of [w+.96,w-3.8]){
        if(level===4){signal(b,box,at,u,r+3,1);continue}
        box(u,5.07,r+3,.59,1.64,.39,0x1c2228)
        for(let i=0;i<3;i++)box(u,5.22+i*.48,r+3.21,.316,.31,.1,i===0?0x31ec9e:0x411d1c,i===0?5:3)
      }
      box(w+1.1,3.6,r+3,2.38,.56,.08,0x136d55)
      for(const j of [-1,1])bar([w+1.42,3.88+j*.17,r+3.07],[w+1.76,3.88,r+3.07],.039,cream)
    }
  }
}

function terrain(b,net,x0,z0,level){
  const m=net.m,flat=m===0||m===5||m===10
  const step=flat?8:level||m===3||m===4||m===8?5:10
  const N=tileSize/step
  const grid=[]
  for(let i=0;i<=N;i++){
    const x=x0+step*i
    const row=[]
    for(let j=0;j<=N;j++){
      const z=z0+step*j
      const n=nearest(net,x,z)
      const d=n?n.distance-n.e.w:100
      const y=ground(net,x,z,n)
      row.push([x,y-.048,z])
      if(level>=2&&d>4&&d<22&&!flat&&m!==9&&y>4){
        const t=random(Math.imul(565871,x)^Math.imul(784343,z))
        const count=m===8?2:9
        for(let k=0;k<count;k++){
          const X=x+t()*5-2.5,Z=z+t()*5-2.5
          const h=ground(net,X,Z),size=.27+.91*t()**2
          if(cut(m,X,Z)<-3&&Math.abs(h-y)<1.4)plant(b.flora,[X,h-.15,Z],size*.82,size,6+floor(t()*4),m===8?0xc3a865:0xcdde96)
        }
      }
      if(level>=2&&m===2&&d>13&&y>3&&i%2===0&&sin(x*.024+z*.01)<.21){
        const p=[x,y-.35,z]
        b.box(p,.16,1.88,.12,wood)
        plant(b.flora,p,2.91,2.09,9,0xbede63)
        plant(b.flora,[x,y-.35,z+2.6],2.11,1.93,9,0x9caf64)
      }
    }
    grid.push(row)
  }
  for(let i=0;i<N;i++)for(let j=0;j<N;j++){
    const a=grid[i][j],c=grid[i+1][j],d=grid[i][j+1],g=grid[i+1][j+1]
    if(max(a[1],c[1],d[1],g[1])<0)continue
    const slope=max(abs(a[1]-c[1]),abs(a[1]-d[1]),abs(g[1]-a[1]))/step
    const stone=slope>.54&&!(m===1||m===2)
    const kind=flat?18:m===8?15:stone?6:14
    const color=flat?0xa8a59e:m===8?0xe59761:0xd2c79c
    b.quad(a,c,g,d,color,kind)
    if(!flat&&((i===0||j===0)||(i===N-1||j===N-1))){
      const skirt=(p,q)=>b.quad(p,q,move(q,0,-4,0),move(p,0,-4,0),color,kind)
      if(!i)skirt(a,d)
      if(!j)skirt(a,c)
      if(i===N-1)skirt(c,g)
      if(j===N-1)skirt(d,g)
    }
  }
}
export function district(id,level,m){
  const net=network(m),b=new Batch(),items=[]
  const flora=b.flora=new Batch(),lights=b.lights=new Batch()
  const [x,z]=origin(id)
  if(level===4)b.blades=new Batch()
  terrain(b,net,x,z,level)
  for(const seg of net.tiles.get(id)||[])pavement(b,net,seg,level)
  for(const p of net.nodes)if(tile(p.x,p.z)===id)junction(b,p,m,level)
  if((m===0||m===5)&&id===tile(0,-53)){
    const p={x:0,y:gradeAt(m,0,-53),z:-53,a:0,dx:1,dz:0,bank:0}
    gantry(b,p,net.spawn.w,false,level===4)
  }
  if(m===9&&id===tile(0,-32)){
    const p={x:0,y:gradeAt(m,0,-32),z:-32,a:0,dx:1,dz:0,bank:0}
    gantry(b,p,7,true)
    for(let i=0;i<28;i++)for(let j=0;j<3;j++)b.box([i*.5-6.75,p.y+.072,-32-j*.5],.5,.012,.5,(i+j)%2?cream:steel)
  }
  for(const o of sites(net,id).out)furniture(b,o,m,level,items)
  const data=[{mesh:b.pack(x,z)}]
  if(b.blades?.pos.length)data.push({mesh:b.blades.pack(x,z),blades:true})
  if(flora.pos.length)data.push({mesh:flora.pack(x,z),foliage:true})
  if(lights.pos.length)data.push({mesh:lights.pack(x,z),glow:true})
  for(const it of items)data.push({mesh:it.b.pack(),p:move(it.p,-x,0,-z),rot:it.rot})
  return data
}
