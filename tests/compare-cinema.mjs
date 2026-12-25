import {readFileSync,writeFileSync,copyFileSync} from 'node:fs'
import {fleet} from '../src/fleet.js'
import {sections} from '../src/road.js'

// Still frames from the same camera poses in cinema.mjs. Embed both sets so
// the comparison also works when shared without the developer's checks folder.
const release=process.argv.includes('--release')
const frame=name=>'data:image/jpeg;base64,'+readFileSync('checks/'+name+'.jpg').toString('base64')
const left=release?'6.1':'Ультра',right=release?'6.2':'Кино'
const scenes=release?
  [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15].map(i=>{
    const name=['Речной квартал','Седан на проспекте','Старая деревня','Серебряный перевал','Мыс Аврора'][i]||fleet[[3,1,2,11,4,5,6,7,8,9,10][i-5]].name
    return [name,frame('old'+i),frame('detail'+i)]
  }):[4,5,3,0,1,7,8,6].map(m=>[sections[m],frame('cine4-'+m),frame('cine5-'+m)])
const base=release?'SERRA-6.2':'SERRA-cinema'
copyFileSync(release?'checks/detail.jpg':'checks/cinema.jpg',base+'.jpg')
writeFileSync(base+(release?'-compare.html':'.html'),`<!doctype html>
<html lang="ru">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>SERRA · ${left} и ${right}</title>
<style>
*{box-sizing:border-box}
body{margin:0;display:grid;min-height:100svh;place-items:center;background:#0d1113;color:#f3f4ef;font:15px system-ui,sans-serif}
main{width:min(96vw,1440px,calc((100svh - 136px)*1.78));margin:16px auto}
header,footer{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
header{padding:0 0 13px}
b{font-size:17px;letter-spacing:.22em}
select{background:#1e2426;color:inherit;border:1px solid #454849;padding:8px 12px;font:inherit;border-radius:8px}
figure{--split:45%;margin:0;position:relative;aspect-ratio:1366/768;overflow:hidden;border-radius:10px;isolation:isolate;background:#1e2426}
img,input{position:absolute;inset:0;width:100%;height:100%;margin:0}
#ultra{clip-path:inset(0 calc(100% - var(--split)) 0 0)}
input{opacity:0;cursor:ew-resize;touch-action:pan-y}
figure:focus-within{outline:2px solid #f8cb7d;outline-offset:3px}
i{position:absolute;left:var(--split);top:0;bottom:0;background:#fff;width:2px;box-shadow:0 0 4px #191b1e}
i:after{content:'↔';position:absolute;top:50%;left:1px;transform:translate(-50%,-50%);background:#fff;color:#0d1113;width:36px;line-height:36px;text-align:center;font:normal 23px/36px system-ui;border-radius:50%}
span{position:absolute;top:13px;padding:6px 12px;background:#070a0dba;border-radius:6px;font-weight:600;font-size:14px}
#left{left:12px}#right{right:12px}
footer{color:#bbc3c7;padding:12px 0 0;font-size:14px}
@media (max-height:540px){main{width:min(94vw,900px)}}
@media (max-width:560px){main{width:96vw}b{font-size:13px}select{padding:7px;font-size:14px}span{font-size:12px;top:6px}footer{font-size:12px}}
</style>
<main>
<header><b>SERRA</b><select aria-label="Локация"></select></header>
<figure>
<img id="film" alt="${right}"><img id="ultra" alt="${left}">
<span id="left">${left}</span><span id="right">${right}</span>
<i aria-hidden="true"></i>
<input type="range" step=".1" value="45" aria-label="Доля кадра слева">
</figure>
<footer>Перетащите разделитель, чтобы сравнить графику.<div>Кадры из игры · ${release?'Кино · 1440 × 810':'1366 × 768'}</div></footer>
</main>
<script>
const scenes=${JSON.stringify(scenes)}
const pick=document.querySelector('select'), slider=document.querySelector('input')
const figure=document.querySelector('figure')
scenes.forEach(([name],index)=>pick.add(new Option(name,index)))
pick.onchange=()=>{
  const [name,a,b]=scenes[pick.value]
  document.getElementById('ultra').src=a
  document.getElementById('film').src=b
}
slider.oninput=()=>{
  const n=slider.valueAsNumber
  figure.style.setProperty('--split',n+'%')
  document.getElementById('left').hidden=n<22
  document.getElementById('right').hidden=n>78
}
pick.onchange()
</script>
</html>`)
