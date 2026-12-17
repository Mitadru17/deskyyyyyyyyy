import {useEffect,useLayoutEffect,useRef,useState,type KeyboardEvent} from 'react'
import type {Frame,Mode} from '../../state/screen'
import {devProjects,devTabs,stackGroups,type DevTab} from './content'
import '../screens.css'
import './dev.css'

const KEY='mury.dev.v1'
type Place={tab:DevTab,project:number}

function resume(initialTab?:string|null):Place{
  let place:Place={tab:'About.exe',project:0}
  try{
    const p=JSON.parse(sessionStorage.getItem(KEY)??'null')
    if(p&&devTabs.includes(p.tab)&&Number.isInteger(p.project)&&devProjects[p.project]){
      place={tab:p.tab,project:p.project}
    }
  }catch{/* Session storage is optional. */}
  if(initialTab&&(devTabs as readonly string[]).includes(initialTab)){
    return {...place,tab:initialTab as DevTab}
  }
  return place
}

type Props={mode:Mode,rect:Frame|null,initialTab?:string|null,exit:()=>void,reduced:boolean}
export function DevScreen({mode,rect,initialTab,exit,reduced}:Props){
  const dialog=useRef<HTMLDialogElement>(null)
  const [place,setPlace]=useState<Place>(()=>resume(initialTab))
  const [stackFilter,setStackFilter]=useState<string>('All')
  const [dotStep,setDotStep]=useState(8)
  const [tracking,setTracking]=useState(2)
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
    if(!focused)return
    try{sessionStorage.setItem(KEY,JSON.stringify(place))}catch{/* Optional */}
  },[place,focused])

  function tabKey(e:KeyboardEvent<HTMLButtonElement>,i:number){
    const n=devTabs.length
    const next=({ArrowLeft:(i+n-1)%n,ArrowRight:(i+1)%n,Home:0,End:n-1} as Record<string,number>)[e.key]
    if(next===undefined)return
    e.preventDefault()
    setPlace(p=>({...p,tab:devTabs[next]}))
    document.getElementById('dev-tab-'+next)?.focus({preventScroll:true})
  }

  const project=devProjects[place.project]
  const visibleGroups=stackFilter==='All'?stackGroups:stackGroups.filter(g=>g.group===stackFilter)

  return <dialog ref={dialog} className="app-screen dev-screen" aria-label="Laptop code workspace"
    data-mode={mode} data-reduced={reduced} data-projected={!!rect}
    onKeyDown={e=>{
      if(e.key!=='Escape')return
      e.preventDefault();e.stopPropagation()
      if(!e.repeat)exit()
    }}
    onCancel={e=>{e.preventDefault();exit()}}>
    {!focused?<button className="cancel-push" onClick={exit}>{mode==='exiting'?'Returning…':'← Back to desk'}</button>:
      <div className="app-glass" style={rect??undefined}>
        <div className="app-bar">
          <strong><span>MURY / </span>01 / CODE<span> · LEGION SLIM 5</span></strong>
          <button className="screen-back" onClick={exit}>← <span>Back to </span>desk</button>
        </div>
        <div className="app-body">
          <div className="app-tabs" role="tablist" aria-label="Code sections">
            {devTabs.map((t,i)=><button key={t} id={'dev-tab-'+i} role="tab"
              aria-selected={place.tab===t} tabIndex={place.tab===t?0:-1}
              onClick={()=>setPlace(p=>({...p,tab:t}))} onKeyDown={e=>tabKey(e,i)}>{t}</button>)}
          </div>
          <div className="app-panel" role="tabpanel" aria-labelledby={'dev-tab-'+devTabs.indexOf(place.tab)}>
            {place.tab==='About.exe'&&<div className="dev-grid">
              <div className="dev-card">
                <span className="dev-badge">DRAFT PROFILE · PENDING OWNER APPROVAL</span>
                <h3>MITADRU ROY</h3>
                <p>Creative developer and visual designer building interactive web systems, 3D environments and experimental editorial interfaces.</p>
                <p>This workstation is the code hub of MURY / ROOM ARCHIVE. Verified biographical details, resume and external links will be attached once supplied by the owner.</p>
                <div className="dev-kv">
                  <div><b>LOCATION:</b> Bengaluru, India (Asia/Kolkata · IST)</div>
                  <div><b>FOCUS:</b> Creative Web · WebGL · Editorial UI · Motion</div>
                  <div><b>STUDIOS:</b> Xhanium / ARTHOUSE (draft entries)</div>
                </div>
              </div>
              <div className="dev-card">
                <span className="dev-badge">RUNTIME STATUS</span>
                <h3>LOCAL WORKSTATION</h3>
                <p>Hardware: Lenovo Legion Slim 5 · Green-lit full keyboard · External dual display bank.</p>
                <div className="dev-placeholder">
                  WORK TO BE ADDED — Owner-supplied GitHub, live project URLs and engineering notes will appear here after review.
                </div>
              </div>
            </div>}

            {place.tab==='Projects'&&<div className="dev-projects">
              <div className="dev-list" role="listbox" aria-label="Code projects">
                {devProjects.map((p,i)=><button key={p.id} aria-current={place.project===i}
                  onClick={()=>setPlace(cur=>({...cur,project:i}))}>
                  <span>{String(i+1).padStart(2,'0')} / {p.name}</span><span>↗</span>
                </button>)}
              </div>
              <div className="dev-card">
                <span className="dev-badge">DRAFT · WORK TO BE ADDED</span>
                <h3>{project.name}</h3>
                <p><strong>{project.category}</strong> — {project.role}</p>
                <p>{project.summary}</p>
                <div className="dev-tags">{project.stack.map(s=><span key={s}>{s}</span>)}</div>
                <div className="dev-placeholder">{project.mediaNote}</div>
              </div>
            </div>}

            {place.tab==='Stack'&&<div>
              <div className="dev-stack-filters" role="group" aria-label="Filter stack">
                {['All',...stackGroups.map(g=>g.group)].map(name=><button key={name}
                  aria-pressed={stackFilter===name} onClick={()=>setStackFilter(name)}>{name}</button>)}
              </div>
              <div className="dev-stack-grid">
                {visibleGroups.map(g=><div key={g.group} className="dev-card">
                  <span className="dev-badge">{g.group}</span>
                  <ul>{g.items.map(item=><li key={item}>{item}</li>)}</ul>
                </div>)}
              </div>
            </div>}

            {place.tab==='Lab'&&<div className="dev-lab">
              <div className="dev-card dev-controls">
                <span className="dev-badge">INTERACTIVE PRINT LAB</span>
                <label>Halftone grid pitch ({dotStep}px)
                  <input type="range" min={4} max={18} value={dotStep} onChange={e=>setDotStep(Number(e.target.value))}/>
                </label>
                <label>Headline tracking ({tracking}px)
                  <input type="range" min={-2} max={14} value={tracking} onChange={e=>setTracking(Number(e.target.value))}/>
                </label>
                <button onClick={()=>{setDotStep(8);setTracking(2)}}>Reset parameters</button>
              </div>
              <div className="dev-lab-stage" style={{
                backgroundImage:`radial-gradient(rgba(62,255,116,.38) 1.2px, transparent 1.2px)`,
                backgroundSize:`${dotStep}px ${dotStep}px`,
              }}>
                <div className="dev-lab-specimen" style={{fontSize:'clamp(28px,6cqw,68px)',letterSpacing:`${tracking}px`}}>
                  BOOT<br/>SEQUENCE
                </div>
              </div>
            </div>}
          </div>
        </div>
      </div>}
  </dialog>
}
