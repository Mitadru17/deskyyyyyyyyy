import {useLayoutEffect,useRef,useState,type PointerEvent} from 'react'
import {rotation,stories,type StoryId,type Turn} from '../stories'
import type {Focus} from '../state/screen'
import {TypingTest} from './TypingTest'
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

type Props={id:StoryId,focus:Focus,live:boolean,reduced:boolean}
export function Inspector({id,focus,live,reduced}:Props){
  const item=stories[id]
  const dialog=useRef<HTMLDialogElement>(null)
  const pad=useRef<HTMLDivElement>(null)
  const [angle,setAngle]=useState<Turn>(focus.rotation.current)
  const [missing,setMissing]=useState(false)
  const drag=useRef<{id:number,x:number,y:number,start:Turn,span:number}|null>(null)
  const ready=focus.mode==='focused'
  const step=32.5
  function cancel(){
    const pointer=drag.current?.id
    drag.current=null
    if(pointer!==undefined&&pad.current?.hasPointerCapture(pointer))pad.current.releasePointerCapture(pointer)
    pad.current?.removeAttribute('data-drag')
  }
  function exit(){cancel();focus.exit()}
  function turn(yaw:number,pitch:number){
    if(!ready)return
    const next=rotation(live?yaw:Math.round(yaw/step)*step,live?pitch:0)
    focus.rotation.current=next
    focus.invalidateTurn.current?.()
    setAngle(next)
  }
  function down(e:PointerEvent<HTMLDivElement>){
    if(!ready||drag.current||!e.isPrimary||e.button!==0)return
    e.preventDefault()
    drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,start:focus.rotation.current,span:e.currentTarget.clientWidth}
    e.currentTarget.setPointerCapture(e.pointerId)
    e.currentTarget.dataset.drag='true'
  }
  function move(e:PointerEvent<HTMLDivElement>){
    const d=drag.current
    if(!d||e.pointerId!==d.id)return
    turn(d.start.yaw+(e.clientX-d.x)*170/d.span,d.start.pitch+(e.clientY-d.y)*80/d.span)
  }
  useLayoutEffect(()=>{
    const panel=dialog.current!
    panel.showModal()
    return ()=>panel.close()
  },[])
  useLayoutEffect(()=>{
    cancel()
    window.addEventListener('resize',cancel)
    window.addEventListener('blur',cancel)
    return ()=>{
      cancel()
      window.removeEventListener('resize',cancel)
      window.removeEventListener('blur',cancel)
    }
  },[ready,live])
  const frames=Math.round(angle.yaw/step)+2
  return <dialog className="inspector" ref={dialog} data-mode={focus.mode} data-reduced={reduced}
    aria-labelledby="story-title" aria-describedby="story-text"
    onCancel={e=>{e.preventDefault();exit()}}
    onKeyDown={e=>{
      const {yaw,pitch}=focus.rotation.current
      switch(e.key){
        case 'Escape':if(!e.repeat)exit();break
        case 'ArrowLeft':turn(yaw-step,pitch);break
        case 'ArrowRight':turn(yaw+step,pitch);break
        case 'ArrowUp':turn(yaw,pitch-8);break
        case 'ArrowDown':turn(yaw,pitch+8);break
        case 'Home':turn(0,0);break
        default:return
      }
      e.stopPropagation()
      e.preventDefault()
    }}>
    <div className="story-brand" aria-hidden="true"><b>MURY</b> <span>/ </span>DESK ARCHIVE</div>
    <button className="put-back" onClick={exit} aria-label="Back to desk">← <span>Back to </span>desk</button>
    <div className="story-notes">
      <div className="story-kind">{item.label}</div>
      <h2 id="story-title">{item.headline[0]}<br/>{item.headline[1]}</h2>
      <svg aria-hidden="true" viewBox="0 0 440 38">
        <path d="M6 27Q220 -7 432 19L288 24" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
      <p id="story-text">{item.body}</p>
    </div>
    <div className="turn-area" ref={pad} role="img" aria-label={item.label+'. Drag or use arrow keys to turn. Home resets the view.'}
      onPointerDown={down} onPointerMove={move} onPointerUp={e=>{
        if(e.pointerId===drag.current?.id){move(e);cancel()}
      }} onPointerCancel={cancel} onLostPointerCapture={cancel}>
      {!live&&(missing?<span className="missing">Preview unavailable</span>:
        <img draggable={false} alt="" src={'/inspect/'+id+'-'+frames+'.png'} onError={()=>setMissing(true)}/>)}
    </div>
    {id==='keyboard'&&ready?<TypingTest/>:<div className="story-helper">Drag to turn <span>/</span> Esc to return</div>}
    <div className="turn-buttons" role="group" aria-label="Rotation" data-yaw={angle.yaw} data-pitch={live?angle.pitch:0}>
      <button disabled={!ready||missing} aria-disabled={angle.yaw<=-65} onClick={()=>turn(angle.yaw-step,angle.pitch)}>← Rotate left</button>
      <button disabled={!ready||missing} aria-disabled={angle.yaw>=65} onClick={()=>turn(angle.yaw+step,angle.pitch)}>Rotate right →</button>
    </div>
  </dialog>
}
