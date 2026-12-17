import { updatePlants } from './scene/plants'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useCallback,useEffect, useLayoutEffect, useRef, useState, type Dispatch } from 'react'
import { PCFShadowMap, SRGBColorSpace, NoToneMapping, Raycaster, Vector2, Vector3, Plane, PerspectiveCamera, PMREMGenerator, type Camera, type Object3D } from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createScene } from './scene'
import {useScreenCamera} from './scene/screenCamera'
import {chairHit} from './scene/chairCamera'
import type {Focus} from './state/screen'
import {InspectionPass} from './scene/InspectionPass'
import { pick, type Projection } from './view'
import { lighting, type Mood } from './lighting'
import { loadProductionModels, type LoadedModelsHandle } from './scene/glbLoader'
import { mountClockFace } from './scene/clockFace'
import {mountWristwatch} from './scene/wristwatch'
import { mountDesktopTextures } from './scene/desktopCanvas'
import { createOutdoors } from './scene/outdoors'
import { mountLitterDrag } from './scene/litterDrag'
import { clothHand, createWipeCloth } from './scene/wipeCloth'
import {createRoomInteractions,roomDefaults,type RoomAction,type RoomSettings} from './scene/roomInteractions'
import {updateMinibar} from './scene/minibar'
import { weatherStore, type WeatherSnapshot } from './env/weatherProvider'
import { audioEngine } from './audio/audioEngine'
import type { Id } from './catalog'
import { masks, papers, stroke, threshold, type Action, type Boot, type Mask, type Paper, type UV } from './state/boot'

type Props = {
  screen:Focus
  roomView:boolean
  balconyView:boolean
  state:Boot
  mood:Mood
  brightness:number
  roomLightOn:boolean
  lampOn:boolean
  rightCurtainOpen:boolean
  balconyOpen:boolean
  speakerPlaying:boolean
  speakerVolume:number
  weather:WeatherSnapshot
  onVolumeSave:(v:number)=>void
  send:Dispatch<Action>
  reduced:boolean
  project:(value:Projection)=>void
  choose:(id:Id|null)=>void
  sit:()=>void
  hover:(id:Id|null)=>void
  fail:()=>void
}

const motionPoint=new Vector3()
const isRain=(weather:WeatherSnapshot)=>weather.condition==='rain'||weather.condition==='heavy_rain'||weather.condition==='thunder'
function apertureInView(node:Object3D,camera:Camera){
  node.getWorldPosition(motionPoint).project(camera)
  return motionPoint.z> -1&&motionPoint.z<1&&Math.abs(motionPoint.x)<1.28&&Math.abs(motionPoint.y)<1.24
}

function Model({screen,roomView,balconyView,state,mood,brightness,roomLightOn,lampOn,rightCurtainOpen,balconyOpen,speakerPlaying,speakerVolume,weather,onVolumeSave,send,reduced,project,choose,sit,hover,fail,clothControl,setClothPicked,roomControl,setRoomSettings}:Props & {clothControl:{current:(()=>void)|null},setClothPicked:(value:boolean)=>void,roomControl:{current:((id:RoomAction)=>void)|null},setRoomSettings:(state:RoomSettings)=>void}) {
  const [desk]=useState(createScene)
  const [lights]=useState(()=>lighting(desk))
  const [roomActions]=useState(()=>createRoomInteractions(desk.root))
  const [outdoors]=useState(()=>createOutdoors(desk))
  const glbRef=useRef<LoadedModelsHandle|null>(null)
  const watchRef=useRef<ReturnType<typeof mountWristwatch>|null>(null)
  const idleMotion=useRef(false)
  const headPointer=useRef({x:0,y:0})
  const {gl,scene,camera,size,invalidate}=useThree()
  useEffect(()=>{
    const pmrem=new PMREMGenerator(gl)
    const env=pmrem.fromScene(new RoomEnvironment(),0.04)
    scene.environment=env.texture
    scene.environmentIntensity=0.32
    invalidate()
    return ()=>{
      scene.environment=null
      env.dispose()
      pmrem.dispose()
    }
  },[gl,scene,invalidate])
  useEffect(()=>{
    const shadow=desk.light.key.shadow
    shadow.autoUpdate=false
    shadow.needsUpdate=true
    const watch=mountWristwatch(desk,invalidate)
    watchRef.current=watch
    const handle=loadProductionModels(desk,()=>{watch.sync();shadow.needsUpdate=true;invalidate()})
    glbRef.current=handle
    return ()=>{glbRef.current=null;watchRef.current=null;watch.dispose();handle.dispose()}
  },[desk,invalidate])
  useEffect(()=>{watchRef.current?.setInspect(screen.story==='watch')},[screen.story])
  useEffect(()=>{
    const desktopTex=mountDesktopTextures(desk,invalidate)
    return ()=>desktopTex.dispose()
  },[desk,invalidate])
  useEffect(()=>{
    const clock=mountClockFace(desk,invalidate)
    return ()=>clock.dispose()
  },[desk,invalidate])
  const finishSeat=useCallback(()=>send({type:'SEAT_DONE',token:state.token}),[send,state.token])
  useScreenCamera(
    desk,
    project,
    screen.display||screen.shelvesOpen||screen.posterFocus
      ?{mode:screen.story&&screen.shelvesOpen?'idle':screen.mode,display:screen.display,shelves:screen.shelvesOpen,poster:screen.posterFocus,arrive:screen.arrive}
      :{mode:'idle',display:null,shelves:false,poster:null,arrive:screen.arrive},
    reduced,
    state.phase==='cleaning',
    state.phase==='seating'?'seating':state.phase==='seat_ready'?'standing':
      state.phase==='blink'?'waking':state.phase==='loading'||state.phase==='blackout'?'prewake':null,
    finishSeat,roomView,state.phase==='explore'&&!screen.active?headPointer:undefined,balconyView,
  )
  const latest=useRef({state,choose,mood,brightness,roomLightOn,lampOn,rightCurtainOpen,balconyOpen,speakerPlaying,speakerVolume,weather})
  useLayoutEffect(()=>{
    latest.current={state,choose,mood,brightness,roomLightOn,lampOn,rightCurtainOpen,balconyOpen,speakerPlaying,speakerVolume,weather}
    invalidate()
  },[state,mood,brightness,roomLightOn,lampOn,rightCurtainOpen,balconyOpen,speakerPlaying,speakerVolume,weather,reduced,choose,invalidate])
  useLayoutEffect(()=>{
    desk.light.key.shadow.needsUpdate=true
  },[desk,state,roomLightOn,rightCurtainOpen,balconyOpen,screen.mode,screen.story,screen.utility])
  useEffect(()=>{
    if(reduced||screen.mode!=='idle'||state.phase!=='explore')return
    const timer=window.setInterval(()=>{
      if(idleMotion.current&&!document.hidden)invalidate()
    },isRain(weather)?85:weather.dayPhase==='night'?175:110)
    return ()=>window.clearInterval(timer)
  },[reduced,screen.mode,state.phase,weather.condition,weather.dayPhase,invalidate])
  useFrame(()=>{
    const now=performance.now()
    const {mood:m,brightness:b,roomLightOn:rl,lampOn:lo,rightCurtainOpen:rc,balconyOpen:bo,speakerPlaying:sp,speakerVolume:sv,weather:w}=latest.current
    const hidden=document.hidden
    const idle=!reduced&&state.phase==='explore'&&screen.mode==='idle'&&!hidden
    const plantMotion=updatePlants(desk.roomNodes.plants,camera,now,idle,rc)
    const viewMotion=idle&&(
      (rc&&(isRain(w)||w.dayPhase!=='night')&&apertureInView(desk.roomNodes.win,camera))||
      (bo&&isRain(w)&&apertureInView(desk.roomNodes.balc,camera))
    )
    idleMotion.current=plantMotion||viewMotion
    const ext=outdoors.update(now,w,{reduced:reduced||(!rc&&!bo),rightOpen:rc,balconyOpen:bo,hidden})
    const can=desk.objects.get('monster_can')?.getObjectByName('glb_visual_monster_can')
    const fridgeMoving=updateMinibar(desk.root,can,now,reduced)
    const roomMoving=roomActions.update(now,reduced)
    if(fridgeMoving||roomMoving)invalidate()
    const moving=lights.update(state,reduced,now,glbRef.current?.emissives,scene,m,b,rl,lo,rc,bo,sp,sv,ext.spillColor,ext.spillMult,glbRef.current?.getSpeakerVolKnob(),w)
    // Do not redraw the static desk shadow map for rain, clocks, camera, or leaf movement.
    if(moving||state.phase==='cleaning')desk.light.key.shadow.needsUpdate=true
    if(moving)invalidate()
  })
  useEffect(()=>{
    const win=window as unknown as {__renderInfo?:()=>{calls:number,triangles:number,geometries:number,textures:number}}
    win.__renderInfo=()=>({
      calls:gl.info.render.calls,
      triangles:gl.info.render.triangles,
      geometries:gl.info.memory.geometries,
      textures:gl.info.memory.textures,
    })
    return ()=>{delete win.__renderInfo}
  },[gl])
  useEffect(()=>{
    const canvas=gl.domElement
    canvas.addEventListener('webglcontextlost',fail)
    return ()=>canvas.removeEventListener('webglcontextlost',fail)
  },[gl,fail])
  const wipeCloth=useRef<ReturnType<typeof createWipeCloth>|null>(null)
  useEffect(()=>{
    const cloth=createWipeCloth(scene,new Vector3(-.55,-.087,.472),reduced?undefined:invalidate)
    wipeCloth.current=cloth
    invalidate()
    return ()=>{cloth.dispose();wipeCloth.current=null}
  },[scene,invalidate,reduced])
  const shelfInteractive=screen.shelvesOpen&&screen.mode==='focused'&&!screen.story&&!screen.utility
  useEffect(()=>{
    if(screen.mode!=='idle'&&!shelfInteractive)return
    const canvas=gl.domElement
    const ray=new Raycaster()
    const cleanup=mountLitterDrag(desk,camera,canvas,{invalidate,reduced,remove:id=>send({type:'REMOVE_TRASH',id})})
    const liveCloth=wipeCloth.current
    if(!liveCloth)return
    const cloth=liveCloth
    const hand=new Vector3()
    let clothPicked=false,clothPointer:number|undefined
    function setTool(picked:boolean){
      clothPicked=picked
      setClothPicked(picked)
      if(!picked)cloth.hang()
      invalidate()
    }
    function carry(e:PointerEvent){
      ray.setFromCamera(ndc(e),camera)
      cloth.carry(clothHand(ray.ray,hand),ray.ray.direction)
      invalidate()
    }
    function clothHit(e:PointerEvent){
      ray.setFromCamera(ndc(e),camera)
      const center=cloth.node.getWorldPosition(hand)
      return ray.ray.distanceSqToPoint(center)<(e.pointerType==='touch'?.092:.069)**2
    }
    const toggleTool=()=>{
      if(latest.current.state.phase!=='cleaning')return
      setTool(!clothPicked)
      if(clothPicked)cloth.park()
    }
    clothControl.current=toggleTool
    let drag:{pointer:number,id:Mask,last:UV}|undefined
    let pressed:number|undefined
    let chairPressed=false,roomPressed:RoomAction|null=null
    function roomPick(e:PointerEvent){
      ray.setFromCamera(ndc(e),camera)
      return roomActions.pick(ray)
    }
    function roomToggle(id:RoomAction){
      if(!roomView||balconyView||latest.current.state.phase!=='explore')return
      setRoomSettings(roomActions.toggle(id));invalidate()
    }
    roomControl.current=roomToggle
    let hoverFrame=0,lastHover:PointerEvent|undefined
    const onChair=(e:PointerEvent)=>camera instanceof PerspectiveCamera&&chairHit(desk.roomNodes.gamingChair,ray,camera,ndc(e))
    function ndc(e:PointerEvent){
      const b=canvas.getBoundingClientRect()
      return new Vector2(2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height)
    }
    function read(e:PointerEvent) {
      const {x,y}=ndc(e)
      return pick(desk,camera,x,y)
    }
    function shelfHit(e:PointerEvent){
      ray.setFromCamera(ndc(e),camera)
      for(const hit of ray.intersectObject(desk.root,true)){
        let cur: typeof hit.object | null = hit.object
        while(cur){
          if(!cur.visible)break
          if(cur.name==='speaker_power_knob'||cur.name==='power_ring_cap')return 'speaker_power' as const
          if(cur.name==='speaker_volume_knob'||cur.name==='vol_knob_notch')return 'speaker_volume' as const
          cur=cur.parent
        }
      }
      return read(e)
    }
    function uv(e:PointerEvent,id:Mask){
      const plane=desk.objects.get(id)!.getObjectByName('dust_mask')!
      ray.setFromCamera(ndc(e),camera)
      const normal=new Vector3(0,0,1).transformDirection(plane.matrixWorld)
      const surface=new Plane().setFromNormalAndCoplanarPoint(normal,plane.getWorldPosition(new Vector3()))
      const v=ray.ray.intersectPlane(surface,new Vector3())
      if(!v)return
      plane.worldToLocal(v)
      return {x:v.x+.5,y:v.y+.5}
    }
    function wipeHit(e:PointerEvent){
      let hit:typeof drag
      let distance=Infinity
      for(const id of masks){
        if(latest.current.state.tiles[id].size>=threshold)continue
        const pos=uv(e,id)
        if(!pos)continue
        const gap=Math.max(Math.abs(pos.x-.5),Math.abs(pos.y-.5))-.5
        if(gap<(e.pointerType==='touch'?.11:.02)&&gap<distance){
          hit={pointer:e.pointerId,id,last:pos};distance=gap
        }
      }
      return hit
    }
    function down(e:PointerEvent){
      if(e.button!==0||!e.isPrimary||drag||cleanup.busy)return
      pressed=e.pointerId
      if(roomView&&!balconyView&&latest.current.state.phase==='explore'){
        roomPressed=roomPick(e);return
      }
      chairPressed=latest.current.state.phase==='seat_ready'&&onChair(e)
      if(shelfInteractive||latest.current.state.phase!=='cleaning')return
      if(!clothPicked&&clothHit(e)){
        setTool(true)
        clothPointer=e.pointerId
        pressed=undefined
        canvas.setPointerCapture(e.pointerId)
        carry(e)
        return
      }
      const point=ndc(e)
      const lift=(id:Paper)=>{
        if(latest.current.state.removed.has(id)||!cleanup.start(id,e.pointerId,point))return false
        pressed=undefined
        canvas.setPointerCapture(e.pointerId)
        return true
      }
      const tabletop=papers.flatMap(id=>{
        const object=desk.objects.get(id)
        return object?.visible&&!latest.current.state.removed.has(id)?[object]:[]
      })
      ray.setFromCamera(point,camera)
      for(const hit of ray.intersectObjects(tabletop,true)){
        if(!hit.object.visible||hit.object.userData.trashContact)continue
        let owner:typeof hit.object|null=hit.object
        while(owner&&!owner.userData.id)owner=owner.parent
        if(owner&&lift(owner.userData.id as Paper))return
      }
      if(clothPicked)drag=wipeHit(e)
      if(drag){
        pressed=undefined
        canvas.setPointerCapture(e.pointerId)
        move(e)
      }else{
        const radius=e.pointerType==='touch'?21:11
        let closest:Paper|undefined, best=radius*radius
        for(const id of papers){
          if(latest.current.state.removed.has(id))continue
          const v=desk.anchors.get(id)?.getWorldPosition(new Vector3()).project(camera)
          if(!v||v.z<-1||v.z>1)continue
          const d=((v.x-point.x)*canvas.clientWidth/2)**2+((v.y-point.y)*canvas.clientHeight/2)**2
          if(d<best){best=d;closest=id}
        }
        if(closest)lift(closest)
      }
    }
    function move(e:PointerEvent) {
      if(clothPointer===e.pointerId){
        drag=wipeHit(e)
        if(!drag){carry(e);return}
        clothPointer=undefined
      }
      if(cleanup.pointer!==undefined){
        if(e.pointerId===cleanup.pointer)cleanup.move(ndc(e),e.pointerType==='touch')
        return
      }
      if(drag){
        if(e.pointerId!==drag.pointer)return
        const pos=uv(e,drag.id)
        if(pos){
          const surface=desk.objects.get(drag.id)?.getObjectByName('dust_mask')
          if(surface)cloth.move(surface,pos.x,pos.y,pos.x-drag.last.x,pos.y-drag.last.y)
          invalidate()
          send({type:'WIPE_SURFACE',id:drag.id,cells:stroke(drag.last,pos,e.pointerType==='touch')})
          drag.last=pos
        }
      }else if(e.pointerType==='mouse'&&roomView&&!balconyView&&latest.current.state.phase==='explore'){
        lastHover=e
        if(!hoverFrame)hoverFrame=requestAnimationFrame(()=>{
          hoverFrame=0
          if(lastHover)canvas.style.cursor=roomPick(lastHover)?'pointer':''
          lastHover=undefined
        })
      }else if(e.pointerType==='mouse'&&latest.current.state.phase==='explore'&&!roomView&&!balconyView){
        const point=ndc(e)
        headPointer.current={x:point.x,y:point.y}
        invalidate()
        lastHover=e
        if(!hoverFrame)hoverFrame=requestAnimationFrame(()=>{
          hoverFrame=0
          if(lastHover)hover(read(lastHover))
          lastHover=undefined
        })
      }
    }
    function cancel(){
      const id=drag?.pointer??cleanup.pointer??clothPointer
      if(clothPicked&&(drag||clothPointer!==undefined))cloth.park()
      cleanup.release()
      clothPointer=undefined
      drag=undefined;pressed=undefined;chairPressed=false;roomPressed=null
      if(id!==undefined&&canvas.hasPointerCapture(id))canvas.releasePointerCapture(id)
    }
    function leave(){canvas.style.cursor='';headPointer.current={x:0,y:0};invalidate();cancelAnimationFrame(hoverFrame);hoverFrame=0;lastHover=undefined;hover(null)}
    function press(e:PointerEvent){
      if(clothPointer===e.pointerId){
        clothPointer=undefined
        cloth.park()
        if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId)
        return
      }
      if(cleanup.pointer===e.pointerId){
        cleanup.release(ndc(e),e.pointerType==='touch')
        if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId)
        return
      }
      if(!e.isPrimary||e.button!==0)return
      if(drag?.pointer===e.pointerId)move(e)
      else if(pressed===e.pointerId){
        if(roomView&&!balconyView&&latest.current.state.phase==='explore'){
          if(roomPressed&&roomPick(e)===roomPressed)roomToggle(roomPressed)
        }else if(latest.current.state.phase==='seat_ready'){
          if(chairPressed&&onChair(e))sit()
        }else if(shelfInteractive){
          const hit=shelfHit(e)
          if(hit==='speaker_power'){audioEngine.playSfx('knob');audioEngine.togglePlay()}
          else if(hit==='speaker_volume'){audioEngine.playSfx('knob');audioEngine.stepVolume();onVolumeSave(audioEngine.getSnapshot().volume)}
          else latest.current.choose(hit)
        }else{
          latest.current.choose(read(e))
        }
      }
      cancel()
    }
    function key(e:KeyboardEvent){if(e.key==='Escape'){cancel();if(clothPicked)setTool(false)}}
    canvas.addEventListener('pointerdown',down)
    canvas.addEventListener('pointermove',move)
    canvas.addEventListener('pointerleave',leave)
    canvas.addEventListener('pointerup',press)
    canvas.addEventListener('pointercancel',cancel)
    canvas.addEventListener('lostpointercapture',cancel)
    window.addEventListener('resize',cancel)
    window.addEventListener('blur',cancel)
    window.addEventListener('keydown',key)
    return ()=>{
      cancel()
      cancelAnimationFrame(hoverFrame)
      cleanup.dispose()
      clothControl.current=null
      roomControl.current=null
      canvas.style.cursor=''
      setClothPicked(false)
      cloth.hang()
      canvas.removeEventListener('pointerdown',down)
      canvas.removeEventListener('pointermove',move)
      canvas.removeEventListener('pointerleave',leave)
      canvas.removeEventListener('pointerup',press)
      canvas.removeEventListener('pointercancel',cancel)
      canvas.removeEventListener('lostpointercapture',cancel)
      window.removeEventListener('resize',cancel)
      window.removeEventListener('blur',cancel)
      window.removeEventListener('keydown',key)
    }
  },[gl,scene,camera,desk,hover,screen.mode,shelfInteractive,onVolumeSave,send,sit,state.phase,roomView,balconyView,size.width,size.height,invalidate,reduced,clothControl,setClothPicked,roomActions,roomControl,setRoomSettings])
  useEffect(()=>()=>{outdoors.dispose();lights.dispose();desk.dispose()},[desk,lights,outdoors])
  const inspection=screen.story??(screen.utility==='water_bottle'?'water_bottle':null)
  return <>
    <primitive object={desk.root} />
    {inspection&&<InspectionPass focus={screen} id={inspection} desk={desk} reduced={reduced}/>}
  </>
}

export default function Stage(props:Props){
  const clothControl=useRef<(()=>void)|null>(null)
  const [clothPicked,setClothPicked]=useState(false)
  const roomControl=useRef<((id:RoomAction)=>void)|null>(null)
  const [roomSettings,setRoomSettings]=useState<RoomSettings>(roomDefaults)
  const maxDpr=typeof window!=='undefined'&&window.innerWidth<768?1.25:1.5
  return <><Canvas frameloop="demand" dpr={[1,maxDpr]} shadows={{type:PCFShadowMap}}
    camera={{near:.025,far:10}} flat
    gl={{antialias:true,alpha:true,toneMapping:NoToneMapping,outputColorSpace:SRGBColorSpace}}
    fallback={<span>WebGL unavailable</span>}>
    <color attach="background" args={['#171526']}/>
    <Model {...props} clothControl={clothControl} setClothPicked={setClothPicked} roomControl={roomControl} setRoomSettings={setRoomSettings}/>
  </Canvas>{props.roomView&&!props.balconyView&&props.state.phase==='explore'&&<div className="room-actions" role="group" aria-label="Room controls">
    <button type="button" aria-pressed={roomSettings.fridge} onClick={()=>roomControl.current?.('fridge')}>{roomSettings.fridge?'Close fridge':'Open fridge'}</button>
    <button type="button" aria-pressed={roomSettings.pillow} onClick={()=>roomControl.current?.('pillow')}>Move cushion</button>
    <button type="button" aria-pressed={roomSettings.tv} onClick={()=>roomControl.current?.('tv')}>{roomSettings.tv?'TV off':'TV on'}</button>
    <button type="button" aria-pressed={roomSettings.ac} onClick={()=>roomControl.current?.('ac')}>{roomSettings.ac?'AC off':'AC on'}</button>
  </div>}{props.state.phase==='cleaning'&&<button type="button" className="cloth-key"
    aria-pressed={clothPicked} onClick={()=>clothControl.current?.()}>
    {clothPicked?'Return microfiber cloth':'Pick up microfiber cloth'}
  </button>}</>
}
