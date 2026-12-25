import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {fleet} from '../src/fleet.js'
import {loadImage,createCanvas} from '@napi-rs/canvas'
import {readFileSync,writeFileSync} from 'node:fs'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1152,height:648}})
 const errors=[]
 page.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,1000));errors.push(m.text())}})
 page.on('pageerror',e=>{console.log(e);errors.push(e.message)})
 await page.context().setOffline(true)
 await page.goto(pathToFileURL(resolve('SERRA.html')).href+'#test')
 await page.waitForFunction(()=>window.test)
 const pause=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1)))))
 const shot=async name=>{await pause();await page.screenshot({path:'checks/'+name+'.jpg',quality:93})}
 const click=async selector=>page.locator(selector).click({timeout:5500})
 await shot('default5')
 await click('#route')
 for(const i of [0,1,2]){
   await click('[data-view="'+i+'"]')
   await page.waitForFunction(()=>[...document.querySelectorAll('#popup img')].filter(i=>i.naturalWidth>0).length===11)
   await shot('choices'+i)
 }
 await page.keyboard.press('Escape')
 await page.keyboard.press('g')
 await shot('garage')
 await page.keyboard.press('Escape')
 const out=createCanvas(1500,1124),g=out.getContext('2d')
 const maps=[0,1,7,4,8,2,3,10,9,5,6,9]
 for(let i=0;i<12;i++){
   const m=maps[i]
   await click('#route');await click('[data-i="'+m+'"]')
   await click('#garage');await click('[data-car="'+i+'"]')
   await page.evaluate(()=>document.querySelector('#toast').classList.remove('show'))
   await shot('drive'+i)
   const state=await page.evaluate(()=>[test.drive.map,test.drive.model.key,test.landscape.map,test.landscape.pieces.size,test.car.root.children.length])
   console.log(i,...state)
   assert.ok(await page.evaluate(()=>{
     let sane=true
     test.car.root.traverse(m=>{
       if(!m.geometry||m.isSprite)return
       m.geometry.computeBoundingBox()
       const box=m.geometry.boundingBox
       if(!(box.max.x<1.7&&box.min.x>-1.7&&box.max.z<4&&box.min.z>-4))sane=false
     })
     return sane
   }),'vehicle geometry '+i)
   assert.deepEqual(state.slice(0,3),[m,fleet[i].key,m])
   assert.ok(state[3]>=12&&state[4]===(i===8?3:5))
   g.drawImage(await loadImage(readFileSync('checks/drive'+i+'.jpg')),i%3*500,Math.floor(i/3)*281,500,281)
   await page.evaluate(()=>test.orbit(2.45))
   await shot('front'+i)
 }
 writeFileSync('checks/atlas.jpg',out.toBuffer('image/jpeg',92))
 await page.reload()
 await page.waitForFunction(()=>window.test)
 assert.equal(await page.evaluate(()=>test.drive.model.key),'hyper')
 for(const [width,height] of [[390,844],[320,640],[844,390]]){
   await page.setViewportSize({width,height})
   await click('#garage')
   await shot('garage'+width)
   await click('[data-car="2"]')
   await click('#route')
   await shot('routes'+width)
   await click('[data-i="3"]')
   await shot('hud'+width)
   assert.ok(await page.evaluate(()=>document.querySelector('#pause').getBoundingClientRect().right<=innerWidth))
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}