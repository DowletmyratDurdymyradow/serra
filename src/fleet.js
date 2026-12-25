// SI units, except road speed (km/h) and delivered power (kW).
// Traction, braking and lateral force share the same tyre contact budget.
export const fleet=[
  // key, name, paint, mass, power, max, launch, wheelbase, width, length, height, tyre, CdA, grip, snow, steer, front drive share, front weight
  ['sedan','Седан',5,1480,118,208,4.6,2.76,1.84,4.71,1.47,.338,.64,1,.43,1,1,.59],
  ['ev','Электромобиль',1,1950,244,190,7.55,2.89,1.9,4.54,1.56,.36,.55,1.02,.49,.97,.5,.5],
  ['suv','Зимний внедорожник',7,2410,178,172,4.55,2.88,2.04,4.85,2.04,.434,1.23,.89,.79,.81,.5,.53],
  ['sport','Спорткар',0,1370,365,306,9.45,2.64,1.98,4.56,1.22,.35,.68,1.17,.31,1.19,0,.43],
  ['pickup','Пикап',3,2670,226,183,5.17,3.46,2.12,5.83,2.05,.452,1.36,.9,.62,.78,.34,.57],
  ['hatch','Хэтчбек',4,1085,81,174,4.25,2.5,1.73,3.85,1.51,.319,.67,.96,.46,1.16,1,.61],
  ['van','Минивэн',8,1880,121,187,3.94,3.03,1.93,4.96,1.81,.36,.86,.94,.44,.91,1,.58],
  ['truck','Грузовой фургон',1,5550,151,118,2.16,4.21,2.39,7.42,3.31,.477,4.7,.79,.4,.62,0,.42],
  ['bike','Спортбайк',9,276,112,276,10.9,1.44,.81,2.13,1.42,.316,.34,1.11,.26,1.36,0,.49],
  ['police','Перехватчик',9,1920,245,249,6.85,2.96,1.94,5.02,1.53,.355,.78,1.06,.52,1.04,.38,.54],
  ['medic','Скорая помощь',1,3480,142,152,3.06,3.78,2.12,6.12,2.68,.408,2.03,.86,.55,.73,1,.57],
  ['hyper','Гиперкар',10,1540,770,388,13.5,2.78,2.06,4.81,1.12,.36,.73,1.29,.24,1.24,.36,.44]
].map(([key,name,paint,mass,power,max,launch,base,width,length,height,radius,area,grip,snow,steer,bias,weight])=>({
  key,name,paint,mass,power,max,launch,base,width,length,height,radius,area,grip,snow,steer,bias,weight,
  electric:key==='ev',bike:key==='bike',downforce:key==='hyper'?.00011:key==='sport'?.000055:0,
  cg:key==='ev'?.42:height*.355,regen:key==='ev'?2.05:0,
  shiftTime:power>300?.095:mass>3000?.52:key==='bike'?.12:.27
}))