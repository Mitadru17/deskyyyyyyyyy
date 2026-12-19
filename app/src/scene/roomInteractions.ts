import * as T from 'three'
import {minibarHit,toggleMinibar} from './minibar'
import {mountAirflow} from './airflow'
import {selectTvInput} from './mediaSetup'
import {createCoffeeBrewer} from './coffeeStation'
import {tvLamps,tvLampPool} from './tvLamps'

export type RoomAction='brew'|'fridge'|'pillow'|'tv'|'console'|'ac'|'rest'|typeof tvLamps[number]
export type RoomSettings=Record<RoomAction,boolean>
export const roomDefaults:RoomSettings={brew:false,fridge:false,pillow:false,tv:false,console:false,ac:false,rest:false,tv_lamp_left:false,tv_lamp_right:false}

export function createRoomInteractions(root:T.Object3D){
  const brewer=createCoffeeBrewer(root)
  const pillow=root.getObjectByName('room_sofa_accent_cushion')
  const tv=root.getObjectByName('media_tv_replaceable')
  const screen=root.getObjectByName('media_tv_screen')
  if(screen)screen.visible=roomDefaults.tv
  const consoleLed=root.getObjectByName('Recessed console status light')
  const ac=root.getObjectByName('room_wall_ac')
  const breeze=ac?mountAirflow(ac):null
  const light=root.getObjectByName('room_ac_indicator')
  const louvers=root.getObjectByName('room_ac_louvers')
  const lamps=Object.fromEntries(tvLamps.map(id=>{
    const node=root.getObjectByName(id)
    return [id,{node,pool:tvLampPool(node),amount:0}]
  })) as Record<typeof tvLamps[number],{node?:T.Object3D;pool:ReturnType<typeof tvLampPool>;amount:number}>
  const state={...roomDefaults}
  const homes=pillow?.position.clone(),tilt=pillow?.rotation.z??0
  const fabric=pillow instanceof T.Mesh&&pillow.material instanceof T.MeshStandardMaterial?pillow.material:null
  const linen=fabric?.color.clone(),accent=new T.Color('#667d78')
  let cushionAmount=0,acAmount=0,last=0
  function pick(ray:T.Raycaster):RoomAction|null{
    // A lamp is clicked from the room side, never through the wall.
    if(ray.ray.direction.x<0&&ray.ray.origin.x>-3.1)for(const [i,id] of tvLamps.entries()){
      const x=-3.20,z=ray.ray.origin.z+(x-ray.ray.origin.x)/ray.ray.direction.x*ray.ray.direction.z
      if(Math.abs(z-(i===0?2.454:.79))>.27)continue
      const node=lamps[id].node
      if(node?.visible&&ray.intersectObject(node,true).some(h=>h.object.visible&&h.object.name!=='lamp cable'&&
        !(h.object instanceof T.Mesh&&h.object.material instanceof T.MeshBasicMaterial&&h.object.material.transparent)))return id
    }
    if(minibarHit(root,ray))return 'fridge'
    for(const [id,mesh] of [['pillow',pillow],['tv',tv],['ac',ac]] as const){
      if(mesh&&ray.intersectObject(mesh,true).some(hit=>hit.object.visible))return id
    }
    return null
  }
  function toggle(id:RoomAction){
    state[id]=id==='fridge'?toggleMinibar(root):id==='brew'?brewer.toggle():!state[id]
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
    let lampMotion=false
    const lampStep=reduced?1:1-Math.exp(-dt/56)
    for(const id of tvLamps){
      const lamp=lamps[id],target=Number(state[id]),d=target-lamp.amount
      const next=reduced||Math.abs(d)<.003?target:lamp.amount+lampStep*d
      if(next!==lamp.amount){lamp.amount=next;lamp.pool?.set(next)}
      lampMotion||=next!==target
    }
    const airMoving=breeze?.(now,a,reduced||!idle,camera)??false
    const brewMotion=brewer.update(now,reduced)
    return {moving:lampMotion||brewMotion||a!==Number(state.ac)||s!==Number(state.pillow),airMoving}
  }
  return {pick,toggle,update,coffeeHit:brewer.hit,resting:()=>state.rest}
}
