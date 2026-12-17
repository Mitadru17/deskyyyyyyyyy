import {useEffect,useLayoutEffect,useRef,useState,useSyncExternalStore} from 'react'
import {stories,type StoryId} from '../stories'
import type {Focus} from '../state/screen'
import {TypingTest} from './TypingTest'
import {MouseTest} from './MouseTest'
import {TURN_STEP,useInspectionTurn} from './useInspectionTurn'
import {isEarbudExpanded,isEarbudRigLoaded,onEarbudMotion,setEarbudExpanded} from '../scene/earbudExplode'
import './inspection.css'

export function PrintField({id}:{id:StoryId|'water_bottle'}){
  const bottle=id==='water_bottle'
  const badge=bottle?'WATER BREAK':stories[id].badge
  return <div className={'print-field'+(bottle?' bottle-print':'')} aria-hidden="true">
    <div className="print-block"/>
    {bottle&&<div className="bottle-print-title"><span>DESK RITUAL / 01</span><strong>REFILL.<br/>RESET.</strong></div>}
    <div className="halo">
      {id==='headphones'&&<div className="grooves"/>}
      <svg className="orbit" viewBox="0 0 400 400">
        <ellipse cx="199" cy="200" rx="191" ry="184" transform="rotate(-14 199 200)" strokeWidth="2.4"/>
        <ellipse cx="197" cy="202" rx="187" ry="182" transform="rotate(12 197 202)" strokeWidth="1"/>
        <path d="M340 42Q343 76 365 78Q343 82 340 112Q335 82 315 78Q335 75 340 42Z" fill="currentColor" stroke="none"/>
      </svg>
      {badge&&<div className="track-tape">{badge}</div>}
      <div className="object-shadow"/>
    </div>
  </div>
}

function EarbudDisclosure({ready,reduced}:{ready:boolean,reduced:boolean}){
  const expanded=useSyncExternalStore(onEarbudMotion,isEarbudExpanded)
  const loaded=useSyncExternalStore(onEarbudMotion,isEarbudRigLoaded)
  const didPreview=useRef(false)
  useEffect(()=>{
    if(!ready||!loaded||reduced||didPreview.current)return
    didPreview.current=true
    setEarbudExpanded(true)
  },[ready,loaded,reduced])
  return <div className="earbud-disclosure">
    <button type="button" aria-expanded={expanded} disabled={!ready||!loaded} onClick={()=>setEarbudExpanded(!expanded)}>
      <span aria-hidden="true">{expanded?'−':'+'}</span> {expanded?'Reassemble earbuds':'Open exploded view'}
    </button>
    <span className="earbud-detail" aria-hidden="true">{expanded?'03 PARTS / CASE, L, R':'01 CHARGING CASE'}</span>
  </div>
}

type Props={id:StoryId,focus:Focus,live:boolean,reduced:boolean}
export function Inspector({id,focus,live,reduced}:Props){
  const item=stories[id]
  const dialog=useRef<HTMLDialogElement>(null)
  const controls=useInspectionTurn(focus,live)
  const {angle,ready,turn}=controls
  const [missing,setMissing]=useState(false)
  const step=TURN_STEP
  function exit(){controls.cancel();focus.exit()}
  useLayoutEffect(()=>{
    const panel=dialog.current!
    panel.showModal()
    return ()=>panel.close()
  },[])
  const frames=Math.round(angle.yaw/step)+2
  return <dialog className="inspector" ref={dialog} data-mode={focus.mode} data-reduced={reduced} data-story={id}
    aria-labelledby="story-title" aria-describedby="story-text"
    onCancel={e=>{e.preventDefault();exit()}}
    onKeyDown={e=>{
      if(e.key==='Escape'){
        if(!e.repeat)exit()
        e.stopPropagation();e.preventDefault()
      }else controls.onKeyDown(e)
    }}>
    <div className="story-brand" aria-hidden="true"><b>MURY</b> <span>/ </span>ROOM ARCHIVE</div>
    <button className="put-back" onClick={exit} aria-label="Back to desk">← <span>Back to </span>desk</button>
    <div className="story-notes">
      <div className="story-kind">{item.label}</div>
      <h2 id="story-title">{item.headline[0]}<br/>{item.headline[1]}</h2>
      <svg aria-hidden="true" viewBox="0 0 440 38">
        <path d="M6 27Q220 -7 432 19L288 24" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
      <p id="story-text">{item.body}</p>
    </div>
    <div className="turn-area" {...controls.surface} role="img"
      aria-label={item.label+'. Drag or use arrow keys to turn. Home resets the view.'}>
      {!live&&(missing?<span className="missing">Preview unavailable</span>:
        <img draggable={false} alt="" src={'/inspect/'+id+'-'+frames+'.png'} onError={()=>setMissing(true)}/>)}
    </div>
    {id==='earbuds'&&live&&<EarbudDisclosure ready={ready} reduced={reduced}/>}
    {id==='keyboard'&&ready?<TypingTest/>:id==='mouse'&&ready?<MouseTest/>:<div className="story-helper">Drag to turn <span>/</span> Esc to return</div>}
    <div className="turn-buttons" role="group" aria-label="Rotation" data-yaw={angle.yaw} data-pitch={live?angle.pitch:0}>
      <button disabled={!ready||missing} aria-disabled={angle.yaw<=-65} onClick={()=>turn(angle.yaw-step,angle.pitch)}>← Rotate left</button>
      <button disabled={!ready||missing} aria-disabled={angle.yaw>=65} onClick={()=>turn(angle.yaw+step,angle.pitch)}>Rotate right →</button>
    </div>
  </dialog>
}
