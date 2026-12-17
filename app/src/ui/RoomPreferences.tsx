import {useLayoutEffect,useRef} from 'react'
import type {GraphicsQuality} from '../state/storage'
import type {RoomAction,RoomSettings} from '../scene/roomInteractions'
import './room-preferences.css'

export type RoomActionPanel={state:RoomSettings;toggle:(id:RoomAction)=>void}
type Props={close:()=>void;quality:GraphicsQuality;setQuality:(value:GraphicsQuality)=>void;reduceMotion:boolean;toggleMotion:()=>void;sound:boolean;toggleSound:()=>void;ceilingOn:boolean;toggleCeiling:()=>void;lampOn:boolean;toggleLamp:()=>void;actions:RoomActionPanel|null}
export function RoomPreferences(p:Props){
  const dialog=useRef<HTMLDialogElement>(null)
  useLayoutEffect(()=>{const el=dialog.current!;el.showModal();return ()=>el.close()},[])
  const options=[['lite','Lite','Lower resolution and fewer ambient updates.'],['auto','Balanced','Adjusts when camera motion slows.'],['high','High detail','Sharper on larger displays.']] as const
  return <dialog className="room-preferences" ref={dialog} aria-labelledby="room-preferences-title"
    onCancel={e=>{e.preventDefault();p.close()}} onClick={e=>{if(e.target===dialog.current)p.close()}}>
    <div className="room-preferences-inner">
      <div className="preferences-head"><div><small>MURY / ROOM ARCHIVE</small><h2 id="room-preferences-title">Room settings</h2></div>
        <button type="button" onClick={p.close} aria-label="Close room settings">×</button></div>
      <fieldset className="graphics-options"><legend>Graphics</legend>
       {options.map(([id,label,note])=><label key={id}><input type="radio" name="graphics-quality" value={id} checked={p.quality===id} onChange={()=>p.setQuality(id)}/>
        <span><strong>{label}</strong><small>{note}</small></span></label>)}
      </fieldset>
      <div className="preferences-toggles">
         <button type="button" aria-pressed={p.reduceMotion} onClick={p.toggleMotion}>Reduce motion</button>
         <button type="button" aria-pressed={p.sound} onClick={p.toggleSound}>Sound effects</button>
         <button type="button" aria-pressed={p.ceilingOn} onClick={p.toggleCeiling}>Ceiling light</button>
         <button type="button" aria-pressed={p.lampOn} onClick={p.toggleLamp}>Floor lamp</button>
         {p.actions&&<>
           <button type="button" aria-pressed={p.actions.state.ac} onClick={()=>p.actions?.toggle('ac')}>Air conditioner</button>
           <button type="button" aria-pressed={p.actions.state.pillow} onClick={()=>p.actions?.toggle('pillow')}>Move cushion</button>
         </>}
      </div>
    </div>
  </dialog>
}
