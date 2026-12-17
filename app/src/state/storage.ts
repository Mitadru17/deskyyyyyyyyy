import {ceilingDefault,restoreCeilingAccent,type CeilingAccent} from './ceilingAccent'
import {accessoryDefaults,validAccessoryColor,type AccessoryColors} from './accessoryColors'
export const key='mury.desk.v1'
export type GraphicsQuality='lite'|'auto'|'high'
export type LightingMood='late'|'print'|'after'|'low'
export type Saved={
  version:1
  bootCompleted:boolean
  discoveries:string[]
  preferences:{
    lighting:LightingMood
    motion:'system'|'reduced'
    quality:GraphicsQuality
    audio:boolean
    roomLightOn:boolean
    lampOn:boolean
    rightCurtainOpen:boolean
    balconyOpen:boolean
    rgbIntensity:number
    musicVolume:number
    sfxMuted:boolean
    accessories:AccessoryColors
    ceilingAccent:CeilingAccent
  }
}

export function restore(ids:readonly string[]):Saved{
  const defaults:Saved={
    version:1,
    bootCompleted:false,
    discoveries:[],
    preferences:{
      lighting:'late',
      motion:'system',
      quality:'auto',
      audio:false,
      roomLightOn:true,
      lampOn:false,
      rightCurtainOpen:true,
      balconyOpen:false,
      rgbIntensity:1,
      musicVolume:0.65,
      sfxMuted:true,accessories:{...accessoryDefaults},ceilingAccent:{...ceilingDefault},
    },
  }
  try{
    const data=JSON.parse(localStorage.getItem(key)??'null')
    if(data?.version!==1||typeof data.bootCompleted!=='boolean'||!Array.isArray(data.discoveries))return defaults
    const p=data.preferences
    if(!p||!['late','print','after','low'].includes(p.lighting)||!['system','reduced'].includes(p.motion)||typeof p.audio!=='boolean')return defaults
    return {
      version:1,
      bootCompleted:data.bootCompleted,
      discoveries:[...new Set<string>(data.discoveries.filter((id:string)=>ids.includes(id)))],
      preferences:{
        lighting:p.lighting,
        motion:p.motion,
        quality:p.quality==='lite'||p.quality==='high'?p.quality:'auto',
        audio:p.audio,
        roomLightOn:typeof p.roomLightOn==='boolean'?p.roomLightOn:true,
        lampOn:typeof p.lampOn==='boolean'?p.lampOn:false,
        rightCurtainOpen:typeof p.rightCurtainOpen==='boolean'?p.rightCurtainOpen:true,
        balconyOpen:typeof p.balconyOpen==='boolean'?p.balconyOpen:false,
        rgbIntensity:typeof p.rgbIntensity==='number'&&Number.isFinite(p.rgbIntensity)?Math.max(0.25,Math.min(1.5,p.rgbIntensity)):1,
        musicVolume:typeof p.musicVolume==='number'&&Number.isFinite(p.musicVolume)?Math.max(0,Math.min(1,p.musicVolume)):0.65,
        sfxMuted:typeof p.sfxMuted==='boolean'?p.sfxMuted:true,
        ceilingAccent:restoreCeilingAccent(p.ceilingAccent),
        accessories:{
          controller_dock:validAccessoryColor(p.accessories?.controller_dock)?p.accessories.controller_dock:null,
          headphone_stand:validAccessoryColor(p.accessories?.headphone_stand)?p.accessories.headphone_stand:null,
        },
      },
    }
  }catch{return defaults}
}

export function persist(record:Saved){
  try{localStorage.setItem(key,JSON.stringify(record))}catch{/* Storage can be disabled. This session still works. */}
}
