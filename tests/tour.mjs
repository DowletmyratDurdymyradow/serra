import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1152,height:648}})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error'||/GL_INVALID/.test(m.text()))errors.push(m.text())})
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(resolve('SERRA.html')).href+'#test')
  await page.waitForFunction(()=>window.test)
  await page.keyboard.press('h')
  const tour=createCanvas(1800,1352),g=tour.getContext('2d')
  const scenes=[[4,66,1,0],[4,0,10,0],[0,68,0,.16],[3,222,1,0],[10,172,0,-.45],[1,64,7,-.09],[5,72,5,-.25],[8,270,0,0],[2,460,0,0],[7,600,3,0],[9,586,1,0],[4,468,1,0]]
  for(const [i,scene] of scenes.entries()){
    await page.evaluate(([m,s,w,a])=>{
      test.jump(s,m);test.weather(w,true);test.orbit(a)
    },scene)
    await page.waitForFunction(m=>test.landscape.map===m&&test.landscape.pending.size===0&&test.landscape.pieces.size>16,scene[0])
    await page.waitForTimeout(260)
    const photo=await page.screenshot({path:'checks/road'+i+'.jpg',quality:94})
    g.drawImage(await loadImage(photo),i%3*600,Math.floor(i/3)*338,600,338)
  }
  writeFileSync('checks/tour.jpg',tour.toBuffer('image/jpeg',93))
  assert.deepEqual(errors,[])
}finally{await browser.close()}
