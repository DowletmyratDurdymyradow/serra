import {district} from './world.js'
import {generate} from './geometry.js'
import {chunk} from './track.js'

// Transfer ownership of typed arrays to the rendering thread without copying.
self.onmessage=({data:{id,level,map}})=>{
  const data=map===6?generate(id*chunk,level):district(id,level,map)
  const buffers=data.flatMap(({mesh})=>[mesh.pos.buffer,mesh.spec.buffer,mesh.color.buffer])
  self.postMessage({id,level,map,data},buffers)
}
