import * as T from 'three'
import { type Id } from './catalog'
import { type Desk } from './scene'

export type Point = {x:number,y:number}
export type Projection = Partial<Record<Id|'waste_bin'|'chair',Point>>

// The eye sits ahead of the chair back; the existing anchor fit can widen the lens,
// but never backs the viewer away from the desk to fit the side controls.
export function fit(camera:T.PerspectiveCamera,desk:Desk,w:number,h:number,cleaning=false) {
  const breathingRoom=T.MathUtils.clamp(.65*(1.05-w/h),0,.22)
  camera.position.set(.10,.51,1.15+breathingRoom)
  camera.lookAt(.15,.27,-.09)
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
  // Reserve the bin in the same seated composition so the room switch does not jump.
  if(bin?.parent)addBounds(tmp.setFromObject(bin.parent,true))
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
  // Decorations never participate in picking. Skip whole scenic subtrees
  // before raycasting instead of rejecting their geometry afterwards.
  const candidates:T.Object3D[]=[]
  function visit(node:T.Object3D){
    if(!node.visible||node.userData.decoration)return
    if(node instanceof T.Mesh||node instanceof T.Line||node instanceof T.Points||node instanceof T.Sprite)candidates.push(node)
    for(const child of node.children)visit(child)
  }
  visit(desk.root)
  let node:T.Object3D|null=ray.intersectObjects(candidates,false)[0]?.object??null
  while(node){
    if(node.userData.id)return node.userData.id as Id
    node=node.parent
  }
  return null
}
