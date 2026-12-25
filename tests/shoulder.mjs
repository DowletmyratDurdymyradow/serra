import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:process.env.BROWSER||'chrome'})
try{
  const errors=[]
  const compare=process.argv.includes('--compare')
  for(const old of compare?[true,false]:[false]){
    const page=await browser.newPage({viewport:{width:960,height:540}})
    page.on('pageerror',e=>errors.push(String(e)))
    page.on('console',m=>{if(m.type()==='error'||/GL_INVALID|Feedback loop|not renderable/.test(m.text()))errors.push(m.text())})
    await page.context().setOffline(true)
    await page.goto(pathToFileURL(resolve(old?'previous/v6.0/SERRA.html':'SERRA.html')).href+'#test')
    await page.waitForFunction(()=>window.test)
    await page.click('#pause')
    await page.selectOption('#quality',old?'4':'5')
    if(old)await page.locator('#cap').evaluate(el=>el.click())
    await page.click('#resume')
    await page.waitForFunction(()=>test.limited)
    // Cross the same flat bit of the track under real 30 Hz camera updates.
    for(const mode of old?[0]:[0,1,2,3])for(const dir of [1,-1]){
      await page.evaluate(([dir,mode])=>{
        test.still=true
        test.drive.setAuto(false)
        test.jump(241,9)
        test.weather(1,true)
        test.setMode(mode)
        const d=test.drive
        d.heading=dir*Math.PI/2
        d.roam.x=7-dir*3.3
        d.roam.z=-241
        d.roam.update(d)
        d.speed=10
      },[dir,mode])
      await page.waitForFunction(()=>test.landscape.pending.size===0&&test.landscape.pieces.size>=10)
      await page.waitForTimeout(300)
      const stats=await page.evaluate(async dir=>{
        const d=test.drive,r=d.roam,c=test.camera
        let y=c.position.y, pitch=c.rotation.x, step=0, angle=0, changes=0, dirt=r.dirt
        let frames=test.frames.length, samples=0
        test.still=false
        while((r.x-7)*dir<2.9&&samples<45){
          await new Promise(resolve=>requestAnimationFrame(resolve))
          if(frames===test.frames.length)continue
          frames=test.frames.length
          samples++
          if(dirt!==r.dirt)changes++
          dirt=r.dirt
          step=Math.max(step,Math.abs(c.position.y-y))
          angle=Math.max(angle,Math.abs(c.rotation.x-pitch)*180/Math.PI)
          y=c.position.y
          pitch=c.rotation.x
        }
        test.still=true
        return {samples,changes,x:+r.x.toFixed(2),stepCm:+(step*100).toFixed(2),angleDeg:+angle.toFixed(3)}
      },dir)
      console.log(old?'v6.0':'current',mode,dir,stats)
      assert.ok(stats.samples>=6&&stats.samples<45&&stats.changes===1)
      if(!old)assert.ok(stats.stepCm<2.6&&stats.angleDeg<.2)
    }
    await page.close()
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
