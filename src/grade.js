import * as T from 'three'
import {uniforms} from './sky.js'

// One quarter-resolution highlight pyramid for neon spill, tail lamps
// and specular reflections. Prefer a float colour buffer for Cinema when
// both MSAA and renderable half floats are supported.
export function grade(renderer){
  const gl=renderer.getContext()
  const hdr=renderer.extensions.has('EXT_color_buffer_float')&&
    gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES)?.includes(4)
  const volume=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  const depth=new T.DepthTexture(1,1,T.UnsignedIntType)
  const frame=new T.WebGLRenderTarget(1,1,{samples:2,depthTexture:depth})
  const highlights=new T.WebGLRenderTarget(1,1,{depthBuffer:false,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true})
  const shafts=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  const sunView=new T.Vector3()
  const params={depthTex:{value:depth},viewTex:{value:frame.texture},bloomTex:{value:highlights.texture},
    pix:{value:new T.Vector2()},source:{value:new T.Vector3()},shafts:{value:shafts.texture},
    dawn:uniforms.dawn,dusk:uniforms.dusk,rain:uniforms.rain,snowfall:uniforms.snowfall,snow:uniforms.snow,
    lightDepth:uniforms.shadeMap,eyeToLight:{value:new T.Matrix4()},sunInView:{value:sunView},
    viewScale:{value:new T.Vector2()},fogTex:{value:volume.texture},hazeLevel:{value:0},density:uniforms.density,
    economy:{value:0},time:uniforms.clock,speed:uniforms.velocity,urban:uniforms.urban,night:uniforms.night}
  const plane=new T.Mesh(new T.PlaneGeometry(2,2))
  plane.frustumCulled=false
  const cam=new T.Camera()
  const pass=fragmentShader=>new T.ShaderMaterial({uniforms:params,depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 screen;void main(){screen=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`uniform sampler2D viewTex,bloomTex,shafts;uniform vec2 pix;uniform vec3 source;uniform float time,speed,urban,night,dawn,dusk,rain,snowfall,snow,economy; varying vec2 screen;`+fragmentShader})
  const filter=pass(`
    vec4 bright(vec2 p){
      vec4 raw=texture2D(viewTex,p);vec3 rgb=raw.rgb;
      float l=max(rgb.r,max(rgb.g,rgb.b));
      return vec4(rgb*smoothstep(mix(.76,.43,night*(.73+.27*urban)),.98,l),1.-raw.a);
    }
    void main(){
      vec2 p=pix*vec2(1.,1.);
      vec4 c=bright(screen+p)+bright(screen-p)+bright(screen+vec2(-p.x,p.y))+bright(screen+vec2(p.x,-p.y));
      gl_FragColor=c*.25;
    }`)
  // The sky leaves its transmittance in the alpha channel. Integrate it
  // along sightlines to the projected sun, using actual canopy and skyline
  // silhouettes. Most of the samples lie near the source of the light.
  const scatter=pass(`
    void main(){
      vec2 ray=screen-source.xy;
      float r=length(ray*vec2(pix.y/pix.x,1.));
      if(r>.99){gl_FragColor=vec4(0.);return;}
      float shift=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      float sum=0.;
      for(int i=0;i<28;i++){
        float t=(float(i)+shift)/28.;
        sum+=textureLod(bloomTex,source.xy+ray*(t*t*.88+.012),.12).a;
      }
      float mask=textureLod(bloomTex,source.xy,2.6).a;
      float visibility=mix(.16,1.,smoothstep(.03,.8,mask));
      float beams=smoothstep(.08,.83,sum/28.);
      float a=atan(ray.y,ray.x*pix.y/pix.x);
      float gaps=.61+.22*sin(17.*a+.32*sin(a*9.))+.17*sin(33.*a+.7)+.092*cos(57.*a);
      beams*=mix(1.,gaps,smoothstep(.024,.18,r));
      float haze=mask*exp(-r*4.3);
      float strength=(beams*(.61+.61*visibility)*exp(-r*2.73)+.25*haze)*(1.-smoothstep(.65,.99,r));
      gl_FragColor=vec4(vec3(strength),1.);
    }`)
  // Integrate sunlight between the camera and the first visible surface.
  // Sampling the light's depth map lets nearby trees, bridges and towers
  // cut real gaps in the haze, including with the sun outside the frame.
  const fogPass=pass(`
    uniform sampler2D depthTex,lightDepth;
    uniform mat4 eyeToLight;
    uniform vec2 viewScale;
    uniform vec3 sunInView;
    uniform float density;
    void main(){
      vec3 ray=vec3((screen*2.-1.)*viewScale,-1.);
      float depth=.34/(1.-texture2D(depthTex,screen).r*(1.-.34/1800.));
      float dist=min(83.,length(ray)*depth);
      vec3 eye=normalize(ray);
      float sun=max(0.,dot(eye,sunInView));
      float phase=.12+.26*pow(sun,3.)+.99*pow(sun,17.);
      vec3 p=(eyeToLight*vec4(0.,0.,0.,1.)).xyz*.5+.5;
      vec3 stride=(eyeToLight*vec4(eye*dist/28.,0.)).xyz*.5;
      float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      p+=stride*jitter;
      float amount=0.;
      for(int i=0;i<28;i++){
        float inMap=1.-smoothstep(.41,.497,max(abs(p.x-.5),abs(p.y-.5)));
        amount+=inMap*step(p.z-.0004,texture2D(lightDepth,p.xy).r);
        p+=stride;
      }
      float dust=1.-exp(-dist*(.0023+.42*density));
      gl_FragColor=vec4(amount/28.*dust*phase,0.,0.,1.);
    }
  `)
  const composite=pass(`
    uniform sampler2D fogTex;
    uniform float hazeLevel;
    uniform sampler2D depthTex;
    float eyeDepth(vec2 uv){
      float z=texture2D(depthTex,uv).x;
      return .34/(1.-z*(1.-.34/1800.));
    }
    float nearer(vec2 uv,float center,float radius){
      float h=(center-eyeDepth(uv))/radius;
      return clamp(h*2.7,-1.,1.)*(1.-smoothstep(.55,1.85,abs(h)));
    }
    // Symmetric pairs cancel the gradient of a flat road. Fade out large
    // depth discontinuities so close silhouettes don't darken distant sky.
    float occlusion(vec2 uv){
      float z=eyeDepth(uv);
      if(z>120.)return 1.;
      float radius=clamp(z*.064,.22,1.1);
      vec2 span=vec2(pix.x/pix.y,1.)*radius/max(2.,z);
      float amount=0.;
      int taps=economy< -1.5?10:5;
      for(int i=0;i<10;i++){
        if(i>=taps)break;
        float angle=2.4*float(i);
        vec2 offset=span*vec2(cos(angle),sin(angle))*(float(i)+.54)/float(taps);
        amount+=max(nearer(uv+offset,z,radius)+nearer(uv-offset,z,radius)-.066,0.);
      }
      return 1.-min(.4,.56*amount/float(taps))*(1.-smoothstep(43.,120.,z));
    }
    float luma(vec3 a){return dot(a,vec3(.27,.56,.17));}
    vec3 finish(vec3 c,vec2 p){
      float warm=(dawn+dusk)*(1.-rain)*(1.-snowfall);
      float l=luma(c);
      vec3 mid=4.*c*(1.-clamp(c,0.,1.));
      // Split the tones so warm light keeps its colour against blue snow.
      c+=mid*(vec3(.054,.012,-.038)*warm*smoothstep(.12,.8,l)
        +vec3(-.014,.003,.038)*warm*(1.-smoothstep(.12,.48,l))
        +vec3(-.032,.012,.036)*rain+vec3(.007,.005,.023)*snow);
      c=mix(c,vec3(luma(c)),rain*.13+snowfall*.035);
      c+=night*vec3(.013,.022,.041)*(1.-smoothstep(.05,.41,l))*(.49+snowfall*.54);
      c+=night*snowfall*mid*vec3(.02,.009,.035);
      if(source.z>.001){
        float rays=texture2D(shafts,p).r*source.z;
        c+=rays*mix(vec3(1.,.9,.68),vec3(1.,.61,.27),warm)*(1.-c*.82);
      }
      if(economy< -2.5){
        if(hazeLevel>.001){
          float scatter=texture2D(fogTex,p).r*hazeLevel;
          vec3 tint=mix(vec3(.96,.97,1.),vec3(1.0,.68,.34),warm);
          c+=scatter*tint*(1.-min(c,1.)*.78);
        }
        // Gentle film shoulder retains the colour in brilliant skies and
        // wet highlights. Keep black rubber and chrome distinct at dusk.
        c=max(vec3(0.),c);
        vec3 excess=max(vec3(0.),c-.78);
        c=min(c,vec3(.78))+.22*(1.-exp(-excess/.22));
        vec3 tone=4.*c*(1.-c);
        c+=tone*(.034*vec3(1.,.82,.60)+vec3(-.021,.005,.031)*(1.-smoothstep(.09,.43,l)));
        c=mix(vec3(luma(c)),c,1.+.069*(1.-night));
      }
      return c;
    }
    void main(){
      vec2 p=screen;
      vec3 center=texture2D(viewTex,p).rgb;
      if(economy>.5){
        vec3 bloom=textureLod(bloomTex,p,1.8).rgb;
        gl_FragColor=vec4(finish(center+bloom*(.15+.45*night)*(1.-center),p),1.);
        return;
      }
      vec3 left=texture2D(viewTex,p-vec2(pix.x,0.)).rgb;
      vec3 top=texture2D(viewTex,p+vec2(0.,pix.y)).rgb;
      vec3 right=texture2D(viewTex,p+vec2(pix.x,0.)).rgb;
      vec3 bottom=texture2D(viewTex,p-vec2(0.,pix.y)).rgb;
      vec3 avg=(left+top+right+bottom)*.25;
      vec2 v=p-.5;
      float dist=dot(v,v);
      vec3 c=mix(center,avg,smoothstep(.11,.39,abs(luma(avg)-luma(center)))*.42);
      if(economy<-.5)c*=occlusion(p);
      if(economy< -2.5)c+=clamp((center-avg)*.23,-.026,.026);
      c.r=mix(c.r,right.r,dist*.17);
      c.b=mix(c.b,left.b,dist*.19);
      vec3 glow=textureLod(bloomTex,p,.7).rgb*.35+textureLod(bloomTex,p,1.8).rgb*.31;
      glow+=textureLod(bloomTex,p,3.1).rgb*.36+textureLod(bloomTex,p,4.6).rgb*.37;
      if(urban<.5){
        c+=glow*(.09+night*.45)*(1.-c*.86);
        float lum=luma(c);
        c=mix(vec3(lum),c,.99);
        c+=.13*(center-avg);
        c=economy< -2.5?(c-.42)*1.104+.42:clamp((c-.42)*1.058+.42,.0,1.);
        c*=1.-.28*dist;
        gl_FragColor=vec4(finish(c,p),1.);
        return;
      }
      c+=glow*(.08+.92*night)*(1.-c*.61);
      c=mix(vec3(luma(c)),c,1.1);
      c=(c-.19)*1.06+.19;
      c*=1.-(.47+.003*speed)*dist;
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+floor(time*22.)*.836));
      gl_FragColor=vec4(finish(c,p)+(grain-.5)*.011,1.);
    }`)
  return (scene,camera,quality)=>{
    const {width:w,height:h}=renderer.domElement
    const samples=quality>1?4:quality===1?2:0
    params.economy.value=1-quality
    const cinema=quality===4
    const type=cinema&&hdr?T.HalfFloatType:T.UnsignedByteType
    if(frame.width!==w||frame.height!==h||frame.samples!==samples||frame.texture.type!==type){
      if(frame.samples!==samples||frame.texture.type!==type){
        frame.dispose();frame.samples=samples;frame.texture.type=type
      }
      frame.setSize(w,h)
      highlights.setSize(Math.max(2,w>>2),Math.max(2,h>>2))
      shafts.setSize(Math.max(2,w>>2),Math.max(2,h>>2))
      params.pix.value.set(1/w,1/h)
    }
    renderer.setRenderTarget(frame);renderer.render(scene,camera)
    plane.material=filter
    renderer.setRenderTarget(highlights);renderer.render(plane,cam)
    sunView.copy(uniforms.sun.value).transformDirection(camera.matrixWorldInverse)
    const z=Math.max(.001,-sunView.z)
    const u=.5+.5*sunView.x*camera.projectionMatrix.elements[0]/z
    const v=.5+.5*sunView.y*camera.projectionMatrix.elements[5]/z
    const border=T.MathUtils.smoothstep(Math.min(u,v,1-u,1-v),-.075,.065)
    const gain=(1-uniforms.overcast.value)**2*(1-uniforms.night.value)**2
    const energy=sunView.z<0?gain*border*(.48+.38*(uniforms.dawn.value+uniforms.dusk.value)):0
    params.source.value.set(u,v,energy)
    if(energy>.001){
      plane.material=scatter
      renderer.setRenderTarget(shafts);renderer.render(plane,cam)
    }
    const haze=cinema&&uniforms.useShade.value?gain*(1.05+.53*(uniforms.dawn.value+uniforms.dusk.value)):0
    params.hazeLevel.value=haze
    if(haze>.001){
      volume.setSize(Math.max(2,w>>2),Math.max(2,h>>2))
      params.eyeToLight.value.multiplyMatrices(uniforms.shadeMatrix.value,camera.matrixWorld)
      params.viewScale.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5])
      plane.material=fogPass
      renderer.setRenderTarget(volume);renderer.render(plane,cam)
    }
    plane.material=composite
    renderer.setRenderTarget(null);renderer.render(plane,cam)
  }
}
