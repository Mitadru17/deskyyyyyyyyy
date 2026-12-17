import { Plane, Vector3, type Object3D, type Raycaster, type Material } from 'three'
import { BALCONY_OPENING } from './walkoutBalcony'

const wall=new Plane(new Vector3(0,0,1),.478)
const hit=new Vector3()

/** Only a direct click through the actual doorway can enter the balcony lens. */
export function balconyPortalHit(ray:Raycaster,room:Object3D,movingPanel:Object3D){
  return hitsAperture(ray,room,BALCONY_OPENING,movingPanel)
}

export function rightWindowPortalHit(ray:Raycaster,room:Object3D){
  return hitsAperture(ray,room,{left:1.48,right:1.96,floor:.16,head:.98})
}

function hitsAperture(ray:Raycaster,room:Object3D,bounds:{left:number;right:number;floor:number;head:number},movingPanel?:Object3D){
  if(ray.ray.direction.z>=-.01||!ray.ray.intersectPlane(wall,hit))return false
  const {left,right,floor,head}=bounds
  if(hit.x<=left+.025||hit.x>=right-.025||hit.y<=floor+.025||hit.y>=head-.025)return false
  const oldFar=ray.far
  ray.far=Math.min(oldFar,ray.ray.origin.distanceTo(hit)-.003)
  try{
    return !ray.intersectObject(room,true).some(({object})=>{
      let onDoor=false
      for(let node:Object3D|null=object;node;node=node.parent){
        if(!node.visible)return false
        onDoor||=node===movingPanel
      }
      if(onDoor)return true // Glass is see-through, but cannot be clicked through while sliding.
      const m=(object as Object3D & {material?:Material|Material[]}).material
      return !!m&&(Array.isArray(m)?m:[m]).some(x=>x.visible&&(!x.transparent||x.opacity>=.85))
    })
  }finally{ray.far=oldFar}
}
