import {useEffect,useSyncExternalStore} from 'react'
import {audioEngine} from '../audio/audioEngine'
import type {Id} from '../catalog'
import './shelf.css'

const SHELF_LINKS:{id:Id,label:string}[]=[
  {id:'star_plush',label:'Star'},
  {id:'gojo',label:'Gojo'},
  {id:'cat_plush',label:'Cat'},
  {id:'clock',label:'Clock'},
  {id:'perfume',label:'Perfume'},
]

type Props={
  onPick:(id:Id)=>void
  onExit:()=>void
  onVolumeSave:(v:number)=>void
}

export function ShelfBar({onPick,onExit,onVolumeSave}:Props){
  const audio=useSyncExternalStore(audioEngine.subscribe,audioEngine.getSnapshot)

  useEffect(()=>{
    const btn=document.querySelector<HTMLElement>('.shelf-back')
    btn?.focus({preventScroll:true})
    function onKey(e:KeyboardEvent){
      if(e.key==='Escape'){
        e.preventDefault()
        e.stopPropagation()
        if(!e.repeat)onExit()
      }
    }
    window.addEventListener('keydown',onKey)
    return ()=>window.removeEventListener('keydown',onKey)
  },[onExit])

  return <div className="shelf-hud" role="region" aria-label="Wall shelves exploration">
    <div className="shelf-top">
      <div className="shelf-tag">WALL SHELVES · SELECT AN ITEM OR USE SPEAKER KNOBS</div>
      <button className="shelf-back" onClick={onExit}>← Back to room</button>
    </div>
    <div className="shelf-bottom">
      <div className="shelf-picks" role="group" aria-label="Shelf objects">
        {SHELF_LINKS.map(item=><button key={item.id} className="shelf-item-btn" data-shelf-item={item.id}
          onClick={()=>onPick(item.id)}>{item.label} ↗</button>)}
      </div>
      <div className="speaker-deck" role="group" aria-label="Shelf speaker controls">
        <button className="shelf-knob-btn" data-speaker-power aria-pressed={audio.actualPlaying}
          onClick={()=>{audioEngine.playSfx('knob');audioEngine.togglePlay()}}>
          {audio.actualPlaying?'❚❚ Pause':'▶ Play'}
        </button>
        <label className="speaker-vol-wrap">
          <span>VOL {Math.round(audio.volume*100)}%</span>
          <input className="shelf-slider" data-speaker-volume type="range" min={0} max={100}
            value={Math.round(audio.volume*100)}
            onChange={e=>{
              const v=Number(e.target.value)/100
              audioEngine.setVolume(v)
              onVolumeSave(v)
            }}/>
        </label>
        <span className="speaker-status" data-playing={audio.actualPlaying} data-testid="speaker-status">
          {audio.actualPlaying?`PLAYING: ${audio.trackTitle??'TRACK'}`:(audio.error??audio.status.toUpperCase())}
        </span>
      </div>
    </div>
  </div>
}
