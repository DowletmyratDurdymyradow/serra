import * as T from 'three'
import { common, uniforms } from './sky.js'

export const shadows=`
  uniform float shadeSize;
  uniform sampler2D shadeMap;
  uniform mat4 shadeMatrix;
  uniform float useShade;
  uniform mat4 vehicleVP;
  uniform sampler2D vehicleDepth;
  // PCF with a centre sample and a fixed ring keeps the penumbra stable
  // while the chase camera and vehicle travel in different directions.
  float softDepth(sampler2D map,vec3 p,float r){
    float v=2.*step(p.z,texture2D(map,p.xy).r);
    vec2 d=vec2(r,0.);
    for(int i=0;i<8;i++){
      v+=step(p.z,texture2D(map,p.xy+d).r);
      d=mat2(.707107,.707107,-.707107,.707107)*d;
    }
    return v*.1;
  }
  float silhouette(vec3 world){
    vec3 v=(vehicleVP*vec4(world,1.)).xyz*.5+.5;
    if(max(abs(v.x-.5),abs(v.y-.5))>.493||v.z<0.||v.z>1.)return 1.;
    v.z-=.00042;
    float distance=length(world-carPos);
    return softDepth(vehicleDepth,v,.0016+.00034*min(distance,10.));
  }
  float shadow(vec3 p,vec3 norm) {
    if(useShade<.5)return 1.;
    vec3 sc=(shadeMatrix*vec4(p+norm*.13,1.)).xyz*.5+.5;
    float border=max(abs(sc.x-.5),abs(sc.y-.5));
    if(border>.498)return 1.;
    vec2 uv=sc.xy*shadeSize-.5;
    vec2 f=fract(uv);
    vec2 a=(floor(uv)+.5)/shadeSize;
    vec2 d=vec2(1./shadeSize,0.);
    float z=sc.z-.0005;
    float low=mix(step(z,texture2D(shadeMap,a).r),step(z,texture2D(shadeMap,a+d).r),f.x);
    float high=mix(step(z,texture2D(shadeMap,a+d.yx).r),step(z,texture2D(shadeMap,a+d.xx).r),f.x);
    float world=mix(low,high,f.y);
    if(detail>3.5){
      float blur=softDepth(shadeMap,vec3(sc.xy,z-.00022),2.35/shadeSize);
      world=mix(world,blur,.73);
    }
    return mix(world,1.,smoothstep(.41,.498,border));
  }
`
export function lightMaterial(){
  return new T.ShaderMaterial({uniforms,vertexColors:true,transparent:true,
    blending:T.AdditiveBlending,premultipliedAlpha:true,depthWrite:false,
    vertexShader:`
    attribute vec3 spec;
    varying vec3 glow;
    uniform float clock,night,wet,frameHeight,snowfall;
    void main(){
      vec4 view=modelViewMatrix*vec4(position,1.);
      float beacon=step(1.8,spec.y);
      float pulse=beacon*pow(.5+.5*cos(clock*1.54),8.);
      float weight=beacon>.5?.54+pulse:.88;
      glow=color*(.09+night*.96+wet*.29+pulse*.36)*weight;
      glow*=1.-smoothstep(84.,mix(425.,159.,max(snowfall,wet)),-view.z);
      float street=step(6.,spec.x)*step(.5,spec.y)*(1.-beacon);
      glow=mix(glow,color*vec3(1.,.93,1.03)*(.015+night*1.54+.18*wet)
        *(1.-smoothstep(46.,mix(300.,135.,max(wet,snowfall)),-view.z)),street);
      view.z+=min(spec.x*.12,max(0.,-view.z-.8));
      gl_Position=projectionMatrix*view;
      gl_PointSize=clamp(frameHeight*spec.x*(1.+pulse*.58+street*(.57*snowfall+.34*wet))/max(1.,-view.z),1.,480.);
    }`,
    fragmentShader:`
    varying vec3 glow;
    void main(){
      vec2 p=2.*gl_PointCoord-1.;
      float d=length(p);
      float v=exp(-d*4.8)*.64+exp(-d*19.)*1.7;
      v+=exp(-abs(p.y)*99.)*exp(-abs(p.x)*2.4)*.27;
      gl_FragColor=vec4(glow*v*(1.-smoothstep(.69,1.,d)),0.);
    }`})
}
export const plantVertex=`
  attribute vec3 spec;
  uniform float clock,snow;
  varying vec2 uvLeaf,local;
  varying vec3 world,col;
  varying float species;
  void main(){
    vec3 root=(modelMatrix*vec4(position,1.)).xyz;
    vec2 axis=normalize(cameraPosition.xz-root.xz);
    vec2 right=vec2(axis.y,-axis.x);
    float h=spec.y;
    vec2 xy=vec2(step(0.,spec.x),step(.01,h));
    local=xy;
    species=spec.z;
    if(spec.z>15.&&spec.z<39.){
      right=vec2(cos(spec.z-20.),sin(spec.z-20.));
      species=11.;
    }
    vec2 tile;
    vec2 size;
    if(species>39.){
      size=vec2(.25,.5);
      tile=vec2(mod(species,4.)*.25,step(species,43.5)*.5);
    }else if(species>11.5){
      size=vec2(.5,1.);
      tile=vec2((spec.z-12.)*.5,0.);
    }else if(species>9.5){
      xy.x=1.-xy.x;
      size=vec2(1./3.,1.);
      tile=vec2((species-10.)/3.,0.);
    }else if(spec.z<3.5){
      size=vec2(.25,.4);
      tile=vec2(spec.z*.25,.6);
    }else if(spec.z<5.5){
      size=vec2(.5,.4);
      tile=vec2((spec.z-4.)*.5,.2);
    }else{
      size=vec2(.25,.2);
      tile=vec2((spec.z-6.)*.25,0.);
    }
    uvLeaf=tile+size*mix(vec2(.006),vec2(.994),xy);
    if(species>11.5&&species<14.)uvLeaf.y=mix(.009,.948,xy.y);
    float gust=sin(clock*1.37+position.x*.53+position.z*.72);
    float sway=gust*((species>5.5&&species<9.5)||species>11.5?.085:.005)*h;
    if(species>39.)sway=gust*.029*h;
    if(species>9.5&&species<11.5){
      float base=mix(species<10.5?.462:.362,.471,snow);
      sway-=abs(spec.x)*(1.-2.*base);
    }
    vec2 xz=root.xz+right*(spec.x+sway);
    world=vec3(xz.x,root.y+h,xz.y);
    col=color;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`
export const leafSample=`
    uniform sampler2D leaves,birches,blades,canopy;
    varying vec2 uvLeaf;
    varying float species;
    vec4 sampleLeaf(){
      if(species>39.)return texture2D(canopy,uvLeaf);
      vec4 tree=texture2D(leaves,uvLeaf);
      if(species>11.5){
        tree=texture2D(blades,uvLeaf);
      }else if(species>9.5){
        tree=texture2D(birches,uvLeaf);
        if(snow>.001){
          vec2 bare=uvLeaf+vec2((12.-species)/3.,0.);
          tree=mix(tree,texture2D(birches,bare),snow);
        }
        // Retain small twigs inside the crown without the light sky matte.
        float matte=smoothstep(.49,.79,tree.b);
        tree.a*=1.-matte*smoothstep(.10,.22,uvLeaf.y);
        tree.a*=1.-smoothstep(.975,1.,uvLeaf.y);
        tree.rgb*=1.-.36*matte;
      }
      return tree;
    }`
export function plantMaterial(depth=false) {
  return new T.ShaderMaterial({uniforms,vertexColors:true,side:T.DoubleSide,colorWrite:!depth,alphaToCoverage:!depth,
    vertexShader:plantVertex,fragmentShader:depth?'uniform float snow;'+leafSample+`
    void main(){
      if((species>11.5&&species<14.)||(species>5.5&&species<9.5)||sampleLeaf().a<.66)discard;
      gl_FragColor=vec4(1.);
    }`:common+shadows+leafSample+`
    varying vec2 local;
    varying vec3 world,col;
    void main(){
      vec4 t=sampleLeaf();
      vec3 diff=world-cameraPosition;
      float d=length(diff);
      float low=max(step(5.51,species)*step(species,9.5),step(11.5,species)*step(species,14.));
      float fade=low*max(smoothstep(55.,95.,d),smoothstep(.21,.94,snow));
      float coverage=smoothstep(.35,.86,t.a);
      if(species>39.)coverage=smoothstep(.21,.68,t.a);
      else if(species>11.5)coverage=smoothstep(.15,.69,t.a)*smoothstep(.022,.44,local.y);
      else if(species>9.5)coverage=smoothstep(.44,.92,t.a+snow*.08);
      coverage*=1.-fade;
      if(coverage<.18||world.y<0.)discard;
      vec3 dir=diff/d;
      float side=dot(vec2(-dir.z,dir.x),sun.xz);
      float lit=sat(.58+side*(local.x-.5)*1.45+.35*local.y);
      float occl=mix(.56,.96,smoothstep(.03,.56,local.y));
      float atten=1.;
      if(d<82.)atten=mix(.45,1.,shadow(world,vec3(0.,1.,0.)));
      float back=pow(shine(dir),7.);
      float transmission=back*(1.-night)*(1.-wet)*(1.-overcast*.92);
      vec3 base=col*t.rgb;
      if(species>9.5&&species<11.5){
        float green=smoothstep(.014,.091,base.g-base.b)*smoothstep(.15,.29,local.y);
        base=mix(base,base*vec3(1.72,1.01,.64),green*autumn);
        base=mix(base,base*vec3(1.17,1.29,.92),green*spring);
      }
      if(species>3.5&&species<5.5){
        float lum=dot(t.rgb,vec3(.42,.5,.08));
        vec3 summer=lum*vec3(.61,.83,.33);
        vec3 bloom=mix(lum*vec3(.86,1.1,.56),lum*vec3(1.92,1.39,1.45),smoothstep(.56,.69,t.r));
        base=mix(mix(summer,bloom,spring),base,autumn);
      }
      if(low>.5)base*=vec3(1.09,1.01,1.02);
      if(species>11.5&&species<14.)base=mix(base,vec3(.44,.42,.24),.38);
      if(species>9.5&&species<11.5)base*=.85;
      if(low>.5)base*=mix(vec3(1.),vec3(.93,1.16,.81),spring)*mix(vec3(1.),vec3(1.18,.78,.51),autumn);
      if(species>39.){
        vec2 q=local*2.-1.;
        float tip=sqrt(max(0.,1.-dot(q,q)));
        vec3 crown=normalize(vec3(dir.z*q.x-dir.x*tip,q.y*.9+.27,-dir.x*q.x-dir.z*tip));
        lit=.34+.82*max(0.,dot(crown,sun))+.21*tip;
        occl=.64+.37*tip;
        if(species<43.5){
          base*=mix(vec3(1.),vec3(1.17,1.11,.91),spring)*mix(vec3(1.),vec3(1.66,.78,.41),autumn);
        }
      }
      float value=dot(t.rgb,vec3(.22,.69,.09));
      float frosted=snow*smoothstep(.22,.49,value+local.y*.095)*.82;
      base=mix(base,snowColor,frosted*(species>39.?1.:species>9.5?.47:1.));
      vec3 amb=shade*vec3(.72,.81,.9);
      vec3 warm=light*(1.-max(wet*.65,overcast*.72))*lit*atten*(1.-night*.85)*.81;
      vec3 c=base*(amb+warm)*mix(occl,1.,.45*low)*(1.-.15*snow);
      c+=light*(value*value*.74+(1.-t.a)*.22+.015)*transmission*atten;
      vec3 toCar=world-carPos;
      float forward=dot(toCar,ahead);
      float beam=1.-smoothstep(.21,1.,abs(dot(toCar.xz,vec2(-ahead.z,ahead.x)))/(2.+.35*max(forward,0.)));
      c+=vec3(1.,.94,.8)*base*beam*night*1.37*smoothstep(0.,3.,forward)*(1.-smoothstep(6.,42.,forward))*(1.-smoothstep(1.,4.,toCar.y));
      c+=vec3(.096,.059,.032)*transmission*smoothstep(5.,93.,d);
      if(night>.01&&d<83.)c+=lampPool(world)*night*base*vec3(1.24,.724,.354);
      gl_FragColor=vec4(mist(c,dir,d),coverage);
    }`})
}

export function sceneryMaterial(){
  return new T.ShaderMaterial({side:T.DoubleSide, uniforms,vertexColors:true,
    vertexShader:`
      attribute vec3 spec;
      varying vec3 col,world,extra;
      uniform float clock,snow;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        if(spec.x>23.5&&spec.x<24.5){
          float wave=sin(clock*1.8+position.x*.85+position.z*.38)+.36*sin(clock*3.9+position.z*.95);
          world.xz+=vec2(.098,.043)*wave*spec.z;
          world.y-=spec.z*snow*.89;
        }
        col=color;
        extra=spec;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:common+shadows+`
      varying vec3 col,world,extra;
      uniform float routeId,roadWidth;
      uniform vec3 footprint;
      uniform sampler2D front,signs;
      uniform sampler2D rockTex,strata,grassTex,asphalt,turf,stones,bark,grit;
      float stripe(float dist,float width){
        float aa=clamp(.65*fwidth(dist),.003,.45);
        return 1.-smoothstep(width-aa,width+aa,abs(dist));
      }
      void main(){
        vec3 normal=normalize(cross(dFdx(world),dFdy(world)));
        if(world.y<0.)discard;
        vec3 diff=world-cameraPosition;
        float d=length(diff);
        vec3 dir=diff/d;
        float kind=extra.x;
        float halfWidth=routeId==6.?roadWidth:col.r*10.2;
        if(abs(kind-1.)<.1){
          normal=vec3(extra.y,sqrt(max(0.,1.-dot(extra.yz,extra.yz))),extra.z);
        }
        vec3 albedo=col;
        vec3 shineCol=vec3(0.);
        float shadeFactor=shadow(world,normal);
        if(detail>3.5&&useShade>.5&&d<70.)shadeFactor*=silhouette(world);
        float winter=snow;
        float carShade=1.;
        vec3 toCar=world-carPos;
        float forward=dot(toCar,ahead);
        float side=dot(toCar.xz,vec2(-ahead.z,ahead.x));
        float beam=smoothstep(1.7,4.1,forward)*(1.-smoothstep(9.,53.,forward));
        beam*=1.-smoothstep(.32,1.,abs(abs(side)-.76)/(1.2+max(0.,forward)*.31));
        beam*=1.-smoothstep(.75,3.6,toCar.y-forward*ahead.y);
        beam*=max(night,.36*wet);
        float glow=0.;
        if(kind<.5){
          // Asphalt, paint and crushed stone share one continuous surface.
          vec2 road=extra.yz;
          float u=kind<-.5?1.2:abs(road.x);
          vec3 grain=texture2D(tex,world.xz*.38).rgb;
          vec2 abrasion=texture2D(tex,world.xz*.038).rg;
          float rut=abs(abs(u-1.86)-.81+(.5-abrasion.y)*.46);
          float tyre=smoothstep(.075,.53,rut+.21*(abrasion.y-.48));
          vec3 pebbles=texture2D(asphalt,road*vec2(.14,.111)+vec2(.53,.0)).rgb;
          vec3 chips=texture2D(grit,road*vec2(.46,.42)).rgb;
          float crack=texture2D(grit,road*vec2(.35,.105)+.13*abrasion).r;
          albedo=pebbles*vec3(.51,.53,.56)+chips*.38;
          albedo+=.25*(crack-.38)+(abrasion.y-.5)*.18+(grain.g-.5)*.076;
          albedo*=.784+.126*tyre;
          albedo*=1.-.19*smoothstep(halfWidth-1.43,halfWidth-.17,u);
          if(detail>.5){
            vec2 lanes=road*vec2(1.3,.064);
            float rubber=texture2D(grit,lanes).g;
            albedo*=1.+.155*(rubber-.48);
            normal=normalize(normal+vec3(chips.r-.45,0.,grain.g-.5)*.049);
            albedo+=vec3(.035,.021,.009)*(1.-wet);
          }
          float dirt=step(-.5,kind)*smoothstep(halfWidth-.95,halfWidth-.55,u+abrasion.y*.27);
          if(routeId==0.||routeId==5.||routeId==9.||routeId==10.)dirt=0.;
          vec3 verge=mix(texture2D(rockTex,road*.56).rgb*vec3(.71,.58,.47),texture2D(turf,road*.59).rgb*.86,smoothstep(3.98,4.46,u+.33*abrasion.g));
          albedo=mix(albedo,verge,dirt);
          float paint=stripe(u-halfWidth+1.17,.056);
          float dash=1.-smoothstep(5.94,6.,mod(road.y+4.,9.));
          float center=stripe(road.x-.095,.059)*dash+stripe(road.x+.095,.055);
          vec3 pigment=vec3(.875,.859,.793);
          if(routeId==0.||routeId==5.||routeId==10.){
            paint=stripe(u-halfWidth+.38,.082)+stripe(u-halfWidth*.5,.072)*dash*step(5.,halfWidth);
            albedo=mix(albedo,vec3(.94,.67,.21),stripe(u-.135,.072)*step(-.5,kind));
            center=0.;
          }
          if(routeId==9.){
            center=0.;paint=stripe(u-halfWidth+1.06,.098);
            albedo*=.84+.075*sin(road.x*16.+.17*grain.g);
          }
          if(routeId==1.){
            center=0.;paint=0.;
            albedo=mix(vec3(.48,.32,.19),vec3(.95,.81,.59),chips.g*.68+abrasion.y*.41);
            albedo*=.72+.29*tyre+.29*(grain.r-.5)+.22*(crack-.26);
            vec3 shoulder=texture2D(turf,world.xz*.27).rgb;
            albedo=mix(albedo,shoulder,smoothstep(halfWidth-.85,halfWidth+.16,u+grain.r*.51+abrasion.x*.25-.27));
            albedo*=1.-.24*smoothstep(.57,.81,grain.g);
          }
          if(routeId==8.||routeId==4.){
            center=0.;
            albedo=mix(albedo,vec3(.97,.66,.16),stripe(u-.125,.069)*step(-.5,kind));
          }
          if(kind<-.5){center=0.;paint=0.;}
          float wear=smoothstep(.09,.42,chips.r*.93+grain.r*.33+abrasion.y*.24-.24);
          if(detail>3.5&&d<100.){
            // Fine aggregate, compressed wheel tracks and tar repairs at
            // three different world scales. Break the regular painted edge.
            vec3 aggregate=texture2D(grit,world.xz*1.51).rgb;
            vec3 coarse=texture2D(asphalt,world.zx*.036+abrasion*.017).rgb;
            float roller=texture2D(tex,road*vec2(.63,.012)).g;
            float scraps=texture2D(tex,world.xz*1.45).b;
            float groundDetail=1.-smoothstep(31.,100.,d);
            float crush=smoothstep(.43,.66,roller+.16*(chips.r-.5));
            float line=smoothstep(.35,.88,scraps+.32*coarse.r);
            wear*=mix(1.,.63+.37*line,groundDetail);
            float chipsV=aggregate.r-.41;
            albedo*=1.+groundDetail*(.5*chipsV+.46*(coarse.r-.4)+.13*(crush-.5));
            vec2 bump=texture2D(strata,world.xz*1.18).rg-.5;
            normal=normalize(normal+vec3(bump.x,0.,bump.y)*.18*groundDetail);
            vec3 halfVec=normalize(sun-dir);
            float glint=pow(max(0.,dot(normal,halfVec)),73.)*(1.-overcast)*(1.-night);
            shineCol+=light*shadeFactor*glint*groundDetail*(.06+.13*crush+.18*chipsV)*(1.-wet);
            if(routeId!=1.&&routeId!=9.){
              float groove=smoothstep(.88,.98,texture2D(tex,road*vec2(.076,.004)).r);
              albedo*=1.-groove*.34;
            }
          }
          albedo=mix(albedo,pigment,sat(paint+center)*wear*.93*(1.-snow*.94));
          if(autumn>.01){
            vec2 q=road*vec2(4.,2.8);
            vec3 bits=texture2D(tex,(floor(q)+.5)/256.).rgb;
            vec2 leaf=(fract(q)-.5+(bits.rb-.5)*.71)*vec2(1.,1.6);
            float scatter=smoothstep(.967,.994,bits.r+.22*smoothstep(2.91,3.8,u)+.15*(1.-smoothstep(.1,.8,u)));
            float mask=1.-smoothstep(.11,.19,length(leaf));
            albedo=mix(albedo,mix(vec3(.37,.156,.077),vec3(.78,.57,.22),bits.b),mask*scatter*autumn);
          }
          vec2 streaks=texture2D(tex,road*vec2(.064,.0035)).rg;
          float slush=.18+.44*tyre+.69*(streaks.y-.53)+.38*(streaks.x-.5)+.65*(chips.r-.48);
          winter*=sat(mix(slush,.97,smoothstep(3.18,4.18,u+.26*abrasion.y)));
          albedo*=1.-.33*snow;
          float sheen=pow(max(0.,dot(reflect(dir,normal),sun)),16.)*(1.-night)*(1.-overcast);
          shineCol+=light*(sheen*(.07+pebbles.r*.19)+.014)*shadeFactor;
          shineCol+=haze*(.025+.058*overcast+.074*snow)*pow(1.-abs(dir.y),2.);
          float film=wet*(.38+.6*smoothstep(.39,.62,abrasion.y+grain.g*.14));
          if(detail>3.5&&wet>.01){
            float pools=texture2D(tex,world.xz*.024+abrasion*.031).g;
            float low=smoothstep(.37,.59,pools+.08*chips.g-.11*tyre);
            film=mix(film,wet*(.28+.85*low),.74);
          }
          vec3 splash=rainRipple(road,d);
          albedo*=1.-film*.61;
          vec3 skyRef=mix(haze,zenith,.28);
          if(mirrorKind>1.5){
            vec4 mirror=readMirror(world,(grain.rg-.5)*vec2(.006,.034)*(.78-film*.5)+splash.xy*vec2(.014,.041));
            skyRef=mix(skyRef,mirror.rgb,mirror.a);
          }
          shineCol+=skyRef*film*(.15+.72*pow(1.-abs(dir.y),2.))*(.76+.24*shadeFactor);
          shineCol+=splash.z*film*(haze+.35*beam)*.29;
          if(night>.01&&d<72.){
            for(int i=0;i<3;i++){
              vec3 l=lamps[i]-world;
              float alignment=dot(reflect(dir,normal),normalize(l));
              float glint=pow(max(0.,alignment),38.+57.*abrasion.y);
              shineCol+=glint*(film+.078*snow)*night*vec3(1.,.54,.18)*(.46+.62*grain.r);
            }
          }
          shineCol+=vec3(.89,.052,.016)*max(wet,night*.69+snow*.22)*smoothstep(0.,1.,-forward)*exp(-abs(forward)*.49)*exp(-abs(abs(side)-.69)*3.)*(.46+braking)*(.5+abrasion.y);
          float contact=max(abs(side)/footprint.x,abs(forward+.03)/footprint.y);
          float tyreAO=length(vec2(abs(side)-footprint.x*.81,(abs(forward)-footprint.z)*.69));
          carShade=mix(.11,1.,smoothstep(.72,1.23,contact))*mix(.1,1.,smoothstep(.02,.31,tyreAO));
          float shift=dot(sun.xz,vec2(-ahead.z,ahead.x));
          float fshift=dot(sun.xz,ahead.xz);
          float penumbra=max(abs(side+shift*.78)/(footprint.x*1.2),abs(forward+fshift*.89)/(footprint.y*1.1));
          if(detail<3.5)carShade*=1.-(.5-max(.42*wet,.31*overcast))*shadeFactor*(1.-smoothstep(.63,1.2,penumbra));
        }else if(kind<1.5||abs(kind-6.)<.25){
          vec2 g=texture2D(tex,world.xz*.037+world.y*.016).rg;
          float stone=kind>5.5?1.:1.-smoothstep(.32,.87,normal.y+g.y*.43-.17);
          vec3 field=texture2D(grassTex,world.xz*.076).rgb;
          albedo*=field*vec3(2.4,2.42,2.86)*(.68+.62*g.y);
          if(kind<1.5){
            vec2 terrain=world.xz+world.y*vec2(.32,-.16);
            vec3 grass=texture2D(turf,terrain*.209).rgb;
            vec3 scatter=texture2D(turf,vec2(terrain.x+terrain.y,terrain.y-terrain.x)*.045).rgb;
            float patches=texture2D(tex,terrain*.0071).g;
            vec3 pasture=(grass*.78+scatter*.44)*mix(vec3(.61,.74,.49),vec3(1.06,.97,.91),smoothstep(.25,.74,patches));
            pasture*=.84+.36*g.y;
            pasture*=mix(vec3(1.),vec3(1.22,.89,.64),autumn);
            pasture*=mix(vec3(1.),vec3(.94,1.18,.94),spring);
            albedo=mix(albedo,pasture,.52+.48*moor);
            stone=mix(stone,smoothstep(.71,.87,1.-normal.y+g.y*.57+grass.r*.21),moor);
          }
          if(stone>.005){
            vec2 uv=vec2(dot(world.xz,vec2(.84,.55)),world.y+.32*world.z)*.119;
            if(abs(normal.x)>.78)uv.x=world.z*.121;
            vec3 rock=texture2D(rockTex,uv).rgb;
            vec3 grooves=texture2D(strata,uv).xyz*2.-1.;
            vec3 axis=normalize(cross(normal,abs(normal.y)<.9?vec3(0.,1.,0.):vec3(0.,0.,1.)));
            vec3 perturbed=normalize(normal*grooves.z+axis*grooves.x+cross(axis,normal)*grooves.y);
            normal=mix(normal,perturbed,stone*.74);
            vec3 rockColor=mix(rock,vec3(dot(rock,vec3(.3,.56,.14))),.49)*(.64+.79*g.y);
            if(detail>3.5){
              vec2 grainUV=(uv+vec2(.16*world.y,.05*world.x))*2.34;
              float faults=texture2D(rockTex,grainUV).r;
              vec2 detailN=texture2D(strata,grainUV).rg-.5;
              normal=normalize(normal+.46*stone*(axis*detailN.x+cross(axis,normal)*detailN.y));
              float wetFace=smoothstep(.53,.78,g.y+.08*faults);
              rockColor*=mix(vec3(1.05,.98,.93),vec3(.68,.78,.72),wetFace);
              rockColor*=.64+.74*faults;
              if(kind>5.5)rockColor*=.62+.67*col.r;
            }
            albedo=mix(albedo,rockColor*vec3(.89,.94,1.),stone);
          }
          winter*=smoothstep(.04,.85,normal.y+g.y*.46);
          winter*=kind<1.5?.46+.63*g.y:1.;
          if(kind<1.5)winter*=smoothstep(.12,.38,texture2D(turf,world.xz*.163).g+.12);
        }else if(kind<2.5){
          // Needles and leaves transmit the light from behind.
          winter*=smoothstep(.20,.95,normal.y+.29*col.g)*.92;
          shineCol=vec3(.205,.148,.036)*pow(shine(dir),6.)*albedo.g*(1.-night);
        }else if(kind<3.5) {
          winter*=smoothstep(.18,.64,normal.y);
        }else if(kind<4.5){
          winter=0.;
          glow=.15+night*.66+beam*.4;
        }else if(kind<5.5) {
          winter=0.;
          glow=.7+night;
        }else if(kind<7.5) {
          winter=0.;
          glow=night*(.35+.76*pow(.5+.5*sin(clock*.9+world.x*.01),6.));
        }else if(kind>29.5){
          float beads=texture2D(tex,world.xz*.58+vec2(clock*.171,world.y*.21+clock*.47)).r;
          shineCol=(horizon*.45+light*beads*.61)*(.32+beads*.76);
          albedo*=.17;
          winter=0.;
        }else if(kind>24.5){
          // Bay-local window grid. Trace the viewing ray into a shallow
          // room in window coordinates, including both side walls.
          bool lobby=kind>28.5;
          bool stone=kind<25.5||kind>27.5&&!lobby;
          bool brick=kind>26.5&&kind<27.5;
          vec2 grid=extra.yz;
          vec2 cell=fract(grid);
          vec2 border=min(cell,1.-cell);
          vec2 aa=clamp(fwidth(grid)*.58,vec2(.002),vec2(.22));
          vec2 rail=lobby?vec2(.022,.068):stone?vec2(.082,.144):brick?vec2(.14,.19):vec2(.019,.046);
          vec2 inside=smoothstep(rail-aa,rail+aa,border);
          float window=inside.x*inside.y;
          if(detail<3.5||d>160.){
            vec3 panes=texture2D(front,grid*vec2(.015625,.03125)).rgb;
            albedo=mix(albedo,vec3(.121,.14,.154),window);
            shineCol=window*(panes*(.35+.56*night)+horizon*.14);
          }else{
          vec2 room=floor(grid);
          vec2 seed=(room+floor(col.rg*71.)+.5)/256.;
          vec3 rand=textureLod(tex,seed,0.).rgb;
          float facing=clamp(abs(dot(normal,dir)),.015,1.);
          vec3 reflected=reflect(dir,normal);
          vec3 sky=mix(horizon,zenith,smoothstep(.04,.71,reflected.y));
          vec2 tangent=vec2(-normal.z,normal.x);
          vec2 ray=vec2(dot(dir.xz,tangent),dir.y)/facing;
          vec2 at=cell+ray*vec2(.6,.33);
          vec2 inset=(step(vec2(0.),ray)-cell)/(ray+vec2(.0001));
          float dist=max(0.,min(1.,min(inset.x*1.66,inset.y*3.)));
          vec2 hit=mix(cell,at,dist);
          float wall=smoothstep(.1,.91,dist);
          float blinds=smoothstep(.14,.17,cell.y-.44*rand.r-.35*rand.b)*step(.42,rand.g);
          float blindLine=cos(grid.y*129.)*(1.-smoothstep(.013,.034,aa.y));
          float trim=1.-smoothstep(.006,.019,min(abs(cell.y-.71),abs(cell.x-.5)));
          vec3 interior=(.044+.091*wall)*vec3(.95,1.06,1.12)*(.58+.89*rand.r);
          float lamp=step(.59,rand.r)*(1.-smoothstep(.057,.071,abs(hit.x-.54)))*smoothstep(.74,.86,hit.y);
          float ceiling=step(.994,hit.y)*step(.24,dist)*step(.27,rand.r);
          interior+=vec3(.18,.18,.17)*wall*blinds*(.85+.15*blindLine);
          interior+=vec3(.19,.177,.135)*(lamp+.41*ceiling);
          vec2 lookup=vec2(atan(reflected.x,reflected.z)*.152,reflected.y*.39);
          vec3 skyline=texture2D(front,lookup+world.xy*.0021+(rand.gb-.5)*.002).rgb;
          float specular=pow(shine(reflected),91.)*shadeFactor*(1.-overcast);
          float refl=.21+.61*pow(1.-facing,3.);
          vec3 panorama=sky*(.26+.57*skyline+.14*smoothstep(.11,.59,reflected.y));
          vec3 glazing=mix(interior*(1.-.82*night),panorama,refl)+skyline*(.17+.17*night);
          vec3 bulbs=mix(vec3(1.,.71,.41),vec3(.68,.87,1.),smoothstep(.58,.8,rand.g));
          float lit=step(.6,rand.b)*(.31+.52*rand.r)+.14;
          glazing+=night*bulbs*((.1+.63*wall)*lit+.45*lamp+.17*ceiling)*(1.-blinds*.54);
          glazing+=light*specular*.92;
          float frameShade=.78+.22*smoothstep(.0,.032,min(border.x-rail.x,border.y-rail.y));
          glazing*=frameShade*(1.-.41*trim*(1.-smoothstep(.009,.032,aa.x)));
          vec2 masonry=vec2(grid.x*4.2,grid.y*13.);
          masonry.x+=mod(floor(masonry.y),2.)*.5;
          vec2 joint=abs(fract(masonry)-.5);
          float mortar=smoothstep(.435,.49,max(joint.x,joint.y))*(1.-smoothstep(.018,.047,aa.x));
          float patina=texture2D(grit,world.xy*.24+world.z*.31).g;
          albedo*=.83+.28*patina;
          if(brick)albedo=mix(albedo,vec3(.76,.685,.58),.49*mortar);
          float seam=1.-smoothstep(.001,.006+aa.x,min(border.x,border.y));
          albedo*=1.-.28*seam;
          float reveal=min(border.x-rail.x,border.y-rail.y);
          albedo*=.71+.29*smoothstep(-.001,.048,-reveal);
          albedo=mix(albedo,vec3(.029,.04,.058),window);
          shineCol=glazing*window;
          }
          winter=0.;
        }else if(kind>23.5){
          winter*=.76;
          float bladeLight=.25+.75*extra.y;
          albedo*=bladeLight*mix(vec3(1.),vec3(1.25,.87,.56),autumn);
          shineCol+=light*albedo*shadeFactor*pow(shine(dir),4.)*.93*(1.-overcast)*(1.-night);
          normal=normalize(mix(normal,vec3(0.,1.,0.),.64));
        }else if(kind>13.5){
          winter*=smoothstep(.15,.8,normal.y);
          vec2 uv=vec2(abs(normal.x)>.74?world.z:world.x,world.y);
          if(kind<14.5){
            vec3 grass=texture2D(turf,world.xz*.18).rgb;
            float patchValue=texture2D(tex,world.xz*.009).r;
            albedo=(.43*texture2D(turf,world.xz*.039).rgb+.74*grass)*mix(vec3(.64,.79,.52),vec3(1.23,1.09,.79),patchValue);
            albedo*=mix(vec3(1.),vec3(1.17,.87,.56),autumn);
            if(detail>.5){
              float l=texture2D(grassTex,world.xz*.068+world.y*.011).g;
              albedo*=.76+.56*l;
              float scrub=texture2D(tex,world.xz*.029).r;
              albedo=mix(albedo,texture2D(stones,world.xz*.28).rgb*.72,.47*smoothstep(.65,.87,scrub));
              winter*=.76+.39*l;
            }
          }else if(kind<15.5){
            float h=world.y+.19*sin(world.x*.41)+.42*cos(world.z*.29);
            float bands=.81+.086*cos(h*2.1)+.046*sin(h*11.4)+.08*sin(h*.76);
            albedo*=bands*(.54+texture2D(rockTex,(uv+world.xz*.42)*.071).r);
          }else if(kind<16.5){
            vec3 glass=texture2D(front,uv*.011).rgb;
            float panel=step(.09,fract(uv.x*.53))*step(.17,fract(uv.y*.3));
            vec3 reflected=mix(horizon,zenith,sat(reflect(dir,normal).y));
            vec2 cell=fract(uv*vec2(.53,.3));
            float frameLine=smoothstep(.024,.052,min(cell.x,min(cell.y,1.-cell.y)));
            float facing=pow(1.-abs(dot(normal,dir)),2.);
            float tint=texture2D(tex,(floor(uv*vec2(.53,.3))+.5)/256.).g;
            albedo*=(.49+glass*.66)*(.84+.33*tint);
            albedo=mix(albedo,vec3(.28,.31,.35),(1.-frameLine)*(1.-smoothstep(55.,130.,d)));
            vec3 skyline=texture2D(front,uv*vec2(-.008,.013)+.12*dir.xy).rgb;
            if(detail>3.5){
              float blinds=smoothstep(.35,.54,tint)*smoothstep(.18,.96,cell.y);
              float glint=pow(shine(reflect(dir,normal)),65.)*(1.-night)*(1.-overcast);
              vec2 ray=vec2(dot(dir.xz,vec2(-normal.z,normal.x)),dir.y);
              vec3 inside=texture2D(front,uv*.016+ray*.025).rgb;
              albedo=mix(albedo,inside*vec3(.55,.62,.71),panel*.46);
              albedo+=panel*blinds*(.1+.05*sin(uv.y*37.));
              shineCol+=panel*(glint*light*.7+skyline*reflected*(.22+.24*facing));
            }
            shineCol+=reflected*(.31*glass+.16*skyline+.18*facing+.035)*panel*(1.-.47*night);
            float lit=step(.59,texture2D(tex,floor(uv*vec2(.53,.3))/256.).r);
            shineCol+=night*panel*lit*vec3(.97,.76,.58)*(.35+.6*glass);
          }else if(kind<17.5){
            albedo=texture2D(signs,extra.yz).rgb;
            shineCol+=albedo*(.45+night);
          }else if(kind<18.5){
            albedo*=.65+.47*texture2D(asphalt,world.xz*.19).rgb;
            albedo*=.79+.21*smoothstep(.01,.035,min(fract(world.x*.6),fract(world.z*.6)));
          }else if(kind<20.5){
            albedo*=.65+.72*texture2D(bark,(uv+world.zx*.36)*.33).r;
          }else if(kind>22.5){
            vec2 tile=vec2(dot(world.xz,normalize(vec2(normal.z,-normal.x))),world.y)*vec2(3.45,4.);
            float seam=fract(tile.y);
            float wave=cos(6.283*tile.x);
            albedo*=.85+.18*wave+.2*seam+.22*texture2D(grit,tile*.11).g;
            albedo*=.63+.37*smoothstep(.01,.14,seam);
          }else if(kind>21.5){
            float fleck=texture2D(grit,uv*.83).r;
            albedo*=.78+.26*fleck+.23*texture2D(stones,uv*.24).g;
          }else{
            shineCol=water*(.35+texture2D(tex,world.xz*.06+clock*.025).r*.42);
          }
        }else if(kind>8.5){
          if(kind>12.5){
            winter=0.;
            glow=.16+night*1.53+.23*wet;
          }else if(kind>11.5){
            float grime=texture2D(tex,world.xz*.15).g;
            albedo*=vec3(.65,.67,.67)+.21*grime+.19*texture2D(grit,world.xz*.63).r;
            shineCol+=.086*light*pow(1.-abs(dot(normal,dir)),2.);
            shineCol+=vec3(.45,.035,.012)*night*exp(-abs(forward+1.4)*.52)*(.46+.54*braking);
          }else if(kind<9.5){
            vec2 uv=vec2(extra.y,extra.z+step(.75,normal.y)*world.x*.6)/3.;
            albedo=texture2D(stones,uv).rgb*1.13;
            albedo*=.49+.51*smoothstep(-.16,.48,extra.z);
          }else if(kind<10.5){
            albedo=texture2D(stones,vec2(world.z+world.x*.56,world.y+world.x*.51)*.47).rgb*col*1.48;
          }else{
            vec2 uv=vec2(world.z*.94+world.x*.61,world.y*.53);
            albedo=texture2D(bark,uv).rgb*.94;
          }
          winter*=smoothstep(.036,.82,normal.y+.15);
        }else{
          winter=0.;
          float litHeight=fract((extra.y+4.)/9.);
          glow=(night+.24*wet)*(.13+.62*exp(-litHeight*3.8));
        }
        if(kind>.5&&normal.y>.48){
          float groundDist=max(abs(side)/footprint.x,abs(forward)/footprint.y);
          carShade*=mix(.16,1.,smoothstep(.73,1.36,groundDist))*smoothstep(-1.5,.1,1.2-abs(toCar.y));
          if(abs(toCar.y)>.72)carShade=1.;
        }
        vec3 L=sun;
        float incidence=max(0.,dot(normal,L));
        float strength=shadeFactor*((1.-max(.73*wet,.78*overcast))*(1.-.39*snow));
        float lit=incidence*strength;
        vec3 illum=shade*(.66+.33*normal.y)+light*lit*(1.04-.96*night);
        illum+=shade*(overcast*.13+.07*snow);
        illum*=1.-night*.31*(1.-aurora);
        illum+=vec3(1.,.879,.665)*beam*(1.59-.79*snow);
        if(night>.01&&d<83.)illum+=vec3(1.39,.754,.293)*night*lampPool(world);
        albedo=mix(albedo,snowColor,winter*.88);
        vec3 c=(albedo*illum+shineCol+col*glow)*carShade;
        c*=1.-.13*snow*winter;
        if(snow>.01)c+=snow*winter*vec3(.053,.055,.063)*(1.-night);
        if(kind<.5) c+=vec3(.48,.024,.006)*night*exp(-abs(forward+2.49)*1.96-abs(abs(side)-.78)*4.)*(.34+.82*snow+braking);
        if(kind<.5&&kind>-.5)c*=1.-.2*smoothstep(halfWidth-.71,halfWidth-.04,abs(extra.y));
        float sunStrength=pow(shine(dir),13.)*(1.-night)*(1.-wet)*(1.-overcast);
        c+=vec3(.95,.62,.29)*sunStrength*.21*smoothstep(4.,145.,d);
        if(kind<.5)c+=vec3(.047,.042,.035)*beam;
        c=mist(c,dir,d);
        gl_FragColor=vec4(c,1.);
      }`})
}

export function shadowRenderer(renderer,scene) {
  const extent=66, size=1024
  const cam=new T.OrthographicCamera(-extent,extent,extent,-extent,1,385)
  cam.layers.enable(2)
  const target=new T.WebGLRenderTarget(size,size,{depthTexture:new T.DepthTexture(size,size)})
  const depth=new T.MeshBasicMaterial({side:T.DoubleSide})
  const canopy=plantMaterial(true)
  depth.colorWrite=false
  const last=new T.Vector3(0,-800,0),lastSun=new T.Vector3()
  const vehicleCam=new T.OrthographicCamera(-5.6,5.6,5.6,-5.6,.2,84)
  const vehicle=new T.WebGLRenderTarget(768,768,{depthTexture:new T.DepthTexture(768,768)})
  const centre=new T.Vector3()
  const shadowParts=[]
  return (p,enabled,refresh,quality,car)=>{
    if(enabled&&quality===4){
      // Separate depth map: static scenery can be reused over many frames.
      centre.copy(car.position);centre.y+=1.05
      vehicleCam.position.copy(centre).addScaledVector(uniforms.sun.value,35)
      vehicleCam.lookAt(centre)
      vehicleCam.updateMatrixWorld()
      uniforms.vehicleVP.value.multiplyMatrices(vehicleCam.projectionMatrix,vehicleCam.matrixWorldInverse)
      const visible=car.visible
      car.visible=true
      car.traverse(o=>{
        if(o.isMesh){shadowParts.push([o,o.material]);o.material=depth}
      })
      renderer.setRenderTarget(vehicle)
      renderer.render(car,vehicleCam)
      renderer.setRenderTarget(null)
      for(const [part,material] of shadowParts)part.material=material
      shadowParts.length=0
      car.visible=visible
      uniforms.vehicleDepth.value=vehicle.depthTexture
    }else uniforms.vehicleDepth.value=null
    uniforms.useShade.value=enabled?1:0
    // Keep an unallocated depth texture out of the material sampler. It
    // must be sized by the framebuffer before the first scenery pass.
    if(!enabled){uniforms.shadeMap.value=null;return}
    if(!uniforms.shadeMap.value)refresh=true
    const size=[512,768,1536,2048,3072][quality]
    if(size!==target.width){
      target.setSize(size,size)
      target.depthTexture=new T.DepthTexture(size,size)
      uniforms.shadeSize.value=size
      refresh=true
    }
    uniforms.shadeMap.value=target.depthTexture
    if(!refresh&&last.distanceTo(p)<6&&lastSun.distanceTo(uniforms.sun.value)<.004)return
    last.copy(p);lastSun.copy(uniforms.sun.value)
    cam.position.copy(p).addScaledVector(uniforms.sun.value,178)
    cam.lookAt(p)
    cam.updateMatrixWorld()
    uniforms.shadeMatrix.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    renderer.setRenderTarget(target)
    scene.traverse(m=>{
      if(!m.isMesh)return
      m.userData.surface=m.material
      m.material=m.renderOrder===2?canopy:depth
    })
    renderer.render(scene,cam)
    scene.traverse(m=>{if(m.isMesh)m.material=m.userData.surface})
    renderer.setRenderTarget(null)
  }
}
