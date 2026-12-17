import {RoomPreferences,type RoomActionPanel} from './ui/RoomPreferences'
import {CeilingAccentPanel} from './ui/CeilingAccentPanel'
import {isAccessory} from './state/accessoryColors'
import { Component, lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { targets, isSetup, lookup, type Id } from './catalog'
import type { Projection } from './view'
import still from './still.json'
import clips from './clips.json'
import './style.css'
import './boot.css'
import {isDisplay,isUtility,useFocus} from './state/screen'
import {Inspector,PrintField} from './ui/Inspector'
import {UtilityPanel} from './ui/UtilityPanel'
import {ShelfBar} from './ui/ShelfBar'
import {PosterBar} from './ui/PosterBar'
import {audioEngine} from './audio/audioEngine'
import {weatherStore} from './env/weatherProvider'
import {storyFor} from './stories'
import {DesktopScreen} from './apps/DesktopScreen'
import {useBoot} from './state/useBoot'
import type {RoomFocus} from './scene/roomFocus'
import type {Mood} from './lighting'
import type {Saved} from './state/storage'
import {masks,papers,objective,power,wipe,threshold,type Paper} from './state/boot'
import {Ticket,Markers,wipeNames} from './Objective'

const Stage=lazy(()=>import('./Stage'))
const MOOD_MAP:Record<Saved['preferences']['lighting'],Mood>={
  late:'late_shift',
  print:'print_room',
  after:'after_hours',
  low:'lights_low',
}

function hasWebGL(){
  if(new URLSearchParams(location.search).has('fallback'))return false
  const probe=document.createElement('canvas').getContext('webgl2')
  probe?.getExtension('WEBGL_lose_context')?.loseContext()
  return !!probe
}
class Recovery extends Component<{children:ReactNode,fail:()=>void}> {
  state={failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  componentDidCatch(){this.props.fail()}
  render(){return this.state.failed?null:this.props.children}
}

function Title(){
  return <div className="headline" aria-hidden="true">MY DESK.<br/><span>MY WORLD.</span>
    <svg viewBox="0 0 234 48">
      <path d="M10 26 Q60 5 208 8 L139 17" fill="none" stroke="white" strokeLinecap="round" strokeWidth="3"/>
      <g transform="translate(209 24) rotate(-14)">
        <circle r="21" fill="#e7ff38" stroke="black" strokeWidth="2"/>
        <ellipse cx="-6" cy="-5" rx="2" ry="5"/><ellipse cx="6" cy="-5" rx="2" ry="5"/>
        <path d="M-13 3Q0 22 13 3" stroke="black" strokeWidth="2.5" fill="none"/>
      </g>
    </svg>
  </div>
}

const visible=targets.filter(t=>!isSetup(t.id))
const pages=Math.ceil(visible.length/8)
function App(){
  const [webgl,setWebgl]=useState(hasWebGL)
  const [points,setPoints]=useState<Projection>({})
  const [staticReady,setStaticReady]=useState(false)
  const [broken,setBroken]=useState(false)
  const [selected,choose]=useState<Id|null>(null)
  const [hovered,hover]=useState<Id|null>(null)
  const [labels,showLabels]=useState(false)
  const [roomView,setRoomView]=useState(false)
  const [settingsOpen,setSettingsOpen]=useState(false)
  const [roomActions,setRoomActions]=useState<RoomActionPanel|null>(null)
  const sitAtDesk=useCallback(()=>{setRoomFocus(null);setRoomView(false);hover(null);choose(null)},[])
  const [ceilingControls,setCeilingControls]=useState(false)
  const [roomFocus,setRoomFocus]=useState<RoomFocus|null>(null)
  const [balconyView,setBalconyView]=useState(false)
  const [windowView,setWindowView]=useState(false)
  const [page,changePage]=useState(0)
  const [hint,setHint]=useState('')
  const [hydrationMin,setHydrationMin]=useState(0)
  const [hydrationToast,setHydrationToast]=useState(false)
  const dialog=useRef<HTMLDialogElement>(null)
  const main=useRef<HTMLElement>(null)
  const fail=useCallback(()=>{setWebgl(false);hover(null)},[])
  const ready=webgl?!!points.laptop:staticReady
  const {state,send,reduced,motion,saved,reset,setQuality,setLighting,setRgbIntensity,setAccessoryColor,setCeilingAccent,toggleRoomLight,setRoomLightOn,toggleLamp,toggleRightCurtain,toggleBalcony,setMusicVolume,toggleSfxMuted}=useBoot(ready,webgl)
  const sit=useCallback(()=>send({type:'SEAT_DOWN'}),[send])
  const audio=useSyncExternalStore(audioEngine.subscribe,audioEngine.getSnapshot)
  const weather=useSyncExternalStore(weatherStore.subscribe,weatherStore.getSnapshot)
  useEffect(()=>{weatherStore.start();return ()=>weatherStore.stop()},[])
  useEffect(()=>{
    if(!hydrationMin){setHydrationToast(false);return}
    const id=window.setTimeout(()=>setHydrationToast(true),hydrationMin*60*1000)
    return ()=>window.clearTimeout(id)
  },[hydrationMin])
  useEffect(()=>{audioEngine.setSfxMuted(saved.preferences.sfxMuted)},[saved.preferences.sfxMuted])
  useEffect(()=>{audioEngine.setVolume(saved.preferences.musicVolume)},[])
  const phase=state.phase
  const explore=phase==='explore',cleaning=phase==='cleaning',job=objective(state)
  const active=explore?hovered??selected:null
  const item=active?lookup(active):null
  const lit=power(state)
  const effectiveRoomLight=explore?saved.preferences.roomLightOn:lit.room
  const screen=useFocus(explore,webgl)
  const image=explore?'studio':lit.laptop?'laptop':'off'
  const flights=useRef(new Set<Animation>())
  function position(id:Id){
    if(webgl)return {left:points[id]?.x,top:points[id]?.y}
    return {left:still[id][0]/14.4+'%',top:still[id][1]/8.24+'%'}
  }
  function collect(id:Paper){
    if(state.removed.has(id))return
    const r=main.current?.querySelector('[data-paper="'+id+'"]')?.getBoundingClientRect()
    const bin=document.getElementById('bin')?.getBoundingClientRect()
    if(!webgl&&!reduced&&r&&bin){
      const paper=document.createElement('span')
      paper.className='flying'
      paper.style.left=r.x+r.width/2+'px';paper.style.top=r.y+r.height/2+'px'
      main.current!.append(paper)
      const dx=bin.x-r.x,dy=bin.y-r.y
      const animation=paper.animate([{transform:'translate(-50%,-50%) rotate(-10deg)'},
        {transform:'translate('+dx*.18+'px,'+dy*.43+'px) rotate(35deg) scale(.85)',offset:.38},
        {transform:'translate('+dx+'px,'+dy+'px) rotate(125deg) scale(.22)',opacity:0}],
        {duration:410,easing:'cubic-bezier(.2,.65,.25,1)'})
      flights.current.add(animation)
      const finish=()=>{paper.remove();flights.current.delete(animation)}
      animation.onfinish=animation.oncancel=finish
    }
    send({type:'REMOVE_TRASH',id})
  }
  function enterBalcony(){
    if(!saved.preferences.balconyOpen||!explore||screen.active)return
    hover(null);choose(null);setRoomFocus(null);setWindowView(false);setBalconyView(true)
  }
  function changeBalconyDoor(){
    if(!explore)return
    setBalconyView(false)
    hover(null);choose(null);dialog.current?.close()
    audioEngine.playSfx('curtain')
    toggleBalcony()
  }
  function enterWindowView(){
    if(!explore||screen.active)return
    hover(null);choose(null);setRoomFocus(null);setBalconyView(false);setWindowView(true)
  }
  function locate(id:Id|null){
    if(explore&&id==='floor_lamp'){
      hover(null);choose(null);dialog.current?.close()
      audioEngine.playSfx('lamp');toggleLamp();return
    }
    if(explore&&id==='switch_room'){
      hover(null);choose(null);dialog.current?.close();audioEngine.playSfx('switch');toggleRoomLight();return
    }
    if((roomView||balconyView||windowView)&&id!=='left_curtain'&&id!=='right_curtain')return
    if(explore){
      if(screen.shelvesOpen&&screen.mode==='focused'&&!screen.story&&!screen.utility){
        hover(null);choose(id);screen.open(id)
        return
      }
      if(id==='switch_laptop'||id==='switch_monitors'||id==='switch_tablet'){
        if(screen.active)return
        hover(null);choose(null);dialog.current?.close()
        audioEngine.playSfx('switch')
        send({type:id==='switch_laptop'?'TOGGLE_LAPTOP':id==='switch_tablet'?'TOGGLE_TABLET':'TOGGLE_BANK'})
        return
      }
      if(isDisplay(id)&&!lit[id]){
        setHint('Use the '+(id==='laptop'?'laptop switch':id==='tablet'?'tablet power button':'monitor bank switch')+' to power this display.')
        return
      }
      if(id==='right_curtain'){
        hover(null);choose(id);dialog.current?.close()
        audioEngine.playSfx('curtain')
        toggleRightCurtain()
        return
      }
      if(id==='left_curtain'){changeBalconyDoor();return}
      if(screen.active||(id&&isSetup(id)))return
      hover(null);choose(id);dialog.current?.close()
      screen.open(id)
      return
    }
    if(!job||!id)return
    if(cleaning&&papers.includes(id as Paper)){collect(id as Paper);return}
    if(id===job.id){
      if(id==='switch_room'){setRoomLightOn(true);audioEngine.playSfx('switch')}
      send({type:id==='switch_room'?'ROOM_ON':id==='switch_laptop'?'LAPTOP_ON':'BANK_ON'})
    }else if(id.startsWith('switch_')||id==='rgb_pad'||lookup(id).info)setHint(job.hint)
  }
  function open(){
    hover(null)
    changePage(Math.max(0,Math.floor(visible.findIndex(t=>t.id===selected)/8)))
    dialog.current?.showModal()
  }
  function replay(){
    setRoomFocus(null)
    setCeilingControls(false)
    setBalconyView(false)
    setWindowView(false)
    setRoomView(false)
    dialog.current?.close();choose(null);hover(null);showLabels(false);changePage(0)
    send({type:'REPLAY_SETUP'})
  }
  useEffect(()=>{
    if(!webgl||ready)return
    const timeout=setTimeout(fail,10000)
    return ()=>clearTimeout(timeout)
  },[webgl,ready,fail])
  useEffect(()=>{
    if(webgl||staticReady)return
    const timeout=setTimeout(()=>{setBroken(true);setStaticReady(true)},4500)
    return ()=>clearTimeout(timeout)
  },[webgl,staticReady])
  useEffect(()=>{
    if(!hint)return
    const timer=setTimeout(()=>setHint(''),1800)
    return ()=>clearTimeout(timer)
  },[hint])
  useLayoutEffect(()=>{
    setHint('')
    if(phase==='blackout'||explore||reduced)for(const flight of flights.current)flight.cancel()
  },[phase,reduced,explore])
  useLayoutEffect(()=>{
    const next=main.current?.querySelector<HTMLElement>('[data-next=true]:not(:disabled)')
    if(next&&(!cleaning||!document.activeElement?.matches('[data-next=true]:not(:disabled)')))
      next.focus({preventScroll:true})
  },[phase,webgl,state.removed,state.tiles.dust_laptop.size>=threshold,state.tiles.dust_monitor.size>=threshold,state.tiles.dust_upper_monitor.size>=threshold])
  useEffect(()=>{
    const activeFlights=flights.current
    function escape(e:KeyboardEvent){
      if(document.querySelector('.design-screen[open],.app-screen[open],.inspector[open],.utility-panel[open]'))return
      if(e.repeat&&(e.key==='Enter'||e.key===' ')&&main.current?.classList.contains('boot'))e.preventDefault()
      if(e.key==='Escape'&&!dialog.current?.open){
        const view=main.current?.dataset
        if(view?.roomFocus){setRoomFocus(null);return}
        if(view?.balconyView==='true'){setBalconyView(false);return}
        if(view?.windowView==='true'){setWindowView(false);return}
        setRoomView(false);choose(null);hover(null);showLabels(false);setHint('')
      }
    }
    window.addEventListener('keydown',escape)
    return ()=>{window.removeEventListener('keydown',escape);for(const anim of activeFlights)anim.cancel()}
  },[])
  function hintLabel(id:Id){
    if(id==='switch_room')return 'Toggle room light ↗'
    if(id==='switch_laptop')return lit.laptop?'Turn laptop off ↗':'Turn laptop on ↗'
    if(id==='switch_tablet')return lit.tablet?'Turn tablet off ↗':'Turn tablet on ↗'
    if(id==='switch_monitors')return lit.monitor?'Turn displays off ↗':'Turn displays on ↗'
    if(isDisplay(id)&&!lit[id])return 'Powered off'
    if(id==='floor_lamp')return 'Toggle lamp ↗'
    if(id==='right_curtain')return 'Toggle window curtain ↗'
    if(id==='left_curtain')return 'Toggle balcony ↗'
    if(id==='shelves'||id==='speaker')return 'Enter shelves ↗'
    if(isDisplay(id))return 'Open '+lookup(id).info+' ↗'
    if(isAccessory(id))return 'Change RGB ↗'
    if(isUtility(id))return id==='clock'?'Live IST clock ↗':id==='water_bottle'?'Hydration and inspection ↗':'Lighting mood ↗'
    const s=storyFor(id)
    if(s)return 'Inspect ↗'
    return id
  }
  const markers=<Markers state={state} position={position} live={webgl} locate={locate}/>
  return <main ref={main} className={(webgl?'live':'still')+(explore?'':' boot')}
    data-bottle-inspection={webgl&&screen.utility==='water_bottle'||undefined} data-story={screen.story??undefined} data-display={screen.display??undefined}
    data-poster={screen.posterFocus??undefined}
    data-room-view={roomView} data-room-focus={roomFocus??undefined} data-zone={screen.zone} data-shelves={screen.shelvesOpen}
    data-screen={screen.mode} data-phase={phase} data-bank={state.bank}
    data-laptop-powered={lit.laptop} data-bank-powered={lit.monitor} data-tablet-powered={lit.tablet} data-mood={saved.preferences.lighting} data-room-light={effectiveRoomLight} data-lamp-on={saved.preferences.lampOn}
    data-right-curtain={saved.preferences.rightCurtainOpen?'open':'closed'}
    data-window-view={windowView} data-balcony-view={balconyView} data-balcony={saved.preferences.balconyOpen?'open':'closed'}
    data-weather={weather.condition} data-day-phase={weather.dayPhase}
    data-reduced={reduced} data-ready={ready} data-lit={lit.room}>
    {explore&&<>
      <header><h1>MURY <span>/ ROOM ARCHIVE</span></h1>
        <div className="edition">
          <button type="button" className="balcony-toggle room-view-toggle settings-toggle" onClick={()=>setSettingsOpen(true)}>Settings</button>
          {webgl&&<button type="button" className="balcony-toggle room-view-toggle"
            aria-pressed={saved.preferences.lampOn} onClick={()=>locate('floor_lamp')}>{saved.preferences.lampOn?'Floor lamp off':'Floor lamp on'}</button>}
          {webgl&&roomView&&!roomFocus&&!balconyView&&!windowView&&<button type="button"
            className="balcony-toggle room-view-toggle" onClick={()=>setCeilingControls(true)}>Ceiling LEDs</button>}
          {webgl&&!balconyView&&!windowView&&<button type="button" className="balcony-toggle room-view-toggle" aria-pressed={roomView}
            onClick={()=>{hover(null);choose(null);setRoomFocus(null);setRoomView(v=>!v)}}>{roomView?'Sit at desk':'Stand up'}</button>}
          <button className="balcony-toggle" aria-pressed={saved.preferences.balconyOpen} onClick={changeBalconyDoor}>
            {saved.preferences.balconyOpen?'Close balcony ↙':'Open balcony ↗'}
          </button>
          {webgl&&saved.preferences.balconyOpen&&<button type="button" className="balcony-toggle room-view-toggle"
            aria-pressed={balconyView} onClick={()=>{if(balconyView)setBalconyView(false);else enterBalcony()}}>{balconyView?'Back inside':'Balcony view'}</button>}
          {webgl&&!balconyView&&<button type="button" className="balcony-toggle room-view-toggle"
            aria-pressed={windowView} onClick={()=>{if(windowView)setWindowView(false);else enterWindowView()}}>{windowView?'Back from window':'Window view'}</button>}
          {windowView&&<button type="button" className="balcony-toggle room-view-toggle"
            aria-pressed={saved.preferences.rightCurtainOpen} onClick={()=>locate('right_curtain')}>
            {saved.preferences.rightCurtainOpen?'Close window curtain':'Open window curtain'}
          </button>}
          VOL. 01 <b className={state.stamp?'stamp':''}>{state.stamp?'COMPLETE':'EXPLORE THE DESK'}</b>
        </div>
      </header>
      {!roomView&&!windowView&&!balconyView&&<Title/>}
    </>}
    {screen.story&&<PrintField id={screen.story}/>}
    {webgl&&screen.utility==='water_bottle'&&<PrintField id="water_bottle"/>}
    <section className={'stage'+(hovered?' targeting':'')} aria-label="Mitadru’s desk">
      {webgl?<Recovery fail={fail}><Suspense fallback={null}>
        <Stage screen={screen} roomView={roomView&&!windowView} roomFocus={roomFocus} focusRoom={setRoomFocus} balconyView={balconyView} enterBalcony={enterBalcony} windowView={windowView} enterWindow={enterWindowView} state={state} mood={MOOD_MAP[saved.preferences.lighting]}
          brightness={saved.preferences.rgbIntensity} roomLightOn={saved.preferences.roomLightOn} lampOn={saved.preferences.lampOn} accessories={saved.preferences.accessories} ceilingAccent={saved.preferences.ceilingAccent}
          rightCurtainOpen={saved.preferences.rightCurtainOpen} balconyOpen={saved.preferences.balconyOpen}
          speakerPlaying={audio.actualPlaying} speakerVolume={audio.volume} weather={weather} onVolumeSave={setMusicVolume}
          quality={saved.preferences.quality} exposeRoomActions={setRoomActions} sitAtDesk={sitAtDesk}
          reduced={reduced} send={send} project={setPoints} choose={locate} sit={sit} hover={hover} fail={fail}/>
      </Suspense></Recovery>:<div className={'still-image'+(broken?' schematic':'')}>
        {!broken&&<img className="fallback" src={'/'+image+'.png'} onLoad={()=>setStaticReady(true)}
          onError={()=>{setBroken(true);setStaticReady(true)}} alt="Laptop to the left, stacked monitors in the middle and tablet at the front"/>}
        {!broken&&image==='off'&&(Object.keys(clips) as (keyof typeof clips)[]).map(id=>{
          const dirty=id in state.tiles?state.tiles[id as typeof masks[number]].size<threshold:!state.removed.has(id as Paper)
          return dirty&&<span key={id} className="cutout" aria-hidden="true" style={{clipPath:clips[id]}}/>
        })}
        {broken&&visible.slice(0,4).map(t=><span key={t.id} style={position(t.id)}>{t.info}</span>)}
        {markers}
        {explore&&<button className="still-monitor" aria-label="Open Design archive" style={position('monitor')} onClick={()=>locate('monitor')}>Open Design ↗</button>}
        {selected&&<span className="pin shown current" style={position(selected)}>{lookup(selected).number}</span>}
      </div>}
      {webgl&&markers}
      {webgl&&phase==='seat_ready'&&points.chair&&<span className="seat-cue" data-chair-point aria-hidden="true"
        style={{left:points.chair.x,top:points.chair.y}}>Sit here</span>}
      {webgl&&cleaning&&points.waste_bin&&<span className="waste-cue" data-waste-opening
        style={{left:points.waste_bin.x,top:points.waste_bin.y}} aria-hidden="true">RECYCLE ME</span>}
      {webgl&&explore&&!roomView&&!balconyView&&!windowView&&visible.map(({id,label,number})=>{
        const point=points[id]
        if(!point)return null
        const enabled=labels||active===id
        return <button key={id} aria-label={label} data-target={id} aria-hidden={!enabled}
          data-switch={id.startsWith('switch_')} tabIndex={-1}
          className={'pin'+(enabled?' shown':'')+(labels?' mapped':'')+(active===id?' current':'')}
          style={{left:point.x,top:point.y}} onClick={()=>locate(id)}
          onPointerEnter={e=>{if(e.pointerType==='mouse')hover(id)}} onPointerLeave={()=>hover(null)}>
          <span className="pin-dot" aria-hidden="true"/></button>
      })}
    </section>
    <Ticket state={state} hint={hint} live={webgl}/>
    {phase==='loading'&&<div className="loading" role="status">LOADING THE DESK…</div>}
    {(phase==='blackout'||phase==='blink')&&<div className="lids" aria-hidden="true"/>}
    {job&&<div className="actions">
      {phase==='seat_ready'?<button type="button" className="alternate sit-down" data-next="true" onClick={sit}>Sit down</button>:cleaning?<>
        <strong>{webgl?'Drag litter into the bin. Wipe all three screens.':'Tap × to toss. Choose a screen to wipe.'}</strong>
        <div className="wipes">
          {masks.map((id,n)=>{
            const done=state.tiles[id].size>=threshold
            return <button key={id} data-next="true" aria-label={'Wipe '+wipeNames[n].toLowerCase()+' screen'}
              disabled={done} onClick={()=>send(wipe(id))}>{done?'✓ ':'Wipe '}{wipeNames[n]}</button>
          })}
        </div>
        <button className="all" onClick={()=>{papers.forEach(collect);masks.forEach(id=>send(wipe(id)))}}>Clean remaining</button>
      </>:job.id&&<button className="alternate" onClick={()=>locate(job.id)}>⏻ {job.action}</button>}
    </div>}
    {!explore&&phase!=='loading'&&<button className="skip" onClick={()=>send({type:'SKIP_SETUP'})}>Skip setup ↗</button>}
    {explore&&<>
    {!roomView&&!balconyView&&!windowView&&<div className="shortcuts" aria-label="Display shortcuts">
      {visible.slice(0,4).map(t=><button key={t.id} data-shortcut={t.id} onClick={()=>locate(t.id)}>{t.number} / {t.info}{isDisplay(t.id)&&!lit[t.id]?' · off':''}</button>)}
    </div>}
    <footer>
      <div className="readout" role="status" data-selection={active??''}>
        {item?<><b>{item.number}</b><strong>{item.label}</strong><code>{hintLabel(item.id)}</code></>:
          <><b>+</b><strong>{balconyView?'Bengaluru balcony':windowView?'Window view':roomView?'Explore the room':webgl?'Explore the desk':'Static preview'}</strong><code>19 objects</code></>}
      </div>
      <div className="controls">
        <button onClick={replay}>Replay setup</button>
        {webgl&&<button className="toggle labels" aria-pressed={labels} onClick={()=>showLabels(!labels)}>Labels</button>}
        {!roomView&&!balconyView&&!windowView&&<button data-next="true" className="index" onClick={open}>Object index <span>↗</span></button>}
      </div>
    </footer>
    <dialog ref={dialog} aria-labelledby="idx" onClick={e=>{if(e.target===dialog.current) dialog.current.close()}}>
      <div className="sheet">
        <div className="row"><h2 id="idx">DESK INDEX</h2><button onClick={()=>dialog.current?.close()}>Close ×</button></div>
        <div className="entries">{visible.slice(page*8,page*8+8).map(t=>
          <button key={t.id} data-index={t.id} onClick={()=>locate(t.id)}>
            <b>{t.number}</b><span>{t.label}<small>{hintLabel(t.id)}</small></span>
          </button>)}</div>
        <div className="row"><button disabled={!page} onClick={()=>changePage(page-1)}>← Prev</button>
          <span aria-live="polite">{page+1} / {pages}</span>
          <button disabled={page===pages-1} onClick={()=>changePage(page+1)}>Next →</button></div>
        <div className="preferences">
          <button aria-pressed={saved.preferences.motion==='reduced'} onClick={motion}>Reduce motion {saved.preferences.motion==='reduced'?'✓':''}</button>
          <button aria-pressed={!saved.preferences.sfxMuted} onClick={toggleSfxMuted}>Sound FX {saved.preferences.sfxMuted?'Muted':'On ✓'}</button>
          <a href="/asset-credits.html" target="_blank" rel="noreferrer">Asset credits ↗</a>
          <button disabled={!saved.discoveries.length} onClick={reset}>Reset discoveries ({saved.discoveries.length})</button>
        </div>
      </div>
    </dialog>
    </>}
    {hydrationToast&&<div className="hydration-toast" role="status" style={{position:'fixed',right:24,bottom:92,zIndex:6,background:'#131d21',color:'#62eaff',border:'2px solid #62eaff',padding:'10px 14px',display:'flex',gap:10,alignItems:'center'}}>
      <span>Time for a water break.</span>
      <button onClick={()=>setHydrationToast(false)} style={{background:'#62eaff',color:'#11141a',padding:'0 10px',minHeight:36}}>Dismiss</button>
    </div>}
    {screen.shelvesOpen&&screen.mode==='focused'&&!screen.story&&!screen.utility&&<ShelfBar onPick={locate} onExit={screen.exit} onVolumeSave={setMusicVolume}/>}
    {screen.posterFocus&&screen.mode==='focused'&&<PosterBar posterId={screen.posterFocus} exit={screen.exit} fallback={!webgl}/>}
    {settingsOpen&&<RoomPreferences close={()=>setSettingsOpen(false)} quality={saved.preferences.quality} setQuality={setQuality}
      reduceMotion={saved.preferences.motion==='reduced'} toggleMotion={motion}
      sound={!saved.preferences.sfxMuted} toggleSound={toggleSfxMuted} ceilingOn={effectiveRoomLight} toggleCeiling={toggleRoomLight}
      lampOn={saved.preferences.lampOn} toggleLamp={toggleLamp} actions={webgl?roomActions:null}/>}
    {ceilingControls&&<CeilingAccentPanel value={saved.preferences.ceilingAccent} onChange={setCeilingAccent} close={()=>setCeilingControls(false)}/>}
    {screen.story&&<Inspector id={screen.story} focus={screen} reduced={reduced} live={webgl}/>}
    {screen.display&&<DesktopScreen display={screen.display} mode={screen.mode} rect={screen.rect} exit={screen.exit} reduced={reduced}/>}
    {screen.utility&&<UtilityPanel focus={screen} utility={screen.utility} bottleLive={webgl&&screen.utility==='water_bottle'} lighting={saved.preferences.lighting} brightness={saved.preferences.rgbIntensity}
      accessories={saved.preferences.accessories} setAccessoryColor={setAccessoryColor} hydrationMin={hydrationMin} setLighting={setLighting} setBrightness={setRgbIntensity} setHydrationMin={setHydrationMin} exit={screen.exit}/>}
  </main>
}

createRoot(document.getElementById('root')!).render(<App/>)
