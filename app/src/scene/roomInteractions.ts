import * as T from 'three'
import {minibarHit,toggleMinibar} from './minibar'
import {mountAirflow} from './airflow'
import {selectTvInput} from './mediaSetup'

export type RoomAction='fridge'|'pillow'|'tv'|'console'|'ac'
export type RoomSettings=Record<RoomAction,boolean>
export const roomDefaults:RoomSettings={fridge:false,pillow:false,tv:false,console:false,ac:false}

export function createRoomInteractions(root:T.Object3D){
  const pillow=root.getObjectByName('room_sofa_accent_cushion')
  const tv=root.getObjectByName('media_tv_replaceable')
  const screen=root.getObjectByName('media_tv_screen')
  if(screen)screen.visible=roomDefaults.tv
  const consoleLed=root.getObjectByName('Recessed console status light')
  const ac=root.getObjectByName('room_wall_ac')
  const breeze=ac?mountAirflow(ac):null
  const light=root.getObjectByName('room_ac_indicator')
  const louvers=root.getObjectByName('room_ac_louvers')
  const state={...roomDefaults}
  const homes=pillow?.position.clone(),tilt=pillow?.rotation.z??0
  const fabric=pillow instanceof T.Mesh&&pillow.material instanceof T.MeshStandardMaterial?pillow.material:null
  const linen=fabric?.color.clone(),accent=new T.Color('#667d78')
  let cushionAmount=0,acAmount=0,last=0
  function pick(ray:T.Raycaster):RoomAction|null{
    if(minibarHit(root,ray))return 'fridge'
    for(const [id,mesh] of [['pillow',pillow],['tv',tv],['ac',ac]] as const){
      if(mesh&&ray.intersectObject(mesh,true).some(hit=>hit.object.visible))return id
    }
    return null
  }
  function toggle(id:RoomAction){
    state[id]=id==='fridge'?toggleMinibar(root):!state[id]
    if(id==='tv'&&screen)screen.visible=state.tv
    if(id==='console'){
      if(consoleLed instanceof T.Mesh&&consoleLed.material instanceof T.MeshBasicMaterial)
        consoleLed.material.color.set(state.console?'#84b4ff':'#35496d')
      if(screen)selectTvInput(screen,state.console)
    }
    if(id==='ac'&&light)light.visible=state.ac
    return {...state}
  }
  function update(now:number,reduced:boolean,camera?:T.Camera,idle=true){
    const old=last;last=now
    const dt=Math.max(0,Math.min(52,now-old||16))
    const step=reduced?1:1-Math.exp(-dt/105)
    const adjust=(n:number,to:boolean)=>Math.abs(n-Number(to))<.003?Number(to):T.MathUtils.lerp(n,Number(to),step)
    const a=adjust(acAmount,state.ac),s=adjust(cushionAmount,state.pillow)
    const dirty=a!==acAmount||s!==cushionAmount
    acAmount=a;cushionAmount=s
    if(pillow&&homes&&dirty){
      if(!pillow.userData.floorArranged){
        pillow.position.copy(homes).add(new T.Vector3(.34*s,.065*Math.sin(s*Math.PI),-.07*s))
        pillow.rotation.z=tilt+.48*s
        pillow.rotation.x=-.25+.14*s
      }
      if(fabric&&linen)fabric.color.copy(linen).lerp(accent,s)
    }
    if(louvers&&dirty)louvers.rotation.x=T.MathUtils.lerp(.06,-.36,a)
    const airMoving=breeze?.(now,a,reduced||!idle,camera)??false
    return {moving:a!==Number(state.ac)||s!==Number(state.pillow),airMoving}
  }
  return {pick,toggle,update}
}
