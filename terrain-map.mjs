// A seamless cylindrical relief map. Store depth, illumination and snow cover,
// so the same peaks can be lit at noon, at dusk or in a snowstorm.
import { PNG } from 'pngjs'
import { random, mix, clamp, smooth, mod } from './src/track.js'
export function mountains(){
  const W=6144,H=440, out=new PNG({width:W,height:H}), data=out.data, rand=random(42)
  const vals=Float32Array.from({length:256*256},()=>rand()-.5)
  function sample(x,y,k) {
    x/=k; y/=k
    const i=Math.floor(x), j=Math.floor(y)
    const f=smooth(0,1,x-i), g=smooth(0,1,y-j)
    function v(a,b){return vals[(b&255)*256+(mod(a,W/k)&255)]}
    return mix(mix(v(i,j),v(i+1,j),f),mix(v(i,j+1),v(i+1,j+1),f),g)
  }
  for(let l=0;l<4;l++){
    const h=new Float32Array(W), prev=new Float32Array(W), ridge=new Float32Array(W)
    for(let i=0;i<W;i++){
      const v=i*Math.PI*2/W
      const peaks=(.6+.4*Math.sin(v*8+1.4+l*3.45))*(.55+.45*Math.cos(v*5+.5+l*2))
      ridge[i]=[155,102,56,21][l]+[156,83,43,20][l]*peaks+sample(i,400*l+51,192)*[104,78,55,26][l]
      prev[i]=-500
    }
    for(let j=0;j<=248;j++){
      const y=j+378*l
      for(let i=0;i<W;i++){
        const u=i+.32*j+18*sample(i,y,48)
        let n=0
        for(let k=96;k>=1.5;k/=2){
          n+=k**.83*(.24-Math.abs(sample(u,j*.62+200*l,k)))
        }
        h[i]=ridge[i]+n*[2.5,1.65,1,.4][l]-j*[1.74,1.27,.87,.48][l]+(l>1?rand()*2.5:0)
      }
      for(let i=0;i<W;i++){
        const a=h[i], b=prev[i]
        const dx=(h[(i+1)%W]-h[(i+W-1)%W])/2
        const dz=j===0?-.1:a-b
        const light=clamp((dx*.84+.46+dz*.35)/Math.hypot(1,dx,dz))*.86+.14
        const snow=smooth(146,220,a+sample(i,y,12)*37+Math.max(-23,12*dz)+15*rand())*smooth(4.4,.65,Math.abs(dx)*.7-dz*.5)
        for(let r=j===0?0:Math.max(0,Math.floor(a));r<=Math.min(H-1,Math.max(a,b));r++){
          const pos=((H-1-r)*W+i)*4
          if(j===0 || r>=a-1 || j===248){
            data[pos]=[84,133,187,238][l]+Math.floor(13*j/248)
            data[pos+1]=Math.floor(light*255)
            data[pos+2]=Math.floor(snow*255)
            data[pos+3]=255
          }else break
        }
        prev[i]=a
      }
    }
  }
  return PNG.sync.write(out)
}
