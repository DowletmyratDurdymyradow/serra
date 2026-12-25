import { chromium } from 'playwright'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { strict as assert } from 'node:assert'
const width=+(process.env.WIDTH||1366), height=+(process.env.HEIGHT||768)
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:['--disable-background-timer-throttling']})
try{
const page=await browser.newPage({viewport:{width,height}})
const errors=[]
page.on('console',m=>{if(m.type()==='error')errors.push(m.text());console.log(m.type(),m.text().slice(-2200))})
page.on('pageerror',m=>{errors.push(m.message);console.error(m)})
await page.goto(pathToFileURL(resolve('SERRA.html')).href+'#test')
await page.waitForFunction(()=>window.test,null,{timeout:8000})
const pause=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1))))))
const steps=process.argv.slice(2)
for(const name of steps.length?steps:['106','2304','4320']){
  if(name==='run'){
    await page.evaluate(()=>{test.drive.setAuto(true);test.still=false;test.frames.length=0})
    await page.waitForTimeout(8000)
    console.log(await page.evaluate(()=>{
      const samples=test.frames.slice(5).sort((a,b)=>a-b)
      return {n:samples.length,fps:1000*samples.length/samples.reduce((a,b)=>a+b,0),median:samples[Math.floor(samples.length/2)],p95:samples[Math.floor(samples.length*.95)],worst:samples.at(-1),quality:test.quality,scale:test.scale,stats:test.renderer.info.render,geometry:test.renderer.info.memory}
    }))
    continue
  }
  if(name==='limited'){
    await page.keyboard.press('Escape')
    await page.selectOption('#quality','3')
    await page.click('#resume')
    await page.waitForTimeout(700)
    continue
  }
  await page.evaluate(name=>{
    const [s,env=0,mode=0,a=0,t,b]=name.split('_').map(Number)
    test.still=true;test.jump(s,env===5);test.weather(env,true);test.setMode(mode);test.orbit(a)
    if(t!==undefined){test.shot(t,b);document.querySelector('#hud').hidden=true}
  },name)
  await pause()
  await page.screenshot({path:'checks/'+name+'.jpg',quality:91})
}
assert.deepEqual(errors,[])
} finally {await browser.close()}
