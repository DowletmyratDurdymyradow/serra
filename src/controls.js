import {clamp} from './track.js'

// Keep even a complete press/release between rendered frames for one tick.
export class DriveKeys extends Set {
  pending=new Set()
  add(key){
    if(!super.has(key))this.pending.add(key)
    return super.add(key)
  }
  clear(){this.pending.clear();super.clear()}
  active(key){return this.has(key)||this.pending.has(key)}
}

export function readControls(keys,pad=navigator.getGamepads?.()?.[0]){
  const held=(...a)=>a.some(k=>keys.active(k))?1:0
  let stick=0,rt=0,lt=0,hand=0
  if(pad?.mapping==='standard'){
    const axis=pad.axes[0]||0
    stick=Math.sign(axis)*clamp((Math.abs(axis)-.12)/.88)**1.38
    rt=clamp((pad.buttons[7].value-.04)/.96)
    lt=clamp((pad.buttons[6].value-.04)/.96)
    hand=pad.buttons[0].pressed?1:0
  }
  return [
    held('KeyW','ArrowUp')||rt,held('KeyS','ArrowDown')||lt,
    held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')||stick,
    held('Space')||hand
  ]
}
