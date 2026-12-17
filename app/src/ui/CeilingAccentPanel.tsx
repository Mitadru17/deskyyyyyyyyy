import {useLayoutEffect,useRef} from 'react'
import type {CeilingAccent,CeilingMode} from '../state/ceilingAccent'

const modes:[CeilingMode,string][]=[['off','Off'],['solid','Single color'],['breathe','Breathe'],['rgb','RGB cycle']]
export function CeilingAccentPanel({value,onChange,close}:{value:CeilingAccent;onChange:(value:CeilingAccent)=>void;close:()=>void}){
  const ref=useRef<HTMLDialogElement>(null)
  useLayoutEffect(()=>{
    const dialog=ref.current!
    dialog.showModal()
    return ()=>dialog.close()
  },[])
  return <dialog ref={ref} className="utility-panel ceiling-controls" aria-labelledby="ceiling-accents"
    onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===ref.current)close()}}>
    <div className="utility-head"><strong id="ceiling-accents">Ceiling LED strips</strong>
      <button type="button" className="utility-close" onClick={close}>← Back to room</button></div>
    <div className="utility-body">
      <p>Set the border lights independently of the ceiling light and floor lamp.</p>
      <div className="rgb-grid" role="group" aria-label="Ceiling LED mode">
        {modes.map(([mode,label])=><button type="button" key={mode} className="rgb-mood" aria-pressed={value.mode===mode}
          onClick={()=>onChange({...value,mode})}>{label}</button>)}
      </div>
      <label className="ceiling-color">Choose a color <input type="color" aria-label="Ceiling strip color" value={value.color}
        onChange={e=>onChange({...value,color:e.target.value,mode:value.mode==='breathe'?'breathe':'solid'})}/></label>
      <label className="rgb-slider"><span>Brightness: {Math.round(value.brightness*100)}%</span>
        <input type="range" min={0} max={100} value={Math.round(value.brightness*100)}
          onChange={e=>onChange({...value,brightness:Number(e.target.value)/100})}/></label>
      <small>Saved on this device. Reduced motion keeps colors static.</small>
    </div>
  </dialog>
}
