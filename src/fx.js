import * as T from 'three'
import { random,point } from './track.js'
import { uniform, uniforms, lamplight } from './sky.js'

// The tyres leave droplets in world space. Keeping a fixed circular buffer
// bounds the work even during a long slide.
export function tyreSpray(){
  const size=256,rand=random(321)
  const positions=new T.BufferAttribute(new Float32Array(size*3),3).setUsage(T.DynamicDrawUsage)
  const launch=new T.BufferAttribute(new Float32Array(size*4),4).setUsage(T.DynamicDrawUsage)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',positions);geo.setAttribute('launch',launch)
  const points=new T.Points(geo,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float frameHeight,clock,wet,snow,night,velocity;
      attribute vec4 launch;
      varying vec4 tint;
      void main(){
        float time=max(0.,clock-launch.w);
        vec3 p=position+launch.xyz*time;
        float haze=step(1.55,launch.y);
        p.y-=(4.9-haze*2.1)*time*time;
        vec4 eye=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        float amp=step(.01,launch.y)*(1.-smoothstep(.09,.36,time));
        float opacity=amp*(.14+wet*.19+snow*.16)*smoothstep(.7,2.3,-eye.z);
        opacity*=mix(1.,.11+.14*snow,haze);
        tint=vec4(mix(vec3(.7,.79,.86),vec3(.77,.51,.57),night),opacity);
        float width=mix(.039+time*.27,.24+time*(1.93+velocity*.046),haze);
        gl_PointSize=clamp(amp*frameHeight*width/max(1.,-eye.z),1.,176.);
      }`,
    fragmentShader:`
      varying vec4 tint;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(tint.rgb,tint.a*(1.-smoothstep(0.,.48,d)));
      }`
  }))
  points.frustumCulled=false
  let remaining=0,idx=0,life=0
  return {points,reset(){life=remaining=0;launch.array.fill(0);launch.needsUpdate=true},
    update(drive,dt){
      const speed=Math.abs(drive.speed)
      const strength=Math.max(uniforms.wet.value,uniforms.snow.value,drive.handbrake,drive.skid*.42)
      const dir=uniforms.ahead.value,pos=uniforms.carPos.value
      remaining+=Math.min(500,Math.max(0,speed-6)*18)*strength*dt
      life-=dt
      while(remaining>=1){
        remaining--;life=.37
        const index=idx++%size,sign=index%2?1:-1
        const offset=sign*(drive.model.bike?.06:drive.model.width*.41+rand()*.1)
        const back=Math.sign(drive.speed)*(drive.model.base/2+rand()*.38+rand()*speed*dt)
        const spray=sign*(.45+rand()*1.88)
        positions.setXYZ(index,pos.x+dir.z*offset-dir.x*back,pos.y+.12-dir.y*back,pos.z-dir.x*offset-dir.z*back)
        launch.setXYZW(index,dir.z*spray,rand()*2.5+.35,-dir.x*spray,uniforms.clock.value)
      }
      points.visible=life>0
      if(points.visible&&dt){positions.needsUpdate=true;launch.needsUpdate=true}
    }}
}

// Imprints follow the actual axle in road coordinates, including reverse
// and handbrake slides. Recycle a bounded strip instead of painting a map.
export function tyreTracks(){
  const count=112,geo=new T.BufferGeometry()
  const pos=new T.BufferAttribute(new Float32Array(count*8*3),3).setUsage(T.DynamicDrawUsage)
  const data=new T.BufferAttribute(new Float32Array(count*8*3),3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',pos);geo.setAttribute('stamp',data)
  const indices=[]
  for(let j=0;j<count*8;j+=4)indices.push(j,j+1,j+2,j+2,j+1,j+3)
  geo.setIndex(indices)
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,polygonOffset:true,
    polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    vertexShader:`
      attribute vec3 stamp;
      varying vec3 trail;
      void main(){
        trail=stamp;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 trail;
      uniform float snow,wet,night,clock;
      uniform sampler2D tex;
      void main(){
        float age=clock-trail.z;
        float life=1.-smoothstep(.16,mix(1.56,7.8,snow),age);
        float grit=texture2D(tex,trail.xy*vec2(.059,.22)).g;
        float edge=1.-smoothstep(.55,1.,abs(trail.x)+.53*(grit-.51));
        float tread=.59+.31*abs(cos(7.6*trail.x))+.18*grit;
        float opacity=edge*tread*life*max(.28*wet,.52*snow);
        gl_FragColor=vec4(vec3(.064,.091,.125)*(1.-.55*night),opacity);
      }`
  }))
  mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=-1
  let last=null,index=0,path=0
  function reset(){
    mesh.visible=false;last=null;index=path=0;geo.setDrawRange(0,0)
  }
  function update(drive,track){
    if(Math.max(uniforms.wet.value,uniforms.snow.value)<.02){if(last)reset();return}
    const time=uniforms.clock.value
    const {s}=drive,heading=drive.roam?0:drive.heading,offset=drive.roam?0:drive.offset
    const dir=Math.cos(heading),side=Math.sin(heading)
    const axle=(drive.speed<0?1:-1)*drive.model.base/2
    const mid=track(s),metric=(mid.metric||1)*(1-mid.k*offset)
    const a=s+axle*dir/metric,b=offset+axle*side
    const distance=last?drive.roam?Math.hypot(mid.x-last.x,mid.z-last.z):Math.hypot((a-last.a)*metric,b-last.b):0
    if(last&&distance<.43){
      if(time-last.time>8)mesh.visible=false
      return
    }
    const row=[]
    const width=drive.model.width*.41
    for(const x of drive.model.bike?[-.105,0,0,.105]:[-width-.13,-width+.13,width-.13,width+.13]){
      const p=track(a-x*side/metric)
      row.push(point(p,b+x*dir,.012))
    }
    if(last&&distance<6&&last.axle===axle){
      const base=index%count*8
      for(let i=0;i<4;i++){
        const k=base+2*i,edge=i%2?1:-1
        pos.setXYZ(k,...last.row[i]);pos.setXYZ(k+1,...row[i])
        data.setXYZ(k,edge,path,last.time);data.setXYZ(k+1,edge,path+distance,time)
      }
      index++
      path+=distance
      geo.setDrawRange(0,Math.min(index,count)*12)
      pos.needsUpdate=data.needsUpdate=true;mesh.visible=true
    }
    last={a,b,axle,row,time,x:mid.x,z:mid.z}
  }
  return {mesh,reset,update}
}

export function driftingLeaves(){
  const r=random(311),geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from({length:520*3},r),3))
  uniform('valley',0)
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:`
      uniform float clock,frameHeight,night,valley,snow,wet,spring,autumn;
      varying vec4 tint;
      varying vec2 angle;
      varying float width;
      void main(){
        float seed=position.y*120.;
        float t=clock*(1.4+position.x)+seed;
        vec3 size=vec3(40.,16.,40.);
        vec3 drift=vec3(-clock*1.68+sin(t)*.6,-clock*1.25+.19*sin(t*1.83),cos(t*.69));
        drift=mix(drift,vec3(sin(t*.25),cos(t*.88)*.53,sin(t*.37)),night);
        vec3 p=mod(size*position+drift-cameraPosition+size*.5,size)-size*.5;
        vec4 eye=viewMatrix*vec4(cameraPosition+p,1.);
        float fade=(1.-smoothstep(13.,20.,length(p)))*smoothstep(1.,5.,-eye.z);
        fade*=(1.-smoothstep(5.,8.,abs(p.y)))*valley*(1.-snow)*(1.-wet);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(frameHeight*(.08+.11*position.x+.16*night)/max(1.,-eye.z),2.,65.);
        angle=vec2(sin(t),cos(t));
        width=.17+.48*abs(sin(t*1.42));
        vec3 amber=mix(vec3(.86,.22,.031),vec3(1.,.82,.24),position.z);
        amber=mix(mix(vec3(.58,.73,.22),amber,autumn),vec3(1.,.84,.87),spring);
        tint=vec4(amber*(.65+width*.67),fade);
        tint=mix(tint,vec4(1.,.87,.38,fade*(.48+.45*sin(seed+clock*2.))),night);
      }`,
    fragmentShader:`
      uniform float night;
      varying vec4 tint;
      varying vec2 angle;
      varying float width;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float a=dot(p,angle);
        float b=dot(p,vec2(-angle.y,angle.x))/width;
        float leaf=1.-smoothstep(.8,1.,abs(a)+b*b);
        float glow=exp(-length(p)*4.8)*.73+1.-smoothstep(.05,.26,length(p));
        gl_FragColor=vec4(tint.rgb,tint.a*mix(leaf,glow,night));
      }`})
  const particles=new T.Points(geo,mat)
  particles.frustumCulled=false
  return particles
}
// Two overlapping volumes per weather type. All seeds are fixed in world
// space. The camera moves through the field, even when looking backwards.
// Each quad is aligned to the projected path during a short shutter interval.
export function precipitation(){
  const root=new T.Group(),r=random(4571)
  const count=26400
  const seeds=new T.InstancedBufferAttribute(Float32Array.from({length:count*4},r),4)
  const layers=[false,true].map(flakes=>{
    const geo=new T.InstancedBufferGeometry()
    geo.setIndex([0,1,2,2,3,0])
    geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
    geo.setAttribute('seed',seeds)
    const mat=new T.ShaderMaterial({
      defines:flakes?{FLAKES:1}:{},transparent:true,depthWrite:false,uniforms,
      vertexShader:lamplight+`
        attribute vec4 seed;
        uniform float clock,night,rain,snowfall,urban,velocity,reverse,frameHeight,braking;
        uniform vec3 carPos,ahead;
        varying vec4 tint;
        varying vec2 local;
        void main(){
          float phase=seed.w*78.2;
          float farField=step(.385,seed.w);
          vec3 size=mix(vec3(25.,14.,25.),vec3(68.,33.,68.),farField);
          float t=clock*(.73+.62*seed.x)+phase;
          float gust=sin(clock*.74+seed.z*2.8);
          #ifdef FLAKES
            float amount=snowfall;
            vec3 velocityAir=vec3(-1.27-seed.y,-1.22-seed.x*1.68,.41*seed.y);
            vec3 drift=velocityAir*clock+vec3(sin(t)*.57+gust*1.3,.31*cos(t*1.4),cos(t*.86)*.78);
          #else
            float amount=rain;
            vec3 velocityAir=vec3(-2.3-seed.y*1.6,-14.-seed.x*9.,1.06);
            vec3 drift=velocityAir*clock+vec3(gust*1.7,0.,sin(t*.32)*.31);
          #endif
          vec3 p=mod(seed.xyz*size+drift-cameraPosition+size*.5,size)-size*.5;
          vec4 eye=viewMatrix*vec4(cameraPosition+p,1.);
          float z=max(.1,-eye.z);
          float radius=length(p/size);
          float opacity=amount*(1.-smoothstep(.375,.50,radius))*smoothstep(.53,2.45,z);
          opacity*=mix(1.,smoothstep(5.,12.,z),farField);
          if(opacity<.002||abs(eye.x)*projectionMatrix[0][0]>z+.42||abs(eye.y)*projectionMatrix[1][1]>z+.72){
            gl_Position=vec4(2.,2.,2.,1.);
            return;
          }
          vec3 delta=cameraPosition+p-carPos;
          float along=dot(delta,ahead);
          float side=dot(delta.xz,vec2(-ahead.z,ahead.x));
          float height=delta.y-along*ahead.y;
          float cone=smoothstep(1.8,4.,along)*(1.-smoothstep(12.,32.,along));
          cone*=1.-smoothstep(.24,1.,length(vec2(abs(side)-.69,(height-.62)*2.3))/(1.+max(0.,along)*.28));
          float red=exp(-abs(along+2.25)*.68-abs(abs(side)-.65)*1.3-abs(height-.7)*1.85);
          float lamp=exp(-abs(mod(carPos.z+delta.z+30.,36.)-18.)*.26);
          vec3 neon=mix(vec3(.12,.69,1.),vec3(1.,.17,.39),smoothstep(-3.,3.,side));
          vec3 light=mix(vec3(.87,.94,1.),vec3(.415,.536,.734),night);
          light+=vec3(1.,.81,.49)*cone*(.26+.63*night)+neon*urban*night*(.26+lamp*.63);
          light+=vec3(1.,.136,.051)*red*(.83+braking);
          light+=vec3(1.52,.847,.325)*night*lampPool(cameraPosition+p);
          light+=vec3(.16,.14,.12)*(1.-urban);
          vec3 relative=mat3(viewMatrix)*(velocityAir-ahead*velocity*(1.-2.*reverse));
          vec2 stroke=relative.xy+eye.xy*relative.z/z;
          float speed=length(stroke);
          vec2 axis=stroke/max(.001,speed);
          float pixel=2.*z/(projectionMatrix[1][1]*frameHeight);
          float blur=1.-smoothstep(.8,4.8,z);
          #ifdef FLAKES
            float w=max(pixel*1.35,.015+.029*seed.z*seed.z+.013*farField)+blur*.012;
            float h=w+min(.065,speed*.0024);
            opacity*=(.44+.49*seed.y+.29*cone)*(.83+.17*sin(t*2.8))*(1.-.57*blur);
            opacity*=mix(1.,.76,farField);
          #else
            float w=max(pixel*1.12,.0042+.002*seed.y)+blur*.004;
            float h=max(w,min(.24,speed*(.004+.0034*seed.z)));
            opacity*=(.19+.29*seed.y+.21*cone)*(1.-.31*blur)*(1.-.54*farField);
          #endif
          local=position.xy;
          eye.xy+=vec2(axis.y,-axis.x)*local.x*w+axis*local.y*h;
          gl_Position=projectionMatrix*eye;
          tint=vec4(light,opacity);
        }`,
      fragmentShader:`
        varying vec4 tint;
        varying vec2 local;
        void main(){
          #ifdef FLAKES
            float d=dot(local,local);
            float a=1.-smoothstep(.02,.88,d);
          #else
            float a=(1.-smoothstep(.01,.96,abs(local.x)))*(1.-local.y*local.y);
          #endif
          gl_FragColor=vec4(tint.rgb,tint.a*a);
        }`
    })
    const mesh=new T.Mesh(geo,mat)
    mesh.frustumCulled=false
    mesh.renderOrder=1020
    root.add(mesh)
    return mesh
  })
  root.setQuality=quality=>{
    layers.forEach((layer,i)=>{
      const amount=i?uniforms.snowfall.value:uniforms.rain.value
      layer.visible=amount>.005
      layer.geometry.instanceCount=Math.floor(count*(quality?1:.53)*(i?1:.42+.58*amount))
    })
  }
  return root
}
export function flock(){
  const geo=new T.BufferGeometry()
  const data=new T.BufferAttribute(new Float32Array(6*3*11),3)
  geo.setAttribute('position',data)
  const birds=new T.Mesh(geo,new T.MeshBasicMaterial({color:0x242c3c,side:T.DoubleSide,transparent:true,opacity:.88}))
  birds.frustumCulled=false
  return {birds,update(p,t){
    const phase=t*.093
    birds.position.set(p.x+79*Math.cos(phase+.38),48+Math.sin(phase)*6,p.z-64-24*Math.sin(phase))
    for(let i=0;i<11;i++){
      const x=i*3.37+6*Math.sin(i*7.6+t*.47),z=i*2.25+2*Math.sin(i*5.2+t*.27)
      const y=Math.sin(i*2.61+t*.47)*3+Math.sin(i*.7+t*.15)*2
      const a=.34+Math.sin(t*4+i*5)*.38*Math.max(0,Math.sin(t*.76+i))
      for(let j=0;j<2;j++){
        const k=i*6+j*3
        data.setXYZ(k,x,y,z)
        data.setXYZ(k+1,x,y,z+.36)
        data.setXYZ(k+2,x+(j?1:-1)*1.11,y+a,z+.22)
      }
    }
    data.needsUpdate=true
  }}
}
