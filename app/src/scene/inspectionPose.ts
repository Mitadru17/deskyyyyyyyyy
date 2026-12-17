import * as T from 'three'
import type {Desk} from '../scene'
import type {StoryId,Turn} from '../stories'

export type InspectionId=StoryId|'water_bottle'

const smooth=(v:number,a:number,b:number)=>T.MathUtils.smoothstep(v,a,b)
const rad=T.MathUtils.degToRad

// A sphere enclosing the rest bounds still encloses every supported rotation.
// Keep it inside the viewing strip's four perspective planes, not just inside
// the unrotated box's apparent height. This holds the prop at a steady depth.
function safeDepth(camera:T.PerspectiveCamera,eye:T.Vector3,radius:number,portrait:boolean,bottle:boolean){
  const left=portrait?-.90:bottle?-.01:-.015,right=.91
  const top=portrait?.83:.84,bottom=portrait?(bottle?-.52:-.52):-.78
  const corners=[[left,bottom],[right,bottom],[right,top],[left,top]].map(([x,y])=>
    new T.Vector3(x,y,0).unproject(camera).sub(camera.position).normalize())
  const axis=camera.getWorldDirection(new T.Vector3())
  let needed=0
  for(let i=0;i<4;i++){
    const inward=corners[i].clone().cross(corners[(i+1)%4]).normalize()
    needed=Math.max(needed,radius*eye.dot(axis)/Math.max(.01,Math.abs(inward.dot(eye))))
  }
  return needed
}

// Keep the real hierarchy intact. The flight path uses a centre pivot in world
// coordinates, then converts each frame back to the original local coordinates.
export function inspectionPose(desk:Desk,id:InspectionId){
  const node=desk.objects.get(id)!
  const parent=node.parent!
  const core=id==='perfume'||id==='headphones'
  const mounted=id==='headphones'||id==='controller'
  const shadow=desk.root.getObjectByName('contact_'+id) as T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>|undefined
  const opacity=shadow?.material.opacity??0
  const label=node.getObjectByName('study_label')
  // SkinnedMesh updates its attached bind inverse in updateMatrixWorld.
  parent.updateWorldMatrix(true,false)
  node.updateMatrixWorld(true)
  const position=node.position.clone(),orientation=node.quaternion.clone(),scale=node.scale.clone()
  const box=new T.Box3().setFromObject(node,true)
  const origin=box.getCenter(new T.Vector3())
  const pivot=node.worldToLocal(origin.clone())
  const rest=node.getWorldQuaternion(new T.Quaternion())
  const local=parent.getWorldQuaternion(new T.Quaternion()).invert()
  const liftY=id==='headphones'?.187:mounted?.175:.148
  const raised=origin.clone().add(new T.Vector3(0,liftY,0))
  const clear=raised.clone()
  clear.z=.52
  clear.x=.355
  const visibleBounds=()=>{
    reset()
    box.setFromObject(node,true)
    box.getCenter(origin)
    pivot.copy(node.worldToLocal(origin.clone()))
    raised.copy(origin).y+=liftY
  }
  const world=new T.Vector3(),q=new T.Quaternion(),offset=new T.Vector3()
  const face=new T.Quaternion(),end=new T.Vector3(),eye=new T.Vector3()
  const front=new T.Vector3(),destination=new T.Vector3(),delta=new T.Quaternion()
  const tilt=new T.Euler(0,0,0,'YXZ')
  function reset(){
    node.position.copy(position)
    node.quaternion.copy(orientation)
    node.scale.copy(scale)
    if(shadow)shadow.material.opacity=opacity
    if(label)label.visible=false
    node.updateMatrixWorld(true)
  }
  function fit(camera:T.PerspectiveCamera,w:number,h:number,portrait:boolean){
    camera.updateMatrixWorld()
    if(camera.position.z<1.25){
      clear.set(camera.position.x,origin.y+.075,camera.position.z-.72)
    }else{
      clear.set(.355,raised.y,.52)
    }
    const targetHeight=id==='water_bottle'
      ?Math.min(h*(portrait?.55:.67),w*(portrait?.52:.37))
      :Math.min(h*(portrait?.705:.61),w*(portrait?.635:.365))
    const dimensions=box.getSize(new T.Vector3())
    const fitSize=core?dimensions.y:Math.max(dimensions.y,dimensions.x*.78,dimensions.z*.58)
    const idealDepth=fitSize*camera.projectionMatrix.elements[5]*h/(2*targetHeight)
    const x=portrait?0:id==='water_bottle'?.34:.415,y=portrait?.14:id==='water_bottle'?0:-.061
    end.set(x,y,0).unproject(camera)
    eye.copy(end).sub(camera.position).normalize()
    const normal=camera.getWorldDirection(new T.Vector3())
    // Reserve enough room for the open hinge and both floating earbuds at every allowed turn.
    const radius=id==='earbuds'?Math.max(.086,dimensions.length()*.505):dimensions.length()*.505
    const depth=Math.max(idealDepth,safeDepth(camera,eye,radius,portrait,id==='water_bottle'))
    end.copy(camera.position).addScaledVector(eye,depth/eye.dot(normal))
    const up=new T.Vector3(0,1,0).applyQuaternion(camera.quaternion)
    face.setFromRotationMatrix(new T.Matrix4().lookAt(camera.position,end,up))
    // Interpolate in projected space so apparent size eases into the hold.
    front.copy(clear).project(camera)
    destination.copy(end).project(camera)
  }
  function apply(camera:T.PerspectiveCamera,t:number,turn:Turn){
    if(t<=0){reset();return}
    const flight=smooth(t,.43,1)
    const lift=smooth(t,0,.265)
    const away=smooth(t,.19,.46)
    if(t<=.46){
      world.lerpVectors(origin,raised,lift)
      world.z=T.MathUtils.lerp(origin.z,clear.z,away)
      world.x=T.MathUtils.lerp(origin.x,clear.x,smooth(t,.242,.46))
    }else{
      world.lerpVectors(front,destination,smooth(t,.46,1)).unproject(camera)
    }
    const basePitch=id==='watch'?74:id==='keyboard'?58:id==='mouse'||id==='earbuds'?22:-4
    delta.setFromEuler(tilt.set(rad(turn.pitch+basePitch),rad(turn.yaw+(mounted?-15:10)),rad(mounted?-10:9)))
    q.copy(face).multiply(delta)
    node.quaternion.slerpQuaternions(rest,q,flight).premultiply(local)
    offset.copy(pivot).multiply(scale).applyQuaternion(node.quaternion)
    node.position.copy(parent.worldToLocal(world)).sub(offset)
    if(shadow)shadow.material.opacity=opacity*(1-smooth(t,0,.16))
    if(label)label.visible=t>.4&&!node.getObjectByName('glb_visual_perfume')
    node.updateMatrixWorld(true)
  }
  return {node,reset,fit,apply,visibleBounds}
}
