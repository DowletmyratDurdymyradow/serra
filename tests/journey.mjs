import { chromium } from 'playwright'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { strict as assert } from 'node:assert'
const cinema=process.argv.includes('--cinema')
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true})
try{
  const page=await browser.newPage({viewport:{width:1920,height:1080}})
  const errors=[]
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('pageerror',m=>errors.push(m.message))
  await page.goto(pathToFileURL(resolve('SERRA.html')).href+'#test')
  await page.waitForFunction(()=>window.test)
  if(cinema){
    await page.click('#pause')
    await page.selectOption('#quality','5')
    await page.click('#resume')
    await page.waitForFunction(()=>test.quality===4&&test.limited)
  }
  await page.evaluate(()=>{test.drive.setAuto(true);test.drive.cruise=125;test.still=false})
  const scenes=cinema?[[0,10,4],[0,5,5],[455,3,7],[167,1,3],[0,1,0],[0,7,1]]:[[6240,10,6],[6900,7,6],[34860,9,7],[2200,1,3],[0,5,5],[4220,2,9]]
  for(const [s,weather,map] of scenes){
    await page.evaluate(([s,w,m])=>{test.jump(s,m);test.weather(w,true)},[s,weather,map])
    await page.waitForTimeout(cinema?4500:900)
    await page.evaluate(()=>{test.frames.length=0})
    await page.waitForTimeout(cinema?7200:11000)
    const report=await page.evaluate(()=>{
      const samples=test.frames.slice().sort((a,b)=>a-b)
      const value=p=>Math.round(samples[Math.floor(samples.length*p)]*10)/10
      return {end:Math.round(test.drive.s),samples:samples.length,fps:+(1000*samples.length/samples.reduce((a,b)=>a+b,0)).toFixed(1),
        median:value(.5),p95:value(.95),p99:value(.99),worst:value(.999),geometries:test.renderer.info.memory.geometries,
        buffer:[test.renderer.domElement.width,test.renderer.domElement.height],scale:test.scale,quality:test.quality,worker:!!test.landscape.worker,chunks:test.landscape.pieces.size}
    })
    console.log({s,map,weather},report)
    if(cinema)assert.ok(report.quality===4&&report.fps<=31)
    assert.ok(report.end>s+100&&report.worker&&report.chunks<(cinema?155:120)&&report.geometries<4*report.chunks+55)
  }
  console.log('Errors',errors)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
