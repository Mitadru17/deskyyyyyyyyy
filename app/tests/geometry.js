import * as T from 'three'
import { createScene } from '../src/scene'
import { fit,pick } from '../src/view'

export function inspectScene(width,height){
  const desk=createScene()
  const camera=new T.PerspectiveCamera()
  const points=fit(camera,desk,width,height)
  const ids=[...desk.objects.keys()]
  const meshes={},targets={},surfaces={},collisions=[],contacts=[],misses=[],outside=[]
  function project(v) {
    v.project(camera)
    return [(v.x+1)*width/2,(1-v.y)*height/2]
  }
  function vec(v) {return v.toArray().map(n=>+n.toFixed(6))}
  for (const [id,root] of desk.objects){
    const parts=meshes[id]=[]
    const bounds=new T.Box3()
    function measure(o){
      if(o!==root && o.userData.id)return
      if(o.isMesh&&!o.userData.decoration&&!o.userData.roomExtent){
        const b=new T.Box3().setFromObject(o,true)
        parts.push(b)
        bounds.union(b)
        if(o.name==='screen_surface'){
          const vertices=o.geometry.getAttribute('position')
          const cornersFromMesh=[0,1,3,2].map(i=>new T.Vector3().fromBufferAttribute(vertices,i))
          if(cornersFromMesh.some((v,i)=>v.distanceTo(new T.Vector3(...o.userData.corners[i]))>1e-6))
            throw Error('Screen corner mismatch '+id)
          const corners=o.userData.corners.map(p=>project(o.localToWorld(new T.Vector3(...p))))
          const shell=o.parent.children[0]
          shell.geometry.computeBoundingBox()
          const {min,max}=shell.geometry.boundingBox
          const bezel=[[min.x,max.y],[max.x,max.y],[max.x,min.y],[min.x,min.y]]
            .map(([x,y])=>project(shell.localToWorld(new T.Vector3(x,y,max.z))))
          surfaces[id]={...o.userData,projected:corners,bezel}
        }
      }
      o.children.forEach(measure)
    }
    measure(root)
    const {x,y}=points[id]
    desk.mode(id.startsWith('dust_')||id.startsWith('trash_')?'setup':'studio')
    const hit=pick(desk,camera,2*x/width-1,1-2*y/height)
    if(hit!==id) misses.push({id,hit})
    const frame=new T.Box2()
    for(let i=0;i<8;i++){
      const [a,b]=project(new T.Vector3(i&1?bounds.max.x:bounds.min.x,i&2?bounds.max.y:bounds.min.y,i&4?bounds.max.z:bounds.min.z))
      frame.expandByPoint(new T.Vector2(a,b))
    }
    if(frame.min.x<0||frame.min.y<0||frame.max.x>width||frame.max.y>height)outside.push(id)
    targets[id]={parent:root.parent.name,position:vec(root.position),rotation:root.quaternion.toArray(),scale:vec(root.scale),
      bounds:[vec(bounds.min),vec(bounds.max)],projection:[vec(frame.min),vec(frame.max)],point:[x,y],hit}
  }
  // Conservative broad phase on individual mesh boxes. Mask planes intentionally
  // share display space. The band rests on its saddle, checked separately below.
  for(const [i,id] of ids.entries()) for(const next of ids.slice(i+1)){
    const overlap=meshes[id].some(a=>meshes[next].some(b=>a.intersectsBox(b)&&
      a.clone().intersect(b).getSize(new T.Vector3()).toArray().every(d=>d>.00005)))
    if(!overlap)continue
    if(next==='dust_'+id || (id==='headphone_stand'&&next==='headphones'))
      contacts.push([id,next])
    else collisions.push([id,next])
  }
  const asset=id=>desk.objects.get(id)
  const attachments=Object.fromEntries(['upper_monitor','tablet','headphones','controller'].map(id=>[id,asset(id).parent.name]))
  const pose=JSON.stringify(ids.map(id=>asset(id).matrixWorld.elements))
  for(const mode of ['studio','setup','studio'])desk.mode(mode)
  const stable=pose===JSON.stringify(ids.map(id=>asset(id).matrixWorld.elements))
  const keyboardGap=targets.keyboard.bounds[0][0]-targets.rgb_pad.bounds[1][0]
  const laptopGap=targets.rgb_pad.bounds[0][2]-targets.laptop.bounds[1][2]
  const tabletGap=targets.tablet.bounds[0][0]-targets.mouse.bounds[1][0]
  const bottleGap=targets.water_bottle.bounds[0][0]-targets.monster_can.bounds[1][0]
  // Sample actual band vertices within the footprint of the raised support.
  const band=asset('headphones').children.find(o=>o.geometry?.type==='TubeGeometry')
  const support=asset('headphones').parent
  let bandGap=Infinity
  for(let i=0;i<band.geometry.attributes.position.count;i++){
    const p=support.worldToLocal(band.localToWorld(new T.Vector3().fromBufferAttribute(band.geometry.attributes.position,i)))
    if(Math.abs(p.x)<=.006&&Math.abs(p.z)<=.021)bandGap=Math.min(bandGap,p.y)
  }
  const dockGap=targets.controller.bounds[0][1]-(targets.controller_dock.bounds[0][1]+.042)
  const report={targets,surfaces,collisions,contacts,misses,outside,attachments,stable,keyboardGap,laptopGap,tabletGap,bottleGap,bandGap,dockGap,
    camera:{position:vec(camera.position),quaternion:camera.quaternion.toArray(),fov:camera.fov,view:camera.view}}
  desk.dispose()
  return report
}
