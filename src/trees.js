import {move,plant,tint} from './batch.js'
import {TAU} from './road.js'
const {cos,sin,floor}=Math

// A tapered, bent limb, oriented along its own axis. Bark meets the trunk
// without any independent Three objects or draw calls per branch.
function limb(b,a,d,r,end){
  const dx=d[0]-a[0],dy=d[1]-a[1],dz=d[2]-a[2]
  const len=Math.hypot(dx,dy,dz),flat=Math.hypot(dx,dz)
  const u=flat?dz/flat:1,v=flat?-dx/flat:0,n=r>.105?7:4
  const pt=(p,t,w)=>{
    const s=w*sin(t),c=w*cos(t)
    return move(p,u*c+v*dy*s/len,flat*s/len,v*c-u*dy*s/len)
  }
  for(let i=0;i<n;i++){
    const x=i*TAU/n,y=(i+1)*TAU/n
    b.quad(pt(a,x,r),pt(a,y,r),pt(d,y,end),pt(d,x,end),0x756250,20)
  }
}
export function broadleaf(b,p,h,r,street){
  const crown=h*(street?.365:.339+r()*.12)
  const phase=r()*TAU
  const base=move(p,0,-.24,0),fork=move(p,.23*r()-.115,h*(.23+r()*.105),.23*r()-.115)
  const radius=.097+h*.011
  const foot=move(p,0,.38,0)
  limb(b,base,foot,radius*1.47,radius)
  limb(b,foot,fork,radius,radius*.75)
  const tintColor=[0xdfeace,0xfff8e1,0xe6f1db,0xf2f6bc][floor(r()*4)]
  if(street){
    b.ring(move(p,0,.132,0),.88,.037,.88,0x676057,12)
    b.ring(move(p,0,.169,0),.88,0,0,0x4a4036,12)
  }
  for(let i=0;i<8;i++){
    const t=i/8,angle=phase+i*2.4
    const x=cos(angle),z=sin(angle),reach=crown*(.37+.21*r())*(1-.47*t)
    const elbow=move(fork,x*reach*.51,h*(.079+.118*r()),z*reach*.51)
    const tip=move(p,x*reach,h*(.48+.364*t+.08*r()),z*reach)
    limb(b,fork,elbow,radius*.52,.059)
    limb(b,elbow,tip,.061,.021)
    for(let j=-1;j<=1;j++){
      const side=crown*j*(.153+.19*r())
      const spread=j?crown*(.12+.21*r()):0
      const q=move(tip,spread*x-side*z,h*(.046*r()-.025),spread*z+side*x)
      if(j)limb(b,elbow,q,.034,.009)
      const w=crown*(j?.33+.23*r():.51+.13*r())
      const height=w*(1.53+.62*r())
      const light=.78+t*.34+.18*r()
      plant(b.flora,move(q,0,-.434*height,0),w,height,40+floor(r()*4),tint(tintColor,light))
    }
  }
}
export function fir(b,p,h,r){
  const radius=.085+.011*h
  const base=move(p,0,-.52,0),top=move(p,.29*r()-.145,h,.23*r()-.115)
  const phase=TAU*r(),width=h*(.126+.056*r()),start=.14+r()*.21
  limb(b,base,top,radius,.013)
  plant(b.flora,move(p,0,-.16,0),width*1.13,h*1.026,Math.floor(r()*4),0x9daea2)
  for(let i=0;i<32;i++){
    const t=i/32,angle=phase+i*2.4
    const end=width*(.97-.8*t)*(.81+.36*r())
    const y=h*(start+t*(1-start))
    const root=move(p,0,y,0),x=end*cos(angle),z=end*sin(angle)
    const tip=move(root,x,end*(.39*t-.26),z)
    const spread=width*(.7-.51*t)*(.75+.37*r())
    if(i<23)limb(b,root,tip,.026*(1-.41*t),.003)
    const height=spread*(1.07+r()*.52)
    plant(b.flora,move(tip,-.24*x,-.48*height,-.24*z),spread,height,44+floor(r()*4),tint(0xf0f8e9,.64+t*.44+.29*r()))
  }
  plant(b.flora,move(top,0,-.131*h,0),.042*h,.159*h,45,0xe2efc7)
}
