import {CubicBezierCurve3,PerspectiveCamera,Raycaster,Vector2,Vector3,MathUtils} from 'three'
import type {Desk} from '../scene'
import {fit} from '../view'
import {SEATING_MS} from '../state/boot'

export const SEAT_DEADLINE_MS=SEATING_MS+1250

// Catch up on decodable slow frames without stepping through the entire sit in one draw.
export function advanceSeating(elapsed:number,frameMs:number){
  return Math.min(SEATING_MS,elapsed+MathUtils.clamp(frameMs,0,SEATING_MS/4))
}

export function chairHit(chair:Desk['roomNodes']['gamingChair'],ray:Raycaster,camera:PerspectiveCamera,ndc:Vector2){
  if(!chair.visible)return false
  ray.setFromCamera(ndc,camera)
  return ray.intersectObject(chair,true).some(h=>h.object.visible&&!h.object.userData.decoration)
}

// Settle in the bedside aisle before the final eyelid opens fully. This exact
// pose also starts the chair travel; the scene never cuts after the blink.
export const WAKE_MS=930
function wakeRoom(camera:PerspectiveCamera,w:number,h:number){
  camera.position.set(1.47,.65,4.58)
  camera.up.set(0,1,0)
  camera.lookAt(.08,.49,.11)
  camera.fov=MathUtils.lerp(90,64,MathUtils.smoothstep(w/h,.80,1.66))
  camera.setViewOffset(w,h,0,0,w,h)
  camera.updateMatrixWorld()
}

function chairProjection(camera:PerspectiveCamera,desk:Desk,w:number,h:number){
  const p=desk.roomNodes.gamingChair.getObjectByName('chair_pick_point')!.getWorldPosition(new Vector3()).project(camera)
  return {x:(1+p.x)*w/2,y:(1-p.y)*h/2}
}

export function wakingCameraPath(camera:PerspectiveCamera,desk:Desk,w:number,h:number){
  const points=fit(camera,desk,w,h)
  const wide=camera.clone()
  wakeRoom(wide,w,h)
  points.chair=chairProjection(wide,desk,w,h)

  const pillow=wide.clone()
  pillow.position.set(2.65,-.09,3.50)
  pillow.lookAt(-.20,.90,-.07)
  pillow.rotateZ(-.074)
  pillow.fov=Math.min(94,wide.fov+5)
  const chair=desk.roomNodes.gamingChair
  function apply(progress:number){
    const drift=MathUtils.smootherstep(progress,.05,1)
    const lift=MathUtils.smootherstep(progress,.09,.94)
    const aim=MathUtils.smootherstep(progress,.02,.96)
    camera.position.lerpVectors(pillow.position,wide.position,drift)
    camera.position.y=MathUtils.lerp(pillow.position.y,wide.position.y,lift)
    camera.quaternion.slerpQuaternions(pillow.quaternion,wide.quaternion,aim)
    camera.fov=MathUtils.lerp(pillow.fov,wide.fov,aim)
    camera.setViewOffset(w,h,0,0,w,h)
    camera.updateMatrixWorld()
    chair.visible=true
  }
  return {points,apply}
}

export function chairCameraPath(camera:PerspectiveCamera,desk:Desk,w:number,h:number){
  const points=fit(camera,desk,w,h)
  const seated=camera.clone(),standing=seated.clone()
  const chair=desk.roomNodes.gamingChair
  wakeRoom(standing,w,h)
  points.chair=chairProjection(standing,desk,w,h)
  // Follow an arc around the armrest before lowering. The endpoint is above the seat
  // and in front of the backrest, so the chair drops out of view without a fade or cut.
  const approach=new CubicBezierCurve3(standing.position.clone(),
    new Vector3(1.39,standing.position.y,3.87),new Vector3(.68,standing.position.y,1.16),seated.position.clone())
  function apply(progress:number){
    const move=MathUtils.smootherstep(progress,.035,.91)
    const lift=MathUtils.smootherstep(progress,.017,.33)
    const lower=MathUtils.smootherstep(progress,.37,.85)
    const aim=MathUtils.smootherstep(progress,.13,.97)
    const settle=Math.sin(Math.PI*MathUtils.smootherstep(progress,.82,1))
    approach.getPoint(move,camera.position)
    const standingEye=MathUtils.lerp(standing.position.y,1.035,lift)
    camera.position.y=MathUtils.lerp(standingEye,seated.position.y,lower)-.017*settle
    camera.quaternion.slerpQuaternions(standing.quaternion,seated.quaternion,aim)
    camera.rotateZ(-.018*Math.sin(Math.PI*MathUtils.smootherstep(progress,.09,.83)))
    camera.fov=MathUtils.lerp(standing.fov,seated.fov,aim)
    camera.setViewOffset(w,h,seated.view!.offsetX*aim,seated.view!.offsetY*aim,w,h)
    camera.updateMatrixWorld()
    // The real room chair stays present throughout the sit and is behind/below the seated eye.
    chair.visible=true
  }
  return {points,apply}
}
