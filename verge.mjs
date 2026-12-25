import {createCanvas} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
import {random} from './src/track.js'

// Raised blades in the foreground break the flat silhouette of the turf.
const c=createCanvas(1024,512),g=c.getContext('2d')
const r=random(2711)
for(let type=0;type<2;type++){
  const x0=256+512*type
  for(let j=0;j<34;j++){
    const x=x0+(r()-.5)*272
    const scale=(.72+r()*.53)*(1-.51*Math.abs(x-x0)/145)
    const lean=(r()-.5)*152
    for(let i=0;i<54;i++){
      const base=x+(r()-.5)*66
      const len=scale*(98+r()**2*294)
      const bend=(lean+(r()-.5)*193)*(len/331)
      const y=510-r()*15
      const light=.56+r()*.68
      const straw=r()<.29+type*.49
      const color=straw?[200,174,113]:[124,137,74]
      const rgb=k=>'rgb('+color.map(v=>Math.round(v*k*light)).join(',')+')'
      const gradient=g.createLinearGradient(0,y,0,y-len)
      gradient.addColorStop(0,rgb(.28))
      gradient.addColorStop(.69,rgb(.87))
      gradient.addColorStop(1,rgb(1.06))
      g.fillStyle=gradient
      g.beginPath()
      g.moveTo(base-2,y)
      g.quadraticCurveTo(base+bend*.31-2,y-len*.83,base+bend,y-len)
      g.quadraticCurveTo(base+bend*.31+1.3,y-len*.82,base+1.6,y)
      g.fill()
      if(straw&&r()<.075){
        g.strokeStyle=rgb(1.14);g.lineWidth=3.2
        g.beginPath()
        g.moveTo(base+bend,y-len)
        g.lineTo(base+bend*1.14,y-len-19)
        g.stroke()
      }
    }
  }
}
writeFileSync('assets/verge.webp',c.toBuffer('image/webp',90))
