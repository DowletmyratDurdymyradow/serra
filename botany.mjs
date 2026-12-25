import {createCanvas} from '@napi-rs/canvas'
import {random,TAU,mix,clamp} from './src/track.js'
import {writeFileSync} from 'node:fs'

// Transparent foliage atlas. The upper row contains four spruce silhouettes.
// The next row has two deciduous crowns, followed by four types of undergrowth.
const canvas=createCanvas(2048,2560),g=canvas.getContext('2d')
const {cos,sin,abs,sqrt,pow}=Math
const r=random(3771)
const vary=()=>r()*2-1
const color=(rgb,scale)=>'rgb('+rgb.map(c=>Math.min(255,Math.round(c*scale))).join(',')+')'
const bark=[67,54,43]
function line(a,b,w,c){
  g.strokeStyle=c;g.lineWidth=w
  g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke()
}
function mark(x,y,l,angle,w,c){
  const dx=cos(angle),dy=sin(angle)
  g.beginPath();g.moveTo(x-w*dy,y+w*dx)
  g.lineTo(x+dx*l,y+dy*l);g.lineTo(x+w*dy,y-w*dx)
  g.fillStyle=c;g.fill()
}
function spruce(type){
  g.save();g.translate(256+512*type,0)
  const height=1002, trunk=[.2,.306,.14,.245][type]
  const col=[[57,92,69],[73,98,71],[46,85,77],[64,99,65]][type]
  const axis=y=>sin(y*.014+type)*3+sin(y*.005)*6
  for(let y=1018;y>19;y-=4)line([axis(y),y],[axis(y-4),y-5],y*.019+1,color(bark,.73+r()*.65))
  const branches=[]
  const cnt=[40,29,55,32][type]
  for(let i=0;i<cnt;i++){
    const z=(i+.6)/cnt,t=1-z
    const y=height*(1-trunk)*t+19
    const angle=r()*TAU
    const size=[175,176,171,183][type]*pow(t,[.78,.64,.86,.6][type])*(.59+r()*.53)
    for(let j=0;j<7;j++){
      const a=angle+j*TAU/7+r()*.28
      const len=size*(.56+.54*r())
      branches.push({y:y+vary()*7*t,x:axis(y),a,len,z})
    }
  }
  for(const {x,y,a,len,z} of branches){
    const X=cos(a),Z=sin(a)
    const droop=(1-z)*[.47,.16,.49,.36][type]-.17+vary()*.15+Z*.085
    const pos=f=>[x+X*len*f,y+len*f*(droop-.28*f)+Z*12*f]
    let p=pos(0)
    for(let k=1;k<=7;k++){
      const q=pos(k/7)
      line(p,q,(1.2+len*.018)*(1-k/9),color(bark,.64+r()*.34))
      p=q
    }
    const lum=(.53+.47*z+.22*X+.19*Z+.2*r())
    for(let i=0;i<23;i++){
      const t=.13+.87*i/23
      const origin=pos(t)
      const angle=1.53+(i%2?-1:1)*(.26+r()*1.2)+.47*X
      const l=(4+len*(.07+r()*.17))*(1-t*.68)
      const dx=cos(angle)*l+X*8,dy=sin(angle)*l+(droop*1.3-.5)*13
      const tip=[origin[0]+dx,origin[1]+dy]
      const v=lum*(.7+.46*r()+.21*(1-t))
      line(origin,tip,1+l*.127,color(col,v*.8))
      for(let m=0;m<12;m++){
        const s=m/12
        const tilt=angle+vary()*1.07
        const qx=origin[0]+dx*s, qy=origin[1]+dy*s
        mark(qx,qy,5+8*r(),tilt,1.5+1.45*r(),color(col,v*(.66+r()*.64)))
        if(m%3===0)mark(qx,qy,4+r()*10,-1.24+vary()*.88,1.75,color(col,v*1.62))
      }
    }
  }
  for(let y=12;y<48;y+=1.2)mark(axis(y),y,4+r()*6,-1.57+vary()*1.2,1.4,color(col,r()+.68))
  g.restore()
}
function broad(type){
  g.save()
  g.translate(512+1024*type,1024)
  const spots=[]
  function branch(x,y,angle,len,w,depth){
    const ex=clamp(x+len*cos(angle),-375,375),ey=y+len*sin(angle)
    const mid=[(x+ex)*.5+vary()*len*.137,(y+ey)*.5+vary()*len*.09]
    line([x,y],mid,w,color(bark,.73+r()*.36));line(mid,[ex,ey],w*.74,color(bark,.8+r()*.4))
    if(depth<=1)spots.push([ex,ey,42+36*r(),r()])
    if(depth===0)return
    for(let i=0;i<3;i++){
      const x0=i===1?ex:mix(ex,mid[0],r()*.81)
      const y0=i===1?ey:mix(ey,mid[1],r()*.81)
      const tilt=(angle+1.57)*.82+(i-1)*(.4+r()*.61)+vary()*.18
      branch(x0,y0,tilt-1.57,len*(.59+r()*.24),w*.56,depth-1)
    }
  }
  line([0,1020],[4,696],45,color(bark,1))
  for(let i=0;i<8;i++){
    const angle=(i-3.5)*(type?.218:.24)+vary()*.14
    branch(2,751+abs(i-4)*2,-1.57+angle,209-abs(i-4)*7,23,4)
  }
  const leaf=type?[146,157,71]:[210,147,54]
  spots.sort((a,b)=>a[3]-b[3])
  for(const [x,y,d,z] of spots){
    if(y<97||y>739||abs(x)>400)continue
    const k=(.58+.32*z+.19*vary()+x*.00044+(565-y)*.00043)
    for(let i=0;i<54;i++){
      const a=r()*TAU, radius=d*sqrt(r())
      const x1=x+radius*cos(a),y1=y+.76*radius*sin(a)
      const bright=k*(1+.15*cos(a)-.17*sin(a)+.17*vary())
      const fill=color(leaf,bright)
      g.fillStyle=fill
      g.beginPath();g.ellipse(x1,y1,4+r()*11,4+10*r(),a,0,TAU);g.fill()
      for(let j=0;j<3;j++)mark(x1+vary()*13,y1+vary()*12,4+r()*11,a+vary()*1.7,2+3*r(),color(leaf,bright*(.7+.7*r())))
    }
  }
  g.restore()
}
function grasses(type){
  g.save();g.translate(type*512+256,2048)
  const leaves=type===0?[161,173,72]:type===3?[103,144,59]:[185,166,81]
  for(let i=0;i<(type===3?320:200);i++){
    const x=vary()*135,h=(96+pow(r(),1.4)*295)*(1-.002*abs(x))
    const bend=vary()*92
    let p=[x,510],w=2+r()*6
    const brightness=.55+r()*.64
    for(let j=1;j<=5;j++){
      const t=j/5,q=[x+bend*t*t,507-h*t]
      const c=color(leaves,brightness*(.51+.64*t))
      line(p,q,w*(1.1-t),c)
      if(type===3||r()<.13){
        for(let k=0;k<3;k++)mark(q[0],q[1],10+24*r(),-.2-r()*2.7,4+6*r(),c)
      }
      p=q
    }
    if(type===0&&r()<.26)mark(p[0],p[1],32+r()*27,-1.57+bend*.006,4.5,'#dcc584')
    if((type===1||type===2)&&i%6===1){
      const col=type===2?[221,141,243]:r()<.6?[255,245,213]:[255,171,39]
      for(let j=0;j<(type===2?15:7);j++){
        const a=TAU*j/7
        mark(p[0]+3*cos(a),p[1]+3*sin(a)-(type===2?j*5:0),12-4*r(),a,6,color(col,.78+.32*r()))
      }
      if(type===1){g.fillStyle='#ed981e';g.fillRect(p[0]-4,p[1]-4,9,9)}
    }
  }
  g.restore()
}
for(let i=0;i<4;i++){spruce(i);grasses(i)}
broad(0);broad(1)
writeFileSync('assets/forest.webp',canvas.toBuffer('image/webp',87))
