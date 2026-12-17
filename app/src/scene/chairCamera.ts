import {CubicBezierCurve3,PerspectiveCamera,Raycaster,Vector2,Vector3,MathUtils} from 'three'
import type {Desk} from '../scene'
import {fit,type Projection} from '../view'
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

// Blink is held at the pillow pose. The later rise settles in the bedside
// aisle with time to breathe before the next interaction becomes available.
export const WAKE_MS=1300
function wakeRoom(camera:PerspectiveCamera,w:number,h:number){
  camera.position.set(2.36,.92,4.42)
  camera.up.set(0,1,0)
  camera.lookAt(.20,.49,.11)
  camera.fov=MathUtils.lerp(90,64,MathUtils.smoothstep(w/h,.80,1.66))
  camera.setViewOffset(w,h,0,0,w,h)
  camera.updateMatrixWorld()
}

function wakeProjection(camera:PerspectiveCamera,desk:Desk,w:number,h:number){
  const points:Projection={}
  const scratch=new Vector3()
  function project(node:{getWorldPosition(target:Vector3):Vector3}){
    const p=node.getWorldPosition(scratch).project(camera)
    return {x:(1+p.x)*w/2,y:(1-p.y)*h/2}
  }
  for(const [id,marker] of desk.anchors)points[id]=project(marker)
  points.chair=project(desk.roomNodes.gamingChair.getObjectByName('chair_pick_point')!)
  return points
}

export function wakingCameraPath(camera:PerspectiveCamera,desk:Desk,w:number,h:number){
  const wide=camera.clone()
  wakeRoom(wide,w,h)
  const points=wakeProjection(wide,desk,w,h)

  const pillow=wide.clone()
  pillow.position.set(2.65,-.09,3.50)
  // Land the first open eyelid on real plaster, slightly angled toward the
  // ceiling/wall seam instead of pointing the eye at a featureless sky plane.
  pillow.lookAt(2.04,2.12,2.98)
  pillow.rotateZ(-.056)
  pillow.fov=MathUtils.lerp(62,55,MathUtils.smoothstep(w/h,.80,1.66))
  const chair=desk.roomNodes.gamingChair
  function apply(progress:number){
    const drift=MathUtils.smootherstep(progress,.12,1)
    const lift=MathUtils.smootherstep(progress,.11,.94)
    const aim=MathUtils.smoothstep(progress,.07,.96)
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
  fit(camera,desk,w,h)
  const seated=camera.clone(),standing=seated.clone()
  const chair=desk.roomNodes.gamingChair
  wakeRoom(standing,w,h)
  const points=wakeProjection(standing,desk,w,h)
  // Follow an arc around the armrest before lowering. The endpoint is above the seat
  // and in front of the backrest, so the chair drops out of view without a fade or cut.
  const approach=new CubicBezierCurve3(standing.position.clone(),
    new Vector3(1.93,standing.position.y,3.87),new Vector3(.68,standing.position.y,1.16),seated.position.clone())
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
