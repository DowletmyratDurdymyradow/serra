import * as T from 'three'
import { random, mix, clamp } from './track.js'

import {climate, presets} from './climate.js'
const colors=['zenith','horizon','haze','cloud','light','shade','water','snowColor']
const numbers=Object.keys(climate(presets[0]).values)
export const rgb=hex=>new T.Color('#'+hex).convertLinearToSRGB()
export const uniforms={}
export const uniform=(k,v)=>{uniforms[k]={value:v}}
uniform('sun',new T.Vector3())
uniform('clock',0)
uniform('carPos',new T.Vector3())
uniform('ahead',new T.Vector3())
uniform('shadeMap',null)
uniform('shadeMatrix',new T.Matrix4())
uniform('vehicleDepth',null)
uniform('vehicleVP',new T.Matrix4())
uniform('useShade',1)
uniform('braking',0)
uniform('origin',0)
uniform('urban',0)
uniform('detail',2)
uniform('shadeSize',1024)
uniform('routeId',6)
uniform('roadWidth',4.72)
uniform('footprint',new T.Vector3())
uniform('reverse',0)
uniform('velocity',0)
uniform('moor',0)
uniform('lamps',Array.from({length:3},()=>new T.Vector3()))
for(const k of colors)uniform(k,new T.Color())
for(const k of numbers)uniform(k,0)
let progress=1,from,targets
export function weather(settings,instant=false){
  const {palette,values}=climate(typeof settings==='number'?presets[settings]:settings)
  targets={palette:palette.map(([r,g,b])=>new T.Color(r,g,b)),values}
  from={palette:colors.map(k=>uniforms[k].value.clone()),values:numbers.map(k=>uniforms[k].value)}
  progress=instant?1:0
  updateSky(0)
}
export function updateSky(dt){
  if(progress===1&&dt)return
  progress=clamp(progress+dt*.56)
  const t=progress*progress*(3-2*progress)
  colors.forEach((k,i)=>uniforms[k].value.lerpColors(from.palette[i],targets.palette[i],t))
  numbers.forEach((k,i)=>uniforms[k].value=mix(from.values[i],targets.values[k],t))
  const az=uniforms.azimuth.value
  uniforms.sun.value.set(Math.sin(az),uniforms.alt.value,-Math.cos(az)).normalize()
}
weather(6,true)
export function makeNoise() {
  const n=256,r=random(135)
  const vals=Float32Array.from({length:n*n},r)
  const data=new Uint8Array(n*n*4)
  const v=(x,y)=>vals[(y&255)*n+(x&255)]
  function noise(x,y,s) {
    const X=Math.floor(x/s), Y=Math.floor(y/s)
    let f=x/s-X, g=y/s-Y
    f*=f*(3-2*f);g*=g*(3-2*g)
    const i=(X+1)%(n/s), j=(Y+1)%(n/s)
    return mix(mix(v(X,Y),v(i,Y),f),mix(v(X,j),v(i,j),f),g)
  }
  for(let y=0;y<n;y++) for(let x=0;x<n;x++){
    const i=y*n+x
    let f=0
    for(let s=1;s<=32;s*=2) f+=noise(x,y,s)*s**.65
    data[4*i]=vals[i]*255
    data[4*i+1]=clamp(f/24)*255
    data[4*i+2]=r()*255
    data[4*i+3]=r()>.988?r()*255:0
  }
  const tex=new T.DataTexture(data,n,n)
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true;tex.needsUpdate=true
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  uniform('tex',tex)
}
makeNoise()
export const lamplight=`
uniform vec3 lamps[3];
float lampPool(vec3 p){
  float light=0.;
  for(int i=0;i<3;i++){
    vec3 delta=lamps[i]-p;
    float distance2=dot(delta,delta);
    float cone=smoothstep(-.2,1.6,delta.y);
    light+=cone*(1.-smoothstep(15.,225.,distance2))/(1.+distance2*.039);
  }
  return light;
}
`
export const common=lamplight+`
uniform vec3 zenith,horizon,haze,light,shade,water,cloud,snowColor,sun,carPos,ahead;
uniform float detail;
uniform float moor,autumn,spring,overcast,aurora,dusk,dawn,azimuth,midnight;
uniform float night,clock,wet,snow,density,cover,braking,urban,reverse,velocity;
uniform float rain,snowfall;
uniform sampler2D tex;
uniform mat4 mirrorVP;
uniform sampler2D mirrorTex;
uniform float mirrorKind;
vec4 readMirror(vec3 p,vec2 offset){
  vec4 coord=mirrorVP*vec4(p,1.);
  vec2 uv=coord.xy/coord.w*.5+.5+offset;
  vec4 reflected=texture2D(mirrorTex,uv);
  reflected.a*=1.-smoothstep(.45,.5,max(abs(uv.x-.5),abs(uv.y-.5)));
  return reflected;
}
float sat(float a){return clamp(a,0.,1.);}
float squ(float a){return a*a;}
// Expanding capillary waves perturb reflections only on nearby pavement.
// Each cell has a different impact time and droplet centre.
vec3 rainRipple(vec2 uv,float dist){
  if(rain<.005||dist>23.)return vec3(0.);
  vec2 tiles=uv*2.17;
  vec3 seed=textureLod(tex,(mod(floor(tiles),256.)+.5)/256.,0.).rgb;
  vec2 p=fract(tiles)-.5-(seed.rb-.5)*.31;
  float t=fract(clock*(1.34+.82*seed.b)+seed.r*5.);
  float r=length(p);
  float wave=(r-.29*t)*43.;
  float mask=(1.-smoothstep(.22,.98,t))*(1.-smoothstep(8.,23.,dist))*rain;
  mask*=1.-smoothstep(0.,3.6,abs(wave));
  return vec3(p/(r+.012)*sin(wave),max(0.,cos(wave)))*mask;
}
float shine(vec3 dir){return max(0.,dot(dir,sun));}
vec3 air(vec3 dir) {
  return mix(haze,vec3(1.,.71,.48),pow(shine(dir),14.)*.73*(1.-night)*(1.-wet));
}
vec3 mist(vec3 color,vec3 dir,float d) {
  float a=1.-exp(-d*density*(.55+.52*smoothstep(5.,250.,d)));
  vec3 foothills=shade*vec3(.4,.53,.69)+vec3(.15,.056,.032)*pow(shine(dir),10.)*(1.-night);
  vec3 fog=mix(air(dir),foothills,(.28+.72*smoothstep(90.,470.,d))*(1.-wet*.37)*(1.-snow*.58));
  fog=mix(fog,haze,.84*moor);
  return mix(color,fog,a);
}
`
export function makeSky(peaks){
  peaks.wrapS=T.RepeatWrapping
  peaks.minFilter=T.LinearFilter
  uniform('peaks',peaks)
  const material=new T.ShaderMaterial({
    uniforms,depthWrite:false,depthTest:true,
    vertexShader:`
      varying vec3 ray;
      void main() {
        ray=vec3(position.xy / vec2(projectionMatrix[0][0],projectionMatrix[1][1]),-1.)*mat3(viewMatrix);
        gl_Position=vec4(position.xy,1.,1.);
      }
    `,
    fragmentShader:common+`
    varying vec3 ray;
    uniform sampler2D peaks,cloudsMap;
    float meteor(vec2 sky,vec2 start,float seconds){
      float t=mod(seconds,13.7);
      if(t>1.56)return 0.;
      vec2 heading=vec2(.914,-.406);
      vec2 v=sky-start-heading*(t*.51);
      float across=abs(dot(v,vec2(-heading.y,heading.x)));
      float along=dot(v,heading);
      float head=exp(-length(v)*163.)*1.65;
      float tail=exp(-across*716.)*exp(-abs(along)*12.)*step(along,0.);
      return (head+tail)*smoothstep(0.,.23,t)*(1.-smoothstep(.86,1.56,t));
    }
    float opening=0.;
    vec3 skyLight(vec3 dir,float phi,float altitude) {
      float g=shine(dir);
      float dist=length(dir-sun);
      float clear=1.-.96*overcast;
      float y=max(0.,dir.y);
      vec3 high=zenith+vec3(.08,.07,.093)*max(0.,.85-y)*(1.-night);
      vec3 blue=mix(horizon,high,smoothstep(.065,.405,y));
      blue=mix(blue,zenith,smoothstep(.36,.87,y)*.49);
      vec3 glow=mix(vec3(1.,.48,.135),vec3(.25,.44,.49),night);
      blue+=glow*pow(g,8.)*.21*clear;
      if(night>.005){
        vec2 ss=dir.xz/(.8+y);
        float stars=texture2D(tex,ss*2.8).a;
        stars+=texture2D(tex,ss*1.4+.35).a*.38;
        float l=texture2D(tex,ss*.57).g;
        blue+=stars*night*(1.-overcast)*smoothstep(.06,.36,y)*(.53+.47*midnight);
        float phase=phi*2.8+.38*sin(phi*4.8+clock*.13)+clock*.043;
        float band=.39+.078*sin(phase)+.038*sin(phase*3.6)+.025*sin(phase*6.);
        float dy=y-band;
        float streaks=.35+.8*texture2D(tex,vec2(phase*.74,dy*.054+clock*.01)).g;
        float glowA=exp(-abs(dy)*mix(55.,6.,step(0.,dy)))*streaks;
        glowA+=.48*exp(-abs(dy+.155-.1*sin(phase*1.56))*11.)*streaks;
        blue+=aurora*(mix(vec3(.01,.92,.59),vec3(.4,.11,.79),smoothstep(0.,.32,dy))*glowA*.86
            +smoothstep(.06,.49,y)*(stars*.94+l*l*vec3(.13,.08,.2)));
        vec2 sky=vec2(phi,y);
        float shower=meteor(sky,vec2(-.48,.43),clock-4.1);
        shower+=.62*meteor(sky,vec2(-.27,.47),clock-4.69);
        shower+=meteor(sky,vec2(.62,.44),clock-9.8);
        blue+=vec3(.64,.88,1.)*shower*night;
      }
      vec2 uv=dir.xz/(.06+y)*vec2(.29,.58);
      uv.x+=clock*.0028;
      float clouds=texture2D(tex,uv).g*.71+texture2D(tex,uv*2.76+.5).g*.22+texture2D(tex,uv*6.).g*.07;
      float thick=smoothstep(.66,.82,clouds+cover*.31);
      vec3 edge=mix(cloud*.55+high*.23,cloud*1.24,1.-thick);
      blue=mix(blue,edge,smoothstep(.56,.72,clouds+cover*.31)*smoothstep(.025,.28,y)*(.89-night*.74));
      vec2 cloudUV=vec2(.56+phi*.31831+clock*.00049,clamp(.057+altitude*1.56,.015,.993));
      vec3 skyPhoto=texture2D(cloudsMap,cloudUV).rgb;
      float gray=dot(skyPhoto,vec3(.22,.65,.13));
      vec3 over=vec3(.944,.967,1.)*(gray*.69+.294);
      vec3 clearSky=mix(skyPhoto,skyPhoto*vec3(1.05,1.085,1.21),.94-dusk*.91);
      vec3 photo=mix(clearSky,over,overcast);
      vec3 gradient=mix(horizon,zenith,smoothstep(.0,.58,y));
      photo=mix(photo,gradient*(.63+.54*gray),.27+.44*max(dawn,dusk));
      photo=mix(photo,over*vec3(.5,.57,.67),wet);
      
      photo=mix(photo,mix(horizon,zenith,smoothstep(-.1,.48,y))*(.49+.57*gray),night);
      photo=mix(photo,zenith,smoothstep(.59,.99,y));
      photo=mix(photo,haze,(1.-smoothstep(-.018,.086,altitude))*.64);
      blue=mix(blue,photo,(1.-aurora)*(.65+.35*moor)*(1.-night*.79));
      
      float disk=1.-smoothstep(.022,.024,dist);
      blue+=mix(vec3(1.,.54,.196),glow,night)*(.32*exp(-dist*6.)+.54*exp(-dist*21.))*clear;
      blue+=vec3(.41,.29,.17)*exp(-abs(dist-.023)*99.)*clear;
      if(dist<.62){
        float theta=atan(dir.y-sun.y,phi-azimuth);
        float rays=texture2D(tex,vec2(theta*.63662,.43+clock*.001)).g;
        rays=smoothstep(.41,.76,rays)*.31+.32*pow(abs(sin(theta*4.+.22)),87.);
        blue+=vec3(1.,.79,.44)*rays*clear*.74*exp(-dist*7.)*(1.-night);
      }
      blue=mix(blue,mix(vec3(1.36,1.18,.86),vec3(.93,.99,1.),night),disk*clear);
      vec2 uvp=vec2(.50+phi*.15915494,clamp(altitude*2.78,0.,1.));
      vec4 m=texture2D(peaks,uvp);
      opening=(1.-m.a*(1.-moor))*(1.-.39*thick)*smoothstep(.005,.052,altitude);
      vec3 base=mix(air(dir),shade*vec3(.27,.49,.64),pow(m.r,.86));
      float white=sat(m.b+snow*smoothstep(.03,.22,altitude)*.85);
      vec3 tint=mix(light, snowColor*1.1,white);
      vec3 crag=mix(base,tint,m.g*m.g*(.65-.58*m.r)*(1.-.55*wet)+white*.64);
      crag+=pow(g,17.)*vec3(.21,.075,.035)*clear*(1.-night);
      crag=mix(crag,air(dir),.58*wet+.17*snow);
      blue=mix(blue,crag,m.a*(1.-moor));
      blue=mix(blue,haze,smoothstep(.009,.019,density)*.86);
      return blue;
    }
    void main() {
      vec3 dir=normalize(ray);
      float phi=atan(dir.x,-dir.z);
      if(dir.y<-.00001) {
        float d=-cameraPosition.y/dir.y;
        vec3 p=dir*d+cameraPosition;
        vec2 uv=vec2(dot(p.xz,vec2(.397,.918)),dot(p.xz,vec2(.918,-.397)))*.011;
        vec2 wave=texture2D(tex,uv*vec2(.32,2.5)+vec2(0.,clock*.046)).gr-.5;
        wave+=texture2D(tex,uv*vec2(.71,4.5)-clock*.017).gr-.5;
        wave+=texture2D(tex,uv*vec2(.1,.21)+clock*.004).gr-.5;
        float ry=abs(dir.y)+wave.x*.065+wave.y*.055;
        vec3 refl=normalize(vec3(dir.x,ry,dir.z));
        vec3 mirror=skyLight(refl,phi+wave.x*.083,ry-.075);
        float sunpath=exp(-abs(phi-azimuth)*13.)*exp(-abs(ry-sun.y)*3.2)*(1.-overcast);
        float glint=smoothstep(.11,.38,wave.x+wave.y*.89);
        vec3 c=mix(water*.8,mirror,.3+.55*exp(-ry*4.));
        float reflected=0.;
        if(mirrorKind>.5&&mirrorKind<1.5&&d<960.){
          vec4 scenery=readMirror(p,wave*vec2(.012,.036));
          reflected=scenery.a;
          c=mix(c,mix(water*.56,scenery.rgb,.84),reflected*.97);
        }
        c+=(.19+glint*2.46)*sunpath*light*(1.-wet)*(1.-reflected*.96);
        c+=wave.y*light*.13;
        if(detail>1.5){
          float ripple=texture2D(tex,uv*vec2(5.,36.)+clock*.053).g;
          float crest=smoothstep(.52,.82,ripple+.48*wave.x+.29*wave.y);
          c+=light*crest*(.081+sunpath*.5)*(1.-wet)*max(0.,1.-d/360.);
          c+=vec3(.005,.115,.095)*smoothstep(.12,.74,ry)*(1.-night)*(1.-wet);
        }
        c=mix(c,air(dir),.31*smoothstep(65.,1000.,d));
        if(d>1300.)c=mix(c,skyLight(vec3(dir.x,0.,dir.z),phi,0.),smoothstep(1300.,5300.,d));
        gl_FragColor=vec4(c,1.);
      }else{
        vec3 color=skyLight(dir,phi,dir.y);
        gl_FragColor=vec4(color,1.-opening);
      }
    }`
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
  quad.frustumCulled=false;quad.renderOrder=1000
  return quad
}
