import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {writeFileSync,readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true})
const classic=process.argv.includes('--classic')
const output=classic?'SERRA-compare.html':'SERRA-4.2-compare.html'
const builds=classic?['previous/v4/SERRA.html','previous/v3/SERRA.html']:['SERRA.html','previous/v4.1/SERRA.html']
const scenes=classic?[
  ['Берег',131,0,.34],
  ['Мост',285,4,0],
  ['Пролив',1096,2,0],
  ['Перевал',2366,3,0],
  ['Долина',4319,1,0]
]:[
  ['Восход',6240,{weather:0,time:0,season:1},0],
  ['Ливень',6240,{weather:4,time:2,season:0},0],
  ['Ночной снег',6240,9,0],
  ['Перевал',2304,3,0],
  ['Город',0,{weather:4,time:4,season:1},0,true],
  ['Закат',121,0,0]
]
const shots=[]
try{
  for(const file of builds){
    const page=await browser.newPage({viewport:{width:1440,height:810}})
    await page.context().setOffline(true)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.goto(pathToFileURL(resolve(file)).href+'#test')
    await page.waitForFunction(()=>window.test)
    await page.evaluate(()=>{
      document.querySelector('#hud').hidden=true
      // For a registered comparison use the current build's camera for both.
      const render=test.renderer.render.bind(test.renderer)
      test.renderer.render=(scene,camera)=>{
        if(camera===test.camera&&window.reference){
          camera.position.fromArray(reference.position).add(test.uniforms.carPos.value)
          camera.fov=reference.fov
          camera.updateProjectionMatrix()
          camera.quaternion.fromArray(reference.quaternion)
          camera.updateMatrixWorld(true)
        }
        render(scene,camera)
      }
    })
    for(const [i,[title,s,w,angle,urban=false]] of scenes.entries()){
      const pose=await page.evaluate(async({s,w,angle,ref,urban})=>{
        window.reference=ref
        test.jump(s,urban);test.weather(w,true);test.orbit(angle)
        for(let k=0;k<4;k++)await new Promise(r=>requestAnimationFrame(r))
        return {fov:test.camera.fov,position:test.camera.position.clone().sub(test.uniforms.carPos.value).toArray().map(x=>+x.toFixed(6)),quaternion:test.camera.quaternion.toArray()}
      },{s,w,angle,urban,ref:shots[i]?.pose})
      const jpg=(await page.screenshot({type:'jpeg',quality:91})).toString('base64')
      if(!shots[i])shots.push({title,pose,now:jpg})
      else {assert.deepEqual(pose,shots[i].pose);shots[i].old=jpg}
    }
    assert.deepEqual(errors,[])
    await page.close()
  }
  const html=readFileSync('src/compare.html','utf8')
    .replaceAll('OLD_VERSION',classic?'3.0':'4.1').replaceAll('NEW_VERSION',classic?'4.0':'4.2')
  writeFileSync(output,html.replace('/*SHOTS*/',()=>JSON.stringify(shots)))
  const page=await browser.newPage({viewport:{width:1120,height:730}})
  await page.goto(pathToFileURL(resolve(output)).href)
  await page.locator('button').last().click()
  await page.locator('input').press('ArrowRight')
  assert.equal(await page.locator('input').inputValue(),'39')
  await page.screenshot({path:'checks/comparison.jpg',quality:92})
  console.log('Checked',shots.length,'matching camera positions and the comparison slider')
}finally{await browser.close()}
