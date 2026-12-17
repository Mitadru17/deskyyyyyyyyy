import * as T from 'three'
import {group,type Kit} from '../kit'

export const COUCH_NAME='two_seat_linen_sofa'
export const REMOTE_NAME='couch_hidden_tv_remote'
export const COUCH_SEAT='couch_right_seat_cushion'
export const COUCH_BACK='couch_right_back_cushion'
export const COUCH_REVEAL_MS=680

/** A real unbranded 13 cm remote in the seam, never an icon or UI overlay. */
export function addCouchRemote(k:Kit,sofa:T.Group){
  const prop=group(sofa,REMOTE_NAME,[.215,.399,-.175])
  const charcoal=new T.MeshStandardMaterial({color:'#22242a',roughness:.53})
  const panel=new T.MeshStandardMaterial({color:'#15171c',roughness:.60})
  const accent=new T.MeshStandardMaterial({color:'#668077',roughness:.48})
  const power=new T.MeshStandardMaterial({color:'#b4554d',roughness:.60})
  const ir=new T.MeshPhysicalMaterial({color:'#492329',roughness:.27,clearcoat:.53})
  function body(x:number,y:number,z:number,w:number,h:number,d:number,mat:T.Material,edge:number){
    const o=k.box(prop,[x,y,z],[w,h,d],mat,edge)
    o.castShadow=false
    return o
  }
  body(0,0,0,.043,.016,.136,charcoal,.007).name='rounded graphite remote body'
  body(0,.007,.001,.037,.004,.121,panel,.0018).name='inset rubber button deck'
  body(0,0,-.066,.027,.009,.006,ir,.0024).name='smoked infrared lens'
  body(-.011,.010,-.048,.007,.004,.006,power,.0015).name='power button'
  body(.010,.010,-.043,.009,.004,.016,accent,.0019).name='volume rocker'
  const nav=k.mesh(prop,new T.CylinderGeometry(.011,.011,.0045,22),[0,.009,-.014],accent)
  nav.castShadow=false;nav.name='navigate dial'
  const centre=k.mesh(prop,new T.CylinderGeometry(.005,.005,.003,16),[0,.012,-.014],panel)
  centre.castShadow=false;centre.name='select button'
  const keypad=new T.InstancedMesh(new T.BoxGeometry(.0053,.003,.0066),charcoal,12)
  const matrix=new T.Matrix4()
  for(let n=0;n<12;n++){
    matrix.makeTranslation(((n%3)-1)*.009,.011,.003+Math.floor(n/3)*.0092)
    keypad.setMatrixAt(n,matrix)
  }
  keypad.name='twelve raised silicone buttons';prop.add(keypad)
  prop.visible=false
  // Keep it out of the desk fitting and generic pickers. Couch close-up has its own rays.
  prop.traverse(node=>{node.userData.decoration=true;node.userData.roomExtent=true})
  return prop
}

export function createCouchReveal(root:T.Object3D){
  const sofa=root.getObjectByName(COUCH_NAME)
  const remote=sofa?.getObjectByName(REMOTE_NAME)
  const back=sofa?.getObjectByName(COUCH_BACK)
  const rest=back?.position.clone()
  const tilt=back?.rotation.x??0
  let progress=0,from=0,to=0,began=0

  function apply(p:number){
    if(!remote||!back||!rest)return
    if(!p){
      remote.position.set(.215,.399,-.175)
      remote.rotation.set(0,-.07,0)
      remote.visible=false
      back.position.copy(rest);back.rotation.x=tilt
      return
    }
    const slide=T.MathUtils.smootherstep(p,.07,.96)
    const lift=T.MathUtils.smootherstep(p,.02,.34)*(1-T.MathUtils.smootherstep(p,.58,1))
    remote.visible=p>.07
    remote.position.set(.215+.042*slide,.399+.020*Math.sin(slide*Math.PI)+.004*slide,-.175+.327*slide)
    remote.rotation.set(-.11*Math.sin(slide*Math.PI),T.MathUtils.lerp(-.07,.20,slide),.035*Math.sin(slide*Math.PI))
    back.position.copy(rest)
    back.position.y+=.047*lift
    back.position.z-=.013*lift
    back.rotation.x=tilt-.075*lift
  }

  function update(now:number,reduced:boolean){
    if(progress===to)return false
    const t=reduced?1:Math.max(0,Math.min(1,(now-began)/(COUCH_REVEAL_MS*Math.abs(to-from))))
    progress=t===1?to:T.MathUtils.lerp(from,to,t*t*(3-2*t))
    apply(progress)
    return progress!==to
  }

  function set(open:boolean,now:number,reduced:boolean){
    if(!remote||!back||to===Number(open))return false
    update(now,reduced)
    from=progress;to=Number(open);began=now
    if(reduced)update(now,true)
    // Exact state when the destination already equals a reversal's current pose.
    if(progress===to)apply(progress)
    return true
  }

  function reset(){
    const changed=progress!==0||to!==0
    progress=from=to=began=0
    apply(0)
    return changed
  }

  function powerHit(ray:T.Raycaster){
    return !!remote?.visible&&ray.intersectObject(remote,true)[0]?.object.name==='power button'
  }
  function pick(ray:T.Raycaster){
    if(!sofa||!remote)return false
    const hit=ray.intersectObject(sofa,true).find(h=>{
      for(let cursor:T.Object3D|null=h.object;cursor;cursor=cursor.parent)if(!cursor.visible)return false
      return !h.object.userData.contact
    })
    if(!hit)return false
    for(let cursor:T.Object3D|null=hit.object;cursor&&cursor!==sofa;cursor=cursor.parent)if(cursor===remote)return true
    if(hit.object.name!==COUCH_SEAT&&hit.object.name!==COUCH_BACK)return false
    // Use the actual seat/back fabric hit, only in the right hand crease.
    const local=sofa.worldToLocal(hit.point.clone())
    return local.x>=.035&&local.x<=.48&&local.y>=.355&&local.y<=.50&&local.z>=-.195&&local.z<=.17
  }

  reset()
  return {set,reset,update,pick,powerHit,open:()=>to===1}
}
