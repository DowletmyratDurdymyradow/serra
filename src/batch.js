import {point,track,random,clamp,TAU} from './road.js'
const {sin,cos,floor}=Math
export const tint=(color,m)=> (clamp((color>>16)*m,0,255)<<16) + (clamp(((color>>8)&255)*m,0,255)<<8)+floor(clamp((color&255)*m,0,255))
export const move=([x,y,z],a,b,c)=>[x+a,y+b,z+c]
export class Batch {
  pos=[];colors=[];modes=[]
  v(a,c,k,u=0,t=0){
    this.pos.push(...a); this.colors.push(c>>16,(c>>8)&255,c&255); this.modes.push(k,u,t)
  }
  tri(a,b,c,col,k=3){
    this.v(a,col,k); this.v(b,col,k); this.v(c,col,k)
  }
  quad(a,b,c,d,col,k=3){
    this.tri(a,b,d,col,k);this.tri(d,b,c,col,k)
  }
  ring(p,r,h,top,c,n=8,k=3){
    const center=move(p,0,h,0)
    for(let i=0;i<n;i++){
      const a=TAU*i/n,b=TAU*(i+1)/n
      const lo=move(p,r*cos(a),0,r*sin(a)), end=move(p,r*cos(b),0,r*sin(b))
      if(top===0)this.tri(lo,end,center,c,k)
      else this.quad(lo,end,move(center,top*cos(b),0,top*sin(b)),move(center,top*cos(a),0,top*sin(a)),c,k)
    }
  }
  box(p,w,h,d,c,a=0,k=3){
    const pt=(i,j,y=0)=>move(p,cos(a)*w*i*.5-sin(a)*d*j*.5,y,sin(a)*w*i*.5+cos(a)*d*j*.5)
    const base=[pt(-1,-1),pt(-1,1),pt(1,1),pt(1,-1)]
    const top=base.map(b=>move(b,0,h,0))
    const first=this.modes.length
    for(let i=0;i<4;i++)this.quad(base[i],base[(i+1)%4],top[(i+1)%4],top[i],c,k)
    this.quad(...top,c,k)
    if(k===8)for(let i=first+1;i<this.modes.length;i+=3)this.modes[i]=this.pos[i]-p[1]
  }
  bar(a,b,r,c,k=3){
    const [x,y,z]=b.map((q,j)=>q-a[j]),l=Math.hypot(x,y,z),flat=Math.hypot(x,z)
    const u=flat<.0001?[r,0,0]:[z*r/flat,0,-x*r/flat]
    const v=[y*u[2]/l,(z*u[0]-x*u[2])/l,-y*u[0]/l]
    const corners=p=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([s,t])=>p.map((q,i)=>q+s*u[i]+t*v[i]))
    const lo=corners(a),hi=corners(b)
    for(let i=0;i<4;i++)this.quad(lo[i],lo[(i+1)%4],hi[(i+1)%4],hi[i],c,k)
  }
  light(p,size,type=0){
    this.lights.v(p,type===1?0xffb14c:0xffdb96,size,type,0)
  }
  pack(ox=0,oz=0){
    // Subtract the chunk anchor before rounding world coordinates to float.
    if(ox||oz)for(let i=0;i<this.pos.length;i+=3){
      this.pos[i]-=ox;this.pos[i+2]-=oz
    }
    return {pos:new Float32Array(this.pos),color:new Uint8Array(this.colors),spec:new Float32Array(this.modes)}
  }
}
export function plant(b,p,w,h,index,col) {
  const v=(x,y)=>b.v(p,col,x,y,index)
  v(-w,0);v(w,0);v(-w,h)
  v(-w,h);v(w,0);v(w,h)
}
export function pine(b,p,h,r) {
  const kind=floor(r()*4)
  const w=h*(.205+r()*.118)
  const c=tint([0xceede5,0xe1edea,0xf3ffea,0xcee8fa][kind],.78+r()*.38)
  plant(b.flora,move(p,0,-.26,0),w,h+.28,kind,c)
}
export function boulder(b,p,w,h,d,c,r,k=6,n=7) {
  const top=move(p,(r()-.5)*w,h,(r()-.5)*d)
  const base=[],mid=[],high=[]
  for(let i=0;i<n;i++){
    const a=i*TAU/n
    const x=(.78+r()*.3)*w*sin(a), z=(.78+r()*.3)*d*cos(a)
    base.push(move(p,x*.82,-h*.67,z*.82))
    mid.push(move(p,x,h*(.1+r()*.37),z))
    high.push(move(top,.62*x,-h*(.04+r()*.33),.62*z))
  }
  for(let i=0;i<n;i++){
    const j=(i+1)%n
    b.quad(base[i],base[j],mid[j],mid[i],c,k)
    b.quad(mid[i],mid[j],high[j],high[i],c,k)
    b.tri(high[i],high[j],top,c,k)
  }
}
export function oak(b,p,h,r){
  const c=[0xffb574,0xff8253,0xfffa9a,0xff765b,0xffeae0,0xffec91][floor(r()*6)]
  const kind=r()<.82?4:5
  plant(b.flora,move(p,0,-.25,0),h*(.27+r()*.28),h+.36,kind,kind===4?c:0xffefba)
}
export function house(b,p,r){
  const c=r()<.5?0xdddfc7:0xcd5734
  b.box(move(p,0,-4,0),8,9,6,c)
  b.box(move(p,2.61,5,-1),.65,2.56,.65,0x9d4a32)
  b.box(move(p,2.61,7.55,-1),.78,.2,.78,0x472829)
  for(const i of [-1,1]){
    b.quad(move(p,-4.6,4.9,i*3.7),move(p,4.6,4.9,i*3.7),move(p,4.6,7,0),move(p,-4.6,7,0),0x473b36)
    b.tri(move(p,4*i,5,-3),move(p,4*i,5,3),move(p,4*i,7,0),c)
    b.box(move(p,0,4.75,i*3.08),8.24,.26,.24,0x392e27)
    for(const x of [-2.5,0,2.5]){
      b.box(move(p,x,2.19,3*i),1.32,1.73,.16,0x283340)
      b.box(move(p,x,2.29,3.1*i),1.08,1.5,.06,0xffbd60,0,5)
      b.box(move(p,x,2.3,3.15*i),.079,1.55,.06,0x262e35)
      b.box(move(p,x,3.16,3.15*i),1.19,.069,.06,0x4b413f)
    }
    b.box(move(p,4.03*i,1.3,0),.13,2.62,1.38,0x41291d)
    b.box(move(p,4.055*i,5.16,0),.18,.88,.71,0xffb94e,0,5)
    b.light(move(p,4.21*i,5.44,0),3.6)
  }
}
export function lighthouse(b,p,r){
  p[1]=0
  boulder(b,p,42,12,37,0x595456,r,6,14)
  boulder(b,move(p,0,9,0),20,3.7,18,0x92983a,r,1)
  const q=move(p,0,11,0)
  for(let i=0;i<5;i++)
    b.ring(move(q,0,i*5,0),4-i*.35,5,4-(i+1)*.35,i%2?0xdf4026:0xfff9ec,12)
  b.ring(move(q,0,24.36,0),2.3,.7,3.5,0x344250,18)
  b.ring(move(q,0,25.0,0),3.53,.56,3.53,0x263847,20)
  b.ring(move(q,0,25.56,0),2.1,3.29,2.1,0xffda71,16,5)
  b.ring(move(q,0,26.67,0),3.39,.11,3.39,0x1a262e,20)
  for(let i=0;i<16;i++){
    const a=TAU*i/16
    b.ring(move(q,3.35*cos(a),25.51,3.35*sin(a)),.065,1.23,.065,0x192335,4)
    if(i%2===0)b.ring(move(q,2.12*cos(a),25.51,2.12*sin(a)),.11,3.4,.11,0x192335,5)
  }
  for(let i=0;i<4;i++){
    const pos=move(q,-2.7+i*.28,5+i*5,2.5-i*.24)
    b.box(pos,.75,1.63,.54,0x1b2632,-.8)
  }
  b.light(move(q,0,27.5,0),28,2)
  b.ring(move(q,0,28.8,0),3.15,3,0,0xba3529,14)
  b.ring(move(q,0,30,0),.19,4,.11,0x282923,6)
  house(b,move(q,9,0,6),r)
  for(let i=0;i<48;i++){
    const a=TAU*r()
    boulder(b,move(p,35*sin(a),0,32*cos(a)),2+r()*8,2+r()*7,7,0x564943,r)
    if(i%4===0){
      const pos=move(p,17*sin(a),6,17*cos(a))
      pine(b,pos,6+r()*10,r)
    }
  }
}
export function sailboat(b,p,r){
  p[1]=.04
  const h=9+r()*10, port=(x,y,z=0)=>move(p,x*h*.68,h*y,h*z)
  b.box(port(0,-.03),h*.6,h*.124,h*.23,0xf9f0df,0)
  b.box(port(0,.018),h*.62,h*.041,h*.235,0x214157,0)
  b.bar(p,port(0,1),.068,0x583922)
  b.tri(port(.02,.15),port(.51,.13,.14),port(.02,.96),0xfff3d2)
  b.tri(port(-.03,.13),port(-.38,.126,-.03),port(-.03,.81),0xffeee0)
  b.tri(port(0,.9),port(0,.99),port(-.19,.95),0xd03e24)
  b.light(port(0,.99),2.8)
}
