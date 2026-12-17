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
    {accessory?<div className="utility-body">
      <p>Adjust this accessory without changing the room lights.</p>
      <div className="rgb-grid" role="group" aria-label={title+' colors'}>
        {(Object.entries(accessoryColors) as [AccessoryColor,string][]).map(([name,color])=>
          <button key={name} type="button" className="rgb-mood"
            aria-pressed={accessories[accessory]===name}
            onClick={()=>setAccessoryColor(accessory,name)}>
            <span><i className="accessory-swatch" style={{background:color}} aria-hidden="true"/> {name.toUpperCase()}</span>
          </button>)}
      </div>
      <button type="button" className="rgb-reset" onClick={()=>setAccessoryColor(accessory,null)}>Match room mood</button>
    </div>:utility==='water_bottle'?<div className="utility-body" data-testid="hydration-panel">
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
      <div className="rgb-pad-visual" aria-hidden="true" style={{
        '--tone-a':moodArtwork[lighting][0],'--tone-b':moodArtwork[lighting][1],'--tone-c':moodArtwork[lighting][2],'--tone-opacity':Math.min(1,brightness*.76)
      } as React.CSSProperties}>
        <span>LIGHT STUDY <b>01</b></span><strong>{MOOD_LIST.find(m=>m.id===lighting)?.label}</strong>
        <svg viewBox="0 0 330 68" fill="none"><path d="M0 52C38 16 68 62 110 35s60-23 96-2 85 10 124-18M0 60c38-36 68 10 110-17s60-23 96-2 85 10 124-18M0 43C38 7 68 53 110 26s60-23 96-2 85 10 124-18M0 34C38-2 68 44 110 17s60-23 96-2 85 10 124-18" stroke="currentColor" strokeWidth="1.2"/></svg>
        <i/><i/><i/>
      </div>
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
