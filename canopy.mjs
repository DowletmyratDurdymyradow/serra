// Build the leaf clusters once, outside the render loop. Alpha is coverage.
// Four broadleaf sprays and four fir sprays share a single 2048 x 1024 atlas.
import {createCanvas} from '@napi-rs/canvas'
import {random,TAU} from './src/road.js'
import {writeFileSync} from 'node:fs'
const image=createCanvas(2048,1024),g=image.getContext('2d')
const r=random(134094),{cos,sin}=Math
const color=(c,w)=>'rgb('+c.map(x=>Math.min(255,Math.round(x*w))).join(',')+')'
const stroke=(x,y,X,Y,l,c)=>{
  g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.lineWidth=l;g.strokeStyle=c;g.stroke()
}
function leaf(x,y,theta,d,w,base,k){
  const dx=cos(theta),dy=sin(theta),X=x+dx*d,Y=y+dy*d
  for(let j=-1;j<=1;j+=2){
    g.beginPath();g.moveTo(x,y)
    g.quadraticCurveTo(x+dx*d*.71+j*dy*w,y+dy*d*.71-j*dx*w,X,Y)
    g.fillStyle=color(base,k*(j<0?.79:1.19));g.fill()
  }
}
for(let i=0;i<8;i++){
  g.save()
  g.translate(i%4*512,i<4?0:512)
  g.beginPath();g.rect(8,8,496,496);g.clip()
  const needle=i>=4,t=needle?21:27
  const palette=[[110,133,50],[97,126,59],[111,139,75],[127,141,56],[60,98,73],[74,112,83],[68,96,65],[74,105,76]][i]
  const points=[]
  for(let j=0;j<t;j++){
    const a=TAU*j/t+.25*r(),l=.45+.53*r(),x=256+cos(a)*178*l,y=239+sin(a)*161*l
    const cx=x*.47+128+38*(r()-.5),cy=y*.5+194
    stroke(255,403,cx,cy,2.9,'#46351c')
    stroke(cx,cy,x,y,1.9,'#5e4a2f')
    for(let k=0;k<9;k++){
      const theta=TAU*r(),s=r()**.6
      points.push({x:x+53*cos(theta)*s,y:y+47*sin(theta)*s,z:r(),theta:a+theta*.37})
    }
  }
  points.sort((a,b)=>a.z-b.z)
  for(const {x,y,z,theta} of points){
    const lit=.42+.6*z+.42*(.62-y/512)+.21*(r()-.46)
    if(needle){
      const dir=theta+.5*r(),l=27+r()*39
      const dx=cos(dir)*l,dy=sin(dir)*l*.31+17
      stroke(x,y,x+dx,y+dy,1.7,'#443b25')
      for(let j=0;j<45;j++){
        const p=j/45,h=(1-.47*p)*(7+14*r()),angle=Math.atan2(dy,dx)+(j%2?-1:1)*(.28+1.11*r())
        stroke(x+dx*p,y+dy*p,x+dx*p+cos(angle)*h,y+dy*p+sin(angle)*h,1+r()*1.7,color(palette,lit*(.62+1.06*r())))
      }
    }else{
      const count=i===3?17:29
      for(let j=0;j<count;j++){
        const a=r()*TAU,d=47*r()**.64
        const X=x+cos(a)*d,Y=y+sin(a)*d
        stroke(x,y,X,Y,.79,color([98,104,43],lit))
        leaf(X,Y,a+.84*r(),8+r()*17,6+9*r(),palette,lit*(.64+.85*r()))
      }
    }
  }
  g.restore()
}
writeFileSync('assets/canopy.webp',image.toBuffer('image/webp',93))
