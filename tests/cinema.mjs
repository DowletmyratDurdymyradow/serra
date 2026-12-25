import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
const browser=await chromium.launch({channel:'chrome'})
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}})
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',m=>{
   if(m.type()==='error'||/GL_INVALID|Feedback loop|not renderable/.test(m.text())){
     if(errors.length<2)console.log(m.text().slice(0,2400))
     errors.push(m.text())
   }
 })
 await page.context().setOffline(true)
 await page.goto(pathToFileURL(resolve('SERRA.html')).href+'#test')
 await page.waitForFunction(()=>window.test)
 const wait=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1))))))
 const settings=async level=>{
   await page.click('#pause')
   await page.selectOption('#quality',''+level)
   await page.waitForFunction(q=>test.quality===q,level-1)
   assert.equal(await page.isDisabled('#cap'),level===5)
   assert.equal(await page.isChecked('#cap'),level===5)
   if(level===5)await page.screenshot({path:'checks/cinema-menu.jpg',quality:94})
   await page.click('#resume')
   await page.evaluate(()=>{test.still=true})
   await page.keyboard.press('h')
   await page.waitForTimeout(360)
 }
 const scenes=[[4,0,10],[0,56,0],[5,40,5],[3,167,1],[1,9,7],[6,6240,10],[7,455,3],[8,296,0]]
 const out=createCanvas(1560,878),g=out.getContext('2d')
 for(const level of [4,5]){
   await settings(level)
   for(const [i,[m,s,w]] of scenes.entries()){
     await page.evaluate(([m,s,w])=>{test.jump(s,m);test.weather(w,true)},[m,s,w])
     await page.waitForFunction(m=>test.landscape.map===m&&test.landscape.pending.size===0&&test.landscape.pieces.size>=12,m)
     await wait()
     const frame=await page.screenshot({path:'checks/cine'+level+'-'+m+'.jpg',quality:96})
     if(level===5&&i<4)g.drawImage(await loadImage(frame),i%2*780,Math.floor(i/2)*439,780,439)
     if(errors.length)throw Error(errors[0])
   }
   await page.keyboard.press('h')
 }
 writeFileSync('checks/cinema.jpg',out.toBuffer('image/jpeg',95))
 await page.reload()
 await page.waitForFunction(()=>window.test&&test.quality===4&&test.limited)
 const config=await page.evaluate(()=>[test.uniforms.shadeSize.value,test.uniforms.vehicleDepth.value?.image.width,
 test.uniforms.bodyEnv.value.image[0].width,test.uniforms.mirrorTex.value.image.width,!!test.landscape.worker])
 assert.deepEqual(config,[3072,768,384,1024,true])
 console.log('Cinema',config)
 await settings(3)
 assert.ok(await page.evaluate(()=>!test.limited))
 await page.keyboard.press('h')
 await settings(5)
 assert.ok(await page.evaluate(()=>test.limited))
 assert.equal(errors.length,0)
}finally{await browser.close()}
