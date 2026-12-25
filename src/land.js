import * as T from 'three'
import { sceneryMaterial, plantMaterial, lightMaterial } from './shaders.js'
import {chunk,track} from './track.js'
import {origin,tileSize,key,tile} from './network.js'
import {district} from './world.js'
import {generate} from './geometry.js'

export class Landscape {
  map=6
  scene=new T.Scene()
  pieces=new Map()
  material=sceneryMaterial()
  foliage=plantMaterial()
  glows=lightMaterial()
  last=NaN
  worker=null
  pending=new Map()
  constructor(){
    if(typeof Worker==='undefined'||typeof TERRAIN_WORKER==='undefined')return
    const url=URL.createObjectURL(new Blob([TERRAIN_WORKER],{type:'text/javascript'}))
    try {
      this.worker=new Worker(url)
      this.worker.onmessage=({data:{id,level,data,map}})=>{
        if(map!==this.map||this.pending.get(id)!==level)return
        this.pending.delete(id)
        this.install(id,level,data)
      }
      this.worker.onerror=e=>{
        e.preventDefault()
        this.worker?.terminate()
        this.worker=null
        this.pending.clear()
        this.last=NaN
      }
    }catch{this.worker=null}
    finally{URL.revokeObjectURL(url)}
  }
  install(id,level,data){
    const group=new T.Group(),items=[]
    if(this.map===6){
      const {x,z}=track(id*chunk)
      group.position.set(x,0,z)
    }else{
      const [x,z]=origin(id)
      group.position.set(x,0,z)
    }
    for(const {mesh,p,foliage,glow,blades,...it} of data){
      const geometry=new T.BufferGeometry()
      geometry.setAttribute('position',new T.BufferAttribute(mesh.pos,3))
      geometry.setAttribute('color',new T.BufferAttribute(mesh.color,3,true))
      geometry.setAttribute('spec',new T.BufferAttribute(mesh.spec,3))
      const m=glow?new T.Points(geometry,this.glows):new T.Mesh(geometry,foliage?this.foliage:this.material)
      // The individual grass blades are smaller than a reflection texel.
      if(blades)m.layers.set(2)
      if(glow){m.layers.set(1);m.renderOrder=1010}
      if(foliage){geometry.computeBoundingSphere();geometry.boundingSphere.radius+=22;m.renderOrder=2}
      if(p){m.position.set(...p);items.push({p,m,...it})}
      group.add(m)
    }
    const prev=this.pieces.get(id)
    if(prev)this.dispose(id,prev)
    this.pieces.set(id,{group,level,items})
    this.scene.add(group)
    if(level>=2)this.shadeDirty=true
  }
  dispose(id,piece){
    this.scene.remove(piece.group)
    piece.group.children.forEach(m=>m.geometry.dispose())
    this.pieces.delete(id)
  }
  clear(){
    this.pending.clear()
    for(const [id,piece] of this.pieces)this.dispose(id,piece)
    this.last=NaN
  }
  updateArea(pos,quality,all=false){
    const cell=key(Math.floor(pos.x/40),Math.floor(pos.z/40))
    if(cell===this.last&&this.quality===quality&&!all)return
    this.quality=quality
    const range=[340,465,610,785,890][quality],radius=Math.ceil(range/tileSize)
    const cx=Math.floor(pos.x/tileSize),cz=Math.floor(pos.z/tileSize)
    const wanted=new Map()
    for(let dx=-radius;dx<=radius;dx++)for(let dz=-radius;dz<=radius;dz++){
      const x=cx+dx,z=cz+dz
      const d=Math.hypot(Math.max(0,Math.abs((x+.5)*tileSize-pos.x)-80),Math.max(0,Math.abs((z+.5)*tileSize-pos.z)-80))
      if(d>range)continue
      const level=d<96?Math.max(1,quality):d<[126,186,238,298,325][quality]?1:0
      wanted.set(key(x,z),{d,level})
    }
    for(const id of this.pending.keys())if(!wanted.has(id))this.pending.delete(id)
    for(const [id,piece] of this.pieces)if(!wanted.has(id))this.dispose(id,piece)
    let built=0
    for(const [id,{d,level}] of [...wanted].sort((a,b)=>a[1].d-b[1].d)){
      const prev=this.pieces.get(id)
      if(prev?.level===level){this.pending.delete(id);continue}
      if((all&&d<122)||(!prev&&d<42)||!this.worker){
        if(!all&&built&&!this.worker){this.last=NaN;return}
        this.pending.delete(id)
        this.install(id,level,district(id,level,this.map))
        built++
      }else if(this.pending.get(id)!==level){
        this.pending.set(id,level)
        this.worker.postMessage({id,level,map:this.map})
      }
    }
    this.last=cell
  }
  update(s,quality,all=false){
    const center=Math.floor(s/chunk),back=quality===4?5:quality?4:3,front=quality===4?14:quality?11:8
    if(this.last===center&&this.quality===quality&&!all)return false
    this.quality=quality
    let built=0
    if(all)this.pending.clear()
    for(const id of this.pending.keys())if(id<center-back||id>center+front)this.pending.delete(id)
    for(const [id,piece] of this.pieces)if(id<center-back||id>center+front)this.dispose(id,piece)
    for(let i=-back;i<=front;i++){
      const id=center+i
      const prev=this.pieces.get(id)
      const level=quality===4&&i>=-1&&i<=1?4:(i>=-1&&i<=(quality?1:0))?2:i>=-2&&i<=(quality?3:2)?1:0
      if(prev?.level===level){this.pending.delete(id);continue}
      if(!all&&this.worker){
        if(this.pending.get(id)!==level){
          this.pending.set(id,level)
          this.worker.postMessage({id,level,map:this.map})
        }
        continue
      }
      if(built&&!all)return true
      this.install(id,level,generate(id*chunk,level,this.map))
      built++
    }
    this.last=center
    return !!built
  }
  animate(time){
    for(const {items} of this.pieces.values())for(const it of items){
      if(it.bob!==undefined)it.m.position.y=it.p[1]+2*Math.sin(it.bob+time*.24)
      else it.m.rotation.z=it.rot+time*.47
    }
  }
}
