import { chromium } from 'playwright'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import {starts} from '../src/track.js'
import {visitWeather} from '../src/climate.js'
import { writeFileSync } from 'node:fs'

// These small thumbnails are actual frames from the standalone build.
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true})
try{
  const page=await browser.newPage({viewport:{width:960,height:576}})
  await page.goto(pathToFileURL(resolve('SERRA.html')).href+'#test')
  await page.waitForFunction(()=>window.test)
  const views=starts.map((s,i)=>[s,visitWeather[i],i])
  for(const [i,view] of views.entries()){
    const webp=await page.evaluate(async([s,w,map])=>{
      test.jump(s,map)
      test.weather(w,true)
      test.orbit(0)
      const next=()=>new Promise(r=>requestAnimationFrame(r))
      await next();await next();await next()
      const c=document.createElement('canvas')
      c.width=240;c.height=144
      const ctx=c.getContext('2d')
      ctx.imageSmoothingQuality='high'
      ctx.drawImage(document.querySelector('#game'),0,0,240,144)
      return c.toDataURL('image/webp',.89).split(',')[1]
    },view)
    writeFileSync('checks/scene'+i+'.webp',Buffer.from(webp,'base64'))
  }
}finally{await browser.close()}
