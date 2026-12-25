import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'

const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true})
try{
  const page=await browser.newPage({viewport:{width:800,height:450}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(resolve('SERRA.html')).href+'#test')
  await page.waitForFunction(()=>window.test)
  await page.keyboard.press('m')
  const report=await page.evaluate(async()=>{
    const {audio,drive}=test,ctx=audio.ctx
    const split=ctx.createChannelSplitter(2)
    audio.master.connect(split)
    const channels=[0,1].map(i=>{
      const node=ctx.createAnalyser()
      node.fftSize=8192
      split.connect(node,i)
      return [node,new Float32Array(node.fftSize)]
    })
    const sleep=n=>new Promise(r=>setTimeout(r,n))
    const report={}
    async function read(label){
      await sleep(680)
      let sum=0,peak=0,stereo=0,n=0
      for(let j=0;j<6;j++){
        await sleep(97)
        const [l,r]=channels.map(([node,x])=>{node.getFloatTimeDomainData(x);return x})
        for(let i=0;i<l.length;i++){
          sum+=l[i]**2+r[i]**2
          peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]))
          stereo+=(l[i]-r[i])**2;n+=2
        }
      }
      const rms=Math.sqrt(sum/n)
      report[label]={rms:+rms.toFixed(6),peak:+peak.toFixed(4),width:+Math.sqrt(stereo/n).toFixed(5)}
    }
    const names=['engineLevel','roadLevel','ambienceLevel','musicLevel']
    const solo=name=>names.forEach(n=>audio[n]=n===name?1:0)
    test.weather(1,true)
    solo('engineLevel');await read('idle')
    Object.assign(drive,{rpm:5210,speed:31,throttle:1,gear:3})
    await read('power')
    solo('roadLevel');await read('road')
    drive.skid=1;await read('slide')
    drive.skid=0;drive.scrape=.8;await read('guardrail')
    drive.scrape=0;solo('ambienceLevel');test.weather(2,true);await read('rain')
    test.weather({weather:4,time:4,season:0},true);await read('shower')
    test.weather(9,true);await read('snowfall')
    solo('musicLevel');audio.music=true;await read('music')
    names.forEach(n=>audio[n]=1)
    Object.assign(drive,{skid:1,speed:45,throttle:1,rpm:6250})
    audio.volume=1;await read('max')
    audio.toggle();await read('mute')
    return report
  })
  console.table(report)
  assert.deepEqual(errors,[])
  for(const [name,{rms,peak}] of Object.entries(report)){
    assert.ok(peak<1&&rms<.48,name+' headroom')
    if(name!=='mute')assert.ok(rms>.001,name+' signal')
  }
  assert.ok(report.power.rms>report.idle.rms*1.35)
  assert.ok(report.slide.rms>report.road.rms)
  assert.ok(report.guardrail.rms>report.road.rms)
  assert.ok(report.shower.rms>report.rain.rms)
  assert.ok(report.rain.width>.001&&report.max.width>.001)
  assert.equal(report.mute.rms,0)
}finally{await browser.close()}
