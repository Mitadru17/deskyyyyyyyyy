import {useEffect,useLayoutEffect,useRef,useState,useSyncExternalStore} from 'react'
import {conditionLabel,weatherStore} from '../env/weatherProvider'
import type {Saved} from '../state/storage'
import type {UtilityId} from '../state/screen'
import './utility.css'

type MoodKey=Saved['preferences']['lighting']

const MOOD_LIST:{id:MoodKey,label:string,note:string}[]=[
  {id:'late',label:'LATE SHIFT',note:'Balanced night studio'},
  {id:'print',label:'PRINT ROOM',note:'Crisp daylight proof'},
  {id:'after',label:'AFTER HOURS',note:'Magenta & cyan accent'},
  {id:'low',label:'LIGHTS LOW',note:'Dim ambient desk'},
]

const clockFullFmt=new Intl.DateTimeFormat('en-IN',{
  timeZone:'Asia/Kolkata',
  hour:'2-digit',
  minute:'2-digit',
  second:'2-digit',
  hourCycle:'h23',
})

const clockDateFmt=new Intl.DateTimeFormat('en-IN',{
  timeZone:'Asia/Kolkata',
  weekday:'long',
  day:'2-digit',
  month:'long',
  year:'numeric',
})

type Props={
  utility:UtilityId
  bottleLive:boolean
  lighting:MoodKey
  brightness:number
  hydrationMin:number
  setLighting:(m:MoodKey)=>void
  setBrightness:(b:number)=>void
  setHydrationMin:(m:number)=>void
  exit:()=>void
}

export function UtilityPanel({utility,bottleLive,lighting,brightness,hydrationMin,setLighting,setBrightness,setHydrationMin,exit}:Props){
  const dialog=useRef<HTMLDialogElement>(null)
  const [now,setNow]=useState(()=>new Date())
  const weather=useSyncExternalStore(weatherStore.subscribe,weatherStore.getSnapshot)

  useLayoutEffect(()=>{
    const el=dialog.current!
    el.showModal()
    return ()=>el.close()
  },[])

  useEffect(()=>{
    if(utility!=='clock')return
    const id=window.setInterval(()=>setNow(new Date()),1000)
    return ()=>window.clearInterval(id)
  },[utility])

  const weatherBadge=weather.tempC!==null
    ?`${weather.tempC}°C · ${weather.status==='stale'?'LAST KNOWN':conditionLabel(weather.condition)}`
    :'TEMP — / WEATHER UNAVAILABLE'

  return <dialog ref={dialog} className="utility-panel" data-utility={utility} data-bottle-live={bottleLive||undefined}
    aria-label={utility==='clock'?'Bengaluru desk clock':utility==='water_bottle'?'Hydration reminder':'RGB lighting pad'}
    onClick={e=>{if(e.target===dialog.current)exit()}}
    onKeyDown={e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(!e.repeat)exit()}
    }}
    onCancel={e=>{e.preventDefault();exit()}}>
    {bottleLive&&<div className="bottle-return"><button type="button" className="utility-close" onClick={exit}>← Back to desk</button></div>}
    <div className="utility-head">
      <strong>{utility==='clock'?'DESK CLOCK · BENGALURU':utility==='water_bottle'?'WATER BOTTLE · HYDRATION':'RGB PAD · LIGHTING MOOD'}</strong>
      {!bottleLive&&<button className="utility-close" onClick={exit} aria-label="Back to desk">← Back to desk</button>}
    </div>
    {utility==='water_bottle'?<div className="utility-body" data-testid="hydration-panel">
      <div className="clock-readout" style={{background:'#131d21',color:'#62eaff'}}>
        <div className="clock-digits bottle-message">HYDRATE. THEN ONE MORE DRAFT.</div>
        <div className="clock-meta">REUSABLE DESK BOTTLE · SESSION-LOCAL REMINDER</div>
      </div>
      <div className="rgb-grid" role="group" aria-label="Hydration interval">
        {[0,15,30,45].map(m=><button key={m} className="rgb-mood" data-hydration-min={m}
          aria-pressed={hydrationMin===m} onClick={()=>setHydrationMin(m)}>
          <span>{m===0?'OFF':`${m} MIN`}</span>
          <small>{m===0?'No reminder':'Gentle desk toast'}</small>
        </button>)}
      </div>
      <small>Session-local only. Zero browser notifications or background tracking.</small>
    </div>:utility==='clock'?<div className="utility-body">
      <div className="clock-readout">
        <div className="clock-digits" data-testid="clock-time">{clockFullFmt.format(now)}</div>
        <div className="clock-meta">{clockDateFmt.format(now)}</div>
        <div className="clock-meta">ASIA/KOLKATA · UTC+05:30 · {weather.dayPhase.toUpperCase()}</div>
      </div>
      <div className="clock-weather">
        <span>BENGALURU WEATHER</span>
        <b>{weatherBadge}</b>
      </div>
      <small>{weather.source.startsWith('Open-Meteo')?<a href="https://open-meteo.com/">{weather.source}</a>:weather.source}</small>
    </div>:<div className="utility-body">
      <div className="rgb-grid" role="group" aria-label="Lighting moods">
        {MOOD_LIST.map(m=><button key={m.id} className="rgb-mood" data-mood={m.id}
          aria-pressed={lighting===m.id} onClick={()=>setLighting(m.id)}>
          <span>{m.label}</span>
          <small>{m.note}</small>
        </button>)}
      </div>
      <label className="rgb-slider">
        <span>INTENSITY: {Math.round(brightness*100)}%</span>
        <input type="range" min={40} max={140} value={Math.round(brightness*100)}
          onChange={e=>setBrightness(Number(e.target.value)/100)}/>
      </label>
      <div className="rgb-actions">
        <button className="rgb-reset" onClick={()=>{setLighting('late');setBrightness(1)}}>Reset default</button>
        <small>Saved locally · Optional utility</small>
      </div>
    </div>}
  </dialog>
}
