import * as T from 'three'
import { type Id } from './catalog'
import { type Desk } from './scene'

export type Point = {x:number,y:number}
export type Projection = Partial<Record<Id|'waste_bin'|'chair',Point>>

// Fit the extended seated room composition rather than off-edge wall extremes.
// Bounds exclude GLBs and lower floor-level extensions so camera framing remains seated at the desk.
export function fit(camera:T.PerspectiveCamera,desk:Desk,w:number,h:number,cleaning=false) {
  camera.position.set(0.16,.91,2.38)
  camera.lookAt(0.16,.35,-0.04)
  camera.updateMatrixWorld()
  camera.aspect=w/h
  camera.clearViewOffset()
  camera.fov=44
  camera.updateProjectionMatrix()
  const bounds=new T.Box2()
  const v=new T.Vector3()
  const tmp=new T.Box3()
  const bin=desk.root.getObjectByName('waste_bin_opening')
  const addBounds=(box:T.Box3)=>{
    if(box.isEmpty())return
    for(let i=0;i<8;i++) {
      v.set(i&1?box.max.x:box.min.x, i&2?box.max.y:box.min.y, i&4?box.max.z:box.min.z).project(camera)
      bounds.expandByPoint(new T.Vector2(v.x,v.y))
    }
  }
  for (const group of desk.objects.values()) {
    const box=new T.Box3()
    group.traverse(node=>{
      if(node instanceof T.Mesh && !node.userData.glbVisual && !node.userData.roomExtent && !node.userData.excludeFit){
        tmp.setFromObject(node,true)
        box.union(tmp)
      }
    })
    addBounds(box)
  }
  if(cleaning&&bin?.parent)addBounds(tmp.setFromObject(bin.parent,true))
  const center=bounds.getCenter(new T.Vector2())
  const size=bounds.getSize(new T.Vector2())
  const scale=Math.min(1.88/size.x,1.88/size.y)
  camera.fov=T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(22))/scale))
  camera.setViewOffset(w,h,center.x*w*scale/2,-center.y*h*scale/2,w,h)
  camera.updateProjectionMatrix()
  const result:Projection={}
  for(const [id,marker] of desk.anchors){
    marker.getWorldPosition(v).project(camera)
    result[id]={x:(1+v.x)*w/2,y:(1-v.y)*h/2}
  }
  if(cleaning&&bin){
    bin.getWorldPosition(v).project(camera)
    result.waste_bin={x:(1+v.x)*w/2,y:(1-v.y)*h/2}
  }
  return result
}

export function pick(desk:Desk,camera:T.Camera,x:number,y:number){
  const ray=new T.Raycaster()
  ray.setFromCamera(new T.Vector2(x,y),camera)
  const hits=ray.intersectObject(desk.root,true)
  for (const hit of hits) {
    let obj:T.Object3D|null=hit.object
    let id:Id|null=null, visible=true
    while(obj) {
      if(!obj.visible || obj.userData.decoration){visible=false;break}
      if(!id && obj.userData.id)id=obj.userData.id
      obj=obj.parent
    }
    if(!visible)continue
    return id
  }
  return null
}
