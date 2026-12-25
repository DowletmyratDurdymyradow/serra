import {track,point,chunk,random,clamp,smooth,mod,mix,railOffset,lampSpacing,lampPhase,lampPosition} from './track.js'
import {Batch,move,tint,pine,boulder,plant} from './batch.js'
const {sin,cos,abs,max,min,floor}=Math
function ground(s,p,u) {
  const a=abs(u),sign=Math.sign(u),v=max(0,a-4.6)
  const [x,y,z]=point(p,sign*min(a,12))
  const rock=sin(s*.058+a*.12)+.48*sin(s*.18-a*.49)+sin(a*.042+s*.026)
  let height
  {
    // Keep the verge almost flush with the seal, then open out into fields.
    const far=smooth(22,145,v)
    const w=sin(s*.012+a*.028)+.55*cos(s*.029-a*.021)+.25*sin(.053*s+.103*a)
    const open=smooth(-.56,.64,sin(s*.0083+.96))*(1-p.pass)
    const rise=1-Math.exp(-max(0,v-.57)*.052)
    const cut=u<0?rise*(15.4+4*w+18*p.pass-7*open):
      -min(21,max(0,v-1)*(.24+.052*w))*(1-p.pass*.75)+rise*(1.4*w+3.2*p.pass)
    const farm=9*w+6*cos(a*.021-s*.013)+sin(s*.032)*4
    let hill=mix(cut,farm+(u<0?9:-13)+p.pass*18,far)
    hill+=rock*min(.83,v*.05)+.13*sin(v*2+s*.6)*min(1,v*.2)
    hill=mix(hill,-p.y-12,smooth(348,485,a))
    height=hill+min(.6,v*.15)
  }
  const h=y+height-.075-min(.6,v*.15)
  return [x+sign*max(0,a-12)*1.23,h,z]
}
function stoneWall(b,near,s,p,q,level){
  const r=random(s*17+5114),t=mod(s,96)
  const edge=at=>.79+.045*sin(at*.61)+.04*sin(at*.12)
  const f=(row,x,h,v)=>b.v(point(row,x,h),0xffffff,9,v,h)
  for(const [x,z,y,w] of [[5.32,5.39,-.43,0],[5.39,5.83,0,0],[5.83,5.9,0,-.43]]){
    const a=()=>f(p,x,y||edge(s),t),c=()=>f(p,z,w||edge(s),t)
    const d=()=>f(q,x,y||edge(s+2),t+2),e=()=>f(q,z,w||edge(s+2),t+2)
    a();c();d();d();c();e()
  }
  if(level>=2)for(let i=0;i<7;i++){
    const v=s+(i+.5)*2/7,u=track(v)
    near.box(point(u,5.61,edge(v)-.095),.45+r()*.046,.168+.032*r(),.299,
      tint(0xb4a88a,.75+.42*r()),u.a+.09*r()-.045,10)
  }
}
function birch(b,g,h,r,near=false,angle=0){
  const w=h*(near?.322+.086*r():.233+.071*r()),type=!near&&r()<.42?10:11
  const root=move(g,0,-.21,0),color=tint(0xf1f5ee,.86+.21*r())
  if(!near){plant(b.flora,root,w,h,type,color);return}
  // Fixed intersecting crowns for the avenue. No screen-facing rotation when
  // the camera passes a trunk. Far trees keep their single, cheaper quad.
  plant(b.flora,root,w,h,20+angle,color)
  plant(b.flora,root,w*.81,h*.94,20+angle+1.39,tint(color,.91))
  const a=move(g,0,-.33,0),rad=w*(type===10?.073:.046)
  b.ring(a,rad*1.23,.74,rad,0xc6beb2,11,11)
  b.ring(move(a,0,.74,0),rad,h*.106,rad*.74,0xc6beb2,11,11)
  b.ring(move(a,0,.74+h*.106,0),rad*.74,h*.155,0,0xc6beb2,11,11)
}
function pastureFence(b,s,p,q){
  const color=0x675643
  b.box(point(p,5.68,-.36),.138,1.45,.14,color,p.a)
  for(const y of [.39,.86])b.bar(point(p,5.6,y),point(q,5.6,y),.054,0x77604b)
}
function moorPlants(b,near,s,p,land,level){
  const r=random(1148+Math.imul(s,15701))
  if(s%16===0){
    const v=s===6240?s+.44:s+.05+r()*1.32
    const density=.67+.34*sin(s*.021)+.14*cos(s*.09)
    if((s>=6208&&s<6416)||r()<density)
      birch(b,land(v,6.34+r()*.56),12.9+r()*5.5,r,true,p.a-.21+r()*.42)
    if(s!==6240&&r()<.16)birch(b,land(s+.22,7.71),12.3+r()*3.2,r,true,p.a-.39)
    if(p.pass>.54){
      for(let j=0;j<12;j++){
        const u=(j%2?-1:1)*(8+r()*26)
        pine(b,land(s+r()*1.97,u),6+r()*15,r)
      }
    }
    if(p.pass>.38||sin(s*.011)>.78){
      const q=land(s+.6,-8-r()*6)
      birch(b,q,8+r()*8,r,true,p.a+Math.PI)
    }
  }
  for(let i=0;i<4;i++){
    const v=s+r()*2,u=(r()<.55?-1:1)*(9+r()**1.35*78)
    const g=land(v,u)
    const patch=sin(.037*s+.084*u)+cos(.074*s-.126*u)
    if(g[1]<1)continue
    if(patch>1.2&&abs(u)>16&&r()<.32+.46*p.pass){
      const height=4+r()*9
      if(r()<.29+p.pass*.51)pine(b,g,height,r)
      else birch(b,g,height,r)
    }else if(u<0&&patch>1.25&&r()<.23){
      const size=.7+r()*1.56
      plant(b.flora,move(g,0,-.23,0),size*.68,size,9,0xccbc94)
    }
  }
  if(s%4===0&&r()<.51){
    const w=.28+r()**2*(1.21+2*p.pass)
    const g=land(s,-(6+w+r()*13))
    boulder(b,g,w,w*(.28+.41*r()),w*1.18,0x766b5e,r,6,5)
  }
  // Long hedgerows and small copses divide the distant pasture.
  for(const u of [36,82,152]){
    const offset=u+8*sin(.012*s+u)
    if(sin(s*.009+u)<-.72)continue
    const g=land(s,offset),next=land(s+1.997,offset+.192*cos(.012*s+u))
    if(g[1]>2){
      b.bar(move(g,0,.42,0),move(next,0,.42,0),.58,0x30331e)
      const h=1.7+r()*1.03
      plant(b.flora,move(g,0,-.45,0),1.9,h,9,0x94944e)
      if(s%12===0&&r()<.34)birch(b,g,5+r()*5,r)
    }
  }
  if(level<1)return
  for(const j of [-1,1])for(let i=0;i<(level===4?105:level>=2?66:8);i++){
    const u=j*(4.65+r()**1.42*(j<0?15:2.5))
    const v=s+r()*2,pt=land(v,u)
    const size=(.31+r()**2*.75)*(.74+.36*sin(.41*v+abs(u))+.3*r())
    const color=r()<.52?0xfff3dc:0xeadfbc
    plant(b.flora,move(pt,0,-.093,0),size*(.58+r()*.53),size,r()<.74?12:13,tint(color,.76+r()*.37))
  }
}
function road(b,near,s,p,q,level) {
  const f=(p,u,t)=>b.v(point(p,u),0xffffff,0,u,t)
  const t=mod(s,576)
  f(p,-4.72,t);f(p,4.72,t);f(q,4.72,t+2)
  f(p,-4.72,t);f(q,-4.72,t+2);f(q,4.72,t+2)
  if(mod(s,lampSpacing)===lampPhase){
    const at=(u,h)=>point(p,u,h),iron=0x313337
    b.ring(at(-4.94,-1.15),.102,6.74,.052,iron,7)
    b.ring(at(-4.94,-.3),.157,1.03,.123,iron,7)
    b.bar(at(-4.94,5.54),at(-3.74,5.54),.042,iron)
    b.bar(at(-4.94,4.92),at(-4.29,5.52),.029,iron)
    const lamp=lampPosition(p)
    b.ring(at(-3.74,5.39),.315,.176,.094,iron,10)
    b.ring(at(-3.74,5.17),.116,.22,.19,0xffcb83,10,13)
    b.ring(at(-3.74,5.14),.125,.04,.13,iron,10)
    b.light(lamp,6.7,1)
  }
  for(const j of [-1,1]){
    const u=j*railOffset(p)
    if(j===1){
      if((s>6920||s<0)&&sin(s*.0047)+.44*cos(s*.0081)>.28)pastureFence(b,s,p,q)
      else stoneWall(b,near,s,p,q,level)
      const end=j*railOffset(q)
      const band=(x,y,h,g,c)=>b.quad(point(p,u+x,h),point(q,end+x,h),point(q,end+y,g),point(p,u+y,g),c,12)
      band(-j*.14,-j*.045,.46,.53,0x82868a)
      band(-j*.045,-j*.16,.53,.62,0xb0b6b9)
      band(-j*.16,-j*.045,.62,.69,0x73777e)
      band(-j*.045,-j*.14,.69,.755,0xc4c9cb)
      band(-j*.14,0,.755,.752,0xc5cbd0)
      if(s%4===0){
        b.box(point(p,u,-.14),.14,.87,.18,0x647077,p.a)
        if(level>=2)near.box(point(p,u-j*.179,.615),.035,.044,.043,0x4a4e53,p.a)
      }
    }
    if(abs(p.k)>.012&&s%16===0&&Math.sign(p.k)!==j){
      const x=j*4.93
      b.box(point(p,x,-.78),.08,2.22,.08,0x707678,p.a)
      b.box(point(p,x,1.06),.69,.82,.071,0xffd454,p.a,4)
      const v=(u,y)=>point(p,x+j*u,y)
      const a=(u,y)=>move(v(u,y),-p.dz*.044,0,p.dx*.044)
      for(const k of [-1,1])b.quad(a(-.25,1.47),a(.04,1.47+.34*k),a(.248,1.47+.34*k),a(-.026,1.47),0x1b2835)
    }
  }
}

export function generate(start,level) {
  const lights=new Batch()
  const b=new Batch(), near=new Batch()
  const flora=b.flora=near.flora=new Batch()
  b.lights=lights
  
  const offsets=[4.61,5.28,6.34,8,11,15,21,29,41,56,78,104,138,182,241,326,485]
  const step=4
  // Interpolate the same triangle that was drawn. Evaluating the continuous
  // height field again between samples can otherwise leave trunks in mid-air.
  const grid=[-1,1].map(j=>Array.from({length:chunk/step+1},(_,i)=>{
    const s=start+i*step,p=track(s)
    return offsets.map(u=>ground(s,p,u*j))
  }))
  // Pack smooth, upward-facing normals into the two unused ground channels.
  // The extra rows make the normal continuous at each chunk boundary.
  for(const sign of [-1,1]){
    const rows=grid[sign>0?1:0]
    const edge=s=>offsets.map(u=>ground(s,track(s),u*sign))
    const first=edge(start-step),last=edge(start+chunk+step)
    rows.forEach((row,i)=>row.forEach((p,j)=>{
      const a=(rows[i-1]||first)[j],c=(rows[i+1]||last)[j]
      const d=row[j-1]||p,e=row[j+1]||p
      const x=c[0]-a[0],y=c[1]-a[1],z=c[2]-a[2]
      const X=e[0]-d[0],Y=e[1]-d[1],Z=e[2]-d[2]
      const nx=y*Z-z*Y,ny=z*X-x*Z,nz=x*Y-y*X
      const scale=Math.sign(ny)/Math.max(.001,Math.hypot(nx,ny,nz))
      p.nx=nx*scale;p.nz=nz*scale
    }))
  }
  const surface=(pt,col)=>b.v(pt,col,1,pt.nx,pt.nz)
  function land(s,u){
    const rows=grid[u>0?1:0],t=(s-start)/step,i=floor(t)
    const v=abs(u),j=offsets.findIndex(x=>x>=v)-1
    const a=rows[i][j],d=rows[i+1][j],c=rows[i][j+1],e=rows[i+1][j+1]
    const x=(v-offsets[j])/(offsets[j+1]-offsets[j]),y=t-i
    return a.map((_,k)=>x+y<1?a[k]*(1-x-y)+c[k]*x+d[k]*y:e[k]*(x+y-1)+c[k]*(1-y)+d[k]*(1-x))
  }
  for(let s=start;s<start+chunk;s+=2){
    const p=track(s),q=track(s+2)
    road(b,near,s,p,q,level)
    if(s%step===0){
      for(let sign of [-1,1]){
        const rows=grid[sign>0?1:0],row=(s-start)/step
        let u=sign*offsets[0],a=rows[row][0],d=rows[row+1][0]
        for(let i=1;i<offsets.length;i++){
          const v=offsets[i]*sign,c=rows[row][i],e=rows[row+1][i]
          const slope=abs(c[1]-a[1])/abs(v-u)
          let color=p.valley>.5?0xb5ae4e:0x839447
          if(i>6)color=p.valley>.5?0x97a346:0x647941
          if(i>2){
            const f=smooth(.54,1.53,slope)
            color=tint(color,1-f)+tint(0x827465,f)
          }
          if(i===1)color=0xa39065
          if(p.moor>.5)color=i===1?0x857354:0x929059
          if(max(a[1],d[1],c[1],e[1])>=0){
            surface(a,color);surface(d,color);surface(c,color)
            surface(c,color);surface(d,color);surface(e,color)
          }
          u=v;a=c;d=e
        }
      }
    }
    moorPlants(b,near,s,p,land,level)
  }
  const forest=random(119+start)
  for(let i=0;i<56;i++){
    const s=start+forest()*chunk, u=(forest()>.48?1:-1)*(86+forest()**1.6*196)
    const p=track(s)
    if(forest()<.62)continue
    for(let j=0;j<7;j++){
      const g=land(clamp(s+forest()*22-11,start,start+chunk-.01),u+forest()*32-16)
      if(g[1]>1.4){
        if(forest()<.61)birch(b,g,4+forest()*8,forest)
        else pine(b,g,(7+forest()*15)*(1-.35*p.moor),forest)
      }
    }
  }

  const {x,z}=track(start)
  const data=[{mesh:b.pack(x,z)}]
  if(flora.pos.length)data.push({mesh:flora.pack(x,z),foliage:true})
  if(lights.pos.length)data.push({mesh:lights.pack(x,z),glow:true})
  if(near.pos.length)data.push({mesh:near.pack(x,z)})
  return data
}
