import * as T from 'three'
import {common, uniform,uniforms} from './sky.js'
import {plantVertex,leafSample} from './shaders.js'

// A single wide view above the roof covers the reflection cone of the rear
// window. Render only the sky and scenery, keeping the car out of its probe.
export function roofReflection(renderer,landscape,sky){
  const probe=new T.PerspectiveCamera(116,1,.35,132)
  const target=new T.WebGLRenderTarget(512,512)
  const vp=new T.Matrix4(),aim=new T.Vector3(),last=new T.Vector3(0,-500,0)
  const dome=sky.clone()
  const domeScene=new T.Scene()
  domeScene.add(dome)
  uniform('roofMap',target.texture)
  uniform('roofVP',vp)
  uniform('roofActive',0)
  let lastTime=-1
  return (car,enabled,refresh)=>{
    uniforms.roofActive.value=enabled?1:0
    if(!enabled)return
    const t=uniforms.clock.value
    if(!refresh&&t-lastTime<.12&&last.distanceToSquared(car.position)<1.76)return
    lastTime=t
    last.copy(car.position)
    probe.position.copy(last)
    probe.position.y+=1.33
    aim.copy(probe.position).addScaledVector(uniforms.ahead.value,-.34)
    aim.y+=1.6
    probe.lookAt(aim)
    probe.updateMatrixWorld()
    vp.multiplyMatrices(probe.projectionMatrix,probe.matrixWorldInverse)
    renderer.setRenderTarget(target)
    renderer.render(landscape,probe)
    const auto=renderer.autoClear
    renderer.autoClear=false
    renderer.render(domeScene,probe)
    renderer.autoClear=auto
    renderer.setRenderTarget(null)
  }
}

// A world-aligned reflection probe at window height. Only scenery and sky
// enter the cube, so the paint shader never samples its own render target.
export function bodyReflection(renderer,landscape,sky){
  const target=new T.WebGLCubeRenderTarget(128,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  const cube=new T.CubeCamera(.32,156,target),dome=sky.clone()
  const last=new T.Vector3(0,-1000,0)
  // At 30 Hz spread the six high-resolution views over two frames. Only
  // expose a complete cube with matching positions and mipmaps to the car.
  const staging=new T.WebGLCubeRenderTarget(384,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  let elapsed=-1,active=false,partial=false
  const capture=(buffer,start)=>{
    cube.updateMatrixWorld()
    for(let i=start;i<start+3;i++){
      buffer.texture.generateMipmaps=i===5
      renderer.setRenderTarget(buffer,i)
      renderer.render(landscape,cube.children[i])
    }
    renderer.setRenderTarget(null)
  }
  uniform('bodyEnv',target.texture)
  return (car,quality,refresh)=>{
    if(quality<2||!car.visible){active=partial=false;return}
    const t=uniforms.clock.value,size=quality===4?384:quality===3?256:128
    const distance=last.distanceToSquared(car.position)
    const full=!active||refresh||size!==target.width||distance>=(quality===4?64:25)
    if(partial&&!full){
      const buffer=uniforms.bodyEnv.value===target.texture?staging:target
      landscape.add(dome)
      capture(buffer,3)
      landscape.remove(dome)
      uniforms.bodyEnv.value=buffer.texture
      partial=false
      return
    }
    if(!full&&t-elapsed<(distance<.12?.64:quality===4?.057:quality===3?.083:.16))return
    if(target.width!==size){
      // CubeTexture.image is an array. Three r174 resizes only the wrapper.
      for(const face of target.texture.image)face.width=face.height=size
      target.setSize(size,size)
    }
    active=true;elapsed=t
    last.copy(car.position);cube.position.copy(last);cube.position.y+=1.36
    landscape.add(dome)
    partial=quality===4&&!full
    if(partial)capture(uniforms.bodyEnv.value===target.texture?staging:target,0)
    else{
      target.texture.generateMipmaps=true
      cube.update(renderer,landscape)
      uniforms.bodyEnv.value=target.texture
    }
    landscape.remove(dome)
  }
}

export function reflections(renderer,scene){
  const target=new T.WebGLRenderTarget(544,304,{depthBuffer:true})
  const mirror=new T.PerspectiveCamera()
  mirror.matrixAutoUpdate=false
  const mat=new T.Matrix4(),projection=new T.Matrix4()
  const Y=new T.Vector3(0,1,0),normal=new T.Vector3()
  const plane=new T.Plane()
  uniform('mirrorTex',target.texture)
  uniform('mirrorVP',projection)
  uniform('mirrorKind',0)
  uniform('surface',new T.Vector4())
  const reflection=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,uniforms,
    vertexShader:`
      attribute vec3 spec;
      varying vec3 col,world;
      varying float kind;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        col=color;kind=spec.x;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:common+`
      varying vec3 col,world;
      varying float kind;
      uniform vec4 surface;
      void main(){
        float height=dot(surface,vec4(world,1.));
        if(height<-.08||kind<.5)discard;
        vec3 rel=world-cameraPosition;
        float d=length(rel);
        vec3 N=normalize(cross(dFdx(world),dFdy(world)));
        vec3 c=col*(shade*.82+light*.65*max(0.,dot(N,sun)));
        if(abs(kind-5.)<.3)c+=col;
        gl_FragColor=vec4(mist(c,rel/d,d),1.);
      }`})
  const forest=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,uniforms,
    vertexShader:plantVertex,
    fragmentShader:common+leafSample+`
      varying vec3 col,world;
      uniform vec4 surface;
      void main(){
        vec4 t=sampleLeaf();
        if((species>5.5&&species<9.5)||t.a<.38||dot(surface,vec4(world,1.))<0.)discard;
        vec3 rel=world-cameraPosition;
        float d=length(rel);
        gl_FragColor=vec4(mist(t.rgb*col*shade,rel/d,d),1.);
      }`})
  let tick=0,lastKind=0
  const clear=new T.Color()
  return (camera,car,high,refresh,city)=>{
    // One small reflection buffer shared by the sea and the flooded road.
    const kind=city?2:!high?0:uniforms.wet.value>.38?2:car.position.y<49?1:0
    uniforms.mirrorKind.value=kind
    if(!kind){lastKind=0;return}
    const cinema=uniforms.detail.value>3.5
    const width=cinema?1024:544
    if(target.width!==width){target.setSize(width,cinema?576:304);refresh=true}
    // Static shore reflections reproject with their saved view matrix.
    // Wet roads also reflect a moving vehicle, so refresh those every frame.
    if(!refresh&&lastKind===kind&&!(cinema&&kind===2||city&&high)&&++tick%2)return
    lastKind=kind
    normal.copy(Y)
    if(kind===2){
      normal.applyQuaternion(car.quaternion)
      plane.setFromNormalAndCoplanarPoint(normal,car.position)
    }else plane.set(Y,0)
    const {x,y,z}=plane.normal,w=plane.constant
    uniforms.surface.value.set(x,y,z,w)
    mat.set(1-2*x*x,-2*x*y,-2*x*z,-2*x*w,
            -2*y*x,1-2*y*y,-2*y*z,-2*y*w,
            -2*z*x,-2*z*y,1-2*z*z,-2*z*w,0,0,0,1)
    camera.updateMatrixWorld(true)
    mirror.matrix.multiplyMatrices(mat,camera.matrixWorld)
    mirror.matrixWorldNeedsUpdate=true
    mirror.updateMatrixWorld(true)
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    projection.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    if(!city)scene.traverse(m=>{
      if(!m.isMesh)return
      m.userData.surface=m.material
      m.material=m.renderOrder===2?forest:reflection
    })
    renderer.getClearColor(clear)
    const a=renderer.getClearAlpha()
    renderer.setRenderTarget(target)
    renderer.setClearColor(0,0)
    renderer.render(city||scene,mirror)
    if(cinema&&kind===2&&car.visible){
      const clearScene=renderer.autoClear
      renderer.autoClear=false
      renderer.render(car,mirror)
      renderer.autoClear=clearScene
    }
    renderer.setRenderTarget(null)
    renderer.setClearColor(clear,a)
    if(!city)scene.traverse(m=>{if(m.isMesh)m.material=m.userData.surface})
  }
}
