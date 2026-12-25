export const choices={
  weather:['Ясно','Облачно','Туман','Дождь','Ливень','Снегопад'],
  time:['Восход','Утро','Полдень','Закат','Ночь','Полночь'],
  season:['Весна','Лето','Осень','Зима']
}
export const visitWeather=[1,7,0,1,10,5,10,3,0,1,0]
// Keep the numbered scenes available to the comparison and film tools.
export const presets=[
  [0,3,1],[0,2,1],[3,2,1],[5,1,3],[0,4,1,true],
  [3,4,1],[1,2,1],[0,1,2],[0,5,1],[5,4,3],[0,0,1]
].map(([weather,time,season,aurora=false])=>({weather,time,season,aurora}))

export function savedClimates(data){
  return visitWeather.map((id,i)=>{
    const c={...presets[id]},saved=data?.[i]
    if(saved)for(const k of Object.keys(c)){
      const v=saved[k]
      if(k==='aurora'?typeof v==='boolean':Number.isInteger(v)&&choices[k][v])c[k]=v
    }
    return c
  })
}

// Sky, horizon, haze, cloud, direct and diffuse light, water, ground snow.
const skies=[
  ['637eb4','ffc4a0','d2b4ba','ffd8ca','ffcd98','969cb9','4c728b','fee6dd'],
  ['528fca','ffe5bc','c7dce1','fff3dd','ffdfb8','94afc7','418196','fff5e7'],
  ['1a72b9','ffeeda','c1e1e8','fffffa','fff6d9','8a9ec0','187d92','ffffff'],
  ['29558f','ff8365','ad94a4','ffbb91','ffb66b','7c89b0','16576b','ffcfaf'],
  ['0c1936','416080','314865','2d4764','7893b5','3d516d','143552','93b6d8'],
  ['040819','25334a','192437','1a2941','48577b','242e45','0a131e','829ac1']
]
const overcast=[
  ['8799ac','f0f1ec','bbc5ca','e8e9ea','e5ddc8','c4cbd2','607785','fafbff'],
  ['a2afba','dae0e1','c1cdd3','d3dce2','dfdfdd','b0bdc9','778c9a','e8f4ff'],
  ['293e57','d5dfdf','9eb6c1','93a9b6','b3cada','637b92','294b60','d6e0e8'],
  ['182737','939eae','778b99','6a8190','94a8c2','536b80','233751','a4bfd4'],
  ['526b92','ffdecc','dfdcdf','f8eeef','fff0d9','99a7c8','547a91','fffaff']
]
const snowSky=['18284b','827e99','606e8f','566687','9db2d0','617599','29415d','cedeef']
export function climate({time,season,weather,aurora}){
  const night=[0,0,0,0,.91,1][time],dusk=+(time===3),dawn=+(time===0)
  const rain=[0,0,0,.6,1,0][weather],snowfall=+(weather===5)
  const snow=+(season===3),spring=+(season===0),autumn=+(season===2)
  const dim=[0,1,.96,.91,.98,.88][weather]
  const cover=[.23,.81,.99,.86,.98,.76][weather]
  const density=[.0021,.0036,.020,.0068,.011,.009][weather]+.0014*night+.0005*(dawn+dusk)
  // Snow on the ground belongs to the season. Falling snow is a weather
  // effect, and melts on warm roads. Rain on winter roads still produces slush.
  const wet=[0,0,.11,.81,1,.43*(1-snow)][weather]
  const alt=[.112,.28,.73,.149,.285,.46][time]*(1-.32*snow)
  const azimuth=[-.148,.341,1.28,.98,.43,-.27][time]
  const strength=dim*(1-night)*(1-.49*(dawn+dusk)-.19*+(time===1))
  // Snow scatters light back into low cloud, particularly after dark.
  const glow=snowfall*night*(time===5?.36:.61)
  const palette=skies[time].map((hex,i)=>{
    const gray=overcast[weather-1]?.[i]||hex
    const warmth=autumn?[1.04,.978,.913]:spring?[.989,1.028,1.015]:snow?[.967,.992,1.04]:[1,1,1]
    return [0,1,2].map(j=>{
      const channel=h=>parseInt(h.slice(j*2,j*2+2),16)/255
      const color=(channel(hex)*(1-strength)+channel(gray)*strength)*(1-glow)+channel(snowSky[i])*glow
      return Math.min(1,color*warmth[j]*(1-.16*night*rain))
    })
  })
  return {palette,values:{dusk,dawn,night,alt,azimuth,cover,density,wet,rain,snowfall,snow,spring,autumn,
    overcast:dim,aurora:aurora?night*(1-.85*dim):0,midnight:+(time===5)}}
}
