import {move,plant,tint} from './batch.js'
import {random} from './road.js'

// The openings are measured from the corner of each building. Rotated street
// blocks keep their frames, interior rooms and lighting on the same grid.
export function offices(b,{box,at,bar},h,r,night,level,accent){
  const style=Math.floor(r()*4)
  const wall=[0xe1d6bf,0x71889b,0xaa6243,0xb5b4ad][style]
  const metal=[0x796956,0x2b3847,0x53443a,0x434d59][style]
  const trim=style===2?0xe8c9a2:style===0?0xf0ebe3:0xc0c6c6
  const floors=Math.max(3,Math.round((h-4.6)/3.45))
  const pitch=(h-4.6)/floors
  const posters=random(Math.floor(r()*4294967295))
  const near=level>=2
  const width=15,depth=18
  const ledge=(y,extra,t,c)=>box(0,y,0,width+extra,t,depth+extra,c)
  const facade=(point,cols,start,end,rows,id,c)=>{
    const v=(x,y)=>b.v(point(x,start+(end-start)*y),c,id,x*cols,y*rows)
    v(0,0);v(1,0);v(1,1);v(0,0);v(1,1);v(0,1)
  }
  const awning=[0x263c36,0x393e53,0x934337,0x423f38][style]
  for(const j of [-1,1]){
    for(const side of [false,true]){
      const len=side?width:depth
      const n=side?8:10
      const point=(x,y)=>side?at((x-.5)*len,y,j*depth*.5):at(j*width*.5,y,(x-.5)*len)
      facade(point,n,4.6,h,floors,25+style,wall)
      facade(point,n,-.08,4.6,1,29,0x454849)
      if(!near)continue
      const column=(x,t,y,d,span,col)=>{
        const z=(x-.5)*len
        if(side)box(z,y,j*depth*.5,t,span,d,col)
        else box(j*width*.5,y,z,d,span,t,col)
      }
      // Wide stone piers alternate with slim metal fins. Only upright
      // elements need geometry, smaller joints are resolved in the material.
      for(let k=0;k<=n;k++){
        if(k%2===0)column(k/n,.38,0,.64,4.58,style===1?metal:trim)
        if(level>=3&&(k%2===0||style===1))column(k/n,style===1?.094:.239,4.68,.28,h-4.72,style===1?metal:trim)
      }
    }
    const apron=(x,y,z,w,t,d,c,k)=>box(j*(7.5+x),y,z,w,t,d,c,k)
    if(night){
      const u=Math.floor(4*posters())*.25+.003,v=Math.floor(4*posters())*.25+.003
      const vertex=(s,t)=>b.v(at(j*7.72,6.1+5.2*t,j*(.5-s)*10.4),0xffffff,17,u+.244*s,v+.244*t)
      vertex(0,0);vertex(1,0);vertex(0,1);vertex(1,0);vertex(1,1);vertex(0,1)
      apron(.39,5.1,6.47,.82,7,.934,accent,5)
      b.light(at(j*8,6.4,6.47),4)
    }
    if(!near)continue
    // Recessed lobby doors, kick plates, handles and a ribbed shop canopy.
    apron(.06,0,0,.37,.25,4.6,0x89827b)
    apron(.1,.2,0,.23,2.94,3.65,metal)
    for(const k of [-1,1]){
      apron(.23,.31,k*.82,.051,2.65,1.49,0x273441,16)
      apron(.274,.35,k*.82,.054,.14,1.49,0xa7a292)
      apron(.318,1.12,k*.16,.05,.83,.045,0xe8d5ad)
      apron(.06,1.621,k*2.15,.25,.74,.17,metal)
      apron(.215,1.694,k*2.15,.07,.57,.104,0xffdfab,13)
      bar([j*7.58,4.54,k*1.76],[j*9.37,3.29,k*1.76],.023,metal)
      const z=k*5.44
      for(let i=0;i<7;i++){
        const center=z+(i-3)*.75
        b.quad(at(j*7.54,3.96,center-.375),at(j*8.91,3.14,center-.375),
          at(j*8.91,3.14,center+.375),at(j*7.54,3.96,center+.375),tint(awning,i%2?.94:1.07))
      }
      apron(1.4,2.94,z,.054,.22,5.26,awning)
      apron(1.43,2.941,z,.049,.029,5.26,trim)
      apron(.59,0,z,.89,.52,3.85,0xb5a99a,22)
      apron(.59,.49,z,.93,.089,3.89,trim)
      if(level===4)for(let u=0;u<6;u++){
        const p=at(j*8.09,.434,z+(u-2.5)*.59)
        plant(b.flora,p,.61,.82+r()*.4,40+Math.floor(4*r()),0xbbd897)
      }
    }
    apron(.88,3.15,0,2.13,.15,4.68,metal)
    apron(1.97,3.17,0,.061,.064,4.62,0xf6da97,13)

  }
  ledge(-1.25,.22,1.56,metal)
  ledge(4.39,.75,.36,trim)
  ledge(4.32,.84,.078,metal)
  ledge(h-.24,.57,.36,trim)
  if(near){
    for(let j=1;j<floors;j+=style===1?4:2)ledge(4.6+j*pitch-.13,.41,.19,style===2?trim:metal)
    for(let j=-1;j<=1;j+=2)box(j*4.2,h,-4,3,1.67,2.2,0x828185)
    box(0,h,0,6,4.7,8,metal)
    box(0,h+4.7,0,6.35,.24,8.35,trim)
  }
  if(night)box(0,h+.09,0,15.2,.19,18.2,accent,5)
}

// Awnings and ornaments are packed into the same static street mesh.
export function veranda(b,{box,at,bar},h,w,d,winter,seed){
  const r=random(seed),trim=winter?0x4b3830:0x543523
  for(const j of [-1,1]){
    for(const k of [-1,1]){
      const z=k*(d+.24)
      box(j*w,-.16,z,.102,h+.21,.11,0x47372b)
      box(j*w,1.04,k*1.99,.52,.143,1.86,0xb99065,20)
      if(!winter)for(let i=0;i<7;i++){
        const q=at(j*(w+.26),1.09,k*1.99+.209*(i-3))
        plant(b.flora,q,.254,.32+.22*r(),40+Math.floor(4*r()),0xddff9e)
        b.ring(move(q,.05*j,.295+r()*.122,0),.052,.069,.023,r()<.5?0xf65b44:0xffebc2,5)
      }
      box(j*(w+1.3),0,k*1.21,.131,2.55,.141,trim,20)
      bar([j*(w+.04),3.1,k*1.33],[j*(w+1.61),2.61,k*1.33],.08,trim)
      for(let i=0;i<4;i++)box(j*(w+.132),.46+i*.461,k*.316,.051,.361,.479,0x92694a,20)
      if(j===1)box(0,h-.218,z,2*w+1.51,.138,.19,0x493b33)
    }
    b.quad(at(j*w,3.17,-1.49),at(j*w,3.17,1.49),at(j*(w+1.69),2.61,1.49),at(j*(w+1.69),2.61,-1.49),0x725047,23)
    box(j*(w+1.659),2.5,0,.128,.16,3.12,trim)
    box(j*(w+.13),h+.815,0,.16,.79,.81,0x382c27)
    box(j*(w+.22),h+.881,0,.063,.65,.616,0xffde9e,13)
    box(j*(w+.256),h+.881,0,.061,.65,.066,trim)
    box(j*(w+.256),h+1.17,0,.058,.051,.616,trim)
  }
}
