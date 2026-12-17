import {useEffect,useLayoutEffect,useRef,useState,type KeyboardEvent} from 'react'
import type {DisplayId,Frame,Mode} from '../../state/screen'
import {stories,storyIds,type StoryId} from '../../stories'
import {featuredWorks,showcaseTabs,studios,type ShowcaseTab} from './content'
import '../screens.css'
import './showcase.css'

const KEY='mury.showcase.v1'

function resume(initialTab?:string|null):ShowcaseTab{
  let tab:ShowcaseTab='Selected Work'
  try{
    const saved=sessionStorage.getItem(KEY)
    if(saved&&(showcaseTabs as readonly string[]).includes(saved))tab=saved as ShowcaseTab
  }catch{/* Optional */}
  if(initialTab&&(showcaseTabs as readonly string[]).includes(initialTab))return initialTab as ShowcaseTab
  return tab
}

type Props={
  mode:Mode
  rect:Frame|null
  initialTab?:string|null
  discoveries:number
  exit:()=>void
  jumpDisplay:(display:DisplayId,opts?:{tab?:string|null})=>void
  jumpStory:(story:StoryId)=>void
  reduced:boolean
}

export function ShowcaseScreen({mode,rect,initialTab,discoveries,exit,jumpDisplay,jumpStory,reduced}:Props){
  const dialog=useRef<HTMLDialogElement>(null)
  const [tab,setTab]=useState<ShowcaseTab>(()=>resume(initialTab))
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
    try{sessionStorage.setItem(KEY,tab)}catch{/* Optional */}
  },[tab,focused])

  function tabKey(e:KeyboardEvent<HTMLButtonElement>,i:number){
    const n=showcaseTabs.length
    const next=({ArrowLeft:(i+n-1)%n,ArrowRight:(i+1)%n,Home:0,End:n-1} as Record<string,number>)[e.key]
    if(next===undefined)return
    e.preventDefault()
    setTab(showcaseTabs[next])
    document.getElementById('show-tab-'+next)?.focus({preventScroll:true})
  }

  return <dialog ref={dialog} className="app-screen showcase-screen" aria-label="Upper monitor selected work"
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
          <strong><span>MURY / </span>03 / SELECTED WORK<span> · UPPER DISPLAY</span></strong>
          <button className="screen-back" onClick={exit}>← <span>Back to </span>desk</button>
        </div>
        <div className="app-body">
          <div className="app-tabs" role="tablist" aria-label="Selected work sections">
            {showcaseTabs.map((t,i)=><button key={t} id={'show-tab-'+i} role="tab"
              aria-selected={tab===t} tabIndex={tab===t?0:-1}
              onClick={()=>setTab(t)} onKeyDown={e=>tabKey(e,i)}>{t}</button>)}
          </div>
          <div className="app-panel" role="tabpanel" aria-labelledby={'show-tab-'+showcaseTabs.indexOf(tab)}>
            {tab==='Selected Work'&&<div className="show-hero">
              {featuredWorks.map(work=><article key={work.id} className="show-card">
                <span className="show-folio">{work.folio}</span>
                <div>
                  <small>{work.discipline}</small>
                  <h3>{work.title}</h3>
                  <p>{work.blurb}</p>
                </div>
                <button className="show-jump" data-jump={work.targetScreen}
                  onClick={()=>jumpDisplay(work.targetScreen,{tab:work.targetTab??null})}>
                  {work.cta}
                </button>
              </article>)}
            </div>}

            {tab==='Studio'&&<div className="show-hero">
              {studios.map(st=><article key={st.name} className="show-card">
                <div>
                  <small>{st.tag}</small>
                  <h3>{st.name}</h3>
                  <p>{st.summary}</p>
                </div>
                <div className="show-placeholder">WORK TO BE ADDED — {st.placeholder}</div>
              </article>)}
            </div>}

            {tab==='About / Contact'&&<div className="show-about">
              <div className="show-card">
                <div>
                  <small>BENGALURU, INDIA · ASIA/KOLKATA</small>
                  <h3>MITADRU ROY</h3>
                  <p>MURY / ROOM ARCHIVE VOL. 01 is a living spatial portrait of creative practice across web engineering, print-rooted design and motion editing.</p>
                </div>
                <div className="show-placeholder">DRAFT BIO — Verified biography and press kit awaiting owner approval.</div>
              </div>
              <div className="show-card">
                <div>
                  <small>DIRECT CHANNELS</small>
                  <h3>CONTACT</h3>
                  <p>External links, email and social handles are intentionally withheld until explicitly supplied and approved by the owner.</p>
                </div>
                <div className="show-placeholder">OWNER LINKS TO BE SUPPLIED</div>
              </div>
            </div>}

            {tab==='Archive Index'&&<div>
              <div className="show-status">
                APPROVED DISCOVERIES: {String(discoveries).padStart(2,'0')} / 00 — Draft stories and placeholder records earn no discovery credit until owner approval.
              </div>
              <div className="show-index-grid">
                <div className="show-card">
                  <div>
                    <small>FOUR DISPLAY HUBS</small>
                    <h3>SCREENS</h3>
                    <div className="show-index-list">
                      <button onClick={()=>jumpDisplay('laptop')}>01 / Laptop · Code ↗</button>
                      <button onClick={()=>jumpDisplay('monitor')}>02 / Monitor · Design ↗</button>
                      <button onClick={()=>setTab('Selected Work')}>03 / Upper · Selected</button>
                      <button onClick={()=>jumpDisplay('tablet')}>04 / Tablet · Motion ↗</button>
                    </div>
                  </div>
                </div>
                <div className="show-card">
                  <div>
                    <small>ELEVEN PERSONAL OBJECTS (DRAFT)</small>
                    <h3>DESK STORIES</h3>
                    <div className="show-index-list">
                      {storyIds.map(id=><button key={id} onClick={()=>jumpStory(id)}>
                        {stories[id].label.split('/')[0].trim()} ↗
                      </button>)}
                    </div>
                  </div>
                </div>
              </div>
            </div>}
          </div>
        </div>
      </div>}
  </dialog>
}
