import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  page.on('pageerror',console.error)
  page.on('console',m=>console.log(m.text().slice(0,200)))
  await page.goto(pathToFileURL(resolve('SERRA.html')).href+'#test')
  await page.waitForFunction(()=>window.test)
  await page.evaluate(()=>document.fonts.ready)
  await page.screenshot({path:'SERRA.jpg',quality:95})
  await page.keyboard.press('m')
  await page.waitForTimeout(350)
  const download=page.waitForEvent('download',{timeout:40000})
  await page.evaluate(async()=>{
    const sleep=n=>new Promise(r=>setTimeout(r,n))
    const dest=test.audio.ctx.createMediaStreamDestination()
    test.audio.master.connect(dest)
    const capture=document.querySelector('canvas').captureStream(30)
    capture.addTrack(dest.stream.getAudioTracks()[0])
    const output=new MediaRecorder(capture,{mimeType:'video/webm;codecs=vp8,opus',videoBitsPerSecond:12500000})
    const chunks=[]
    output.ondataavailable=e=>chunks.push(e.data)
    output.onstop=()=>{
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob(chunks,{type:'video/webm'}))
      a.download='drive.webm'
      a.click()
    }
    // Accelerate from the actual home view, then take the same road in
    // several weather conditions without showing any debug controls.
    const key=(code,down)=>dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}))
    test.still=false
    output.start()
    await sleep(950)
    key('KeyW',true)
    await sleep(3820)
    key('KeyW',false)
    await sleep(400)
    key('Space',true)
    await sleep(490)
    key('Space',false)
    await sleep(490)
    console.log('manual',test.drive.auto,test.drive.s,test.drive.offset)
    test.drive.cruise=91
    test.drive.setAuto(true)
    const view=async(s,weather,time,season,ms,map=6)=>{
      test.weather({weather,time,season},true)
      test.jump(s,map)
      await sleep(ms)
    }
    await view(6240,4,2,0,4070)
    await view(0,4,4,1,3540,5)
    await view(2260,5,1,3,3560,7)
    await view(6240,5,4,3,4620)
    await view(107,0,3,1,3720,8)
    output.stop()
  })
  const file=await download
  await file.saveAs('checks/drive.webm')
}finally{await browser.close()}
