import {chromium} from 'playwright'
import {strict as assert} from 'node:assert'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {starts,lap} from '../src/track.js'
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:820,height:460}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(resolve('SERRA.html')).href+'#test')
  await page.waitForFunction(()=>window.test)
  await page.keyboard.press('m')
  for(const map of starts.keys()){
    const start=map===9?lap-1:map===6?12479:155
    await page.evaluate(([map,start])=>{
      document.getElementById('garage').click()
      document.querySelector('[data-car="'+map+'"]').click()
      test.jump(start,map)
      test.drive.setAuto(true)
      test.drive.speed=18
      test.drive.cruise=78
      test.still=false
    },[map,start])
    await page.waitForFunction(start=>test.drive.s>start+14,start,{timeout:18000})
    await page.evaluate(()=>{test.still=true})
    await page.waitForFunction(()=>test.landscape.pending.size===0,null,{timeout:18000})
    const state=await page.evaluate(()=>{
      test.still=true
      const {drive,landscape}=test
      const r=drive.roam
      const center=r?Math.floor(r.x/160)*10000+Math.floor(r.z/160):Math.floor(drive.s/96)+8
      const cell=r?Math.floor(r.x/40)*10000+Math.floor(r.z/40):Math.floor(drive.s/96)
      return [drive.map,!!landscape.worker,landscape.map,drive.impact,landscape.pieces.has(center)&&cell===landscape.last]
    })
    assert.deepEqual(state,[map,true,map,0,true])
    console.log('loaded',map)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
