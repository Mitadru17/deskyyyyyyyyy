import type * as T from 'three'

// Dimensions and rows of the existing 68-key GLB, not a generic key map.
export const keyLayout=[
  [["Escape",0.0,1.0],["Digit1",1.0,1.0],["Digit2",2.0,1.0],["Digit3",3.0,1.0],["Digit4",4.0,1.0],["Digit5",5.0,1.0],["Digit6",6.0,1.0],["Digit7",7.0,1.0],["Digit8",8.0,1.0],["Digit9",9.0,1.0],["Digit0",10.0,1.0],["Minus",11.0,1.0],["Equal",12.0,1.0],["Backspace",13.0,2.0],["Insert",15.0,1.0]],
  [["Tab",0.0,1.5],["KeyQ",1.5,1.0],["KeyW",2.5,1.0],["KeyE",3.5,1.0],["KeyR",4.5,1.0],["KeyT",5.5,1.0],["KeyY",6.5,1.0],["KeyU",7.5,1.0],["KeyI",8.5,1.0],["KeyO",9.5,1.0],["KeyP",10.5,1.0],["BracketLeft",11.5,1.0],["BracketRight",12.5,1.0],["Backslash",13.5,1.5],["Delete",15.0,1.0]],
  [["CapsLock",0.0,1.75],["KeyA",1.75,1.0],["KeyS",2.75,1.0],["KeyD",3.75,1.0],["KeyF",4.75,1.0],["KeyG",5.75,1.0],["KeyH",6.75,1.0],["KeyJ",7.75,1.0],["KeyK",8.75,1.0],["KeyL",9.75,1.0],["Semicolon",10.75,1.0],["Quote",11.75,1.0],["Enter",12.75,2.25],["PageUp",15.0,1.0]],
  [["ShiftLeft",0.0,2.25],["KeyZ",2.25,1.0],["KeyX",3.25,1.0],["KeyC",4.25,1.0],["KeyV",5.25,1.0],["KeyB",6.25,1.0],["KeyN",7.25,1.0],["KeyM",8.25,1.0],["Comma",9.25,1.0],["Period",10.25,1.0],["Slash",11.25,1.0],["ShiftRight",12.25,1.75],["ArrowUp",14.0,1.0],["PageDown",15.0,1.0]],
  [["ControlLeft",0.0,1.25],["MetaLeft",1.25,1.25],["AltLeft",2.5,1.25],["Space",3.75,6.25],["AltRight",10.0,1.0],["Fn",11.0,1.0],["ControlRight",12.0,1.0],["ArrowLeft",13.0,1.0],["ArrowDown",14.0,1.0],["ArrowRight",15.0,1.0]],
] as const
const width=.422, depth=.133
type Binding={position:T.BufferAttribute;rest:Float32Array;keys:Map<string,number[]>}
type Stroke={at:number;release:number}
const presses=new Map<string,Stroke>()
const callbacks=new Set<()=>void>()
const keyCodes=new Set<string>(keyLayout.flatMap(row=>row.map(([code])=>code)))
const announce=()=>callbacks.forEach(fn=>fn())
export function tapKey(code:string,now=performance.now()){
  if(!keyCodes.has(code))return
  presses.set(code,{at:now,release:now+66})
  announce()
}
export function releaseKeys(){presses.clear();announce()}
export function onKeyMotion(fn:()=>void){callbacks.add(fn);return ()=>{callbacks.delete(fn)}}
export function grossWpm(characters:number,elapsedMs:number){
  // One second of measured input prevents meaningless first-keystroke spikes.
  // Every measured run uses the actual interval, without clipping its score.
  if(!Number.isFinite(characters)||!Number.isFinite(elapsedMs)||characters<=0||elapsedMs<1000)return 0
  return Math.round(characters*12000/elapsedMs)
}
export function bindKeyboardCaps(root:T.Object3D){
  const bindings:Binding[]=[]
  const caps=root.getObjectByName('keycaps_68')
  caps?.traverse(o=>{
    const mesh=o as T.Mesh
    if(!mesh.isMesh)return
    const position=mesh.geometry.getAttribute('position') as T.BufferAttribute
    const keys=new Map<string,number[]>()
    const rest=new Float32Array(position.count)
    for(let i=0;i<position.count;i++){
      rest[i]=position.getY(i)
      const row=Math.floor((position.getZ(i)+depth/2)/depth*5)
      const x=(position.getX(i)+width/2)/width*16
      const cap=keyLayout[row]?.find(([,start,w])=>x>=start&&x<start+w)
      if(!cap)continue
      const list=keys.get(cap[0])??[]
      list.push(i);keys.set(cap[0],list)
    }
    bindings.push({position,rest,keys})
  })
  let last=new Set<string>()
  function update(now:number,reduced:boolean){
    const alive=new Set<string>()
    for(const b of bindings){
      let dirty=false
      for(const [key,ids] of b.keys){
        const hit=presses.get(key)
        const progress=hit?(now>hit.release?Math.max(0,1-(now-hit.release)/100):Math.min(1,.7+(now-hit.at)/40)):0
        if(!progress&&!last.has(key))continue
        dirty=true
        if(progress)alive.add(key)
        for(const i of ids)b.position.setY(i,b.rest[i]-.0051*(reduced&&progress?1:progress))
      }
      if(dirty)b.position.needsUpdate=true
    }
    for(const [key,stroke] of presses)if(now>stroke.release+100)presses.delete(key)
    last=alive
    return presses.size>0
  }
  function reset(){
    for(const {position,rest,keys} of bindings){
      for(const ids of keys.values())for(const i of ids)position.setY(i,rest[i])
      position.needsUpdate=true
    }
    last.clear()
  }
  return {update,reset,keys:new Set(bindings.flatMap(b=>[...b.keys.keys()]))}
}
