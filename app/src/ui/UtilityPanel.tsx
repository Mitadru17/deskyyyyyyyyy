import {accessoryColors,isAccessory,type AccessoryColors,type AccessoryColor,type AccessoryId} from '../state/accessoryColors'
import {useEffect,useLayoutEffect,useRef,useState,useSyncExternalStore} from 'react'
import {conditionLabel,weatherStore} from '../env/weatherProvider'
import type {Saved} from '../state/storage'
import type {Focus,UtilityId} from '../state/screen'
import {TURN_STEP,useInspectionTurn} from './useInspectionTurn'
import './utility.css'

type MoodKey=Saved['preferences']['lighting']
const moodArtwork:Record<MoodKey,[string,string,string]>={late:['#66a9ff','#b683ff','#f89ad6'],print:['#b0e1ff','#f5f8fb','#ffcc9e'],after:['#f257bd','#9460f9','#56dcf0'],low:['#3e5596','#65518e','#a5749e']}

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
  focus:Focus
  bottleLive:boolean
  accessories:AccessoryColors
  setAccessoryColor:(id:AccessoryId,color:AccessoryColor|null)=>void
  lighting:MoodKey
  brightness:number
  hydrationMin:number
  setLighting:(m:MoodKey)=>void
  setBrightness:(b:number)=>void
  setHydrationMin:(m:number)=>void
  exit:()=>void
}

export function UtilityPanel({utility,focus,bottleLive,accessories,setAccessoryColor,lighting,brightness,hydrationMin,setLighting,setBrightness,setHydrationMin,exit}:Props){
  const dialog=useRef<HTMLDialogElement>(null)
  const bottleTurn=useInspectionTurn(focus,true,bottleLive)
  const {angle,ready,turn}=bottleTurn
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

  const accessory=isAccessory(utility)?utility:null
  const tuned=accessory?accessories[accessory]:null
  const tone=tuned?accessoryColors[tuned]:moodArtwork[lighting][0]
  const title=accessory?(accessory==='controller_dock'?'Controller dock RGB':'Headphone stand RGB')
    :utility==='clock'?'Bengaluru desk clock':utility==='water_bottle'?'Water bottle and hydration':'RGB lighting pad'
  const weatherBadge=weather.tempC!==null
    ?`${weather.tempC}°C · ${weather.status==='stale'?'LAST KNOWN':conditionLabel(weather.condition)}`
    :'TEMP — / WEATHER UNAVAILABLE'

  return <dialog ref={dialog} className="utility-panel" data-utility={utility} data-bottle-live={bottleLive||undefined}
    aria-label={title}
    onClick={e=>{if(!bottleLive&&e.target===dialog.current)exit()}}
    onKeyDown={e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(!e.repeat)exit()}
      else if(bottleLive)bottleTurn.onKeyDown(e)
    }}
    onCancel={e=>{e.preventDefault();exit()}}>
    {bottleLive&&<>
      <div className="turn-area bottle-turn-area" {...bottleTurn.surface}
        role="img" aria-label="Water bottle. Drag or use arrow keys to turn. Home resets the view."/>
      <div className="bottle-turn-buttons" role="group" aria-label="Rotation" data-yaw={angle.yaw} data-pitch={angle.pitch}>
        <button type="button" disabled={!ready||angle.yaw<=-65} onClick={()=>turn(angle.yaw-TURN_STEP,angle.pitch)}>← Rotate left</button>
        <button type="button" disabled={!ready||angle.yaw>=65} onClick={()=>turn(angle.yaw+TURN_STEP,angle.pitch)}>Rotate right →</button>
      </div>
    </>}
    {bottleLive&&<div className="bottle-return"><button type="button" className="utility-close" onClick={exit}>← Back to desk</button></div>}
    <div className="utility-head">
      <strong>{title}</strong>
      {!bottleLive&&<button className="utility-close" onClick={exit} aria-label="Back to desk">← Back to desk</button>}
    </div>
    {accessory?<div className="utility-body lumen-console" style={{'--signal':tone} as React.CSSProperties}>
      <div className="signal-face">
        <svg aria-hidden="true" viewBox="0 0 54 54" fill="none">
          {accessory==='controller_dock'?<path d="M13 22h28l6 14-5 4-10-6H22l-10 6-5-4 6-14zm6 3v8m-4-4h8m12 0h1m4-4h1M16 46h22"/>:
            <path d="M11 29v-6a16 16 0 0 1 32 0v6m-32-4H6v11h9V25h-4zm32 0h5v11h-9V25h4zM27 33v12m-11 0h22"/>}
        </svg>
        <div><small>{accessory==='controller_dock'?'DOCK / CHARGE BASE':'STAND / AUDIO BAY'}</small>
          <strong>{tuned?tuned==='off'?'Lights off':tuned[0].toUpperCase()+tuned.slice(1):'Room sync'}</strong></div>
      </div>
      <div className="signal-selection" role="group" aria-label={title+' colors'}>
        {(Object.entries(accessoryColors) as [AccessoryColor,string][]).map(([name,color])=>
          <button key={name} type="button" aria-pressed={tuned===name} aria-label={name.toUpperCase()}
            onClick={()=>setAccessoryColor(accessory,name)}>
            <i style={{'--tone':color} as React.CSSProperties}/><span>{name}</span>
          </button>)}
      </div>
      <button type="button" className="sync-switch" aria-pressed={tuned===null} onClick={()=>setAccessoryColor(accessory,null)}>Match room mood <i aria-hidden="true"/></button>
    </div>:utility==='water_bottle'?<div className="utility-body hydration-console" data-testid="hydration-panel">
      <div className="hydrate-hero">
        <div className="hydrate-symbol" aria-hidden="true"><svg viewBox="0 0 52 52"><path d="M26 6c-4 9-13 17-13 26a13 13 0 0 0 26 0C39 23 30 15 26 6z"/><path d="M19 33c1 3 3 5 6 6" /></svg></div>
        <div><small>THE WATER BREAK</small><strong>Refill, reset, then keep going.</strong></div>
      </div>
      <div className="hydrate-interval"><strong>Remind me in</strong><div role="group" aria-label="Hydration interval">
        {[0,15,30,45].map(m=><button key={m} data-hydration-min={m} type="button"
          aria-pressed={hydrationMin===m} onClick={()=>setHydrationMin(m)}>{m===0?'Off':`${m} min`}</button>)}
      </div></div>
      <small>Reminders stay in this tab.</small>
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
    </div>:<div className="utility-body lumen-console pad-console">
      <div className="rgb-pad-visual" aria-hidden="true" style={{
        '--tone-a':moodArtwork[lighting][0],'--tone-b':moodArtwork[lighting][1],'--tone-c':moodArtwork[lighting][2],'--tone-opacity':Math.min(1,brightness*.76)
      } as React.CSSProperties}>
        <span>LIGHT STUDY <b>01</b></span><strong>{MOOD_LIST.find(m=>m.id===lighting)?.label}</strong>
        <svg viewBox="0 0 330 68" fill="none"><path d="M0 52C38 16 68 62 110 35s60-23 96-2 85 10 124-18M0 60c38-36 68 10 110-17s60-23 96-2 85 10 124-18M0 43C38 7 68 53 110 26s60-23 96-2 85 10 124-18M0 34C38-2 68 44 110 17s60-23 96-2 85 10 124-18" stroke="currentColor" strokeWidth="1.2"/></svg>
        <i/><i/><i/>
      </div>
      <div className="scene-list" role="group" aria-label="Lighting moods">
        {MOOD_LIST.map(m=><button key={m.id} className="scene-option" data-mood={m.id} style={{'--tone':moodArtwork[m.id][0]} as React.CSSProperties}
          aria-pressed={lighting===m.id} onClick={()=>setLighting(m.id)}>
          <i aria-hidden="true"/><span>{m.label}<small>{m.note}</small></span><em aria-hidden="true">✓</em>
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
