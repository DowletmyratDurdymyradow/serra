import {build} from 'esbuild'
import {readdirSync,readFileSync as read, existsSync as exists, mkdirSync, writeFileSync as write} from 'node:fs'
import {mountains} from './terrain-map.mjs'
import {createCanvas,loadImage} from '@napi-rs/canvas'
mkdirSync('checks',{recursive:true})
if(!exists('checks/peaks.png') || process.argv.includes('--terrain')) write('checks/peaks.png',mountains())
if(process.argv.includes('--map-only')) process.exit()
const options={bundle:true,write:false,minify:true,legalComments:'none',target:'es2020'}
const worker=await build({...options,entryPoints:['src/worker.js']})
// Stable image IDs survive Unicode ellipses in the original download names.
const references=readdirSync('new')
async function thumbnail(id,w){
  const file=references.find(f=>f.endsWith('_'+id+'.jpg'))
  if(!file)throw Error('Missing reference '+id)
  const img=await loadImage(read('new/'+file)),c=createCanvas(w,Math.round(w*img.height/img.width))
  const g=c.getContext('2d')
  g.imageSmoothingQuality='high';g.drawImage(img,0,0,c.width,c.height)
  return c.toBuffer('image/webp',84).toString('base64')
}
const cards=[],vehicles=[]
for(const row of [
  ['0afb023b','1d690384','12c89d17'],['7b945325','d21f4678','a84c51c9'],
  ['937f3b35','1129fcb2','0c80750f'],['cad6a80e','fd28a78c','49559991'],
  ['2389ba24','59386dc0','340acf65'],['3eaf09eb','129b1746','29ad1df6'],
  null,['5b9b09f0','391b0a1f','5fa649a6'],['936d8918','d0b17b7d','94ba3aa9'],
  ['8e0769ab','ad61b429','abc81c5f'],['2499761e','0ddcbd0d','8eba2d6a']
]){
  const set=[]
  if(row)for(const id of row)set.push(await thumbnail(id,480))
  else set.push(read('assets/scene6.webp').toString('base64'))
  cards.push(set)
}
for(const id of ['e4c6a9ff','4912b287','b3037b41','31101814','538f69f2','127b263b','2cad0365','401ae828','88841e73','df0c2c76','16512b25','bd9c0e1b'])
  vehicles.push(await thumbnail(id,380))
const bundle=await build({...options,entryPoints:['src/main.js'],define:{
  TERRAIN_WORKER:JSON.stringify(worker.outputFiles[0].text),POSTCARDS:JSON.stringify(cards),VEHICLES:JSON.stringify(vehicles)
}})
const font='node_modules/@fontsource-variable/onest/'
const data=path=>read(path).toString('base64')
let html=read('src/index.html','utf8').replace('/*CSS*/',()=>read('src/style.css','utf8'))
  .replace('LATINFONT',data(font+'files/onest-latin-wght-normal.woff2'))
  .replace('RUFONT',data(font+'files/onest-cyrillic-wght-normal.woff2'))
  .replace('/*CODE*/',()=>bundle.outputFiles[0].text.replaceAll('</script','<\\/script'))
  .replace('PEAKSMAP',data('checks/peaks.png'))
  .replace('<!--LICENSES-->',()=> '<!--\nEngine and tyres adapted from Performance Cars, muted.io (CC0) https://muted.io/performance-cars/\nTextures by Poly Haven: Rock Face 03, Rocky Terrain 02, Asphalt 02 (CC0)\n'+read('node_modules/three/LICENSE','utf8')+'\n'+read(font+'LICENSE','utf8')+'\n-->')
for(const [tag,file] of Object.entries({POWERTRAIN:'powertrain.wav',CANOPY:'canopy.webp',VERGE:'verge.webp',BIRCH:'birch.webp',TURF:'turf.webp',WALL:'wall.webp',BARK:'bark.webp',GRIT:'grit.webp',CLOUDS:'clouds.webp',SIGNS:'signs.webp',FRONT:'facade.webp',TREES:'forest.webp',ROCK:'rock_face_03_diff_1k.jpg',NORMAL:'rock_face_03_nor_gl_1k.jpg',GROUND:'rocky_terrain_02_diff_1k.jpg',ASPHALT:'asphalt_02_diff_1k.jpg'})){
  let path='assets/'+file
  if(file.endsWith('.jpg')){
    const out='checks/'+file+'.webp'
    if(!exists(out)){
      const img=await loadImage(read(path)), canvas=createCanvas(img.width,img.height)
      canvas.getContext('2d').drawImage(img,0,0)
      write(out,canvas.toBuffer('image/webp',tag==='NORMAL'?77:84))
    }
    path=out
  }
  html=html.replace('SERRA_ASSET_'+tag,data(path))
}
write('SERRA.html',html)
console.log('SERRA.html · '+Math.round(Buffer.byteLength(html)/1024)+' KiB')
