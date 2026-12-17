import {useEffect,useLayoutEffect,useRef,useState,type KeyboardEvent} from 'react'
import type {Frame,Mode} from '../../state/screen'
import {motionStudies,motionTabs,timelineClips,type MotionTab} from './content'
import '../screens.css'
import './motion.css'

const KEY='mury.motion.v1'
const TOTAL_FRAMES=240 // 10 seconds at 24fps

function formatTc(frame:number){
  const f=Math.floor(frame)%24
  const secs=Math.floor(frame/24)
  const s=secs%60
  const m=Math.floor(secs/60)
  return `00:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}:${String(f).padStart(2,'0')}`
}

function resume(initialTab?:string|null):MotionTab{
  let tab:MotionTab='Reel'
  try{
    const saved=sessionStorage.getItem(KEY)
    if(saved&&(motionTabs as readonly string[]).includes(saved))tab=saved as MotionTab
  }catch{/* Optional */}
  if(initialTab&&(motionTabs as readonly string[]).includes(initialTab))return initialTab as MotionTab
  return tab
}

type Props={mode:Mode,rect:Frame|null,initialTab?:string|null,exit:()=>void,reduced:boolean}
export function MotionScreen({mode,rect,initialTab,exit,reduced}:Props){
  const dialog=useRef<HTMLDialogElement>(null)
  const [tab,setTab]=useState<MotionTab>(()=>resume(initialTab))
  const [playing,setPlaying]=useState(false)
  const [frame,setFrame]=useState(0)
  const [muted,setMuted]=useState(true)
  const [captions,setCaptions]=useState(true)
  const [clipId,setClipId]=useState(timelineClips[0].id)
  const focused=mode==='focused'

  useLayoutEffect(()=>{
    const el=dialog.current!
    el.showModal()
    return ()=>el.close()
  },[])

  useLayoutEffect(()=>{
    if(focused){
      dialog.current?.querySelector<HTMLElement>('[role=tab][aria-selected=true]')?.focus({preventScroll:true})
    }
  },[focused])

  useEffect(()=>{
    if(!focused)setPlaying(false)
  },[focused])

  useEffect(()=>{
    if(!focused)return
    try{sessionStorage.setItem(KEY,tab)}catch{/* Optional */}
  },[tab,focused])

  useEffect(()=>{
    if(!playing)return
    const stepMs=reduced?250:42 // ~24fps or stepped in reduced motion
    const id=window.setInterval(()=>{
      setFrame(f=>(f+(reduced?6:1))%TOTAL_FRAMES)
    },stepMs)
    return ()=>window.clearInterval(id)
  },[playing,reduced])

  function tabKey(e:KeyboardEvent<HTMLButtonElement>,i:number){
    const n=motionTabs.length
    const next=({ArrowLeft:(i+n-1)%n,ArrowRight:(i+1)%n,Home:0,End:n-1} as Record<string,number>)[e.key]
    if(next===undefined)return
    e.preventDefault()
    setTab(motionTabs[next])
    document.getElementById('motion-tab-'+next)?.focus({preventScroll:true})
  }

  function leave(){
    setPlaying(false)
    exit()
  }

  const activeClip=timelineClips.find(c=>c.id===clipId)??timelineClips[0]
  const tracks=['V1 PICTURE','V2 TYPE / PRINT','V3 3D PASS','A1 AUDIO'] as const

  return <dialog ref={dialog} className="app-screen tablet-screen" aria-label="Tablet motion workspace"
    data-mode={mode} data-reduced={reduced} data-projected={!!rect}
    onKeyDown={e=>{
      if(e.key!=='Escape')return
      e.preventDefault();e.stopPropagation()
      if(!e.repeat)leave()
    }}
    onCancel={e=>{e.preventDefault();leave()}}>
    {!focused?<button className="cancel-push" onClick={leave}>{mode==='exiting'?'Returning…':'← Back to desk'}</button>:
      <div className="app-glass" style={rect??undefined}>
        <div className="app-bar">
          <strong><span>MURY / </span>04 / MOTION<span> · TABLET DECK</span></strong>
          <button className="screen-back" onClick={leave}>← <span>Back to </span>desk</button>
        </div>
        <div className="app-body">
          <div className="app-tabs" role="tablist" aria-label="Motion sections">
            {motionTabs.map((t,i)=><button key={t} id={'motion-tab-'+i} role="tab"
              aria-selected={tab===t} tabIndex={tab===t?0:-1}
              onClick={()=>setTab(t)} onKeyDown={e=>tabKey(e,i)}>{t}</button>)}
          </div>
          <div className="app-panel" role="tabpanel" aria-labelledby={'motion-tab-'+motionTabs.indexOf(tab)}>
            {tab==='Reel'&&<div className="motion-player">
              <div className="motion-viewport">
                <span className="motion-tc" data-testid="motion-tc">{formatTc(frame)}</span>
                <span className="motion-fps">24 FPS · {playing?'PLAYING':'PAUSED'}</span>
                <div className="motion-leader">
                  <h3>SHOWREEL TO BE ADDED</h3>
                  <p>Owner-supplied MP4/WebM reel will mount into this deck. Transport controls are live for previewing timecode and captions.</p>
                </div>
                {captions&&<div className="motion-caption">
                  {frame<80?'[01] Opening desk sequence — lighting & print cadence':
                    frame<160?'[02] Typography & 3D spatial transition pass':
                    '[03] End card — MURY / DESK ARCHIVE VOL. 01'}
                </div>}
              </div>
              <div className="motion-transport" role="group" aria-label="Reel playback controls">
                <button aria-pressed={playing} onClick={()=>setPlaying(p=>!p)}>{playing?'❚❚ Pause':'▶ Play'}</button>
                <input className="motion-scrub" type="range" aria-label="Seek timeline"
                  min={0} max={TOTAL_FRAMES-1} value={frame} onChange={e=>setFrame(Number(e.target.value))}/>
                <button aria-pressed={muted} onClick={()=>setMuted(m=>!m)}>{muted?'Muted':'Audio on'}</button>
                <button aria-pressed={captions} onClick={()=>setCaptions(c=>!c)}>CC {captions?'On':'Off'}</button>
              </div>
            </div>}

            {tab==='Timeline'&&<div>
              <div className="motion-tracks">
                {tracks.map(track=><div key={track} className="motion-row">
                  <div className="motion-track-name">{track}</div>
                  <div className="motion-lane">
                    {timelineClips.filter(c=>c.track===track).map(c=><button key={c.id} className="motion-clip"
                      aria-current={clipId===c.id} style={{left:c.offsetPct+'%',width:c.widthPct+'%'}}
                      onClick={()=>setClipId(c.id)}>{c.label}</button>)}
                  </div>
                </div>)}
              </div>
              <div className="motion-inspector">
                <h4>{activeClip.label} · {activeClip.track} · IN {activeClip.start} · DUR {activeClip.duration}</h4>
                <p>{activeClip.note}</p>
              </div>
            </div>}

            {tab==='Motion'&&<div className="motion-studies">
              {motionStudies.map(m=><article key={m.id} className="motion-study-card">
                <small>{m.kind}</small>
                <h3>{m.title}</h3>
                <p>{m.note}</p>
                <div className="motion-slot">MEDIA TO BE ADDED</div>
              </article>)}
            </div>}

            {tab==='Behind the Edit'&&<div className="motion-studies">
              <article className="motion-study-card">
                <small>WORKFLOW · DRAFT</small>
                <h3>CUTTING TO SOUND</h3>
                <p>Pacing is structured around rhythmic beats, stark black frames and print-inspired typographic cuts rather than continuous camera swoops.</p>
                <div className="motion-slot">BREAKDOWN FRAMES TO BE ADDED</div>
              </article>
              <article className="motion-study-card">
                <small>PIPELINE · DRAFT</small>
                <h3>3D TO 2D COMPOSITE</h3>
                <p>Blender look-dev passes and real-time Three.js camera transitions share the same focal framing so the desk feels cohesive from boot to reel.</p>
                <div className="motion-slot">PROCESS STILLS TO BE ADDED</div>
              </article>
            </div>}
          </div>
        </div>
      </div>}
  </dialog>
}
