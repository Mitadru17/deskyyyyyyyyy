import {useLayoutEffect,useRef,useState,type KeyboardEvent,type PointerEvent} from 'react'
import {rotation,type Turn} from '../stories'
import type {Focus} from '../state/screen'

export const TURN_STEP=32.5

export function useInspectionTurn(focus:Focus,live:boolean,enabled=true){
  const pad=useRef<HTMLDivElement>(null)
  const [angle,setAngle]=useState<Turn>(focus.rotation.current)
  const drag=useRef<{id:number,x:number,y:number,start:Turn,span:number}|null>(null)
  const ready=enabled&&focus.mode==='focused'
  function cancel(){
    const pointer=drag.current?.id
    drag.current=null
    if(pointer!==undefined&&pad.current?.hasPointerCapture(pointer))pad.current.releasePointerCapture(pointer)
    pad.current?.removeAttribute('data-drag')
  }
  function turn(yaw:number,pitch:number){
    if(!ready)return
    const next=rotation(live?yaw:Math.round(yaw/TURN_STEP)*TURN_STEP,live?pitch:0)
    focus.rotation.current=next
    focus.invalidateTurn.current?.()
    setAngle(next)
  }
  function onPointerDown(e:PointerEvent<HTMLDivElement>){
    if(!ready||drag.current||!e.isPrimary||e.button!==0)return
    e.preventDefault()
    drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,start:focus.rotation.current,span:Math.max(1,e.currentTarget.clientWidth)}
    e.currentTarget.setPointerCapture(e.pointerId)
    e.currentTarget.dataset.drag='true'
  }
  function onPointerMove(e:PointerEvent<HTMLDivElement>){
    const d=drag.current
    if(!d||e.pointerId!==d.id)return
    turn(d.start.yaw+(e.clientX-d.x)*170/d.span,d.start.pitch+(e.clientY-d.y)*80/d.span)
  }
  function onPointerUp(e:PointerEvent<HTMLDivElement>){
    if(e.pointerId===drag.current?.id){onPointerMove(e);cancel()}
  }
  function onKeyDown(e:KeyboardEvent){
    if(!ready)return false
    const {yaw,pitch}=focus.rotation.current
    switch(e.key){
      case 'ArrowLeft':turn(yaw-TURN_STEP,pitch);break
      case 'ArrowRight':turn(yaw+TURN_STEP,pitch);break
      case 'ArrowUp':turn(yaw,pitch-8);break
      case 'ArrowDown':turn(yaw,pitch+8);break
      case 'Home':turn(0,0);break
      default:return false
    }
    e.preventDefault()
    e.stopPropagation()
    return true
  }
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
  return {
    angle,ready,turn,cancel,onKeyDown,
    surface:{ref:pad,onPointerDown,onPointerMove,onPointerUp,onPointerCancel:cancel,onLostPointerCapture:cancel},
  }
}
