import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFileSync,readFileSync} from 'node:fs'
import {random} from './src/track.js'
const r=random(491),sheet=createCanvas(2048,1024),g=sheet.getContext('2d')
const ads=[
 ['AETHER','TRANSPORT   /   09','#25edff'],['きらめき','KIRA  FM  98.3','#ff1876'],
 ['KAIROS','新しい時代','#ff6517'],['ORBIT','MOTION   LAB','#c04fff'],
 ['SERRA','EXPRESSWAY   07','#00ffe0'],['高架道路','SKY  LINE  ↑','#0774ff'],
 ['NIGHT','D R I V E   /   夜','#fe2952'],['AQUA','水の世界','#129fff'],
 ['北','NORTH','#32ccff'],['未来','MIRAI','#ff1864'],['空','SKY','#933aff'],['光','LUX','#00efa5'],
 ['NEON','CENTRAL   ↗','#00e9ff'],['ZENITH','UPPER   LEVEL','#ff2989'],['RADIO','ECHO   94.1','#ff8129'],['極光','AURORA','#00ffc8']]
for(const [i,[title,by,col]] of ads.entries()){
  g.save();g.translate(i%4*512,(i>>2)*256)
  g.beginPath();g.rect(0,0,512,256);g.clip()
  const grad=g.createLinearGradient(0,0,510,240)
  grad.addColorStop(0,col+'50');grad.addColorStop(.65,'#09081d');grad.addColorStop(1,col+'ba')
  g.fillStyle='#07081c';g.fillRect(0,0,512,256)
  g.fillStyle=grad;g.fillRect(0,0,512,256)
  g.strokeStyle=col;g.lineWidth=4;g.strokeRect(9,9,494,238)
  g.shadowColor=col;g.shadowBlur=11
  g.fillStyle=col;g.fillRect(18,17,76,5);g.fillRect(416,234,77,6)
  g.textAlign='center';g.textBaseline='middle'
  if(i>=8&&i<12){
    g.font='900 202px "Yu Gothic","MS Gothic",Arial';g.scale(1.86,1)
    g.fillStyle='#fff';g.fillText(title,138,130,237)
  }else{
    g.font='bold italic 143px Impact,"Yu Gothic",Arial'
    g.fillStyle=col;g.fillText(title,260,122,451)
    g.fillStyle='#fff';g.fillText(title,255,115,450)
    g.fillStyle=col;g.font='bold 38px Consolas,"Yu Gothic",Arial'
    g.fillText(by,255,207,420)
    for(let j=0;j<25;j++)g.fillRect(361+j*5,19,r()*3+1,11)
  }
  g.restore()
}
writeFileSync('assets/signs.webp',sheet.toBuffer('image/webp',92))
const fronts=createCanvas(1024,1024),c=fronts.getContext('2d')
c.fillStyle='#090c17';c.fillRect(0,0,1024,1024)
for(let y=0;y<32;y++){
  const p=r()*.65
  for(let x=0;x<64;x++){
    const u=x*16,v=y*32
    const lit=r()<p
    const level=lit? .19+.81*r():.01+r()*.075
    const tone=r()
    const hue=tone<.14?'#ffbd81':tone>.69?'#e5f6ff':'#86d4ff'
    c.fillStyle='#000410';c.fillRect(u,v,16,31)
    c.fillStyle=hue;c.globalAlpha=level;c.fillRect(u+1,v+3,14,20)
    c.fillStyle='#ffffff';c.globalAlpha=level*.76;c.fillRect(u+1,v+4,14,2)
    c.globalAlpha=.49;c.fillStyle='#111323';c.fillRect(u+1,v+12+r()*7,14,7)
    if(r()<.48)c.fillRect(u+2+r()*10,v+7,3,15)
    c.globalAlpha=1;c.fillStyle='#121427';c.fillRect(u,v+25,16,2)
  }
}
writeFileSync('assets/facade.webp',fronts.toBuffer('image/webp',87))
const luma=await loadImage(readFileSync('assets/luma.png'))
const poster=createCanvas(768,1152)
poster.getContext('2d').drawImage(luma,0,0,768,1152)
writeFileSync('assets/luma.webp',poster.toBuffer('image/webp',89))
