import {isAccessory,type AccessoryId} from './accessoryColors'
import {useCallback,useLayoutEffect,useReducer,useRef} from 'react'
import type {Id} from '../catalog'
import {storyFor,type StoryId,type Turn} from '../stories'
import {posters} from '../apps/design/content'

export type DisplayId='laptop'|'monitor'|'upper_monitor'|'tablet'
export type UtilityId='clock'|'rgb_pad'|'water_bottle'|AccessoryId
export type PosterId='poster_01'|'poster_02'|'poster_03'
export type Mode='idle'|'entering'|'focused'|'exiting'|'utility'
export type FocusZone='room'|'shelves'
export type Frame={left:number,top:number,width:number,height:number}
export type CameraLink={mode:Mode,display:DisplayId|null,shelves:boolean,poster:PosterId|null,arrive:(rect:Frame|null)=>void}

const displays:readonly DisplayId[]=['laptop','monitor','upper_monitor','tablet']
const shelfObjects:readonly string[]=['gojo','cat_plush','star_plush','clock','perfume','speaker']
export function isDisplay(id:Id|null):id is DisplayId{return !!id&&(displays as readonly string[]).includes(id)}
export function isUtility(id:Id|null):id is UtilityId{return id==='clock'||id==='rgb_pad'||id==='water_bottle'||isAccessory(id)}
export function isShelfItem(id:Id|null):boolean{return !!id&&shelfObjects.includes(id)}
export function isPoster(id:Id|null):id is PosterId{return id==='poster_01'||id==='poster_02'||id==='poster_03'}

type State={
  zone:FocusZone
  shelvesOpen:boolean
  display:DisplayId|null
  story:StoryId|null
  utility:UtilityId|null
  posterFocus:PosterId|null
  mode:Mode
  rect:Frame|null
  poster:number|null
  tab:string|null
}

type Action=
  |{type:'open_shelves'}
  |{type:'open_display',display:DisplayId,poster:number|null,tab?:string|null}
  |{type:'open_story',story:StoryId}
  |{type:'open_poster',posterId:PosterId}
  |{type:'open_utility',utility:UtilityId}
  |{type:'jump_display',display:DisplayId,poster?:number|null,tab?:string|null}
  |{type:'jump_story',story:StoryId}
  |{type:'exit'}
  |{type:'arrived',rect:Frame|null}

const idle:State={
  zone:'room',
  shelvesOpen:false,
  display:null,
  story:null,
  utility:null,
  posterFocus:null,
  mode:'idle',
  rect:null,
  poster:null,
  tab:null,
}

function reduce(s:State,a:Action):State{
  if(a.type==='open_shelves'){
    return s.mode==='idle'?{...idle,zone:'shelves',shelvesOpen:true,mode:'entering'}:s
  }
  if(a.type==='open_display'){
    return s.mode==='idle'?{...idle,zone:'room',mode:'entering',display:a.display,poster:a.poster,tab:a.tab??null}:s
  }
  if(a.type==='open_story'){
    if(s.mode==='idle')return {...idle,zone:'room',mode:'entering',story:a.story}
    if(s.shelvesOpen&&s.mode==='focused')return {...idle,zone:'shelves',shelvesOpen:true,mode:'entering',story:a.story}
    return s
  }
  if(a.type==='open_utility'){
    if(s.mode==='idle')return {...idle,zone:'room',mode:a.utility==='water_bottle'?'entering':'utility',utility:a.utility}
    if(s.shelvesOpen&&s.mode==='focused')return {...idle,zone:'shelves',shelvesOpen:true,mode:'utility',utility:a.utility}
    return s
  }
  if(a.type==='open_poster'){
    return s.mode==='idle'?{...idle,zone:'room',mode:'entering',posterFocus:a.posterId}:s
  }
  if(a.type==='jump_display'){
    return {...idle,zone:'room',mode:'entering',display:a.display,poster:a.poster??null,tab:a.tab??null}
  }
  if(a.type==='jump_story'){
    return {...idle,zone:'room',mode:'entering',story:a.story}
  }
  if(a.type==='exit'){
    if(s.utility==='water_bottle')return s.mode==='exiting'?s:{...s,mode:'exiting'}
    if(s.mode==='utility'){
      return s.shelvesOpen?{...idle,zone:'shelves',shelvesOpen:true,mode:'focused'}:idle
    }
    if(s.shelvesOpen&&s.story){
      return {...s,mode:'exiting'}
    }
    return s.mode==='entering'||s.mode==='focused'?{...s,mode:'exiting'}:s
  }
  if(s.mode==='exiting'&&!a.rect){
    if(s.shelvesOpen&&s.story){
      return {...idle,zone:'shelves',shelvesOpen:true,mode:'focused'}
    }
    return idle
  }
  if(s.mode==='entering'||s.mode==='focused')return {...s,mode:'focused',rect:a.rect}
  return s
}

export function useFocus(enabled:boolean,live:boolean){
  const [state,dispatch]=useReducer(reduce,idle)
  const rotation=useRef<Turn>({yaw:0,pitch:0})
  const invalidateTurn=useRef<(()=>void)|null>(null)
  const origin=useRef<HTMLElement|null>(null)
  const active=state.mode!=='idle'
  const arrive=useCallback((rect:Frame|null)=>dispatch({type:'arrived',rect}),[])
  const exit=useCallback(()=>dispatch({type:'exit'}),[])

  useLayoutEffect(()=>{
    // The still path and lost contexts share the same state and controls.
    if(!live&&active&&state.mode!=='utility')arrive(null)
    if(!active&&origin.current){
      const previous=origin.current
      origin.current=null
      const target=previous.isConnected&&previous.offsetWidth?previous:document.querySelector<HTMLElement>('button.index')
      target?.focus({preventScroll:true})
    }
  },[active,live,state.mode,arrive])

  function rememberOrigin(){
    const from=document.activeElement
    origin.current=from instanceof HTMLButtonElement&&!from.matches('.pin')?from:document.querySelector('button.index')
  }

  function open(id:Id|null){
    if(!enabled||!id)return
    // V3-03 two-step shelf exploration: clicking shelves OR any shelf item from room enters shelf view first
    if(state.zone==='room'&&!active&&(id==='shelves'||isShelfItem(id))){
      rememberOrigin()
      dispatch({type:'open_shelves'})
      return
    }
    if(state.shelvesOpen&&state.mode==='focused'&&!state.story&&!state.utility){
      if(id==='speaker')return
      const story=storyFor(id)
      if(story){
        rotation.current={yaw:0,pitch:0}
        dispatch({type:'open_story',story})
        return
      }
      if(isUtility(id)){
        dispatch({type:'open_utility',utility:id})
        return
      }
      return
    }
    if(active)return
    if(isPoster(id)){
      rememberOrigin()
      dispatch({type:'open_poster',posterId:id})
      return
    }
    if(isDisplay(id)){
      rememberOrigin()
      dispatch({type:'open_display',display:id,poster:null})
      return
    }
    const story=storyFor(id)
    if(story){
      rotation.current={yaw:0,pitch:0}
      rememberOrigin()
      dispatch({type:'open_story',story})
      return
    }
    if(isUtility(id)){
      if(id==='water_bottle')rotation.current={yaw:0,pitch:0}
      rememberOrigin()
      dispatch({type:'open_utility',utility:id})
    }
  }

  const jumpDisplay=useCallback((display:DisplayId,opts?:{poster?:number|null,tab?:string|null})=>{
    dispatch({type:'jump_display',display,poster:opts?.poster??null,tab:opts?.tab??null})
  },[])

  const jumpStory=useCallback((story:StoryId)=>{
    rotation.current={yaw:0,pitch:0}
    dispatch({type:'jump_story',story})
  },[])

  return {...state,active,open,jumpDisplay,jumpStory,arrive,exit,rotation,invalidateTurn}
}
export type Focus=ReturnType<typeof useFocus>
