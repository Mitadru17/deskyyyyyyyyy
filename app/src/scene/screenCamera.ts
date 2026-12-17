import type { Object3D } from 'three'
import {useLayoutEffect,useRef} from 'react'
import {useFrame,useThree} from '@react-three/fiber'
import {PerspectiveCamera,Vector3,MathUtils} from 'three'
import type {Desk} from '../scene'
import {fit,type Projection} from '../view'
import type {CameraLink,DisplayId,PosterId} from '../state/screen'
import {SEATING_MS} from '../state/boot'
import {createSeatParallax} from './seatParallax'
import {setRoomFocus,type RoomFocus} from './roomFocus'
import {BALCONY_OPENING} from './walkoutBalcony'
import {advanceSeating,chairCameraPath,SEAT_DEADLINE_MS,wakingCameraPath,WAKE_MS} from './chairCamera'

export type ChairMode='prewake'|'waking'|'standing'|'seating'|null

export function setBalconyView(camera:PerspectiveCamera,w:number,h:number){
  const middle=(BALCONY_OPENING.left+BALCONY_OPENING.right)/2
  camera.aspect=w/h
  // Stand just inside the rear tile at the slider. An oblique view along
  // the guard keeps the far corner of the real terrace in the frame.
  camera.position.set(middle+.19,BALCONY_OPENING.floor+1.59,-.55)
  const portraitFraming=MathUtils.clamp((.82-w/h)/.36,0,1)
  camera.lookAt(middle-1.03-.25*portraitFraming,.21,-2.75)
  camera.clearViewOffset()
  camera.fov=w/h<1.15?74:69
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}

export function balconyWalkDuration(from:Vector3){
  // The standing overview starts farther back than the seated eye.
  return Math.min(4600,1650+Math.max(0,from.z-1.05)*480)
}
export function balconyWalkPath(from:Vector3,to:Vector3){
  const middle=(BALCONY_OPENING.left+BALCONY_OPENING.right)/2
  const sill=new Vector3(middle+.17,to.y,-.34)
  // Step clear of the desk before turning through the doorway; first rise
  // vertically if the camera started at chair height.
  const stand=from.clone();stand.y=to.y
  const aisle=new Vector3(middle+.20,to.y,Math.max(.62,Math.min(1.05,from.z)))
  const waypoints=[from,stand,aisle,sill,to]
  const marks=from.z>2.2?[0,.06,.76,.92,1]:[0,.16,.59,.85,1]
  return (out:Vector3,t:number)=>{
    if(t>=1)return out.copy(to)
    let i=0
    while(t>marks[i+1])i++
    const q=MathUtils.smoothstep(t,marks[i],marks[i+1])
    out.lerpVectors(waypoints[i],waypoints[i+1],q)
    if(i>0)out.y+=.008*Math.sin(t*9*Math.PI)*Math.sin(q*Math.PI)
    return out
  }
}

export function setWindowView(camera:PerspectiveCamera,w:number,h:number,windowNode:Object3D){
  const origin=windowNode.getWorldPosition(new Vector3())
  const portrait=w/h<1.1
  camera.aspect=w/h
  camera.position.copy(origin).add(new Vector3(-.025,.015,portrait?.63:.72))
  camera.lookAt(origin.clone().add(new Vector3(-.01,-.165,-.19)))
  camera.clearViewOffset()
  camera.fov=portrait?60:47
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}

export function setRoomOverview(camera:PerspectiveCamera,w:number,h:number){
  const portrait=w/h<1.1
  camera.aspect=w/h
  camera.position.set(.08,1.38,portrait?7.15:6.25)
  camera.lookAt(-.16,.06,-.08)
  camera.clearViewOffset()
  camera.fov=portrait?77:55
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}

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

export function useScreenCamera(desk:Desk,project:(p:Projection)=>void,{mode,display,shelves,poster,arrive}:CameraLink,reduced:boolean,cleaning=false,chairMode:ChairMode=null,seatArrived?:()=>void,roomView=false,headPointer?:{current:{x:number,y:number}},balconyView=false,windowView=false,roomFocus:RoomFocus|null=null,clothView=false){
  const {camera,size,invalidate}=useThree()
  const targetKey=shelves?'__shelves__':poster?poster:(display??'monitor')
  const path=useRef<ReturnType<typeof cameraPath>|ReturnType<typeof shelvesCameraPath>|ReturnType<typeof posterCameraPath>|null>(null)
  const prevKey=useRef<string>(targetKey)
  const travel=useRef({progress:0,time:0,running:false})
  const tour=useRef<{from:PerspectiveCamera,to:PerspectiveCamera,start:number,walk?:ReturnType<typeof balconyWalkPath>}|null>(null)
  const toured=useRef(false)
  const head=useRef<ReturnType<typeof createSeatParallax>|null>(null)
  const headTiming=useRef({last:0,projected:0,x:0,y:0,pending:false})
  const headProject=useRef(new Vector3())
  const intro=useRef<{mode:'standing'|'seating',elapsed:number,last:number,began:number,done:boolean,
    path:ReturnType<typeof chairCameraPath>,finish:()=>void,camera:PerspectiveCamera,desk:Desk,width:number,height:number}|null>(null)
  const finishSeatAction=chairMode==='seating'?seatArrived:undefined
  const wake=useRef<{began:number,started:boolean,active:boolean,path:ReturnType<typeof wakingCameraPath>}|null>(null)

  useLayoutEffect(()=>{
    if(!(camera instanceof PerspectiveCamera)||!size.width||!size.height)return
    head.current?.restore(camera)
    head.current=null
    const rear=desk.root.getObjectByName('interior rear wall')
    const ceilingCap=desk.root.getObjectByName('room overview ceiling cap')
    if(rear)rear.visible=!roomView
    if(ceilingCap)ceilingCap.visible=roomView
    if(chairMode==='prewake'||chairMode==='waking'){
      const current=wakingCameraPath(camera,desk,size.width,size.height)
      const now=performance.now()
      const started=chairMode==='waking'
      const began=started&&wake.current?.started?wake.current.began:now
      const playback={began,started,active:started&&!reduced,path:current}
      wake.current=playback
      intro.current=null;path.current=null;tour.current=null;toured.current=false
      current.apply(reduced?1:playback.active?Math.min(1,(now-began)/WAKE_MS):0)
      invalidate()
      const frame=requestAnimationFrame(()=>project(current.points))
      return ()=>cancelAnimationFrame(frame)
    }
    wake.current=null
    if(chairMode){
      const previous=intro.current
      const {width,height}=size
      const canReuse=previous?.camera===camera&&previous.desk===desk&&previous.width===width&&previous.height===height
      // Precise world bounds do not change between the chair cue and the tap.
      const current=canReuse?previous.path:chairCameraPath(camera,desk,width,height)
      const now=performance.now()
      const earlier=previous?.mode===chairMode?previous:null
      const playback={mode:chairMode,elapsed:earlier?.elapsed??0,last:now,began:earlier?.began??now,
        done:earlier?.done??false,path:current,finish,camera,desk,width,height}
      function finish(){
        if(intro.current!==playback||playback.mode!=='seating'||playback.done)return
        playback.done=true
        // Always apply the identical seated pose before releasing the boot phase.
        playback.path.apply(1)
        invalidate()
        finishSeatAction?.()
      }
      intro.current=playback;path.current=null
      current.apply(chairMode==='seating'?(reduced?1:playback.elapsed/SEATING_MS):0)
      invalidate()
      const frame=requestAnimationFrame(()=>project(current.points))
      // A stalled demand loop must not trap the visitor on the chair step.
      const deadline=chairMode==='seating'&&!playback.done
        ? window.setTimeout(finish,Math.max(0,reduced?0:SEAT_DEADLINE_MS-(now-playback.began)))
        : undefined
      return ()=>{cancelAnimationFrame(frame);window.clearTimeout(deadline)}
    }
    intro.current=null
    if(roomView||balconyView||windowView||clothView){
      const from=camera.clone(),to=camera.clone()
      if(balconyView)setBalconyView(to,size.width,size.height)
      else if(windowView)setWindowView(to,size.width,size.height,desk.roomNodes.win)
      else if(clothView){
        const minibar=desk.root.getObjectByName('lounge_minibar')!
        const aim=minibar.localToWorld(new Vector3(-.15,.672,.11))
        to.aspect=size.width/size.height
        to.clearViewOffset();to.fov=39
        to.position.copy(aim).add(new Vector3(.04,.32,.72))
        to.lookAt(aim);to.updateProjectionMatrix();to.updateMatrixWorld()
      }
      else if(!roomFocus||!setRoomFocus(to,desk.root,roomFocus,size.width,size.height))setRoomOverview(to,size.width,size.height)
      tour.current={from,to,start:performance.now(),
        walk:balconyView&&from.position.z>-.48?balconyWalkPath(from.position,to.position):undefined}
      toured.current=true
      desk.roomNodes.gamingChair.visible=!clothView
      invalidate()
      return
    }
    const fromRoom=toured.current?camera.clone():null
    toured.current=false
    tour.current=null
    desk.roomNodes.gamingChair.visible=false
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
    if(fromRoom){
      if(fromRoom.position.z>4.57){
        if(rear)rear.visible=false
        if(ceilingCap)ceilingCap.visible=true
      }
      tour.current={from:fromRoom,to:camera.clone(),start:performance.now()}
    }
    invalidate()
    let frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>project(current.points))})
    return ()=>cancelAnimationFrame(frame)
  },[camera,desk,project,size.width,size.height,targetKey,shelves,poster,display,invalidate,cleaning,chairMode,reduced,finishSeatAction,roomView,balconyView,windowView,roomFocus,clothView])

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
    const waking=wake.current
    if(waking){
      if(waking.active){
        const progress=Math.min(1,(performance.now()-waking.began)/WAKE_MS)
        waking.path.apply(progress)
        if(progress<1)invalidate()
        else waking.active=false
      }
      return
    }
    const room=tour.current
    if(room&&camera instanceof PerspectiveCamera){
      const dt=performance.now()-room.start
      const duration=room.walk?balconyWalkDuration(room.from.position):640
      const motionT=room.walk?Math.min(1,dt/duration):null
      const t=reduced?1:MathUtils.smootherstep(dt,0,duration)
      const a=room.from.view,b=room.to.view
      if(room.walk&&motionT!==null)room.walk(camera.position,reduced?1:motionT)
      else camera.position.lerpVectors(room.from.position,room.to.position,t)
      camera.quaternion.slerpQuaternions(room.from.quaternion,room.to.quaternion,t)
      camera.fov=MathUtils.lerp(room.from.fov,room.to.fov,t)
      camera.setViewOffset(size.width,size.height,MathUtils.lerp(a?.offsetX??0,b?.offsetX??0,t),MathUtils.lerp(a?.offsetY??0,b?.offsetY??0,t),size.width,size.height)
      camera.updateMatrixWorld()
      const rear=desk.root.getObjectByName('interior rear wall')
      if(rear)rear.visible=camera.position.z<4.57
      const ceilingCap=desk.root.getObjectByName('room overview ceiling cap')
      if(ceilingCap)ceilingCap.visible=camera.position.z>=4.57
      if(t===1)tour.current=null
      else invalidate()
      return
    }
    if(roomView||balconyView||windowView)return
    const seat=intro.current
    if(seat){
      if(seat.mode==='seating'&&!seat.done){
        const now=performance.now()
        seat.elapsed=reduced?SEATING_MS:advanceSeating(seat.elapsed,now-seat.last)
        seat.last=now
        if(seat.elapsed===SEATING_MS)seat.finish()
        else{seat.path.apply(seat.elapsed/SEATING_MS);invalidate()}
      }
      return
    }
    const step=travel.current
    const current=path.current
    const now=performance.now()
    const parallaxAllowed=!!headPointer&&!step.running&&mode==='idle'&&!reduced&&!cleaning&&!shelves&&!poster
      &&camera instanceof PerspectiveCamera&&window.matchMedia('(pointer:fine)').matches
    if(parallaxAllowed&&headPointer&&camera instanceof PerspectiveCamera){
      const p=headPointer.current,t=headTiming.current
      if(!head.current){
        head.current=createSeatParallax();head.current.capture(camera)
        t.last=now;t.projected=now;t.x=0;t.y=0;t.pending=false
      }
      const changed=p.x!==t.x||p.y!==t.y
      if(changed||t.pending){
        const moving=head.current.update(camera,p.x,p.y,now-t.last)
        t.x=p.x;t.y=p.y;t.pending=moving
        if(!moving||now-t.projected>=85){
          const marker=headProject.current
          const projected:Projection={}
          for(const [id,node] of desk.anchors){
            node.getWorldPosition(marker).project(camera)
            projected[id]={x:(1+marker.x)*size.width/2,y:(1-marker.y)*size.height/2}
          }
          project(projected);t.projected=now
        }
        if(moving)invalidate()
      }
      t.last=now
      return
    }
    if(head.current&&camera instanceof PerspectiveCamera){head.current.restore(camera);head.current=null}
    if(!step.running||!current)return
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
