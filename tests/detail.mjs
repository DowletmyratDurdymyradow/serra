import {chromium} from 'playwright'
import {fleet} from '../src/fleet.js'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
const before=process.argv.includes('--before'), full=process.argv.includes('--full')
const browser=await chromium.launch({channel:'chrome'})
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:1440,height:810}})
 const err=s=>{if(!errors.length)console.log(s.slice(0,3200));errors.push(s)}
 page.on('console',m=>{if(m.type()==='error'||/GL_INVALID|Feedback loop|not renderable/.test(m.text()))err(m.text())})
 page.on('pageerror',e=>err(e.message))
 await page.context().setOffline(true)
 await page.goto(pathToFileURL(resolve(before?'previous/v6.1/SERRA.html':'SERRA.html')).href+'#test')
 await page.waitForFunction(()=>window.test)
 await page.click('#pause');await page.selectOption('#quality','5');await page.click('#resume')
 await page.evaluate(()=>{test.still=true});await page.keyboard.press('h')
 const frames=[
  [0,0,10,56,0,0],[0,0,1,5,2.42,3],[0,1,1,26,.68,3],[0,3,1,167,0,0],
  [0,4,10,0,0,3],[3,0,1,38,-.63,3],[1,5,5,44,.37,3],[2,7,3,455,-.52,3],
  [11,9,1,110,2.36,3],[4,8,0,105,2.25,3],[5,2,7,26,-.64,3],[6,10,1,14,2.27,3],
  [7,10,1,47,-.55,0],[8,4,10,0,2.31,3],[9,0,1,48,-.62,3],[10,0,1,60,-.72,3],
  [3,4,10,0,2.48,3],[0,6,10,6240,0,0],[11,5,5,40,0,3],[0,0,1,7,0,3]]
 const out=createCanvas(1600,900),g=out.getContext('2d')
 const prefix=before?'old':'detail'
 for(const [i,[v,m,w,s,a,mode]] of frames.entries()){
   if(!full&&i>=8)break
   await page.evaluate(([v,m,w,s,a,mode,key])=>{
     test.still=true
     if(test.drive.model.key!==key){
       document.getElementById('garage').click()
       document.querySelector('[data-car="'+v+'"]').click()
     }
     test.still=true;test.jump(s,m);test.weather(w,true);test.setMode(mode);test.orbit(a)
     document.querySelector('#toast').classList.remove('show')
     document.getElementById('hud').style.display='none'
   },[v,m,w,s,a,mode,fleet[v].key])
   await page.waitForFunction(m=>test.landscape.map===m&&test.landscape.pending.size===0&&test.landscape.pieces.size>10,m)
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1))))))
   const buffer=await page.screenshot({path:'checks/'+prefix+i+'.jpg',quality:96})
   if(i<4)g.drawImage(await loadImage(buffer),i%2*800,Math.floor(i/2)*450,800,450)
   if(errors.length)throw Error(errors[0])
   const state=await page.evaluate(()=>[test.drive.model.key,test.quality,test.drive.map])
   assert.deepEqual(state,[fleet[v].key,4,m])
   console.log(i,state)
 }
 writeFileSync('checks/'+prefix+'.jpg',out.toBuffer('image/jpeg',95))
 assert.deepEqual(errors,[])
}finally{await browser.close()}
