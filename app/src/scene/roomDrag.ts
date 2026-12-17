import * as T from 'three'

const FLOOR=-.74
const limits={minX:-3.39,maxX:3.59,minZ:-.36,maxZ:4.52}
const SOFA='two_seat_linen_sofa'
const CUSHION='room_sofa_accent_cushion'
const furniture=[SOFA,'desk','bedroom_bed','bedside_walnut_table','studio_reference_shelf','left_wall_coffee_station','gaming_chair','lounge_minibar','media_cabinet','tv_lamp_left','tv_lamp_right','floor_plant','obj_floor_lamp','cleaning_bucket','waste_bin']
const movable=[['slouched_olive_bean_bag',.36],['upright_russet_bean_bag',.35],[CUSHION,.15]] as const
const floorPlane=new T.Plane(new T.Vector3(0,1,0),-FLOOR)
type Footprint={minX:number,maxX:number,minZ:number,maxZ:number}
type Prop={node:T.Object3D,radius:number,pillow:boolean}
type Grip={item:Prop,pointer:number,sx:number,sy:number,origin:T.Vector3,offset:T.Vector3,
 target:T.Vector3,dropY:number,dragging:boolean,clearSeat:boolean,trace:T.Vector3[],boxes:Map<string,Footprint>,
 legal:boolean,owned:boolean,rotation:T.Quaternion,flat:T.Quaternion,scale:T.Vector3}
type Contact={height:number;align:number;bulge:number;direction:number}
type Settle={grip:Grip,path:T.Vector3[],start:number,back:boolean,contact?:Contact}

type DropFrame={slide:number;lift:number;compression:number;rock:number;done:boolean}
const GRAVITY=9.81, CONTACT_MS=180
// The room already has swept footprint checks. A closed-form vertical drop
// plus decaying fabric contact adds weight without installing a world/solver.
export function sampleBeanbagDrop(ms:number,align:number,height:number,out:DropFrame){
  const flight=Math.sqrt(2*height/GRAVITY)*1000
  const time=Math.max(0,ms-align)/1000
  const impact=T.MathUtils.clamp((ms-align-flight)/CONTACT_MS,0,1)
  const damping=(1-impact)**3
  const stiffness=Math.min(.26,Math.sqrt(2*GRAVITY*height)*.19)
  const slide=align?T.MathUtils.clamp(ms/align,0,1):1
  out.slide=slide*slide*(3-2*slide)
  out.lift=Math.max(0,height-GRAVITY*time*time/2)
  out.compression=impact>0?stiffness*damping*Math.max(0,Math.sin(impact*Math.PI*2.35)):0
  out.rock=impact>0&&impact<1?.105*damping*Math.sin(impact*Math.PI*3.5):0
  out.done=impact===1
  return out
}

export function clearRoomFloor(point:Pick<T.Vector3,'x'|'z'>,radius:number,obstacles:Iterable<Footprint>){
  const {x,z}=point
  if(x-radius<limits.minX||x+radius>limits.maxX||z-radius<limits.minZ||z+radius>limits.maxZ)return false
  for(const box of obstacles){
    const dx=x-T.MathUtils.clamp(x,box.minX,box.maxX)
    const dz=z-T.MathUtils.clamp(z,box.minZ,box.maxZ)
    if(dx*dx+dz*dz<(radius+.022)**2)return false
  }
  return true
}

const visible=(object:T.Object3D)=>{
  for(let node:T.Object3D|null=object;node;node=node.parent)if(!node.visible)return false
  return true
}

export function mountRoomDrag(root:T.Object3D,camera:T.Camera,canvas:HTMLCanvasElement,{
  enabled,invalidate,accent,reduced,inspectBeanbag,cushionOnly=false
}:{enabled:()=>boolean,invalidate:()=>void,accent:()=>void,reduced:boolean,inspectBeanbag?:(name:string)=>void,cushionOnly?:boolean}){
  const props=movable.flatMap(([name,radius])=>{
    const node=root.getObjectByName(name)
    return node?[{node,radius,pillow:name===CUSHION}]:[]
  })
  const ray=new T.Raycaster(), cursor=new T.Vector2(), point=new T.Vector3(), sample=new T.Vector3()
  const box=new T.Box3(), local=new T.Vector3()
  const verticalAxis=new T.Vector3(0,1,0), swaying=new T.Quaternion()
  const drop:DropFrame={slide:0,lift:0,compression:0,rock:0,done:false}
  const marker=new T.Mesh(new T.RingGeometry(.94,1,38),new T.MeshBasicMaterial({
    color:'#e7e49b',side:T.DoubleSide,transparent:true,opacity:.74,depthWrite:false,
  }))
  marker.name='room furniture position guide'
  marker.userData.decoration=true
  marker.rotation.x=-Math.PI/2
  marker.visible=false
  root.add(marker)
  let held:Grip|undefined, frame=0,last=0
  const settling:Settle[]=[]
  function rayAt(e:PointerEvent){
    const b=canvas.getBoundingClientRect()
    cursor.set(2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height)
    ray.setFromCamera(cursor,camera)
  }
  function pick(){
    const candidates=props.filter(item=>(!cushionOnly||item.pillow)&&visible(item.node)&&!settling.some(s=>s.grip.item===item))
    const hit=ray.intersectObjects(candidates.map(item=>item.node),true).find(h=>visible(h.object)
      &&!(h.object instanceof T.Mesh&&h.object.material instanceof T.MeshBasicMaterial&&h.object.material.transparent))
    if(!hit)return
    const item=candidates.find(candidate=>{
      for(let node:T.Object3D|null=hit.object;node;node=node.parent)if(node===candidate.node)return true
      return false
    })
    // Never pick through a nearer sofa arm, desk, cutaway or other furniture.
    const front=ray.intersectObject(root,true).find(h=>visible(h.object)&&h.object!==marker
      &&!(h.object instanceof T.Mesh&&h.object.material instanceof T.MeshBasicMaterial&&h.object.material.transparent))
    return front&&front.distance<hit.distance-.012?undefined:item
  }
  function pose(item:Prop,world:T.Vector3){
    local.copy(world)
    item.node.position.copy(item.node.parent?.worldToLocal(local)??local)
  }
  function staticBounds(){
    const boxes=new Map<string,Footprint>()
    for(const id of furniture){
      const node=root.getObjectByName(id)
      if(!node||!visible(node))continue
      box.setFromObject(node)
      if(!box.isEmpty())boxes.set(id,{minX:box.min.x,maxX:box.max.x,minZ:box.min.z,
        maxZ:id==='lounge_minibar'?Math.max(box.max.z,.46):box.max.z})

    }
    return boxes
  }
  function blockers(g:Grip,ignoreSofa=false){
    const bounds=[...g.boxes].filter(([name])=>!ignoreSofa||name!==SOFA).map(([,b])=>b)
    for(const other of props){
      if(other===g.item||!visible(other.node))continue
      const p=other.node.getWorldPosition(new T.Vector3())
      const active=settling.find(f=>f.grip.item===other)
      const reserved=active?.path.at(-1)
      const radius=other.radius*(1+(active?.contact?.bulge??0))
      for(const at of reserved?[p,reserved]:[p]){
        bounds.push({minX:at.x-radius,maxX:at.x+radius,minZ:at.z-radius,maxZ:at.z+radius})
      }
    }
    return bounds
  }
  function target(g:Grip,e:PointerEvent){
    rayAt(e)
    if(!ray.ray.intersectPlane(floorPlane,point))return
    point.add(g.offset)
    const dropBoxes=blockers(g), transitBoxes=g.clearSeat?blockers(g,true):dropBoxes
    const from=g.item.node.getWorldPosition(new T.Vector3())
    const d=Math.hypot(point.x-from.x,point.z-from.z)
    const hops=Math.min(100,Math.max(1,Math.ceil(d/.055)))
    let reached=true
    g.target.copy(from)
    for(let i=1;i<=hops;i++){
      sample.lerpVectors(from,point,i/hops)
      if(!clearRoomFloor(sample,g.item.radius,transitBoxes)){reached=false;break}
      g.target.x=sample.x;g.target.z=sample.z
    }
    const lifted=g.clearSeat
      ?Math.max(g.dropY+.12,g.origin.y+.34)
      :g.dropY+.11
    g.target.y=lifted
    g.legal=reached&&clearRoomFloor(point,g.item.radius,dropBoxes)
    marker.visible=point.x>limits.minX&&point.x<limits.maxX&&point.z>limits.minZ&&point.z<limits.maxZ
    marker.position.copy(root.worldToLocal(new T.Vector3(point.x,FLOOR+.007,point.z)))
    marker.scale.setScalar(g.item.radius)
    marker.material.color.set(g.legal?'#d9e681':'#d57970')
    canvas.style.cursor=g.legal?'grabbing':'not-allowed'
    schedule()
  }
  function schedule(){
    if(!frame){last=performance.now();frame=requestAnimationFrame(tick)}
  }
  function tick(now:number){
    frame=0
    let moving=false
    if(held?.dragging){
      const position=held.item.node.getWorldPosition(new T.Vector3())
      const step=reduced?1:1-Math.exp(-Math.max(0,Math.min(65,now-last))/42)
      if(!reduced&&held.clearSeat&&position.y<held.target.y-.035)position.y=T.MathUtils.lerp(position.y,held.target.y,step)
      else position.lerp(held.target,step)
      if(held.trace.at(-1)!.distanceTo(position)>.085)held.trace.push(position.clone())
      pose(held.item,position)
      moving=position.distanceToSquared(held.target)>.000008
    }
    for(let i=settling.length-1;i>=0;i--){
      const s=settling[i],count=s.path.length-1,end=s.path[count]
      const mesh=s.grip.item.node
      let done:boolean
      if(s.contact&&!reduced){
        const {align,height,bulge,direction}=s.contact
        const {slide,lift,compression,rock,done:rested}=sampleBeanbagDrop(now-s.start,align,height,drop)
        const position=sample.lerpVectors(s.path[0],end,slide)
        position.y=slide<1?Math.max(end.y,T.MathUtils.lerp(s.path[0].y,end.y+height,slide)):end.y+lift
        const spread=1+bulge*Math.min(1,compression/.12)
        mesh.scale.set(s.grip.scale.x*spread,s.grip.scale.y*(1-compression),s.grip.scale.z*spread)
        mesh.quaternion.copy(s.grip.rotation).multiply(swaying.setFromAxisAngle(verticalAxis,rock*direction))
        pose(s.grip.item,position)
        done=rested
      }else{
        const t=reduced?1:Math.min(1,Math.max(0,(now-s.start)/(s.back?500:280)))
        const u=(1-(1-t)**2)*count
        const segment=Math.min(count-1,Math.floor(u))
        const position=t===1?end:sample.lerpVectors(s.path[segment],s.path[segment+1],u-segment)
        if(s.grip.item.pillow&&!s.back){
          mesh.quaternion.slerpQuaternions(s.grip.rotation,s.grip.flat,1-(1-t)**3)
          position.y=Math.max(position.y,cushionGround(mesh,mesh.quaternion))
        }
        pose(s.grip.item,position)
        done=t===1
      }
      if(done){
        if(s.contact){
          mesh.scale.copy(s.grip.scale);mesh.quaternion.copy(s.grip.rotation)
        }
        if(s.grip.item.pillow&&s.back)mesh.userData.floorArranged=s.grip.owned
        settling.splice(i,1)
      }
    }
    last=now;invalidate()
    if(moving||settling.length)frame=requestAnimationFrame(tick)
  }
  function finish(keep:boolean){
    const g=held
    if(!g)return
    held=undefined
    delete canvas.dataset.roomFurnitureDrag
    canvas.style.cursor=''
    marker.visible=false
    if(canvas.hasPointerCapture(g.pointer))canvas.releasePointerCapture(g.pointer)
    if(!g.dragging)return
    const current=g.item.node.getWorldPosition(new T.Vector3())
    const end=keep?g.target.clone().setY(g.dropY):g.origin
    const path=keep
      ?g.clearSeat?[current,current.clone().setY(g.target.y),g.target.clone(),end]:[current,end]
      :[current,...g.trace.slice(1).reverse(),end]
    let contact:Contact|undefined
    if(keep&&!g.item.pillow&&!reduced){
      const dx=end.x-current.x,dz=end.z-current.z,dist=Math.hypot(dx,dz)
      const height=T.MathUtils.clamp(Math.max(current.y-end.y,dist>.012?.052:0),0,.16)
      const align=Math.min(98,Math.max(dist*1000/2.6,height>current.y-end.y+.007?45:0))
      // The valid floor endpoint never changes. Flourish only if the same
      // swept-footprint margin also clears the largest ring of the squash.
      const bulge=clearRoomFloor(end,g.item.radius*1.043,blockers(g))?.041:0
      if(height>0)contact={height,align,bulge,direction:Math.sign(Math.abs(dx)>Math.abs(dz)?dx:dz)||1}
    }
    settling.push({grip:g,path,back:!keep,start:performance.now(),contact})
    schedule()
  }
  function cushionGround(node:T.Object3D,rotation:T.Quaternion){
    if(!(node instanceof T.Mesh))return FLOOR+.05
    const shape=node.geometry
    if(!shape.boundingBox)shape.computeBoundingBox()
    const corners=shape.boundingBox
    if(!corners)return FLOOR+.05
    const rotate=new T.Matrix4().makeRotationFromQuaternion(rotation)
    return FLOOR-corners.clone().applyMatrix4(rotate).min.y+.004
  }
  function down(e:PointerEvent){
    if(!enabled()||held||!e.isPrimary||e.button!==0)return
    rayAt(e)
    const item=pick()
    if(!item||!ray.ray.intersectPlane(floorPlane,point))return
    e.stopImmediatePropagation()
    const origin=item.node.getWorldPosition(new T.Vector3())
    const flat=new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,0,-.16))
    const dropY=item.pillow?cushionGround(item.node,flat):FLOOR
    held={item,pointer:e.pointerId,sx:e.clientX,sy:e.clientY,origin,
      offset:new T.Vector3(origin.x-point.x,0,origin.z-point.z),target:origin.clone(),
      dropY,dragging:false,clearSeat:item.pillow&&origin.y-FLOOR>.25,trace:[origin],
      boxes:staticBounds(),legal:false,owned:item.node.userData.floorArranged===true,rotation:item.node.quaternion.clone(),flat,scale:item.node.scale.clone()}
    canvas.setPointerCapture(e.pointerId)
  }
  function move(e:PointerEvent){
    const g=held
    if(!g||g.pointer!==e.pointerId)return
    e.stopImmediatePropagation()
    if(!g.dragging&&Math.hypot(e.clientX-g.sx,e.clientY-g.sy)<(e.pointerType==='touch'?9:6))return
    g.dragging=true
    if(g.item.pillow)g.item.node.userData.floorArranged=true
    canvas.dataset.roomFurnitureDrag=g.item.node.name
    target(g,e)
  }
  function up(e:PointerEvent){
    const g=held
    if(!g||g.pointer!==e.pointerId)return
    e.stopImmediatePropagation()
    if(g.dragging){target(g,e);finish(g.legal)}
    else{
      rayAt(e)
      const tap=pick()===g.item
      finish(false)
      if(tap){
        if(g.item.pillow)accent()
        else inspectBeanbag?.(g.item.node.name)
      }
    }
  }
  function cancel(){if(held)finish(false)}
  function cancelPointer(e:PointerEvent){if(held?.pointer===e.pointerId)cancel()}
  function key(e:KeyboardEvent){if(e.key==='Escape'&&held)cancel()}
  canvas.addEventListener('pointerdown',down,true)
  canvas.addEventListener('pointermove',move,true)
  canvas.addEventListener('pointerup',up,true)
  canvas.addEventListener('pointercancel',cancelPointer,true)
  canvas.addEventListener('lostpointercapture',cancelPointer,true)
  window.addEventListener('blur',cancel)
  window.addEventListener('resize',cancel)
  window.addEventListener('keydown',key)
  return ()=>{
    cancel()
    cancelAnimationFrame(frame)
    for(const {grip,path,back,contact} of settling){
      pose(grip.item,path.at(-1)!)
      if(contact){grip.item.node.scale.copy(grip.scale);grip.item.node.quaternion.copy(grip.rotation)}
      if(grip.item.pillow&&!back)grip.item.node.quaternion.copy(grip.flat)
      if(grip.item.pillow&&back)grip.item.node.userData.floorArranged=grip.owned
    }
    marker.removeFromParent();marker.geometry.dispose();marker.material.dispose()
    canvas.removeEventListener('pointerdown',down,true)
    canvas.removeEventListener('pointermove',move,true)
    canvas.removeEventListener('pointerup',up,true)
    canvas.removeEventListener('pointercancel',cancelPointer,true)
    canvas.removeEventListener('lostpointercapture',cancelPointer,true)
    window.removeEventListener('blur',cancel)
    window.removeEventListener('resize',cancel)
    window.removeEventListener('keydown',key)
  }
}
