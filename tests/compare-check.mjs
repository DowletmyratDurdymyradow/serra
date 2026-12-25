import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome'})
try{
  for(const [file,count,width] of [['SERRA-6.2-compare.html',16,1440],['SERRA-cinema.html',8,1366]]){
    const page=await browser.newPage({viewport:{width:1040,height:700},hasTouch:true,isMobile:true})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.context().setOffline(true)
    await page.goto(pathToFileURL(resolve(file)).href)
    assert.equal(await page.locator('option').count(),count)
    await page.screenshot({path:'checks/slider-'+width+'.jpg',quality:92})
    for(let i=0;i<count;i++){
      await page.selectOption('select',String(i))
      assert.ok(await page.evaluate(async w=>{
        const images=[...document.images]
        await Promise.all(images.map(i=>i.decode()))
        return images.every(i=>i.naturalWidth===w)&&images[0].src!==images[1].src
      },width))
    }
    await page.focus('input');await page.keyboard.press('End')
    assert.equal(await page.isVisible('#right'),false)
    await page.keyboard.press('Home')
    assert.equal(await page.isVisible('#left'),false)
    await page.setViewportSize({width:360,height:740})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    const bar=await page.locator('input').boundingBox()
    await page.touchscreen.tap(bar.x+bar.width*.7,bar.y+bar.height*.5)
    assert.ok(Math.abs(Number(await page.inputValue('input'))-70)<5)
    assert.deepEqual(errors,[])
    console.log(file,count,'offline scenes, mobile width and slider limits OK')
    await page.close()
  }
}finally{await browser.close()}
