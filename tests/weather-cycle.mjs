import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:process.env.BROWSER||'chrome'})
try{
  const page=await browser.newPage({viewport:{width:900,height:680}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(pathToFileURL(resolve('SERRA.html')).href+'#test')
  await page.waitForFunction(()=>window.test)
  await page.click('#sky')
  const seconds=page.locator('#cycleSeconds')
  assert.equal(await seconds.inputValue(),'90')
  await seconds.fill('1')
  await seconds.press('Enter')
  await page.evaluate(()=>test.still=false)
  await page.check('#cycle')
  const times=await page.evaluate(async()=>{
    const times=[],start=performance.now(),initial=test.ui.conditions
    let last=initial
    while(times.length<6&&performance.now()-start<8000){
      await new Promise(requestAnimationFrame)
      const c=test.ui.conditions
      if(c.weather===last.weather&&c.time===last.time&&c.season===last.season)continue
      for(const key of ['weather','time','season']){
        const buttons=document.querySelectorAll('[data-group="'+key+'"]')
        if(c[key]!== (last[key]+1)%buttons.length||buttons[c[key]].ariaPressed!=='true')
          throw Error('Unexpected cycle step for '+key)
      }
      last=c
      times.push(Math.round(performance.now()-start))
    }
    return times
  })
  console.log('1s cycle (ms)',times)
  assert.equal(times.length,6)
  times.forEach((t,i)=>assert.ok(Math.abs(t-1000*(i+1))<250))
  await seconds.fill('20')
  const start=Date.now(),w=await page.evaluate(()=>test.ui.conditions.weather)
  await page.waitForFunction(w=>test.ui.conditions.weather!==w,w,{timeout:22500})
  const elapsed=Date.now()-start
  console.log('20s cycle (ms)',elapsed)
  assert.ok(Math.abs(elapsed-20000)<350)
  await page.uncheck('#cycle')
  await seconds.fill('0')
  await seconds.press('Enter')
  assert.equal(await seconds.inputValue(),'20')
  await page.reload()
  await page.waitForFunction(()=>window.test)
  for(const [width,height] of [[390,844],[844,390]]){
    await page.setViewportSize({width,height})
    await page.click('#sky')
    assert.equal(await seconds.inputValue(),'20')
    assert.ok(await page.locator('#popup').evaluate(p=>p.scrollWidth<=p.clientWidth))
    await page.screenshot({path:'checks/cycle-'+width+'.jpg'})
    await page.keyboard.press('Escape')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
