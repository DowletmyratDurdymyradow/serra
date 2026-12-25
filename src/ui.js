import {miniMap,openMap} from './navigation.js'
import {fleet} from './fleet.js'
import { lap, sections, starts, clamp } from './track.js'
import { weather } from './sky.js'
import { choices, presets, visitWeather, savedClimates } from './climate.js'
import { repaint, paints } from './car.js'
const $=id=>document.getElementById(id)
const paths={
  garage:'<path d="m3 11 2.8-6h12.4l2.8 6v7H3zM3 11h18M3 17v3h3v-2m12 0v2h3v-3M6 14h2m8 0h2"/>',
  fog:'<path d="M3 7h14m-9 5h13M3 17h15M2 12h2m16-5h1"/>',
  shower:'<path d="M4 13a4 4 0 0 1 .8-8A7.3 7.3 0 0 1 18 7a3.3 3.3 0 0 1 1 6M8 12l-3 8m8-8-3 8m8-8-3 8"/>',
  brake:'<circle cx="12" cy="12" r="7.4"/><path d="M4 4.7a11 11 0 0 0 0 14.6M20 4.7a11 11 0 0 1 0 14.6M10.5 16V8.5h2.3a2.3 2.3 0 0 1 0 4.6h-2.3"/>',
  film:'<rect x="2" y="4.5" width="20" height="15" rx="3"/><path fill="currentColor" d="m10 9 5 3-5 3Z"/>',
  camera:'<rect x="2.3" y="6.4" width="19.4" height="14" rx="3"/><path d="M7 6.4 9 3.6h6l2 2.8"/><circle cx="12" cy="13" r="4"/>',
  pause:'<path d="M8 5v14M16 5v14" stroke-width="3.5"/>',
  full:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  sound:'<path d="M11 4 5 9H2v6h3l6 5zM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute:'<path d="M11 4 5 9H2v6h3l6 5zM16 10l5 5m0-5-5 5"/>',
  help:'<rect x="1.7" y="5" width="20.6" height="14" rx="3"/><path d="M5.5 9h.1m4 0h.1m4 0h.1m4 0h.1M5.5 12h.1m4 0h.1m4 0h.1m4 0h.1M8 15.5h8"/>',
  chevron:'<path d="m6 9 6 6 6-6"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  wheel:'<circle cx="12" cy="12" r="9.25"/><circle cx="12" cy="12.5" r="1.9"/><path d="M3 10h18M12 15v6"/>',
  auto:'<path d="M7 3 2 21M17 3l5 18M8 18l4-11 4 11m-6-3h4" stroke-width="1.9"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  arrow:'<path d="m9 5 7 7-7 7" stroke-width="2.5"/>',
  play:'<path fill="currentColor" d="M7 5v14l11-7z"/>',
  0:'<path d="M2 17h20M6 21h12M6 17a6 6 0 0 1 12 0M12 3v4M4.5 7.5 7 10m10 0 2.5-2.5M1.8 12.5l1.5.5m17.4 0 1.5-.5"/>',
  1:'<circle cx="12" cy="12" r="4.6"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13 1.5 1.5M4 20l1.5-1.5m13-13L20 4"/>',
  2:'<path d="M5 15a4.6 4.6 0 0 1 0-9A7.2 7.2 0 0 1 18.6 8 3.8 3.8 0 0 1 19 15M9 14l-2 5m6-4-2 6m6-7-2 5"/>',
  3:'<path d="M12 2v20M3.34 7l17.32 10m0-10L3.34 17M9 4l3 3 3-3M9 20l3-3 3 3M4 10.5 8 9 7.5 5m9 0L16 9l4 1.5M4 13.5 8 15l-.5 4m9 0-.5-4 4-1.5"/>',
  6:'<path d="M3 17h14a4 4 0 1 0-1-7.8 6 6 0 0 0-11.6 1.1A3.5 3.5 0 0 0 3 17Z"/>',
  7:'<path d="M20 4C9 4 3 9 6 17c9 4 14-1 14-13ZM3 21 15 9"/>',
  8:'<path d="M20 15a9 9 0 0 1-11-11 9 9 0 1 0 11 11ZM17 2v6m-3-3h6"/>',
  9:'<path d="M15 3a7 7 0 0 0 6 8M8 9v13M2 12l12 7m0-7L2 19M17 17v5m-2.5-2.5h5"/>',
  5:'<path d="M2 21h20M4 21V10h5v11M9 21V5h7v16m0-9h4v9M12 5V2m0 7h1m-1 3h1m-1 3h1"/>',
  4:'<path d="M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14ZM18 2v6m-3-3h6M13 9v2m-1-1h2"/>'
}
const icon=k=>`<svg class="${k}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7">${paths[k]}</svg>`
const toggle=(id,name,state)=>`<label class="switch">${name}<input id="${id}" type="checkbox" ${state?'checked':''}></label>`
const load=()=>{ try{return JSON.parse(localStorage.getItem('serra-prefs-v1'))||{}}catch{return {}} }
const btn=(id,fn)=>{$(id).onclick=()=>{fn();$(id)?.blur()}}
const cameras=['За машиной','С дороги','С высоты','У бампера']
const paintNames=['Кармин','Жемчуг','Лагуна','Индиго','Мёд','Титан','Слива','Хвоя','Графит','Обсидиан','Кобальт']
const symbols=[1,6,'fog',2,'shower',3]
const levels={volume:'Общая громкость',engineLevel:'Мотор',roadLevel:'Шины и дорога',ambienceLevel:'Окружение',musicLevel:'Музыка'}
const mixer=audio=>toggle('enabled','Звук',audio.enabled)+Object.entries(levels).map(([id,name])=>{
  const v=Math.round(audio[id]*100)
  return (id==='musicLevel'?toggle('music','Фоновая музыка',audio.music):'')+
    `<div class="row mix"><label>${name}<input id="${id}" type="range" min="0" max="100" value="${v}"><output id="${id}Label">${v}%</output></label></div>`
}).join('')
const instructions=[
  ['Газ','W','↑'],['Тормоз и задний ход','S','↓'],['Ручник','Пробел'],['Взгляд назад','Shift'],['Поворот','A D','← →'],['Автопилот','P'],['Скорость автопилота','− +'],
  ['Карта дорог','N'],['Гараж','G'],['Камера','C'],['Кинорежим','V'],['Осмотреться','Тянуть мышью'],['Погода','T'],['Время суток','Y'],['Сезон','U'],['Звук','M'],['Сохранить кадр','K'],
  ['Скрыть интерфейс','H'],['На весь экран','F'],['Вернуть машину на полосу','R'],['Пауза и настройки','Esc']
]
const driving=['ArrowUp','KeyW','ArrowDown','KeyS','ArrowLeft','KeyA','ArrowRight','KeyD','Space']

export function setup(drive,keys,audio,actions){
  const prefs=load()
  const climates=savedClimates(prefs.atlas===5?prefs.climates:{6:prefs.climates?.[6]})
  let vehicle=Number.isInteger(prefs.vehicle)&&fleet[prefs.vehicle]?prefs.vehicle:0
  const colors=fleet.map((car,i)=>paints[prefs.colors?.[i]]?prefs.colors[i]:car.paint)
  let current, beforeFilm=false,mode=0,loc=-1,cruise=null,cycle=false,cycleTime=0,paused=false
  let cycleSeconds=Number.isSafeInteger(prefs.cycleSeconds)&&prefs.cycleSeconds>=1?prefs.cycleSeconds:90
  let quality=prefs.renderVersion===6?clamp(Number.isInteger(prefs.quality)?prefs.quality:0,0,5):[0,1,3,1][prefs.quality]??0,cap=prefs.cap??(prefs.quality===3&&prefs.renderVersion!==6), paint=colors[vehicle],keepWeather=prefs.keepWeather??false
  let dialog='',toastTimeout,clean=false,drag=null,film=false,filmHint
  drive.sensitivity=prefs.sensitivity??1;drive.cruise=prefs.cruise??72
  audio.music=prefs.music??false
  for(const id of Object.keys(levels))if(Number.isFinite(prefs[id]))audio[id]=clamp(prefs[id])
  function save(){
    colors[vehicle]=paint
    const data={renderVersion:6,cap,atlas:5,vehicle,colors,quality,paint,keepWeather,cycleSeconds,sensitivity:drive.sensitivity,cruise:drive.cruise,music:audio.music,climates}
    for(const id of Object.keys(levels))data[id]=audio[id]
    try{localStorage.setItem('serra-prefs-v1',JSON.stringify(data))}catch{}
  }
  function chooseVehicle(i){
    vehicle=i
    actions.vehicle(i)
    paint=colors[i]
    repaint(paint)
    $('garage').innerHTML=icon('garage')+'<span>'+fleet[i].name+'</span>'+icon('chevron')
  }
  actions.quality(quality,cap);chooseVehicle(vehicle)
  const popup=$('popup'),panel=$('panel'),hud=$('hud')
  const map=$('map').getContext('2d')
  for(const id of ['camera','pause','full','film','help','sound']){
    $(id).innerHTML=icon(id==='sound'?'mute':id)
    $(id).ariaLabel=$(id).title
  }
  if(!document.fullscreenEnabled)$('full').hidden=true
  function notify(s){
    $('toast').textContent=s
    $('toast').classList.add('show')
    clearTimeout(toastTimeout)
    toastTimeout=setTimeout(()=>$('toast').classList.remove('show'),2100)
  }
  function showConditions(value,instant=false){
    current={...value}
    cycleTime=0
    const {weather:w,time,season,aurora}=current
    const label=aurora&&time>=4&&w===0?'Сияние':choices.weather[w]
    $('sky').innerHTML=icon(w===0&&time>=4?8:symbols[w])+'<span>'+label+'<em> · '+choices.time[time]+'</em></span>'+icon('chevron')
    $('sky').title=label+' · '+choices.time[time]+' · '+choices.season[season]
    weather(current,instant)
    if(dialog==='sky')refreshConditions()
  }
  function select(k,i){
    showConditions({...current,[k]:i})
    climates[drive.map]={...current}
    save()
  }
  function next(k){
    const i=(current[k]+1)%choices[k].length
    select(k,i)
    notify(choices[k][i])
  }
  function refreshConditions(){
    popup.querySelectorAll('[data-group]').forEach(button=>{
      const {group,value}=button.dataset
      const on=current[group]===+value
      button.setAttribute('aria-pressed',on)
      button.classList.toggle('picked',on)
    })
    $('climateMap').textContent=sections[drive.map]
    $('aurora').checked=current.aurora
    $('aurora').parentElement.hidden=current.time<4
  }
  function climateMenu(){
    const group=(key,name,hint)=>{
      const buttons=choices[key].map((label,i)=>{
        const mark=key==='weather'?icon(symbols[i]):'<i></i>'
        return '<button data-group="'+key+'" data-value="'+i+'">'+mark+label+'</button>'
      })
      return '<section><div class="sub">'+name+'<kbd>'+hint+'</kbd></div><div class="options '+key+'" role="group" aria-label="'+name+'">'+buttons.join('')+'</div></section>'
    }
    popup.innerHTML='<div class="climateTitle"><strong id="climateMap"></strong><button id="restore">Сбросить</button></div>'+
      group('weather','Погода','T')+group('time','Время суток','Y')+group('season','Сезон','U')+
      toggle('aurora','Северное сияние',current.aurora)+
      `<div class="cycleRow"><label for="cycle">Менять погоду, время<br>и сезон каждые</label>
        <input id="cycleSeconds" aria-label="Интервал в секундах" type="number" inputmode="numeric" min="1" step="1" value="${cycleSeconds}" required> с
        <span class="switch"><input id="cycle" type="checkbox" aria-label="Автосмена погоды, времени суток и сезона" ${cycle?'checked':''}></span></div>`
    popup.querySelectorAll('[data-group]').forEach(b=>b.onclick=()=>select(b.dataset.group,+b.dataset.value))
    $('aurora').onchange=e=>select('aurora',e.target.checked)
    $('cycle').onchange=e=>{cycle=e.target.checked;cycleTime=0}
    const seconds=$('cycleSeconds')
    seconds.oninput=()=>{
      const value=seconds.valueAsNumber
      if(!Number.isSafeInteger(value)||value<1)return
      cycleSeconds=value
      cycleTime=0
      save()
    }
    seconds.onblur=()=>{seconds.value=cycleSeconds}
    seconds.onkeydown=e=>{
      if(e.key==='Enter')seconds.blur()
      if(e.key!=='Escape')e.stopPropagation()
    }
    btn('restore',()=>{
      const i=drive.map
      climates[i]={...presets[visitWeather[i]]}
      showConditions(climates[i]);save()
    })
    refreshConditions()
  }
  function changeView(){
    mode=(mode+1)%cameras.length
    actions.camera(mode);notify(cameras[mode])
  }
  function audioToggle(){
    audio.toggle()
    $('soundHint').hidden=audio.enabled
    $('sound').innerHTML=icon(audio.enabled?'sound':'mute')
    $('sound').setAttribute('aria-pressed',audio.enabled)
    if(!paused)notify(audio.enabled?(audio.music?'Звук и музыка включены':'Звук включён'):'Звук выключен')
  }
  function close(){
    dialog=''
    popup.hidden=true
    popup.replaceChildren()
    $('sky').classList.remove('active')
    $('sky').setAttribute('aria-expanded',false)
  }
  function open(id){
    const same=dialog===id
    close()
    if(same)return
    dialog=id
    popup.hidden=false
    const isSky=id==='sky'
    popup.classList.toggle('trips',!isSky)
    popup.classList.toggle('fleet',id==='garage')
    if(isSky)$('sky').classList.add('active')
    const box=$(id).getBoundingClientRect()
    $('sky').setAttribute('aria-expanded',isSky)
    popup.style.left=clamp(isSky?box.right-popup.offsetWidth*.55:box.left,12,innerWidth-popup.offsetWidth-12)+'px'
    popup.scrollTop=0
    if(isSky){climateMenu();return}
    if(id==='garage'){
      popup.innerHTML='<div class="catalogHead">Гараж <small>12 моделей</small></div>'+
        fleet.map((c,i)=>'<button data-car="'+i+'" class="tile '+(vehicle===i?'picked':'')+'"><img alt="" src="data:image/webp;base64,'+VEHICLES[i]+'"><span>'+c.name+'<small>'+c.max+' км/ч · '+c.mass+' кг</small></span>'+(vehicle===i?icon('check'):'')+'</button>').join('')
      popup.querySelectorAll('[data-car]').forEach(b=>b.onclick=()=>{
        if(vehicle!==+b.dataset.car){keys.clear();chooseVehicle(+b.dataset.car);save();notify(fleet[vehicle].name)}
        close()
      })
      return
    }
    const trip=i=>{
      const c=climates[i],label=[choices.weather[c.weather],choices.time[c.time],choices.season[c.season]].join(' · ')
      return '<button data-i="'+i+'" class="tile '+(i===loc?'picked':'')+'"><img alt="" src="data:image/webp;base64,'+POSTCARDS[i][0]+'"><span>'+sections[i]+'<small>'+(i===9?'Кольцо и объездные дороги':i===6?'Бесконечная дорога':label)+'</small></span>'+(i===loc?icon('check'):'')+'</button>'
    }
    popup.innerHTML='<div class="catalogHead">Карты <small>10 карт и бесконечная дорога</small></div>'+
      '<div class="views">'+['Схемы','С дороги','Объекты'].map((name,i)=>'<button data-view="'+i+'" class="'+(i===0?'picked':'')+'">'+name+'</button>').join('')+'</div>'+
      [6,0,1,2,3,4,5,7,8,9,10].map(trip).join('')+
      '<button id="randomRoad">'+icon('arrow')+'Берёзовый тракт<br>Случайный отрезок</button>'+toggle('keep','Взять текущую атмосферу с собой',keepWeather)
    popup.querySelectorAll('[data-view]').forEach(tab=>tab.onclick=()=>{
      popup.querySelectorAll('[data-view]').forEach(t=>t.classList.toggle('picked',t===tab))
      popup.querySelectorAll('[data-i]').forEach(b=>{
        const images=POSTCARDS[b.dataset.i]
        b.querySelector('img').src='data:image/webp;base64,'+(images[tab.dataset.view]||images[0])
      })
    })
    $('keep').onchange=e=>{keepWeather=e.target.checked;save()}
    function visit(i,s=starts[i]){
      if(!keepWeather)showConditions(climates[i],true)
      actions.jump(s,i);close()
    }
    btn('randomRoad',()=>visit(6,7200+Math.floor(Math.random()*96000)))
    popup.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>visit(+b.dataset.i))
  }
  function hide(state){
    clean=state;hud.classList.toggle('clean',state)
    hud.inert=state
    close()
  }
  function toggleFilm(){
    film=!film
    if(film){keys.clear();beforeFilm=drive.auto;drive.setAuto(true)}
    else drive.setAuto(beforeFilm)
    cycleTime=0
    hide(film)
    actions.film(film)
    clearTimeout(filmHint)
    $('filmTip').classList.toggle('show',film)
    if(film)filmHint=setTimeout(()=>$('filmTip').classList.remove('show'),3500)
  }
  function setPause(value,help=false,sound=false){
    close();hide(false)
    paused=value
    keys.clear()
    $('backdrop').hidden=!value
    actions.pause(value)
    if(!value){panel.replaceChildren();return}
    panel.innerHTML=`<div class="heading"><h2>Пауза</h2><button id="dismiss" aria-label="Закрыть">${icon('close')}</button></div>
      <div class="tabs"><button id="settings" class="${help||sound?'':'picked'}">Поездка</button><button id="mixer" class="${sound?'picked':''}">Звук</button><button id="guide" class="${help?'picked':''}">Управление</button></div>
      ${sound?mixer(audio):help?instructions.map(([name,...keys])=>`<div class="line"><span>${name}</span><div>${keys.map(key=>'<kbd>'+key+'</kbd>').join('')}</div></div>`).join(''):
      `<div class="row">Цвет кузова<div class="palette">${paints.map((p,i)=>`<button title="${paintNames[i]}" aria-label="${paintNames[i]}" style="background:#${p}" class="${paint===i?'picked':''}"></button>`).join('')}</div></div>
       <div class="row"><label>Автопилот<input type="range" id="pace" min="35" max="125" value="${drive.cruise}"><output id="paceLabel">${drive.cruise} км/ч</output></label></div>
       <div class="row"><label>Руль<input type="range" id="steering" min="55" max="150" step="5" value="${Math.round(drive.sensitivity*100)}"><output id="steerLabel">${Math.round(drive.sensitivity*100)}%</output></label></div>
       <div class="row"><label>Графика<select id="quality">${['Авто','Низкая','Средняя','Высокая','Ультра','Кино · 30 FPS'].map((t,i)=>`<option value="${i}" ${quality===i?'selected':''}>${t}</option>`).join('')}</select></label></div>
       <div id="graphicsNote"></div>
       ${toggle('cap','Ограничить до 30 кадров/с',cap)}
       `}
       <div class="actions"><button id="photo">${icon('camera')}Снимок</button><button id="resume" class="primary">${icon('play')}Продолжить</button></div>`
    btn('settings',()=>setPause(true,false))
    btn('guide',()=>setPause(true,true))
    btn('mixer',()=>setPause(true,false,true))
    for(const id of ['resume','dismiss'])btn(id,()=>setPause(false))
    btn('photo',actions.photo)
    if(sound){
      $('enabled').onchange=audioToggle
      $('music').onchange=e=>{audio.music=e.target.checked;save()}
      for(const id of Object.keys(levels))$(id).oninput=e=>{
        audio[id]=+e.target.value/100;$(id+'Label').textContent=e.target.value+'%';save()
      }
    }else if(!help){
      document.querySelectorAll('.palette button').forEach((b,i)=>b.onclick=()=>{
        document.querySelector('.palette .picked')?.classList.remove('picked')
        b.classList.add('picked');paint=i;repaint(i);save()
      })
      $('pace').oninput=e=>{drive.cruise=+e.target.value;$('paceLabel').textContent=drive.cruise+' км/ч';save()}
      $('steering').oninput=e=>{drive.sensitivity=e.target.value/100;$('steerLabel').textContent=e.target.value+'%';save()}
      const describe=()=>{
        $('cap').checked=quality===5||cap
        $('cap').disabled=quality===5
        $('graphicsNote').textContent=[
        'Игра подстраивает разрешение и детализацию под частоту кадров.',
        'Меньше объектов вдали, без динамических теней и отражений.',
        'Умеренная дальность прорисовки, тени и сглаживание.',
        'Дальние объекты, отражения, объёмные тени и сглаживание.',
        'Плотная трава, детальные отражения и повышенное разрешение.',
        'Объёмный свет, мягкие тени от машины и детальные отражения. Лимит 30 кадров/с включён автоматически.'
        ][quality]
      }
      describe()
      $('quality').onchange=e=>{quality=+e.target.value;describe();actions.quality(quality,cap);save()}
      $('cap').onchange=e=>{cap=e.target.checked;actions.quality(quality,cap);save()}
    }
    panel.scrollTop=0
    $('resume').focus({preventScroll:true})
  }
  function toggleAuto(){
    drive.setAuto(!drive.auto);keys.clear()
    notify(drive.auto?'Автопилот включён':'Ручное управление')
  }
  function full(){
    const task=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()
    task?.catch(()=>notify('Полноэкранный режим недоступен'))
  }
  function pace(step){
    drive.cruise=clamp(drive.cruise+step,35,125);save()
    notify('Скорость автопилота · '+drive.cruise+' км/ч')
  }
  showConditions(climates[drive.map],true)
  btn('full',full)
  btn('route',()=>open('route'))
  btn('garage',()=>open('garage'))
  btn('sky',()=>open('sky'))
  btn('sound',audioToggle)
  btn('cruise',toggleAuto)
  btn('film',toggleFilm)
  btn('pause',()=>setPause(true))
  btn('help',()=>setPause(true,true))
  btn('camera',changeView)
  $('backdrop').onclick=e=>{if(e.target===$('backdrop'))setPause(false)}
  addEventListener('pointerdown',e=>{if(!e.target.closest('#popup,#sky,#route,#garage'))close()})
  const game=$('game')
  game.onpointerdown=e=>{
    if(film){toggleFilm();return}
    if(drag||paused)return
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false}
    game.setPointerCapture(drag.id)
  }
  game.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(Math.abs(dx)+Math.abs(dy)<3&&!drag.moved)return
    drag.x=e.clientX;drag.y=e.clientY;drag.moved=true
    actions.orbit(-dx*.007,dy*.005)
  }
  game.onlostpointercapture=()=>{
    if(clean&&!drag?.moved)hide(false)
    drag=null
  }
  for(const [i,button] of document.querySelectorAll('#touch button').entries()){
    button.innerHTML=icon(button.dataset.key==='Space'?'brake':'arrow')
    button.firstChild.style.transform='rotate('+[180,0,0,90,-90][i]+'deg)'
    button.onpointerdown=e=>{
      button.setPointerCapture(e.pointerId);keys.add(button.dataset.key);button.classList.add('down')
    }
    button.onlostpointercapture=()=>{keys.delete(button.dataset.key);button.classList.remove('down')}
  }
  let cancelMap=null
  function planner(){
    if(!drive.roam){notify('Берёзовый тракт · бесконечная дорога');return}
    if(paused||film||cancelMap)return
    close();keys.clear();paused=true;actions.pause(true)
    $('hud').inert=true
    cancelMap=openMap(drive,()=>{
      $('hud').inert=clean
      cancelMap=null;paused=false;actions.pause(false)
      keys.clear();hudTime=-1
    })
  }
  $('map').onclick=planner
  $('map').setAttribute('role','button')
  $('map').tabIndex=0
  $('map').title='Карта дорог · N'
  $('map').setAttribute('aria-label','Карта дорог')
  $('map').onkeydown=e=>{if(e.code==='Enter')planner()}
  const hotkeys={KeyN:planner,KeyG:()=>{if(clean)hide(false);open('garage')},KeyP:toggleAuto,KeyM:audioToggle,KeyC:changeView,KeyF:full,KeyK:actions.photo,
    KeyR:()=>{actions.recover();notify('На полосе')},
    KeyT:()=>next('weather'),KeyY:()=>next('time'),KeyU:()=>next('season'),KeyH:()=>hide(!clean),Slash:()=>setPause(true,true),
    Minus:()=>pace(-5),Equal:()=>pace(5),NumpadAdd:()=>pace(5),NumpadSubtract:()=>pace(-5)}
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return
    if(cancelMap){
      if(['Escape','KeyN'].includes(e.code)&&!e.repeat)cancelMap()
      return
    }
    const k=e.code
    if(film&&k!=='KeyK'&&k!=='KeyM'&&k!=='KeyF'&&!['KeyT','KeyY','KeyU'].includes(k)){
      if(k==='Escape'||k==='KeyV'||k==='KeyH'||k==='KeyP'||driving.includes(k)){
        if(e.repeat)return
        toggleFilm()
        if(!driving.includes(k))return
      }else return
    }
    if(k==='KeyV'&&!paused&&!e.repeat){toggleFilm();return}
    if(k==='Escape'){
      if(!e.repeat){if(dialog)close();else if(clean)hide(false);else setPause(!paused)}
      return
    }
    if(paused)return
    if(k==='ShiftLeft'||k==='ShiftRight'){keys.add(k);return}
    if(k==='Space'&&document.activeElement?.tagName==='BUTTON')return
    if(driving.includes(k)){e.preventDefault();keys.add(k);close()}
    else if(hotkeys[k]&&!e.repeat){e.preventDefault();hotkeys[k]()}
  })
  addEventListener('keyup',e=>keys.delete(e.code))
  addEventListener('blur',()=>keys.clear())
  addEventListener('resize',()=>{if(document.activeElement.id!=='cycleSeconds')close()})
  function drawMap(){
    if(drive.roam){
      miniMap(map,drive)
      $('advice').hidden=true
      return
    }
    const track=s=>drive.at(s)
    const p=track(drive.s)
    map.setTransform(2,0,0,2,0,0)
    map.clearRect(0,0,200,132)
    const fade=map.createLinearGradient(0,0,0,132)
    fade.addColorStop(0,'#fff0');fade.addColorStop(.3,'#fffd')
    fade.addColorStop(.75,'#fff');fade.addColorStop(1,'#fff0')
    map.beginPath()
    let limit=Infinity
    const tight=[]
    for(let v=-52;v<=200;v+=4){
      const q=track(drive.s+v)
      const x=(q.x-p.x)*p.dx+(q.z-p.z)*p.dz
      const y=(q.z-p.z)*p.dx-(q.x-p.x)*p.dz
      const sx=100+x*.65,sy=93+y*.65
      map.lineTo(sx,sy)
      if(v<0||drive.auto||drive.speed<7)continue
      const target=drive.cornerSpeed(q.k)
      const braking=Math.max(0,drive.speed**2-target**2)/(12*drive.grip)
      if(drive.speed>target*1.05&&v<braking+drive.speed*1.5){
        limit=Math.min(limit,target)
        tight.push([sx,sy,v])
      }
    }
    map.lineJoin='round';map.lineWidth=3.5;map.strokeStyle=fade;map.stroke()
    $('advice').hidden=!tight.length
    if(tight.length){
      map.beginPath()
      tight.forEach(([x,y,v],i)=>{
        if(!i||v-tight[i-1][2]>4)map.moveTo(x,y)
        else map.lineTo(x,y)
      })
      map.lineCap='round';map.lineWidth=4.5;map.strokeStyle='#ffc273';map.stroke()
      $('advice').textContent='↓ '+Math.round(limit*3.6/5)*5+' км/ч'
    }
    map.fillStyle='#fff';map.beginPath();map.arc(100,93,9,0,Math.PI*2);map.fill()
    map.save();map.translate(100,93);map.rotate(drive.heading)
    map.fillStyle='#263436';map.beginPath();map.moveTo(0,-7);map.lineTo(5,5);map.lineTo(0,3);map.lineTo(-5,5);map.fill()
    map.restore()
    map.globalCompositeOperation='destination-in'
    const mask=map.createRadialGradient(100,74,27,100,74,81)
    mask.addColorStop(0,'#fff');mask.addColorStop(1,'#fff0')
    map.fillStyle=mask;map.fillRect(0,0,200,132)
    map.globalCompositeOperation='source-over'
  }
  let hudTime=-1,blocked=null
  return {
    changeSky(i,instant=false){showConditions(typeof i==='number'?presets[i]:i,instant)},
    get conditions(){return {...current}},
    // Let even a one-second weather cycle finish its fade before the next change.
    get skyRate(){return Math.max(film?.27:1,cycle?3/cycleSeconds:0)},
    exitFilm(){if(film)toggleFilm()},
    get dragging(){return !!drag},get paused(){return paused},notify,
    update(now,dt){
      if(cycle){
        cycleTime+=dt
        if(cycleTime>=cycleSeconds){
          const steps=Math.floor(cycleTime/cycleSeconds),remaining=cycleTime%cycleSeconds
          const next={...current}
          for(const key of ['weather','time','season']){
            next[key]=(current[key]+steps)%choices[key].length
          }
          showConditions(next)
          cycleTime=remaining
        }
      }
      if(now-hudTime<50||clean)return
      hudTime=now
      if(drive.roam?.completed){drive.roam.completed=false;notify('Вы прибыли')}
      if(drive.roam?.blocked&&drive.roam.blocked!==blocked)notify(drive.roam.blocked+' · S назад, R на дорогу')
      blocked=drive.roam?.blocked
      if(loc!==drive.map){
        $('nav').classList.toggle('area',!!drive.roam)
        loc=drive.map
        if(dialog==='sky')refreshConditions()
        document.body.classList.toggle('urban',drive.map===5)
        $('route').innerHTML=sections[loc]+icon('chevron')
      }
      if(cruise!==drive.auto){
        cruise=drive.auto
        $('cruise').innerHTML=icon(cruise?'auto':'wheel')+(cruise?'Автопилот':'Вручную')+'<kbd>P</kbd>'
        $('cruise').classList.toggle('on',cruise)
        $('cruise').setAttribute('aria-pressed',cruise)
      }
      $('speed').textContent=Math.round(Math.abs(drive.speed)*3.6)
      $('gear').textContent=drive.speed<0?'R':drive.speed===0?'N':drive.model.electric?'EV':'D'+drive.gear
      $('gear').classList.toggle('reverse',drive.speed<0)
      $('startHint').hidden=drive.auto||drive.distance>.1||Math.abs(drive.speed)>.1
      $('meter').style.transform='scaleX('+clamp(Math.abs(drive.speed)*3.6/drive.model.max)+')'
      $('meter').classList.toggle('slip',drive.skid>.55)
      $('odometer').textContent=drive.map===9?'Круг '+Math.max(1,(drive.roam?.laps||0)+1)+' · '+(drive.distance/1000).toFixed(2).replace('.',',')+' км':(drive.distance/1000).toFixed(2).replace('.',',')+' км'
      drawMap()
    }
  }
}
