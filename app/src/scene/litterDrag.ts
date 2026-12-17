import { Euler, MathUtils, Mesh, MeshBasicMaterial, Plane, Raycaster, RingGeometry, Vector2, Vector3, type Camera, type Object3D } from 'three'
import type { Desk } from '../scene'
import type { Paper } from '../state/boot'

export function dropAtOpening(pointer:Vector2, opening:Vector3, radius:number,w:number,h:number,camera:Camera,touch:boolean){
  const center=opening.clone().project(camera)
  if(center.z < -1||center.z > 1)return false
  const toPixels=(v:Vector3)=>new Vector2(v.x*w/2,v.y*h/2)
  const cursor=new Vector2(pointer.x*w/2,pointer.y*h/2)
  const rim=Array.from({length:16},(_,i)=>{
    const angle=i*Math.PI/8
    return toPixels(opening.clone().add(new Vector3(Math.cos(angle)*radius,0,Math.sin(angle)*radius)).project(camera))
  })
  let inside=false, closest=Infinity, upper=-Infinity
  for(let i=0;i<rim.length;i++){
    const a=rim[i],b=rim[(i+1)%rim.length]
    if((a.y>cursor.y)!==(b.y>cursor.y)&&cursor.x<(b.x-a.x)*(cursor.y-a.y)/(b.y-a.y)+a.x)inside=!inside
    if((a.x<=cursor.x&&cursor.x<=b.x)||(b.x<=cursor.x&&cursor.x<=a.x)){
      const dx=b.x-a.x
      upper=Math.max(upper,Math.abs(dx)<1e-8?Math.max(a.y,b.y):a.y+(b.y-a.y)*(cursor.x-a.x)/dx)
    }
    const edge=b.clone().sub(a),offset=cursor.clone().sub(a)
    const t=MathUtils.clamp(offset.dot(edge)/Math.max(Number.EPSILON,edge.lengthSq()),0,1)
    closest=Math.min(closest,offset.addScaledVector(edge,-t).lengthSq())
  }
  const tolerance=touch?21:16
  const heightAbove=cursor.y-upper
  // The visitor is releasing paper into the opening from above, not at the bin front.
  // Extend only the lip's vertical projection; do not make the sides or bottom sticky.
  const overhead=heightAbove>0&&heightAbove<=tolerance+(touch?30:24)
  return inside||closest<=tolerance*tolerance||overhead
}

type Lift={
  pointer:number|null,id:Paper,node:Object3D,parent:Object3D,rest:Vector3,rotation:Euler,
  plane:Plane,offset:Vector3,goal:Vector3,point:Vector2,origin:Vector2,contact?:Object3D,
  travelY:number
  drop?:{from:Vector3,start:number,rim?:Vector3,rotation:Euler}
}

// Route at tabletop-safe height until directly over the open mouth. The reverse
// path lifts first, travels level, and settles only at its original contact point.
export function litterFlight(from:Vector3,to:Vector3,height:number,t:number,drop:boolean,out:Vector3){
  if(t>=1)return out.copy(to)
  const step=(a:number,b:number)=>MathUtils.smoothstep(t,a,b)
  const traverse=step(.18,drop?.58:.75)
  out.lerpVectors(from,to,traverse)
  out.y=MathUtils.lerp(from.y,height,step(0,.18))
  if(t>=(drop?.58:.75)){
    const land=drop?MathUtils.clamp((t-.58)/.42,0,1)**2:step(.75,1)
    out.y=MathUtils.lerp(height,to.y,land)
  }
  return out
}

export function mountLitterDrag(desk:Desk,camera:Camera,canvas:HTMLCanvasElement,{
  invalidate,remove,reduced
}:{invalidate:()=>void,remove:(id:Paper)=>void,reduced:boolean}){
  const ray=new Raycaster(), restWorld=new Vector3(), motion=new Vector3()
  const binHover=new Vector3(), settledInside=new Vector3()
  const opening=desk.root.getObjectByName('waste_bin_opening')
  let active:Lift|undefined, frame=0, last=0
  const dropping:Lift[]=[], settled:Lift[]=[]
  const radius=Number(opening?.userData.dropRadius)
  const guide=opening&&Number.isFinite(radius)?new Mesh(
    new RingGeometry(radius*.91,radius*1.07,36),
    new MeshBasicMaterial({color:'#dcff73',transparent:true,opacity:.35,depthWrite:false}),
  ):undefined
  if(guide&&opening){
    guide.rotation.x=-Math.PI/2
    guide.position.y=.008
    guide.visible=false
    guide.userData.decoration=true
    opening.add(guide)
  }
  const reset=({node,rest,rotation,contact}:Lift)=>{
    node.position.copy(rest)
    node.rotation.copy(rotation)
    if(contact)contact.visible=true
  }
  function schedule(){
    if(!frame){last=performance.now();frame=requestAnimationFrame(tick)}
  }
  function tick(now:number){
    frame=0
    let moving=false
    const item=active
    if(item){
      const {node,rotation,goal,contact}=item
      const blend=reduced?1:1-Math.exp(-Math.max(0,Math.min(80,now-last))/37)
      if(!reduced&&node.position.y<item.travelY-.008)
        node.position.y=MathUtils.lerp(node.position.y,item.travelY,blend)
      else node.position.lerp(goal,blend)
      node.rotation.x=MathUtils.lerp(node.rotation.x,rotation.x-.13,blend)
      node.rotation.z=MathUtils.lerp(node.rotation.z,rotation.z+.10,blend)
      if(contact)contact.visible=false
      moving=node.position.distanceToSquared(goal)>1e-6
        ||Math.abs(node.rotation.x-(rotation.x-.13))>.003
        ||Math.abs(node.rotation.z-(rotation.z+.10))>.003
    }
    for(let i=dropping.length-1;i>=0;i--){
      const item=dropping[i]
      const {node,drop,rotation,id}=item
      if(!drop)continue
      const t=reduced?1:Math.min(1,(now-drop.start)/(drop.rim?460:230))
      const destination=drop.rim??item.rest
      litterFlight(drop.from,destination,item.travelY,t,!!drop.rim,node.position)
      if(drop.rim){
        // Don't tumble over the table; a short flutter only after reaching the rim.
        const spin=MathUtils.smoothstep(t,.47,.94)
        node.rotation.set(drop.rotation.x+1.25*spin,drop.rotation.y+.72*spin,drop.rotation.z-.47*spin)
      }else{
        const ease=MathUtils.smoothstep(t,.75,1)
        node.rotation.set(MathUtils.lerp(drop.rotation.x,rotation.x,ease),
          MathUtils.lerp(drop.rotation.y,rotation.y,ease),MathUtils.lerp(drop.rotation.z,rotation.z,ease))
      }
      if(t===1){
        dropping.splice(i,1)
        if(drop.rim){node.visible=false;settled.push(item);remove(id)}
        else reset(item)
      }
    }
    last=now
    invalidate()
    if(moving||dropping.length)frame=requestAnimationFrame(tick)
  }
  function move(pointer:Vector2,touch=false){
    const item=active
    if(!item)return
    item.point.copy(pointer)
    const near=aimed(pointer,touch)
    if(guide)guide.material.opacity=near?.95:.35
    if(near&&opening){
      opening.getWorldPosition(binHover)
      item.goal.copy(item.parent.worldToLocal(binHover))
      item.goal.y=item.travelY
    }else{
      ray.setFromCamera(pointer,camera)
      if(ray.ray.intersectPlane(item.plane,motion)&&motion.distanceToSquared(camera.position)<32){
        motion.addScaledVector(item.offset,1-Math.min(1,item.point.distanceTo(item.origin)*7))
        item.goal.copy(item.parent.worldToLocal(motion))
        // At far pointer angles stay on the front work surface, not behind the displays.
        item.goal.z=Math.max(item.rest.z-.065,item.goal.z)
        item.goal.y=item.travelY
      }
    }
    schedule()
  }
  function start(id:Paper,pointer:number,ndc:Vector2){
    const node=desk.objects.get(id)
    if(active||dropping.some(item=>item.id===id)||!opening||!node?.visible||!node.parent)return false
    const parent=node.parent, rest=node.position.clone()
    node.getWorldPosition(restWorld)
    const liftHeight=.10
    const plane=new Plane(new Vector3(0,1,0),-restWorld.y-liftHeight)
    ray.setFromCamera(ndc,camera)
    if(!ray.ray.intersectPlane(plane,motion))return false
    const offset=new Vector3(restWorld.x-motion.x,0,restWorld.z-motion.z)
    active={pointer,id,node,parent,rest,rotation:node.rotation.clone(),plane,offset,travelY:rest.y+liftHeight,
      point:ndc.clone(),origin:ndc.clone(),goal:rest.clone().add(new Vector3(0,liftHeight,0)),contact:node.getObjectByName('trash_contact')}
    if(guide)guide.visible=true
    move(ndc)
    canvas.dataset.draggingLitter='true'
    return true
  }
  function aimed(point:Vector2,touch:boolean){
    if(!opening||typeof opening.userData.dropRadius!=='number')return false
    const box=canvas.getBoundingClientRect?.()
    return dropAtOpening(point,opening.getWorldPosition(new Vector3()),opening.userData.dropRadius,
      box?.width??canvas.clientWidth,box?.height??canvas.clientHeight,camera,touch)
  }
  function release(ndc?:Vector2,touch=false){
    const item=active
    if(!item||item.pointer===null)return
    const openingWorld=opening?.getWorldPosition(new Vector3())
    const point=touch&&ndc&&ndc.distanceToSquared(item.origin)<.0025&&item.point.distanceToSquared(item.origin)>.0144?item.point:ndc
    const carried=item.node.getWorldPosition(new Vector3()).project(camera)
    // A visitor aims with the cursor or the visible paper. Bound the latter to
    // the same approach so a fast move away from the bin still counts as a miss.
    const follows=point&&point.distanceToSquared(new Vector2(carried.x,carried.y))<.0625
    const aboveRim=point&&(aimed(point,touch)||follows&&aimed(new Vector2(carried.x,carried.y),touch))
    const rim=aboveRim&&openingWorld
      ?item.parent.worldToLocal(settledInside.copy(openingWorld)).add(new Vector3(0,-.158,0)).clone():undefined
    if(guide)guide.visible=false
    active=undefined
    item.pointer=null
    item.drop={from:item.node.position.clone(),start:performance.now(),rim,rotation:item.node.rotation.clone()}
    dropping.push(item)
    delete canvas.dataset.draggingLitter
    schedule()
  }
  return {
    get pointer(){return active?.pointer??undefined},
    get busy(){return !!active},
    start,move,release,
    dispose(){
      cancelAnimationFrame(frame)
      delete canvas.dataset.draggingLitter
      if(active)reset(active)
      for(const item of [...dropping,...settled])reset(item)
      guide?.removeFromParent();guide?.geometry.dispose();guide?.material.dispose()
      active=undefined
    },
  }
}
