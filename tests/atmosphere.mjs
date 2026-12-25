import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
import {choices} from '../src/climate.js'
import {sections} from '../src/track.js'

const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true})
try{
  const errors=[],width=960,height=540
  const page=await browser.newPage({viewport:{width,height}})
  await page.context().setOffline(true)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto(pathToFileURL(resolve('SERRA.html')).href+'#test')
  await page.waitForFunction(()=>window.test)
  const state=()=>page.evaluate(()=>test.ui.conditions)
  const visit=i=>page.evaluate(i=>{
    document.querySelector('#route').click()
    document.querySelector('[data-i="'+i+'"]').click()
  },i)
  const prefs=[]
  for(const i of [6,0,1,2,3,4,5,7,8,9,10]){
    await visit(i)
    const target=await state()
    await page.click('#sky')
    for(const k of ['time','season','weather']){
      target[k]=(target[k]+1+i%2)%choices[k].length
      await page.click('[data-group="'+k+'"][data-value="'+target[k]+'"]')
      assert.deepEqual(await state(),target)
    }
    await page.keyboard.press('Escape')
    prefs[i]=target
  }
  await page.keyboard.press('Escape')
  await page.click('#mixer')
  await page.fill('#engineLevel','42')
  await page.fill('#ambienceLevel','64')
  await page.reload()
  await page.waitForFunction(()=>window.test)
  assert.deepEqual(await page.evaluate(()=>[test.audio.engineLevel,test.audio.ambienceLevel]),[.42,.64])
  assert.deepEqual(await state(),prefs[4])
  for(const i of [0,5,4,3,2,1,6,7,8,9,10]){
    await visit(i)
    assert.deepEqual(await state(),prefs[i])
  }
  for(const [key,k] of [['t','weather'],['y','time'],['u','season']]){
    const target=await state()
    target[k]=(target[k]+1)%choices[k].length
    await page.keyboard.press(key)
    assert.deepEqual(await state(),target)
  }
  console.log('Eleven saved route climates, reload, mixer and independent T/Y/U controls OK')
  await page.setViewportSize({width:390,height:844})
  await page.click('#sky')
  await page.click('[data-group="time"][data-value="5"]')
  assert.ok(await page.evaluate(()=>{const p=document.getElementById('popup');return p.scrollWidth<=p.clientWidth}))
  await page.screenshot({path:'checks/portrait-sky.jpg'})
  await page.keyboard.press('Escape')
  await page.setViewportSize({width,height})
  await page.evaluate(()=>{document.querySelector('#hud').hidden=true})
  const sheet=createCanvas(width*2,height*3),ctx=sheet.getContext('2d')
  const layouts=[[6,6240,0,0,1],[0,121,0,3,1],[6,6240,4,2,0],[5,0,4,4,2],[1,2304,5,1,3],[6,6240,5,4,3]]
  for(const [i,[map,s,weather,time,season]] of layouts.entries()){
    await page.evaluate(async([map,s,weather,time,season])=>{
      test.jump(s,map)
      test.weather({weather,time,season},true)
      for(let n=0;n<7;n++)await new Promise(r=>requestAnimationFrame(r))
    },[map,s,weather,time,season])
    const image=await page.screenshot({path:'checks/sky-'+i+'.jpg',quality:94})
    const x=i%2*width,y=Math.floor(i/2)*height
    ctx.drawImage(await loadImage(image),x,y)
    const shade=ctx.createLinearGradient(x,y+height-95,x,y+height)
    shade.addColorStop(0,'rgba(5,13,18,0)');shade.addColorStop(1,'rgba(5,13,18,.78)')
    ctx.fillStyle=shade;ctx.fillRect(x,y+height-95,width,95)
    ctx.fillStyle='#fff';ctx.font='bold 23px Arial'
    ctx.fillText(sections[map],x+26,y+height-26)
    ctx.font='20px Arial';ctx.textAlign='right'
    ctx.fillText([choices.weather[weather],choices.time[time],choices.season[season]].join('  ·  '),x+width-26,y+height-26)
    ctx.textAlign='left'
  }
  assert.deepEqual(errors,[])
  writeFileSync('SERRA-atmosphere.jpg',sheet.toBuffer('image/jpeg',94))
  console.log('Six independent sky / season / weather combinations rendered offline')
}finally{await browser.close()}
