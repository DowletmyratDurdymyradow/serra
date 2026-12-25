import { chromium } from 'playwright'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createCanvas,loadImage } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'

const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true})
try{
  const width=1600,height=900
  const page=await browser.newPage({viewport:{width,height}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(resolve('SERRA.html')).href+'#test')
  await page.waitForFunction(()=>window.test)
  await page.evaluate(()=>{document.querySelector('#hud').hidden=true;document.querySelector('.vignette').hidden=true})
  const sheet=createCanvas(width*2,height*2),ctx=sheet.getContext('2d')
  for(const [i,w] of [0,1,2,3].entries()){
    await page.evaluate(async w=>{
      test.jump(6240,false)
      test.weather({time:1,season:w,weather:0},true)
      for(let i=0;i<5;i++)await new Promise(r=>requestAnimationFrame(r))
    },w)
    const img=await page.screenshot({path:'checks/season-'+w+'.png'})
    ctx.drawImage(await loadImage(img),width*(i%2),height*Math.floor(i/2))
  }
  assert.deepEqual(errors,[])
  writeFileSync('SERRA-seasons.jpg',sheet.toBuffer('image/jpeg',95))
  console.log('Four in-game captures at 1600 x 900')
}finally{await browser.close()}
