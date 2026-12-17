import {restoreCeilingAccent,type CeilingAccent} from './ceilingAccent'
import type {AccessoryColor,AccessoryId} from './accessoryColors'
import {useCallback,useEffect,useLayoutEffect,useReducer,useState} from 'react'
import {targets,isSetup} from '../catalog'
import {boot,initial,timeline} from './boot'
import {restore,persist,type LightingMood,type GraphicsQuality} from './storage'

const allowed=targets.filter(t=>!isSetup(t.id)&&!t.id.startsWith('switch_')).map(t=>t.id)
export function useBoot(ready:boolean,liveSeat=false){
  const [saved,save]=useState(()=>restore(allowed))
  const [state,send]=useReducer(boot,undefined,initial)
  const [media]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)'))
  const [system,setSystem]=useState(media.matches)
  const reduced=system||saved.preferences.motion==='reduced'
  useEffect(()=>{
    function update(){setSystem(media.matches)}
    media.addEventListener('change',update)
    return ()=>media.removeEventListener('change',update)
  },[media])
  useEffect(()=>{
    if(ready&&state.phase==='loading')send({type:'CORE_READY',completed:saved.bootCompleted})
  },[state.phase,saved.bootCompleted,ready])
  useLayoutEffect(()=>{
    const event=timeline(state)
    // In 3D, SEAT_DONE comes from the rendered camera endpoint, not a wall timer.
    if(!event||(event[0]==='SEAT_DONE'&&liveSeat))return
    const [type,ms]=event
    const next=()=>send({type,token:state.token})
    if(reduced&&type!=='STAMP_DONE'){next();return}
    const id=setTimeout(next,ms)
    return ()=>clearTimeout(id)
  },[state,reduced,liveSeat])
  useLayoutEffect(()=>{
    if(state.phase==='loading')return
    const completed=state.phase==='explore'
    if(saved.bootCompleted!==completed)save(s=>({...s,bootCompleted:completed}))
    else persist(saved)
  },[state.phase,saved])
  const reset=useCallback(()=>save(s=>({...s,discoveries:[]})),[])
  const motion=useCallback(()=>save(s=>({...s,preferences:{...s.preferences,motion:s.preferences.motion==='system'?'reduced':'system'}})),[])
  const setQuality=useCallback((quality:GraphicsQuality)=>save(s=>({...s,preferences:{...s.preferences,quality}})),[])
  const setLighting=useCallback((lighting:LightingMood)=>{
    save(s=>s.preferences.lighting===lighting?s:{...s,preferences:{...s.preferences,lighting}})
  },[])
  const setRgbIntensity=useCallback((rgbIntensity:number)=>{
    const clamped=Math.max(0.25,Math.min(1.5,rgbIntensity))
    save(s=>({...s,preferences:{...s.preferences,rgbIntensity:clamped}}))
  },[])
  const setCeilingAccent=useCallback((ceilingAccent:CeilingAccent)=>{
    save(s=>({...s,preferences:{...s.preferences,ceilingAccent:restoreCeilingAccent(ceilingAccent)}}))
  },[])
  const setAccessoryColor=useCallback((id:AccessoryId,color:AccessoryColor|null)=>{
    save(s=>({...s,preferences:{...s.preferences,accessories:{...s.preferences.accessories,[id]:color}}}))
  },[])
  const toggleRoomLight=useCallback(()=>{
    save(s=>({...s,preferences:{...s.preferences,roomLightOn:!s.preferences.roomLightOn}}))
  },[])
  const setRoomLightOn=useCallback((roomLightOn:boolean)=>{
    save(s=>s.preferences.roomLightOn===roomLightOn?s:{...s,preferences:{...s.preferences,roomLightOn}})
  },[])
  const toggleLamp=useCallback(()=>{
    save(s=>({...s,preferences:{...s.preferences,lampOn:!s.preferences.lampOn}}))
  },[])
  const toggleRightCurtain=useCallback(()=>{
    save(s=>({...s,preferences:{...s.preferences,rightCurtainOpen:!s.preferences.rightCurtainOpen}}))
  },[])
  const toggleBalcony=useCallback(()=>{
    save(s=>({...s,preferences:{...s.preferences,balconyOpen:!s.preferences.balconyOpen}}))
  },[])
  const setMusicVolume=useCallback((musicVolume:number)=>{
    const clamped=Math.max(0,Math.min(1,musicVolume))
    save(s=>({...s,preferences:{...s.preferences,musicVolume:clamped}}))
  },[])
  const toggleSfxMuted=useCallback(()=>{
    save(s=>({...s,preferences:{...s.preferences,sfxMuted:!s.preferences.sfxMuted}}))
  },[])
  const recordDiscovery=useCallback((id:string,approved:boolean)=>{
    if(!approved||!allowed.includes(id as typeof allowed[number]))return
    save(s=>s.discoveries.includes(id)?s:{...s,discoveries:[...s.discoveries,id]})
  },[])
  return {
    state,send,reduced,saved,reset,motion,setQuality,
    setLighting,setRgbIntensity,setAccessoryColor,setCeilingAccent,toggleRoomLight,setRoomLightOn,
    toggleLamp,toggleRightCurtain,toggleBalcony,
    setMusicVolume,toggleSfxMuted,recordDiscovery,
  }
}
