import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1152,height:648}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||/GL_INVALID/.test(m.text()))errors.push(m.text())})
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(resolve('SERRA.html')).href+'#test')
  await page.waitForFunction(()=>window.test)
  for(const [m,side] of [[4,1],[0,-1],[0,1]]){
    await page.evaluate(m=>{
      test.jump(80,m)
      test.weather(m===4?10:1,true)
    },m)
    await page.waitForFunction(m=>test.landscape.map===m&&test.landscape.pending.size===0,m)
    const pose=await page.evaluate(async side=>{
      // Start 8 m before the junction. Only keyboard events and the game
      // frame loop control the steering, traction and position after this.
      const key=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}))
      const d=test.drive,r=d.roam,code=side===1?'KeyD':'KeyA'
      const tick=()=>new Promise(requestAnimationFrame)
      await tick()
      d.speed=9;test.still=false
      key(code,true)
      for(let i=0;i<500&&d.heading*side<1.47;i++)await tick()
      key(code,false);key('KeyW',true)
      for(let i=0;i<400&&r.x*side<45&&!r.blocked;i++)await tick()
      key('KeyW',false);test.still=true
      await tick()
      return [d.auto,r.x,r.z,d.heading,r.dirt,r.onBridge,r.blocked]
    },side)
    console.log('Turn',m,side,pose)
    await page.screenshot({path:'checks/turn'+m+'-'+side+'.jpg',quality:94})
    assert.ok(!pose[0]&&pose[1]*side>=45&&Math.abs(pose[2]+88)<4&&!pose[4]&&pose[5]===(m===4)&&!pose[6])
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
