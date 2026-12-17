import {Box3,CubicBezierCurve3,PerspectiveCamera,Raycaster,Vector2,Vector3,MathUtils} from 'three'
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

export function chairCameraPath(camera:PerspectiveCamera,desk:Desk,w:number,h:number){
  const points=fit(camera,desk,w,h)
  const seated=camera.clone(),standing=seated.clone()
  const chair=desk.roomNodes.gamingChair
  const pick=chair.getObjectByName('chair_pick_point')!
  // Fit the actual chair, not its contact-shadow plane or an unrelated DOM hit box.
  const b=new Box3()
  chair.traverse(node=>{
    if((node as {isMesh?:boolean}).isMesh&&!node.userData.decoration)b.union(new Box3().setFromObject(node))
  })
  const centre=b.getCenter(new Vector3())
  standing.position.set(1.27,1.035,2.65)
  standing.lookAt(centre.clone().add(new Vector3(-.03,.10,-.20)))
  standing.fov=40;standing.clearViewOffset();standing.updateMatrixWorld()
  const extent=new Vector2(),corner=new Vector3()
  for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
    corner.set(x,y,z).project(standing)
    extent.set(Math.max(extent.x,Math.abs(corner.x)),Math.max(extent.y,Math.abs(corner.y)))
  }
  const margin=.82
  if(extent.x>margin||extent.y>margin){
    standing.fov=MathUtils.radToDeg(2*Math.atan(Math.tan(MathUtils.degToRad(20))*Math.max(extent.x/margin,extent.y/margin)))
    standing.updateProjectionMatrix()
  }
  const p=pick.getWorldPosition(new Vector3()).project(standing)
  points.chair={x:(1+p.x)*w/2,y:(1-p.y)*h/2}
  // Follow an arc around the armrest before lowering. The endpoint is above the seat
  // and in front of the backrest, so the chair drops out of view without a fade or cut.
  const approach=new CubicBezierCurve3(standing.position.clone(),
    new Vector3(1.13,standing.position.y,2.30),new Vector3(.58,standing.position.y,1.11),seated.position.clone())
  function apply(progress:number){
    const move=MathUtils.smootherstep(progress,.035,.91)
    const lower=MathUtils.smootherstep(progress,.43,.93)
    const aim=MathUtils.smootherstep(progress,.13,.97)
    const settle=Math.sin(Math.PI*MathUtils.smootherstep(progress,.82,1))
    approach.getPoint(move,camera.position)
    camera.position.y=MathUtils.lerp(standing.position.y,seated.position.y,lower)-.017*settle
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
