import {useEffect,useLayoutEffect,useRef,useState,useSyncExternalStore} from 'react'
import type {DisplayId,Frame,Mode} from '../state/screen'
import {DESKTOPS,desktopStore} from '../state/desktops'
import {getWallpaperDataUrl} from '../scene/desktopCanvas'
import {creator,videos} from '../config/content'
import {posters} from './design/content'
import {devProjects,stackGroups} from './dev/content'
import {featuredWorks,studios} from './showcase/content'
import {audioEngine} from '../audio/audioEngine'
import {resetWallpaper,setWallpaperFromFile,wallpaperSnapshot,watchWallpaper} from '../state/desktopWallpaper'
import {laptopIconPaths} from './laptopIcons'
import './desktop.css'

function AppContent({display,appId,videoRef}:{display:DisplayId,appId:string,videoRef:React.RefObject<HTMLVideoElement|null>}){
  const [posterIdx,setPosterIdx]=useState<number|null>(null)
  const [stackFilter,setStackFilter]=useState('All')
  const snap=useSyncExternalStore(desktopStore.subscribe,desktopStore.getSnapshot)
  const tabletState=snap.tablet
  const qaVideo=typeof window!=='undefined'&&new URLSearchParams(window.location.search).has('qaVideo')

  // Laptop apps
  if(appId==='about'){
    return <div>
      <span className="desk-pill">DRAFT BIO · PENDING OWNER APPROVAL</span>
      <h3>{creator.displayName} ({creator.alias})</h3>
      <p>{creator.publicBio}</p>
      <p>Location: {creator.city} ({creator.timezone})</p>
      <div className="desk-placeholder-box">Owner will supply final approved biography and highlights.</div>
    </div>
  }
  if(appId==='contact'||appId==='links'){
    return <div>
      <span className="desk-pill">{appId==='contact'?'CONTACT':'LINKS'} · PENDING OWNER INPUT</span>
      <h3>DIRECT CHANNELS</h3>
      <p>No private address, unapproved handles or external endpoints are published without explicit owner review.</p>
      <div className="desk-placeholder-box">OWNER LINKS TO BE SUPPLIED</div>
    </div>
  }
  if(appId==='general'){
    return <div>
      <span className="desk-pill">SYSTEM · LEGION SLIM 5</span>
      <h3>WORKSTATION OVERVIEW</h3>
      <p>Primary development display for MURY / ROOM ARCHIVE VOL. 01. Green-lit keyboard deck paired with dual external monitors and landscape tablet.</p>
    </div>
  }
  if(appId==='resume'){
    return <div>
      <span className="desk-pill">DOCUMENT · PLACEHOLDER</span>
      <h3>RESUME / CV</h3>
      <div className="desk-placeholder-box">{creator.resumePath?`Configured file: ${creator.resumePath}`:'RESUME TO BE ADDED — Supply an approved PDF in config/content.ts when ready.'}</div>
    </div>
  }

  // Main Monitor apps
  if(appId==='gallery'||appId==='selected_design'){
    if(posterIdx!==null){
      const p=posters[posterIdx]
      return <div>
        <button className="desk-subtabs" onClick={()=>setPosterIdx(null)}>← All prints</button>
        <h3>{p.title}</h3>
        <p>{p.location}</p>
        <div className="desk-placeholder-box">ARTWORK TO BE ADDED — Place approved poster artwork in src/apps/design/content.ts</div>
      </div>
    }
    return <div>
      <span className="desk-pill">PRINT ARCHIVE · VOL. 01</span>
      <h3>GRAPHIC DESIGN GALLERY</h3>
      <div className="desk-poster-grid">
        {posters.map((p,i)=><button key={p.id} className="desk-poster-tile" onClick={()=>setPosterIdx(i)}>
          <strong>{p.title}</strong>
          <span>ARTWORK TO BE ADDED</span>
        </button>)}
      </div>
    </div>
  }
  if(appId==='uiux'||appId==='branding'){
    return <div>
      <span className="desk-pill">{appId==='uiux'?'UI / UX':'BRANDING'} · DRAFT</span>
      <h3>{appId==='uiux'?'INTERFACE SYSTEMS':'IDENTITY STUDIES'}</h3>
      <div className="desk-cards">
        <div className="desk-card"><strong>Xhanium</strong><small>Identity & design system placeholder</small></div>
        <div className="desk-card"><strong>ARTHOUSE</strong><small>Editorial visual archive placeholder</small></div>
      </div>
      <div className="desk-placeholder-box">ARTWORK TO BE ADDED — Owner case studies and screens pending upload.</div>
    </div>
  }
  if(appId==='skills'){
    return <div>
      <span className="desk-pill">TOOLS & PRACTICE</span>
      <h3>SKILLS & STACK</h3>
      <div className="desk-subtabs">
        {['All',...stackGroups.map(s=>s.group)].map(g=><button key={g} aria-pressed={stackFilter===g} onClick={()=>setStackFilter(g)}>{g}</button>)}
      </div>
      <div className="desk-cards">
        {(stackFilter==='All'?stackGroups:stackGroups.filter(s=>s.group===stackFilter)).map(g=><div key={g.group} className="desk-card">
          <strong>{g.group}</strong>
          <small>{g.items.join(' · ')}</small>
        </div>)}
      </div>
    </div>
  }

  // Upper Monitor apps
  if(appId==='projects'||appId==='builds'){
    return <div>
      <span className="desk-pill">PROJECT INDEX · DRAFT</span>
      <h3>{appId==='projects'?'SELECTED PROJECTS':'FEATURED BUILDS'}</h3>
      <div className="desk-cards">
        {devProjects.map(p=><div key={p.id} className="desk-card">
          <strong>{p.name}</strong>
          <small>{p.category}</small>
          <p>{p.summary}</p>
        </div>)}
      </div>
      <div className="desk-placeholder-box">Screenshots and live links to be supplied by owner.</div>
    </div>
  }
  if(appId==='xhanium'||appId==='arthouse'){
    const st=studios.find(s=>s.name.toLowerCase()===appId)!
    return <div>
      <span className="desk-pill">{st.tag}</span>
      <h3>{st.name}</h3>
      <p>{st.summary}</p>
      <div className="desk-placeholder-box">{st.placeholder}</div>
    </div>
  }
  if(appId==='experience'){
    return <div>
      <span className="desk-pill">PRACTICE · DRAFT</span>
      <h3>EXPERIENCE</h3>
      <div className="desk-cards">
        {featuredWorks.map(w=><div key={w.id} className="desk-card">
          <strong>{w.title}</strong>
          <small>{w.discipline}</small>
        </div>)}
      </div>
      <div className="desk-placeholder-box">Verified credits and dates to be added by owner.</div>
    </div>
  }

  // Tablet Video Files app (inline playback + speaker ducking + honest empty library)
  const list=qaVideo&&videos.length===0
    ?[{id:'qa-clip',title:'QA Sample Clip',filePath:'',duration:'00:08'}]
    :videos

  return <div className="desk-video-deck">
    <span className="desk-pill">TABLET MEDIA ARCHIVE · INLINE PLAYER</span>
    <h3>VIDEO FILES</h3>
    {list.length===0?<div className="desk-video-frame">
      <p style={{color:'#36e5ff',fontWeight:700}}>VIDEOS TO BE ADDED</p>
      <p style={{color:'#b8bfd0'}}>Place local MP4/WebM files in src/config/content.ts (videos[]) to enable inline playback inside the tablet frame.</p>
    </div>:<>
      <div className="desk-video-frame">
        {qaVideo&&videos.length===0?<>
          <p style={{color:'#36e5ff'}}>{tabletState.videoPlaying?'QA INLINE PLAYBACK ACTIVE (SPEAKER DUCKED)':'QA INLINE CLIP PAUSED'}</p>
          <div className="desk-subtabs" style={{justifyContent:'center'}}>
            <button data-qa-video-play onClick={()=>{
              const next=!tabletState.videoPlaying
              desktopStore.setVideoState({activeVideoId:'qa-clip',videoPlaying:next,videoTimeSec:tabletState.videoTimeSec+(next?1:0)})
              audioEngine.setDucked(next)
            }}>{tabletState.videoPlaying?'❚❚ Pause Clip':'▶ Play Clip'}</button>
          </div>
        </>:<video ref={videoRef} controls playsInline src={(list.find(v=>v.id===tabletState.activeVideoId)??list[0]).filePath}
          onPlay={()=>{desktopStore.setVideoState({videoPlaying:true});audioEngine.setDucked(true)}}
          onPause={()=>{desktopStore.setVideoState({videoPlaying:false,videoTimeSec:videoRef.current?.currentTime??0});audioEngine.setDucked(false)}}
          onEnded={()=>{desktopStore.setVideoState({videoPlaying:false});audioEngine.setDucked(false)}}/>}
      </div>
      <div className="desk-cards">
        {list.map(v=><div key={v.id} className="desk-card">
          <strong>{v.title}</strong>
          <small>{v.duration??'Clip'}</small>
        </div>)}
      </div>
    </>}
  </div>
}

type Props={
  display:DisplayId
  mode:Mode
  rect:Frame|null
  exit:()=>void
  reduced:boolean
}

export function DesktopScreen({display,mode,rect,exit,reduced}:Props){
  const dialog=useRef<HTMLDialogElement>(null)
  const videoRef=useRef<HTMLVideoElement|null>(null)
  const snap=useSyncExternalStore(desktopStore.subscribe,desktopStore.getSnapshot)
  const state=snap[display]
  const cfg=DESKTOPS[display]
  const focused=mode==='focused'
  const useCustom=useSyncExternalStore(watchWallpaper,wallpaperSnapshot,()=> '')
  const [wallpaperError,setWallpaperError]=useState('')
  const fileInput=useRef<HTMLInputElement>(null)
  const wallpaper=getWallpaperDataUrl(display)

  useLayoutEffect(()=>{
    const el=dialog.current!
    el.showModal()
    return ()=>{
      el.close()
      if(display==='tablet'){
        if(videoRef.current&&!videoRef.current.paused)videoRef.current.pause()
        desktopStore.pauseTabletVideo()
        audioEngine.setDucked(false)
      }
    }
  },[display])

  useLayoutEffect(()=>{
    if(!focused)return
    if(state.openAppId){
      dialog.current?.querySelector<HTMLElement>('.desk-win-close')?.focus({preventScroll:true})
    }else{
      dialog.current?.querySelector<HTMLElement>('.desk-icon')?.focus({preventScroll:true})
    }
  },[focused,state.openAppId])

  function handleBackToDesk(){
    if(display==='tablet'){
      if(videoRef.current&&!videoRef.current.paused)videoRef.current.pause()
      desktopStore.pauseTabletVideo()
      audioEngine.setDucked(false)
    }
    exit()
  }

  function handleEscape(){
    if(focused&&state.openAppId){
      if(display==='tablet'){
        if(videoRef.current&&!videoRef.current.paused)videoRef.current.pause()
        audioEngine.setDucked(false)
      }
      desktopStore.closeApp(display)
    }else{
      handleBackToDesk()
    }
  }

  const activeIcon=state.openAppId?cfg.icons.find(i=>i.id===state.openAppId):null

  return <dialog ref={dialog} className="desktop-screen" data-display={display}
    aria-label={cfg.title+' desktop'} data-mode={mode} data-reduced={reduced} data-projected={!!rect}
    onKeyDown={e=>{
      if(e.key!=='Escape')return
      e.preventDefault();e.stopPropagation()
      if(!e.repeat)handleEscape()
    }}
    onCancel={e=>{e.preventDefault();handleEscape()}}>
    {!focused?<button className="cancel-push" onClick={handleBackToDesk}>{mode==='exiting'?'Returning…':'← Back to desk'}</button>:
      <div className="desktop-glass" style={{...(rect??undefined),backgroundSize:useCustom?'cover':undefined,backgroundImage:`url("${wallpaper}")`}}>
        <div className="desktop-bar">
          <strong>{cfg.code}<span>{activeIcon?` · ${activeIcon.label.toUpperCase()}`:''}</span></strong>
          <div className="desktop-actions">
            <input ref={fileInput} hidden type="file" accept="image/png,image/jpeg,image/webp,image/avif,image/gif" aria-label="Choose desktop wallpaper file" onChange={async e=>{
              const file=e.target.files?.[0]
              e.target.value=''
              if(!file)return
              setWallpaperError('')
              try{await setWallpaperFromFile(file)}catch(error){setWallpaperError(error instanceof Error?error.message:'Could not open this image.')}
            }}/>
            <button type="button" onClick={()=>fileInput.current?.click()} title="Use a photo across these displays on this browser only">Wallpaper</button>
            {useCustom&&<button type="button" className="wallpaper-reset" aria-label="Restore original wallpaper" onClick={()=>{setWallpaperError('');resetWallpaper()}}>Reset</button>}
            <button className="screen-back" onClick={handleBackToDesk} aria-label="Back to desk">← <span>Back to </span>desk</button>
          </div>
        </div>
        <div className="desktop-surface">{wallpaperError&&<div className="desk-easter-note" role="alert">{wallpaperError}</div>}
          <div className="desk-icon-grid" role="group" aria-label={cfg.title+' desktop apps'}>
            {cfg.icons.map(icon=>{
              const paths=laptopIconPaths(icon.id)
              return <button key={icon.id} type="button" className="desk-icon"
                data-icon={icon.id} data-easter={icon.kind==='easter_egg'}
                style={{'--icon-accent':icon.accent} as React.CSSProperties}
                aria-pressed={icon.kind==='app'?state.openAppId===icon.id:undefined}
                onClick={()=>desktopStore.openApp(display,icon.id)}>
                <span className={'desk-icon-glyph'+(paths?' desk-icon-mark':'')} aria-hidden="true">
                  {paths?<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
                    strokeLinecap="round" strokeLinejoin="round" focusable="false">
                    {paths.map(path=><path key={path} d={path}/>)}
                  </svg>:icon.glyph}
                </span>
                <span className="desk-icon-label">{icon.label}</span>
              </button>
            })}
          </div>
          {state.easterNote&&<div className="desk-easter-note" role="status">{state.easterNote}</div>}
          {state.openAppId&&<div className="desk-window" data-open-app={state.openAppId} role="region" aria-label={activeIcon?.label}>
            <div className="desk-win-bar">
              <strong>{activeIcon?.label}</strong>
              <button className="desk-win-close" onClick={()=>{
                if(display==='tablet')audioEngine.setDucked(false)
                desktopStore.closeApp(display)
              }}>Close ×</button>
            </div>
            <div className="desk-win-body">
              <AppContent display={display} appId={state.openAppId} videoRef={videoRef}/>
            </div>
          </div>}
        </div>
        <div className="desktop-dock" aria-label="Pinned apps">
          <span className="desk-launch-mark" aria-hidden="true"><i/><i/><i/><i/></span>
          {cfg.icons.filter(icon=>icon.kind==='app').slice(0,4).map(icon=><button key={icon.id} type="button"
            title={icon.label} aria-label={icon.label+' pinned shortcut'} onClick={()=>desktopStore.openApp(display,icon.id)}
            aria-pressed={state.openAppId===icon.id} style={{'--icon-accent':icon.accent} as React.CSSProperties}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {laptopIconPaths(icon.id)?.map(path=><path d={path} key={path}/>)}
            </svg>
          </button>)}
          <span className="desktop-tray" aria-label="English keyboard">◉ &nbsp; ENG</span>
        </div>
      </div>}
  </dialog>
}
