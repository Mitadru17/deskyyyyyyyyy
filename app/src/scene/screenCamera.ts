import {useLayoutEffect,useRef} from 'react'
import {useFrame,useThree} from '@react-three/fiber'
import {PerspectiveCamera,Vector3,MathUtils} from 'three'
import type {Desk} from '../scene'
import {fit,type Projection} from '../view'
import type {CameraLink,DisplayId,PosterId} from '../state/screen'
import {SEATING_MS} from '../state/boot'
import {advanceSeating,chairCameraPath} from './chairCamera'

export type ChairMode='standing'|'seating'|null

const DISTANCES:Record<DisplayId,number>={
  monitor:.56,
  upper_monitor:.56,
  laptop:.42,
  tablet:.32,
}

export function shelvesCameraPath(camera:PerspectiveCamera,desk:Desk,w:number,h:number){
  const points=fit(camera,desk,w,h)
  const start=camera.clone()
  const shelvesNode=desk.objects.get('shelves')!
  const centre=shelvesNode.getWorldPosition(new Vector3()).add(new Vector3(0,.02,.04))
  const end=start.clone()
  const distance=.98
  end.position.copy(centre).add(new Vector3(0,.02,distance))
  end.up.set(0,1,0)
  end.lookAt(centre)
  const targetW=.74,targetH=.52
  const scale=Math.min(.84*w/targetW,.76*h/targetH)
  end.fov=MathUtils.radToDeg(2*Math.atan(h/(2*distance*scale)))
  const offset=start.view!
  function apply(progress:number){
    const t=progress*progress*(3-2*progress)
    camera.position.lerpVectors(start.position,end.position,t)
    camera.quaternion.slerpQuaternions(start.quaternion,end.quaternion,t)
    camera.fov=MathUtils.lerp(start.fov,end.fov,t)
    camera.setViewOffset(w,h,offset.offsetX*(1-t),offset.offsetY*(1-t),w,h)
    camera.updateMatrixWorld()
  }
  function projectGlass(){
    return {left:0,top:0,width:w,height:h}
  }
  return {points,apply,projectGlass}
}

export function posterCameraPath(camera:PerspectiveCamera,desk:Desk,w:number,h:number,posterId:PosterId){
  const points=fit(camera,desk,w,h)
  const start=camera.clone()
  const frame=desk.objects.get(posterId)!
  const print=frame.getObjectByName('poster_print')!
  const centre=print.getWorldPosition(new Vector3())
  const {x:width,y:height}=print.getWorldScale(new Vector3())
  const [x,y]=[Math.abs(Math.cos(frame.rotation.z)),Math.abs(Math.sin(frame.rotation.z))]
  const framedWidth=(width+.012)*x+(height+.012)*y
  const framedHeight=(height+.012)*x+(width+.012)*y
  const end=start.clone()
  const distance=.40
  end.position.copy(centre).add(new Vector3(0,0,distance))
  end.up.set(0,1,0)
  end.lookAt(centre)
  const scale=Math.min(.76*w/framedWidth,.61*h/framedHeight)
  end.fov=MathUtils.radToDeg(2*Math.atan(h/(2*distance*scale)))
  const offset=start.view!
  return {
    points,
    apply(progress:number){
      const t=progress*progress*(3-2*progress)
      camera.position.lerpVectors(start.position,end.position,t)
      camera.quaternion.slerpQuaternions(start.quaternion,end.quaternion,t)
      camera.fov=MathUtils.lerp(start.fov,end.fov,t)
      camera.setViewOffset(w,h,offset.offsetX*(1-t),offset.offsetY*(1-t),w,h)
      camera.updateMatrixWorld()
    },
    projectGlass(){
      return {left:0,top:0,width:w,height:h}
    },
  }
}

// Build both end poses once per viewport. Local +Z is the screen normal.
// With parallel glass and film planes the four projected corners form a rectangle.
export function cameraPath(camera:PerspectiveCamera,desk:Desk,w:number,h:number,display:DisplayId='monitor',cleaning=false){
  const points=fit(camera,desk,w,h,cleaning)
  const start=camera.clone()
  const glass=desk.objects.get(display)!.getObjectByName('screen_surface')!
  const corners=(glass.userData.corners as number[][]).map(xyz=>glass.localToWorld(new Vector3().fromArray(xyz)))
  const width=corners[0].distanceTo(corners[1]),height=corners[1].distanceTo(corners[2])
  const centre=corners[0].clone().lerp(corners[2],.5)
  const normal=new Vector3().fromArray(glass.userData.normal).transformDirection(glass.matrixWorld)
  const end=start.clone()
  const distance=DISTANCES[display]
  end.position.copy(centre).addScaledVector(normal,distance)
  end.up.subVectors(corners[0],corners[3]).normalize()
  end.lookAt(centre)
  const scale=Math.min(.86*w/width,.85*h/height)
  end.fov=MathUtils.radToDeg(2*Math.atan(h/(2*distance*scale)))
  const shiftY=display==='monitor'?-Math.min(33,Math.max(0,(h-height*scale)/2-22)):0
  const offset=start.view!
  return {
    points,
    apply(progress:number){
      const t=progress*progress*(3-2*progress)
      camera.position.lerpVectors(start.position,end.position,t)
      camera.quaternion.slerpQuaternions(start.quaternion,end.quaternion,t)
      camera.fov=MathUtils.lerp(start.fov,end.fov,t)
      camera.setViewOffset(w,h,offset.offsetX*(1-t),MathUtils.lerp(offset.offsetY,shiftY,t),w,h)
      camera.updateMatrixWorld()
    },
    projectGlass(){
      const xy=corners.map(v=>v.clone().project(camera))
      const xs=xy.map(v=>(1+v.x)*w/2),ys=xy.map(v=>(1-v.y)*h/2)
      const left=Math.min(...xs),top=Math.min(...ys)
      return {left,top,width:Math.max(...xs)-left,height:Math.max(...ys)-top}
    },
  }
}

export function useScreenCamera(desk:Desk,project:(p:Projection)=>void,{mode,display,shelves,poster,arrive}:CameraLink,reduced:boolean,cleaning=false,chairMode:ChairMode=null,seatArrived?:()=>void){
  const {camera,size,invalidate}=useThree()
  const targetKey=shelves?'__shelves__':poster?poster:(display??'monitor')
  const path=useRef<ReturnType<typeof cameraPath>|ReturnType<typeof shelvesCameraPath>|ReturnType<typeof posterCameraPath>|null>(null)
  const prevKey=useRef<string>(targetKey)
  const travel=useRef({progress:0,time:0,running:false})
  const intro=useRef<{mode:'standing'|'seating',elapsed:number,last:number,done:boolean,path:ReturnType<typeof chairCameraPath>}|null>(null)

  useLayoutEffect(()=>{
    if(!(camera instanceof PerspectiveCamera)||!size.width||!size.height)return
    if(chairMode){
      const current=chairCameraPath(camera,desk,size.width,size.height)
      const earlier=intro.current?.mode===chairMode?intro.current:null
      intro.current={mode:chairMode,elapsed:earlier?.elapsed??0,last:performance.now(),done:earlier?.done??false,path:current}
      path.current=null
      current.apply(chairMode==='seating'?(reduced?1:intro.current.elapsed/SEATING_MS):0)
      invalidate()
      const frame=requestAnimationFrame(()=>project(current.points))
      return ()=>cancelAnimationFrame(frame)
    }
    intro.current=null;desk.roomNodes.gamingChair.visible=false
    if(prevKey.current!==targetKey){
      travel.current.progress=0
      prevKey.current=targetKey
    }
    const current=shelves
      ?shelvesCameraPath(camera,desk,size.width,size.height)
      :poster
        ?posterCameraPath(camera,desk,size.width,size.height,poster)
        :cameraPath(camera,desk,size.width,size.height,display??'monitor',cleaning)
    path.current=current
    current.apply(travel.current.progress)
    invalidate()
    let frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>project(current.points))})
    return ()=>cancelAnimationFrame(frame)
  },[camera,desk,project,size.width,size.height,targetKey,shelves,poster,display,invalidate,cleaning,chairMode,reduced])

  useLayoutEffect(()=>{
    const current=path.current
    if(!current)return
    const step=travel.current
    step.time=performance.now()
    step.running=mode==='entering'||mode==='exiting'
    if(mode==='idle'||mode==='utility'){
      if(!shelves&&step.progress!==0){step.progress=0;current.apply(0);invalidate()}
      step.running=false
      return
    }
    if(mode==='focused')arrive(current.projectGlass())
    if(step.running)invalidate()
  },[mode,targetKey,shelves,arrive,size.width,size.height,reduced,invalidate])

  useFrame(()=>{
    const seat=intro.current
    if(seat){
      if(seat.mode==='seating'&&!seat.done){
        const now=performance.now()
        seat.elapsed=reduced?SEATING_MS:advanceSeating(seat.elapsed,now-seat.last)
        seat.last=now
        seat.path.apply(seat.elapsed/SEATING_MS)
        if(seat.elapsed===SEATING_MS){seat.done=true;seatArrived?.()}
        else invalidate()
      }
      return
    }
    const step=travel.current
    const current=path.current
    if(!step.running||!current)return
    const now=performance.now()
    const elapsed=now-step.time
    step.time=now
    const entering=mode==='entering'
    const goal=entering?1:0
    step.progress=reduced?goal:MathUtils.clamp(step.progress+elapsed/(entering?820:-640),0,1)
    current.apply(step.progress)
    if(step.progress!==goal){invalidate();return}
    step.running=false
    arrive(entering?current.projectGlass():null)
  })
}
