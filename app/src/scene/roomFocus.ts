import * as T from 'three'
import {editorialPrints,type EditorialPrint} from './editorialWall'
import {COUCH_NAME,REMOTE_NAME} from './couchReveal'
import {KEEPSAKE_NAME} from './studioShelf'

export const beanbagModels={
  beanbag_olive:'slouched_olive_bean_bag',
  beanbag_russet:'upright_russet_bean_bag',
} as const
export type BeanbagFocus=keyof typeof beanbagModels
export const isBeanbagFocus=(id:RoomFocus|null):id is BeanbagFocus=>id==='beanbag_olive'||id==='beanbag_russet'
export const jerseyFocuses=['jerseys','jersey_milan','jersey_neymar'] as const
export type RoomFocus='tv'|'console'|'minibar'|'couch'|'remote'|'coffee'|'books'|'keepsake'|'bed'|typeof jerseyFocuses[number]|BeanbagFocus|EditorialPrint
export {editorialPrints}
export const roomFocusLabels={
  tv:'Television',console:'PS5',minibar:'Minibar',couch:'Couch',remote:'TV remote',coffee:'Coffee station',books:'Reference shelf',keepsake:'Keepsake box',bed:'Bed',
  jerseys:'Ronaldo / Real Madrid',jersey_milan:'Kaká / AC Milan',jersey_neymar:'Neymar / Santos',
  beanbag_olive:'Olive beanbag',beanbag_russet:'Russet beanbag',
  room_poster_01:'Afterimage',room_poster_02:'Blue Hour',room_poster_03:'Counterform',
  room_poster_04:'Field Notes',room_poster_05:'Soft Circuit',room_poster_06:'No. 06',
} satisfies Record<RoomFocus,string>
export const isRoomPoster=(id:RoomFocus|null):id is EditorialPrint=>!!id&&id.startsWith('room_poster_')

type Extent=[number,number]
const mounts={
  tv:'media_tv_replaceable',console:'media_console_replaceable',minibar:'lounge_minibar',remote:REMOTE_NAME,couch:COUCH_NAME,
  jerseys:'real_madrid',jersey_milan:'ac_milan',jersey_neymar:'santos',
  coffee:'left_wall_coffee_station',keepsake:KEEPSAKE_NAME,books:'studio_reference_shelf',bed:'bedroom_bed',
} as const
const blockers=['gaming_chair',COUCH_NAME,'desk','interior rear wall'] as const
const front=new T.Vector3(0,0,1),right=new T.Vector3(1,0,0)
const corners=(min:T.Vector3,max:T.Vector3)=>
  Array.from({length:8},(_,i)=>new T.Vector3(i&1?max.x:min.x,i&2?max.y:min.y,i&4?max.z:min.z))

function drawn(node:T.Object3D|null){
  for(let o=node;o;o=o.parent)if(!o.visible)return false
  return true
}
function plateSize(node:T.Object3D){
  return node.userData.extent as Extent|undefined
}

export function createRoomFocusPicker(root:T.Object3D){
  const models=(Object.entries(mounts) as [keyof typeof mounts,string][])
    .flatMap(([id,name])=>{
      const node=root.getObjectByName(name)
      return node?[{id,node}]:[]
    })
  // The sewn bed and espresso housing are denser than their footprint.
  // Cull these two fixed stations before raycasting their render meshes.
  const staticFootprints=new Map<T.Object3D,T.Box3>()
  for(const {id,node} of models)if(id==='coffee'||id==='bed'){
    node.updateWorldMatrix(true,true)
    staticFootprints.set(node,new T.Box3().setFromObject(node).expandByScalar(.08))
  }
  const paper=editorialPrints.flatMap(([id])=>{
    const node=root.getObjectByName(id)
    const extent=node&&plateSize(node)
    return node&&extent?[{id,node,extent}]:[]
  })
  const occluders=blockers.flatMap(name=>{
    const node=root.getObjectByName(name)
    return node?[node]:[]
  })
  const couchOccluders=occluders.filter(n=>n.name!==COUCH_NAME)
  for(const name of ['slouched_olive_bean_bag','upright_russet_bean_bag']){
    const node=root.getObjectByName(name)
    if(node)couchOccluders.push(node)
  }
  const plane=new T.Plane(),normal=new T.Vector3(),centre=new T.Vector3(),intersection=new T.Vector3()
  return (ray:T.Raycaster):RoomFocus|null=>{
    let id:RoomFocus|null=null
    let distance=Infinity
    for(const record of models){
      if(!drawn(record.node))continue
      const footprint=staticFootprints.get(record.node)
      if(footprint&&!ray.ray.intersectsBox(footprint))continue
      const hit=ray.intersectObject(record.node,true).find(h=>drawn(h.object)&&!(h.object instanceof T.Mesh&&h.object.material instanceof T.MeshBasicMaterial&&h.object.material.transparent))
      if(hit&&hit.distance<distance){distance=hit.distance;id=record.id}
    }
    for(const record of paper){
      const {node,extent}=record
      if(!drawn(node))continue
      node.getWorldPosition(centre)
      normal.copy(front).transformDirection(node.matrixWorld)
      if(normal.dot(ray.ray.direction)>=0)continue
      plane.setFromNormalAndCoplanarPoint(normal,centre)
      if(!ray.ray.intersectPlane(plane,intersection))continue
      const t=intersection.distanceTo(ray.ray.origin)
      if(t<ray.near||t>ray.far||t>=distance)continue
      node.worldToLocal(intersection)
      if(Math.abs(intersection.x)>extent[0]/2+.009||Math.abs(intersection.y)>extent[1]/2+.009)continue
      id=record.id;distance=t
    }
    if(!id)return null
    const far=ray.far
    ray.far=Math.max(ray.near,distance-.012)
    try{
      if(ray.intersectObjects(id==='couch'?couchOccluders:id==='remote'?occluders.filter(node=>node.name!==COUCH_NAME):occluders,true).some(h=>drawn(h.object)))return null
    }finally{ray.far=far}
    return id
  }
}

/** Endpoints use real model/print bounds, including clearance for the swinging minibar door. */
export function setRoomFocus(camera:T.PerspectiveCamera,root:T.Object3D,id:RoomFocus,w:number,h:number){
  if(!w||!h)return false
  if(isBeanbagFocus(id))return setBeanbagFocus(camera,root,beanbagModels[id],w,h)
  const node=root.getObjectByName(
    isRoomPoster(id)?id:id==='tv'?'media_tv_screen':mounts[id],
  )
  if(!node||(id==='remote'&&!drawn(node)))return false
  node.updateWorldMatrix(true,true)
  const centre=node.getWorldPosition(new T.Vector3())
  const normal=front.clone().transformDirection(node.matrixWorld)
  const tangent=right.clone().transformDirection(node.matrixWorld)
  let positions:T.Vector3[],distance:number,side=0,lift=0
  const extent=plateSize(node)
  if(extent){
    const isJersey=jerseyFocuses.some(kit=>kit===id)
    distance=id==='tv'?1.70:isJersey?(w/h<1.12?1.04:.98):.77
    const [x,y]=extent.map(v=>v*.51)
    positions=[[-x,-y],[x,-y],[x,y],[-x,y]].map(([a,b])=>node.localToWorld(new T.Vector3(a,b,isJersey?.089:0)))
  }else if(id==='minibar'){
    centre.copy(node.localToWorld(new T.Vector3(-.06,.44,.09)))
    positions=corners(new T.Vector3(-.46,.006,-.225),new T.Vector3(.41,.905,.61)).map(v=>node.localToWorld(v))
    distance=1.46;side=.16;lift=.19
  }else if(id==='coffee'){
    centre.copy(node.localToWorld(new T.Vector3(-.006,.67,.031)))
    positions=corners(new T.Vector3(-.239,.41,-.153),new T.Vector3(.235,.914,.198)).map(v=>node.localToWorld(v))
    distance=w/h<1.12?.96:.82;side=-.16;lift=.23
  }else if(id==='books'){
    centre.copy(node.localToWorld(new T.Vector3(0,.562,.065)))
    positions=corners(new T.Vector3(-.335,.07,-.087),new T.Vector3(.335,1.08,.16)).map(v=>node.localToWorld(v))
    distance=1.26;side=-.17;lift=.16
  }else if(id==='keepsake'){
    centre.copy(node.localToWorld(new T.Vector3(0,.105,.02)))
    // Stable envelope: the camera must fit both the closed shell and open lid.
    positions=corners(new T.Vector3(-.23,-.005,-.105),new T.Vector3(.23,.293,.106)).map(v=>node.localToWorld(v))
    distance=w/h<1.12?.70:.58;side=.055;lift=.32
  }else if(id==='bed'){
    // From above the inner foot of the bed, looking towards its headboard.
    // Keep the complete framing path inside the camera-side room shell.
    const tall=w/h<1.12
    centre.copy(node.localToWorld(new T.Vector3(0,.37,0)))
    normal.set(tall?-.37:-.61,0,-1).normalize()
    tangent.set(-normal.z,0,normal.x)
    positions=corners(new T.Vector3(-.59,.15,-1.03),new T.Vector3(.59,.70,1.045)).map(v=>node.localToWorld(v))
    distance=tall?1.79:1.53;side=-.12;lift=tall?1.38:1.32
  }else if(id==='remote'){
    const bounds=new T.Box3().setFromObject(node)
    bounds.getCenter(centre);positions=corners(bounds.min,bounds.max)
    normal.set(.07,0,1).normalize();distance=.13;lift=.275
  }else if(id==='couch'){
    const tall=w/h<1.12
    centre.copy(node.localToWorld(new T.Vector3(tall?.045:.11,.43,.075)))
    positions=corners(new T.Vector3(-.78,.075,-.37),new T.Vector3(.785,.755,.36)).map(v=>node.localToWorld(v))
    distance=tall?1.56:1.46;side=.10;lift=tall?.60:.61
  }else{
    const bounds=new T.Box3().setFromObject(node)
    if(bounds.isEmpty())return false
    bounds.getCenter(centre)
    positions=corners(bounds.min,bounds.max)
    distance=.62;side=-.18;lift=.10
  }
  camera.up.set(0,1,0)
  camera.aspect=w/h
  camera.position.copy(centre).addScaledVector(normal,distance).addScaledVector(tangent,side)
  camera.position.y+=lift
  camera.lookAt(centre)
  camera.clearViewOffset()
  camera.fov=45
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  let gain=0
  for(const point of positions){
    point.project(camera)
    gain=Math.max(gain,Math.abs(point.x)/.78,Math.abs(point.y)/.67)
  }
  camera.fov=T.MathUtils.clamp(T.MathUtils.radToDeg(2*Math.atan(Math.tan(Math.PI/8)*gain)),22,88)
  camera.updateProjectionMatrix()
  return true
}


// Fit the actual upholstery, not its floor shadow, without a wide-angle lens.
function setBeanbagFocus(camera:T.PerspectiveCamera,root:T.Object3D,name:string,w:number,h:number){
  const bag=root.getObjectByName(name)
  const shell=bag?.getObjectByName('asymmetric weighted fabric shell')
  if(!bag||!shell)return false
  root.updateMatrixWorld(true)
  const bounds=new T.Box3().setFromObject(shell)
  const centre=bounds.getCenter(new T.Vector3())
  const points=corners(bounds.min,bounds.max)
  const largeFurniture=['two_seat_linen_sofa','lounge_minibar','desktop_slab','desk','bedroom_bed','gaming_chair']
    .map(id=>root.getObjectByName(id))
    .filter((n):n is T.Object3D=>!!n&&drawn(n))
  for(const other of Object.values(beanbagModels)){
    const shape=other!==name&&root.getObjectByName(other)?.getObjectByName('asymmetric weighted fabric shell')
    if(shape)largeFurniture.push(shape)
  }
  const radius=.57
  const up=new T.Vector3(0,1,0), probe=new T.Vector3(), direction=new T.Vector3()
  const ray=new T.Raycaster()
  camera.up.copy(up)
  camera.aspect=w/h
  camera.clearViewOffset()
  camera.fov=33
  camera.updateProjectionMatrix()
  let bestScore=-Infinity
  const best=new T.Vector3()
  for(const azimuth of [.22,-.34,.76,-.87,1.48,-1.53,2.34,-2.28,3.12]){
    direction.set(Math.sin(azimuth),.40,Math.cos(azimuth)).normalize()
    let near=radius,far=5.5
    for(let i=0;i<10;i++){
      const distance=(near+far)/2
      camera.position.copy(centre).addScaledVector(direction,distance)
      camera.lookAt(centre);camera.updateMatrixWorld()
      const fits=points.every(p=>{
        probe.copy(p).project(camera)
        return Math.abs(probe.x)<.80&&Math.abs(probe.y)<.70
      })
      if(fits)far=distance
      else near=distance
    }
    const at=camera.position.copy(centre).addScaledVector(direction,far)
    const outside=Math.max(0,Math.abs(at.x-.10)-3.30,.01-at.z,at.z-4.43)
    let score=4-outside*10-Math.abs(azimuth)*.19
    for(const y of [bounds.min.y+.09,centre.y,bounds.max.y-.04]){
      probe.copy(centre).setY(y).sub(at)
      ray.far=probe.length()-.13
      ray.set(at,probe.normalize())
      if(ray.intersectObjects(largeFurniture,true).some(hit=>drawn(hit.object)))score-=2
    }
    if(score>bestScore){bestScore=score;best.copy(at)}
  }
  camera.position.copy(best)
  camera.lookAt(centre);camera.updateMatrixWorld()
  return true
}
