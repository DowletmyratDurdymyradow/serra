import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
async function open(width,height,mobile=false){
  const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||/GL_INVALID|Feedback loop/.test(m.text()))errors.push(m.text())})
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(resolve('SERRA.html')).href+'#test')
  await page.waitForFunction(()=>window.test)
  page.setDefaultTimeout(7500)
  return page
}
const shot=async(page,name)=>{
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1)))))
  await page.screenshot({path:'checks/'+name+'.jpg',quality:94})
}
try{
  const page=await open(1366,768)
  await page.keyboard.press('n')
  await page.waitForSelector('#overview')
  await page.click('#mapPlus')
  await page.click('#mapMinus')
  const b=await page.locator('#overview').boundingBox()
  await page.mouse.click(b.x+b.width*.4,b.y+b.height*.24)
  assert.ok(await page.evaluate(()=>test.drive.roam.route().distance>500))
  await shot(page,'overview')
  await page.click('#startTrip')
  assert.ok(await page.evaluate(()=>test.drive.roam.goal&&!test.drive.auto))
  await page.click('#map')
  await page.click('#clearTrip')
  await page.keyboard.press('Escape')
  assert.ok(await page.evaluate(()=>test.drive.roam.goal))
  await page.click('#map')
  await page.click('#followTrip')
  await page.waitForFunction(()=>test.drive.auto&&test.drive.s>0)
  await page.keyboard.press('a')
  await page.waitForFunction(()=>!test.drive.auto)
  await page.click('#pause')
  const sizes=[]
  for(const level of [1,2,3,4]){
    await page.selectOption('#quality',String(level))
    await page.waitForFunction(q=>test.quality===q,level-1)
    const info=await page.evaluate(()=>[test.quality,test.renderer.domElement.width,test.uniforms.useShade.value,test.uniforms.shadeSize.value])
    console.log('preset',...info)
    sizes.push(info[1])
    assert.equal(info[2],+(level>1))
  }
  assert.equal(new Set(sizes).size,4)
  for(const level of [3,2,1,4]){
    await page.selectOption('#quality',String(level))
    await page.waitForFunction(q=>test.quality===q,level-1)
  }
  await page.locator('#cap').evaluate(e=>e.click())
  await page.waitForFunction(()=>test.limited)
  await shot(page,'graphics')
  await page.reload()
  await page.waitForFunction(()=>window.test&&test.quality===3&&test.limited)
  await page.waitForFunction(()=>test.landscape.pending.size===0)
  await shot(page,'ultra')
  await page.click('#route')
  await page.click('[data-i="6"]')
  await page.keyboard.press('n')
  assert.ok(await page.isHidden('#planner'))
  await page.close()
  const mobile=await open(390,844,true)
  for(const [width,height] of [[390,844],[844,390],[320,640]]){
    await mobile.setViewportSize({width,height})
    await mobile.tap('#map')
    await mobile.tap('#overview')
    await shot(mobile,'map'+width)
    assert.ok(await mobile.evaluate(()=>['followTrip','navClose','mapPlus','startTrip'].every(id=>{
      const b=document.getElementById(id).getBoundingClientRect()
      return b.height>0&&b.x>=0&&b.y>=0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1
    })))
    await mobile.tap('#followTrip')
    assert.ok(await mobile.evaluate(()=>test.drive.auto))
    await shot(mobile,'nav'+width)
  }
  assert.deepEqual(errors,[])
  console.log('Navigation, touch controls, quality and preferences OK')
}finally{await browser.close()}
