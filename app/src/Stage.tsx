import {attachCeilingAccent} from './scene/ceilingAccent'
import type {CeilingAccent} from './state/ceilingAccent'
import type {AccessoryColors} from './state/accessoryColors'
import { updatePlants } from './scene/plants'
import { mountRoomMotes } from './scene/roomMotes'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useCallback,useEffect, useLayoutEffect, useRef, useState, type Dispatch } from 'react'
import { PCFShadowMap, SRGBColorSpace, NoToneMapping, Raycaster, Vector2, Vector3, PerspectiveCamera, PMREMGenerator, type Camera, type Object3D } from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createScene } from './scene'
import { balconyPortalHit, rightWindowPortalHit } from './scene/balconyPortalHit'
import {useScreenCamera} from './scene/screenCamera'
import {chairHit} from './scene/chairCamera'
import type {Focus} from './state/screen'
import {InspectionPass} from './scene/InspectionPass'
import {motionDpr,motionSampler} from './scene/motionBudget'
import {batchRoomFurniture} from './scene/furnitureBatch'
import { pick, type Projection } from './view'
import { lighting, type Mood } from './lighting'
import {createShadowRefresh} from './scene/shadowRefresh'
import { loadProductionModels, type LoadedModelsHandle } from './scene/glbLoader'
import { mountClockFace } from './scene/clockFace'
import {mountWristwatch} from './scene/wristwatch'
import { mountDesktopTextures } from './scene/desktopCanvas'
import { createOutdoors } from './scene/outdoors'
import { mountLitterDrag } from './scene/litterDrag'
import { clothHand, createWipeCloth, minibarClothHome, wipeAtRay, wipeFrom, type WipeContact } from './scene/wipeCloth'
import { mountRoomDrag } from './scene/roomDrag'
import {createRoomInteractions,roomDefaults,type RoomAction,type RoomSettings} from './scene/roomInteractions'
import {updateMinibar} from './scene/minibar'
import {beanbagModels,createRoomFocusPicker,editorialPrints,isRoomPoster,jerseyFocuses,roomFocusLabels,type RoomFocus} from './scene/roomFocus'
import {RoomCatLayer,type CatAction,type CatStatus} from './scene/RoomCatLayer'
import {createCouchReveal} from './scene/couchReveal'
import {createKeepsakeLid} from './scene/studioShelf'
import {KeepsakeGallery,StudioReadList} from './ui/StudioArchive'
import {BedGame} from './ui/BedGame'
import './ui/room-focus.css'
import { weatherStore, type WeatherSnapshot } from './env/weatherProvider'
import { audioEngine } from './audio/audioEngine'
import type { Id } from './catalog'
import type {GraphicsQuality} from './state/storage'
import type {RoomActionPanel} from './ui/RoomPreferences'
import { masks, papers, stroke, threshold, type Action, type Boot, type Paper } from './state/boot'

type Props = {
  screen:Focus
  roomView:boolean
  roomFocus?:RoomFocus|null
  focusRoom?:(id:RoomFocus|null)=>void
  balconyView:boolean
  enterBalcony:()=>void
  windowView:boolean
  enterWindow:()=>void
  state:Boot
  mood:Mood
  brightness:number
  roomLightOn:boolean
  lampOn:boolean
  accessories:AccessoryColors
  ceilingAccent:CeilingAccent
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
  sitAtDesk?:()=>void
  quality?:GraphicsQuality
  exposeRoomActions?:(panel:RoomActionPanel|null)=>void
  hover:(id:Id|null)=>void
  fail:()=>void
}

const motionPoint=new Vector3()
const isRain=(weather:WeatherSnapshot)=>weather.condition==='rain'||weather.condition==='heavy_rain'||weather.condition==='thunder'
function apertureInView(node:Object3D,camera:Camera){
  node.getWorldPosition(motionPoint).project(camera)
  return motionPoint.z> -1&&motionPoint.z<1&&Math.abs(motionPoint.x)<1.28&&Math.abs(motionPoint.y)<1.24
}

function Model({screen,roomView,roomFocus=null,focusRoom,balconyView,enterBalcony,windowView,enterWindow,state,mood,brightness,roomLightOn,lampOn,accessories,ceilingAccent,rightCurtainOpen,balconyOpen,speakerPlaying,speakerVolume,weather,onVolumeSave,send,reduced,project,choose,sit,sitAtDesk,quality='auto',hover,fail,clothControl,setClothPicked,clothView,setClothView,roomControl,setRoomSettings,couchControl,setCouchRevealed,catControl,reportCat}:Props & {clothView:boolean,setClothView:(v:boolean)=>void,catControl:{current:((action:CatAction)=>void)|null},reportCat:(status:CatStatus)=>void,clothControl:{current:(()=>void)|null},setClothPicked:(value:boolean)=>void,roomControl:{current:((id:RoomAction)=>void)|null},setRoomSettings:(state:RoomSettings)=>void,couchControl:{current:(()=>void)|null},setCouchRevealed:(revealed:boolean)=>void}) {
  const [desk]=useState(()=>{
    const room=createScene()
    room.light.key.shadow.autoUpdate=false
    return room
  })
  const [shadowRefresh]=useState(createShadowRefresh)
  const [ceilingLed]=useState(()=>attachCeilingAccent(desk.root))
  const [lights]=useState(()=>lighting(desk))
  const [roomActions]=useState(()=>createRoomInteractions(desk.root))
  const [pickRoomFocus]=useState(()=>createRoomFocusPicker(desk.root))
  const [couch]=useState(()=>createCouchReveal(desk.root))
  const [keepsakeLid]=useState(()=>createKeepsakeLid(desk.root))
  const glbRef=useRef<LoadedModelsHandle|null>(null)
  const watchRef=useRef<ReturnType<typeof mountWristwatch>|null>(null)
  const idleMotion=useRef(false)
  const headPointer=useRef({x:0,y:0})
  const {gl,scene,camera,size,invalidate,setDpr,setSize}=useThree()
  const [outdoors]=useState(()=>createOutdoors(desk,invalidate))
  const [motes]=useState(()=>mountRoomMotes(desk.roomNodes.win))
  useEffect(()=>()=>motes.dispose(),[motes])
  // On portrait, entering balcony focus expands the host independently of
  // the window viewport. Keep the R3F backing size in sync even if the default
  // measure callback coalesces the seated and expanded rectangles.
  const hostResizable=useRef(false)
  useLayoutEffect(()=>{
    if(!balconyView&&!hostResizable.current)return
    hostResizable.current=balconyView
    let frame=0
    const host=gl.domElement.closest('.stage')
    if(!host)return
    const sync=()=>{
      const r=host.getBoundingClientRect()
      const w=Math.round(r.width),h=Math.round(r.height)
      if(w<1||h<1)return
      const c=gl.domElement.getBoundingClientRect()
      if(Math.abs(c.width-w)>1||Math.abs(c.height-h)>1){
        setSize(w,h,r.top,r.left)
        invalidate()
      }
    }
    sync()
    frame=requestAnimationFrame(sync)
    return ()=>cancelAnimationFrame(frame)
  },[balconyView,gl,setSize,invalidate])
  const movingCamera=!reduced&&(state.phase==='rising'||state.phase==='seating'||screen.mode==='entering'||screen.mode==='exiting')
  const dprProbe=useRef<ReturnType<typeof motionSampler>|null>(null)
  const previousPressure=useRef(false)
  const motionTier=useRef(false)
  useLayoutEffect(()=>{
    const device=window.devicePixelRatio
    gl.transmissionResolutionScale=quality==='high'?1:quality==='lite'?.50:.72
    motionTier.current=movingCamera&&previousPressure.current
    setDpr(quality==='lite'?.8:quality==='high'&&!movingCamera?Math.min(device,2):motionDpr(device,size.width<768,movingCamera,motionTier.current))
    dprProbe.current=movingCamera?motionSampler(performance.now()):null
    invalidate()
  },[movingCamera,size.width,quality,gl,setDpr,invalidate])
  useFrame(()=>{
    if(quality!=='lite'&&dprProbe.current&&!motionTier.current&&dprProbe.current(performance.now())){
      motionTier.current=true;previousPressure.current=true
      setDpr(motionDpr(window.devicePixelRatio,size.width<768,true,true))
    }
  },-1)
  useLayoutEffect(()=>{
    const batches=batchRoomFurniture(desk)
    invalidate()
    return batches.dispose
  },[desk,invalidate])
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
    shadowRefresh.request()
    const watch=mountWristwatch(desk,invalidate)
    watchRef.current=watch
    const handle=loadProductionModels(desk,()=>{watch.sync();shadowRefresh.request();invalidate()})
    glbRef.current=handle
    return ()=>{glbRef.current=null;watchRef.current=null;watch.dispose();handle.dispose()}
  },[desk,invalidate,shadowRefresh])
  useEffect(()=>{
    if(state.phase!=='explore')return
    const timer=window.setTimeout(()=>glbRef.current?.loadDecorations(),1700)
    return ()=>clearTimeout(timer)
  },[state.phase])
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
  const cleaningPhase=state.phase==='cleaning'
  useScreenCamera(
    desk,
    project,
    screen.display||screen.shelvesOpen||screen.posterFocus
      ?{mode:screen.story&&screen.shelvesOpen?'idle':screen.mode,display:screen.display,shelves:screen.shelvesOpen,poster:screen.posterFocus,arrive:screen.arrive}
      :{mode:'idle',display:null,shelves:false,poster:null,arrive:screen.arrive},
    reduced,
    cleaningPhase,
    state.phase==='seating'?'seating':(state.phase==='seat_ready'||state.phase==='room_ready')?'standing':
      state.phase==='rising'?'waking':state.phase==='loading'||state.phase==='blackout'||state.phase==='blink'?'prewake':null,
    finishSeat,roomView,state.phase==='explore'&&!screen.active?headPointer:undefined,balconyView,windowView,roomFocus,cleaningPhase&&clothView,
  )
  const latest=useRef({state,choose,enterBalcony,enterWindow,mood,brightness,roomLightOn,lampOn,accessories,ceilingAccent,rightCurtainOpen,balconyOpen,speakerPlaying,speakerVolume,weather})
  useLayoutEffect(()=>{
    latest.current={state,choose,enterBalcony,enterWindow,mood,brightness,roomLightOn,lampOn,accessories,ceilingAccent,rightCurtainOpen,balconyOpen,speakerPlaying,speakerVolume,weather}
    invalidate()
  },[state,mood,brightness,roomLightOn,lampOn,accessories,ceilingAccent,rightCurtainOpen,balconyOpen,speakerPlaying,speakerVolume,weather,reduced,choose,enterBalcony,enterWindow,invalidate])
  useLayoutEffect(()=>{
    shadowRefresh.request()
  },[shadowRefresh,state.phase,roomLightOn,rightCurtainOpen,balconyOpen,roomView,screen.mode,screen.story,screen.utility])
  useEffect(()=>{
    if(reduced||screen.mode!=='idle'||state.phase!=='explore')return
    const timer=window.setInterval(()=>{
      if(idleMotion.current&&!document.hidden)invalidate()
    },(balconyView?42:windowView?55:isRain(weather)?85:weather.dayPhase==='night'?150:100)*(quality==='lite'?1.45:1))
    return ()=>window.clearInterval(timer)
  },[reduced,screen.mode,state.phase,balconyView,windowView,weather.condition,weather.dayPhase,quality,invalidate])
  useFrame(()=>{
    const now=performance.now()
    const {mood:m,brightness:b,roomLightOn:rl,lampOn:lo,accessories:acColors,ceilingAccent:ledSetting,rightCurtainOpen:rc,balconyOpen:bo,speakerPlaying:sp,speakerVolume:sv,weather:w}=latest.current
    const hidden=document.hidden
    const idle=!reduced&&state.phase==='explore'&&screen.mode==='idle'&&!hidden
    const plantMotion=updatePlants(desk.roomNodes.plants,camera,now,idle,rc)
    const rightVisible=rc&&apertureInView(desk.roomNodes.win,camera)
    const viewMotion=idle&&(
      (rightVisible&&(windowView||isRain(w)||w.dayPhase!=='night'))||
      (bo&&(balconyView||(isRain(w)&&apertureInView(desk.roomNodes.balc,camera))))
    )
    const rest=roomView&&roomFocus==='bed'&&roomActions.resting()
    const accentMotion=ceilingLed.update(rest?{...ledSetting,mode:'off'}:ledSetting,now,reduced,state.phase==='explore',idle&&roomView&&!roomFocus)
    const jerseysMoving=desk.roomNodes.footballJerseys.update(camera,now,idle)
    const moteMotion=motes.update(camera,now,w,idle&&rc&&roomView&&!roomFocus&&!balconyView&&!windowView&&quality!=='lite',gl.getPixelRatio())
    idleMotion.current=plantMotion||viewMotion||accentMotion||jerseysMoving||moteMotion
    const ext=outdoors.update(now,w,{reduced:reduced||(!rc&&!bo),rightOpen:rc,rightVisible,balconyOpen:bo,windowFocused:windowView,balconyFocus:balconyView,balconySkyCamera:balconyView&&camera instanceof PerspectiveCamera?camera:undefined,hidden})
    const can=desk.objects.get('monster_can')?.getObjectByName('glb_visual_monster_can')
    const fridgeMoving=updateMinibar(desk.root,can,now,reduced)
    const roomMotion=roomActions.update(now,reduced,camera,idle)
    idleMotion.current ||= roomMotion.airMoving
    const remoteMoving=couch.update(now,reduced)
    const keepsakeMoving=keepsakeLid.update(roomView&&!balconyView&&!windowView&&roomFocus==='keepsake',now,reduced)
    if(fridgeMoving||roomMotion.moving||remoteMoving||keepsakeMoving)invalidate()
    const moving=lights.update(state,reduced,now,glbRef.current?.emissives,scene,rest?'lights_low':m,rest?0:b,rest?false:rl,lo,rc,bo,sp,sv,ext.spillColor,ext.spillMult*(rest?.35:1),glbRef.current?.getSpeakerVolKnob(),w,acColors)
    // Colors, power fades, and camera motion do not change the key's depth map.
    const key=desk.light.key
    key.shadow.needsUpdate=shadowRefresh.take(key.intensity>0,lights.shadowGeometryChanged()||cleaningPhase)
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
    const cloth=createWipeCloth(scene,minibarClothHome(desk.root),reduced?undefined:invalidate,true)
    wipeCloth.current=cloth
    invalidate()
    return ()=>{cloth.dispose();wipeCloth.current=null}
  },[scene,desk,invalidate,reduced])
  useEffect(()=>{
    if(!roomView||balconyView||windowView||(roomFocus&&roomFocus!=='couch')||screen.mode!=='idle')return
    return mountRoomDrag(desk.root,camera,gl.domElement,{
      enabled:()=>latest.current.state.phase==='explore',invalidate,reduced,cushionOnly:roomFocus==='couch',
      accent:()=>{setRoomSettings(roomActions.toggle('pillow'));invalidate()},
      inspectBeanbag:name=>focusRoom?.(name===beanbagModels.beanbag_olive?'beanbag_olive':'beanbag_russet'),
    })
  },[roomView,balconyView,windowView,roomFocus,screen.mode,desk,camera,gl,invalidate,reduced,roomActions,setRoomSettings,focusRoom])
  const couchActive=roomView&&!balconyView&&!windowView&&(roomFocus==='couch'||roomFocus==='remote')&&state.phase==='explore'
  useLayoutEffect(()=>{
    if(!couchActive){
      const changed=state.phase==='explore'?couch.set(false,performance.now(),reduced):couch.reset()
      setCouchRevealed(false)
      if(changed)invalidate()
      return
    }
    couch.reset()
    setCouchRevealed(false)
    couchControl.current=()=>{
      const next=!couch.open()
      if(couch.set(next,performance.now(),reduced)){setCouchRevealed(next);invalidate()}
    }
    return ()=>{couchControl.current=null}
  },[couchActive,state.phase,couch,couchControl,setCouchRevealed,reduced,invalidate])
  const clothLook=useRef(clothView)
  useLayoutEffect(()=>{clothLook.current=clothView},[clothView])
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
      if(clothPicked){
        cloth.park()
        if(clothLook.current)setClothView(false)
      }
    }
    clothControl.current=toggleTool
    const wipeSurfaces=masks.flatMap(id=>{
      const surface=desk.objects.get(id)?.getObjectByName('dust_mask')
      return surface?[{id,surface}]:[]
    })
    let lastWipe:WipeContact|undefined
    let pressed:number|undefined
    let chairPressed=false
    type RoomIntent={kind:'focus',id:RoomFocus}|{kind:'action',id:RoomAction}|{kind:'direct',id:'floor_lamp'|'switch_room'|'left_curtain'|'right_curtain'}|{kind:'couchReveal',id:'remote'}|{kind:'chair',id:'seat'}
    let roomPressed:{target:RoomIntent,x:number,y:number}|null=null
    function roomPick(e:PointerEvent):RoomIntent|null{
      ray.setFromCamera(ndc(e),camera)
      const direct=read(e)
      if(direct==='floor_lamp'||direct==='switch_room'||direct==='left_curtain'||direct==='right_curtain')return {kind:'direct',id:direct}
      if(!roomFocus&&sitAtDesk&&onChair(e))return {kind:'chair',id:'seat'}
      ray.setFromCamera(ndc(e),camera)
      const focal=pickRoomFocus(ray)
      if(focal&&focal!==roomFocus)return {kind:'focus',id:focal}
      if(focal==='remote'&&couch.powerHit(ray))return {kind:'action',id:'tv'}
      if(focal==='bed')return {kind:'action',id:'rest'}
      if(focal==='coffee'&&roomActions.coffeeHit(ray))return {kind:'action',id:'brew'}
      if(focal==='couch'&&couch.pick(ray))return {kind:'couchReveal',id:'remote'}
      if(focal==='tv'||focal==='console')return {kind:'action',id:focal}
      const action=roomActions.pick(ray)
      if(focal==='minibar'&&action==='fridge')return {kind:'action',id:action}
      if(!focal&&(action==='tv_lamp_left'||action==='tv_lamp_right'))return {kind:'action',id:action}
      if(!roomFocus&&!focal&&(action==='ac'||action==='pillow'))return {kind:'action',id:action}
      return null
    }
    function roomToggle(id:RoomAction){
      if(!roomView||balconyView||windowView||latest.current.state.phase!=='explore')return
      if(id==='brew')audioEngine.playSfx('knob')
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
    function wipeHit(e:PointerEvent){
      ray.setFromCamera(ndc(e),camera)
      return wipeAtRay(ray.ray,wipeSurfaces,e.pointerType==='touch'?.10:.018)
    }
    function clothMove(e:PointerEvent,hit=wipeHit(e)){
      if(!hit){lastWipe=undefined;carry(e);return}
      const {id,surface,uv}=hit
      const from=wipeFrom(lastWipe,hit)
      cloth.move(surface,uv.x,uv.y,uv.x-from.x,uv.y-from.y,true)
      if(latest.current.state.tiles[id].size<threshold)
        send({type:'WIPE_SURFACE',id,cells:stroke(from,uv,e.pointerType==='touch')})
      lastWipe=hit
      invalidate()
    }
    function startCloth(e:PointerEvent,hit?:WipeContact){
      clothPointer=e.pointerId
      lastWipe=undefined
      pressed=undefined
      canvas.setPointerCapture(e.pointerId)
      clothMove(e,hit)
    }
    let portalPress: {id:number;x:number;y:number;target:'balcony'|'window'}|undefined
    function hitPortal(e:PointerEvent){
      if(balconyView||windowView||roomFocus||screen.mode!=='idle'||latest.current.state.phase!=='explore')return null
      ray.setFromCamera(ndc(e),camera)
      if(latest.current.balconyOpen&&balconyPortalHit(ray,desk.root,desk.roomNodes.leftPanels))return 'balcony'
      if(latest.current.rightCurtainOpen&&rightWindowPortalHit(ray,desk.root))return 'window'
      return null
    }
    function down(e:PointerEvent){
      if(e.button!==0||!e.isPrimary||clothPointer!==undefined||cleanup.busy)return
      pressed=e.pointerId
      const portal=hitPortal(e)
      if(portal){portalPress={id:e.pointerId,x:e.clientX,y:e.clientY,target:portal};return}
      if(roomView&&!balconyView&&!windowView&&latest.current.state.phase==='explore'){
        const target=roomPick(e)
        roomPressed=target?{target,x:e.clientX,y:e.clientY}:null
        return
      }
      chairPressed=latest.current.state.phase==='seat_ready'&&onChair(e)
      if(shelfInteractive||latest.current.state.phase!=='cleaning')return
      if(clothLook.current){
        if(!clothPicked&&clothHit(e)){
          pressed=undefined
          setTool(true)
          cloth.park()
          setClothView(false)
        }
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
      const screenHit=clothPicked?wipeHit(e):undefined
      if(screenHit){startCloth(e,screenHit);return}
      const radius=e.pointerType==='touch'?21:11
      let closest:Paper|undefined, best=radius*radius
      for(const id of papers){
        if(latest.current.state.removed.has(id))continue
        const v=desk.anchors.get(id)?.getWorldPosition(new Vector3()).project(camera)
        if(!v||v.z<-1||v.z>1)continue
        const d=((v.x-point.x)*canvas.clientWidth/2)**2+((v.y-point.y)*canvas.clientHeight/2)**2
        if(d<best){best=d;closest=id}
      }
      if(closest&&lift(closest))return
      if(clothPicked)startCloth(e)
    }
    function move(e:PointerEvent) {
      if(clothLook.current){if(e.pointerType==='mouse')canvas.style.cursor=clothHit(e)?'grab':'';return}
      if(clothPointer===e.pointerId){clothMove(e);return}
      if(cleanup.pointer!==undefined){
        if(e.pointerId===cleanup.pointer)cleanup.move(ndc(e),e.pointerType==='touch')
        return
      }
      if(e.pointerType==='mouse'&&roomView&&!balconyView&&!windowView&&latest.current.state.phase==='explore'){
        lastHover=e
        if(!hoverFrame)hoverFrame=requestAnimationFrame(()=>{
          hoverFrame=0
          if(lastHover)canvas.style.cursor=hitPortal(lastHover)||roomPick(lastHover)?'pointer':''
          lastHover=undefined
        })
      }else if(e.pointerType==='mouse'&&latest.current.state.phase==='explore'&&!roomView&&!balconyView&&!windowView){
        const point=ndc(e)
        headPointer.current={x:point.x,y:point.y}
        invalidate()
        lastHover=e
        if(!hoverFrame)hoverFrame=requestAnimationFrame(()=>{
          hoverFrame=0
          if(lastHover){
            const balcony=hitPortal(lastHover)
            canvas.style.cursor=balcony?'pointer':''
            hover(balcony?null:read(lastHover))
          }
          lastHover=undefined
        })
      }
    }
    function cancel(){
      const id=cleanup.pointer??clothPointer
      if(clothPicked&&clothPointer!==undefined)cloth.park()
      cleanup.release()
      clothPointer=undefined
      lastWipe=undefined;pressed=undefined;chairPressed=false;roomPressed=null;portalPress=undefined
      if(id!==undefined&&canvas.hasPointerCapture(id))canvas.releasePointerCapture(id)
    }
    function leave(){canvas.style.cursor='';headPointer.current={x:0,y:0};invalidate();cancelAnimationFrame(hoverFrame);hoverFrame=0;lastHover=undefined;hover(null)}
    function press(e:PointerEvent){
      if(clothPointer===e.pointerId){
        clothMove(e)
        clothPointer=undefined
        lastWipe=undefined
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
      if(portalPress?.id===e.pointerId){
        if(Math.hypot(e.clientX-portalPress.x,e.clientY-portalPress.y)<=12&&hitPortal(e)===portalPress.target){
          if(portalPress.target==='balcony')latest.current.enterBalcony()
          else latest.current.enterWindow()
        }
        cancel();return
      }
      if(pressed===e.pointerId){
        if(roomView&&!balconyView&&!windowView&&latest.current.state.phase==='explore'){
          if(roomPressed&&Math.hypot(e.clientX-roomPressed.x,e.clientY-roomPressed.y)<=12){
            const target=roomPick(e)
            if(target&&target.kind===roomPressed.target.kind&&target.id===roomPressed.target.id){
              if(target.kind==='focus')focusRoom?.(target.id)
              else if(target.kind==='direct')latest.current.choose(target.id)
              else if(target.kind==='couchReveal')couchControl.current?.()
              else if(target.kind==='chair')sitAtDesk?.()
              else roomToggle(target.id)
            }
          }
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
    function key(e:KeyboardEvent){if(e.key==='Escape'){cancel();if(clothPicked)setTool(false);if(clothLook.current)setClothView(false)}}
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
  },[gl,scene,camera,desk,hover,screen.mode,shelfInteractive,onVolumeSave,send,sit,sitAtDesk,cleaningPhase,roomView,balconyView,windowView,size.width,size.height,invalidate,reduced,clothControl,setClothPicked,setClothView,roomActions,roomControl,setRoomSettings,roomFocus,focusRoom,pickRoomFocus,couch,couchControl])
  useEffect(()=>()=>{outdoors.dispose();lights.dispose();ceilingLed.dispose();desk.dispose()},[desk,lights,outdoors,ceilingLed])
  const inspection=screen.story??(screen.utility==='water_bottle'?'water_bottle':null)
  return <>
    <primitive object={desk.root} />
    <RoomCatLayer root={desk.root} ready={state.phase==='explore'} active={state.phase==='explore'&&roomView&&!roomFocus&&!balconyView&&!windowView&&screen.mode==='idle'} reduced={reduced} control={catControl} report={reportCat}/>
    {inspection&&<InspectionPass focus={screen} id={inspection} desk={desk} reduced={reduced}/>}
  </>
}

export default function Stage(props:Props){
  const clothControl=useRef<(()=>void)|null>(null)
  const [clothPicked,setClothPicked]=useState(false)
  const [clothView,setClothView]=useState(false)
  useEffect(()=>{if(props.state.phase!=='cleaning')setClothView(false)},[props.state.phase])
  const catControl=useRef<((action:CatAction)=>void)|null>(null)
  const [catStatus,reportCat]=useState<CatStatus>('Resting')
  const roomControl=useRef<((id:RoomAction)=>void)|null>(null)
  const [roomSettings,setRoomSettings]=useState<RoomSettings>(roomDefaults)
  useEffect(()=>{
    props.exposeRoomActions?.(props.roomView&&!props.balconyView&&!props.windowView?{state:roomSettings,toggle:(id)=>roomControl.current?.(id)}:null)
  },[props.exposeRoomActions,props.roomView,props.balconyView,props.windowView,roomSettings])
  const couchControl=useRef<(()=>void)|null>(null)
  const [couchRevealed,setCouchRevealed]=useState(false)
  const [localRoomFocus,setLocalRoomFocus]=useState<RoomFocus|null>(null)
  const roomFocus=props.roomFocus===undefined?localRoomFocus:props.roomFocus
  const focusRoom=props.focusRoom??setLocalRoomFocus
  useEffect(()=>{if(!props.roomView||props.balconyView||props.windowView)setLocalRoomFocus(null)},[props.roomView,props.balconyView,props.windowView])
  const printIndex=isRoomPoster(roomFocus)?editorialPrints.findIndex(([id])=>id===roomFocus):-1
  const jump=(step:number)=>focusRoom(editorialPrints[(printIndex+step+editorialPrints.length)%editorialPrints.length][0])
  const kitIndex=jerseyFocuses.findIndex(kit=>kit===roomFocus)
  const lampButtons=(['tv_lamp_left','tv_lamp_right'] as const).map((id,i)=><button key={id} type="button"
    aria-pressed={roomSettings[id]} onClick={()=>roomControl.current?.(id)}>{i===0?'Left TV lamp':'Right TV lamp'}</button>)
  const maxDpr=typeof window!=='undefined'&&window.innerWidth<768?1.25:1.5
  return <><Canvas frameloop="demand" dpr={[1,maxDpr]} shadows={{type:PCFShadowMap}}
    camera={{near:.025,far:10}} flat
    gl={{antialias:true,alpha:true,toneMapping:NoToneMapping,outputColorSpace:SRGBColorSpace}}
    fallback={<span>WebGL unavailable</span>}>
    <color attach="background" args={['#171526']}/>
    <Model {...props} roomFocus={roomFocus} focusRoom={focusRoom} clothControl={clothControl} setClothPicked={setClothPicked} clothView={clothView} setClothView={setClothView} roomControl={roomControl} setRoomSettings={setRoomSettings} couchControl={couchControl} setCouchRevealed={setCouchRevealed} catControl={catControl} reportCat={reportCat}/>
  </Canvas>{props.roomView&&!props.balconyView&&!props.windowView&&props.state.phase==='explore'&&
  <div className={'room-actions'+(roomFocus?' room-actions-focused':'')} role="group"
    aria-label={roomFocus?'Room close-up controls':'Room controls'} data-room-focus={roomFocus??undefined}>
    {roomFocus?<><span className="room-focus-title" aria-live="polite">{roomFocusLabels[roomFocus]}</span>
      <button type="button" onClick={()=>focusRoom(roomFocus==='remote'?'couch':roomFocus==='keepsake'?'books':null)}>{roomFocus==='remote'?'Back to couch':roomFocus==='keepsake'?'Back to shelf':'Back to room'}</button>
      {roomFocus==='couch'&&<><button type="button" aria-pressed={couchRevealed} onClick={()=>couchControl.current?.()}>{couchRevealed?'Hide remote':'Reveal remote'}</button>
        {couchRevealed&&<button type="button" onClick={()=>focusRoom('remote')}>Inspect remote</button>}</>}
      {roomFocus==='bed'&&<><button type="button" aria-pressed={roomSettings.rest} onClick={()=>roomControl.current?.('rest')}>{roomSettings.rest?'Brighten room':'Rest: dim room'}</button><BedGame/></>}
      {roomFocus==='coffee'&&<button type="button" aria-pressed={roomSettings.brew}
        onClick={()=>roomControl.current?.('brew')}>{roomSettings.brew?'Reset cup':'Brew espresso'}</button>}
      {roomFocus==='books'&&<>
        <button type="button" onClick={()=>focusRoom('keepsake')}>Open keepsake box</button>
        <StudioReadList/>
      </>}
      {roomFocus==='keepsake'&&<KeepsakeGallery/>}
      {roomFocus==='tv'&&lampButtons}
      {kitIndex>=0&&<button type="button" onClick={()=>focusRoom(jerseyFocuses[(kitIndex+1)%jerseyFocuses.length])}>Next jersey</button>}
      {roomFocus==='remote'&&<p className="remote-detail"><strong>Behind the setup</strong><span>MURY makes interactive websites and graphic design. This room puts both into one portfolio.</span></p>}
      {(roomFocus==='tv'||roomFocus==='remote')&&<button type="button" aria-pressed={roomSettings.tv} onClick={()=>roomControl.current?.('tv')}>{roomSettings.tv?'TV off':'TV on'}</button>}
      {roomFocus==='console'&&<button type="button" aria-pressed={roomSettings.console} onClick={()=>roomControl.current?.('console')}>{roomSettings.console?'Console standby':'Power console'}</button>}
      {roomFocus==='minibar'&&<button type="button" aria-pressed={roomSettings.fridge} onClick={()=>roomControl.current?.('fridge')}>{roomSettings.fridge?'Close fridge':'Open fridge'}</button>}
      {printIndex>=0&&<><button type="button" onClick={()=>jump(-1)}>Previous print</button>
        <button type="button" onClick={()=>jump(1)}>Next print</button></>}
    </>:<>
      <button type="button" onClick={()=>focusRoom('tv')}>Television</button>
      <button type="button" onClick={()=>focusRoom('console')}>PS5</button>
      <button type="button" onClick={()=>focusRoom(editorialPrints[0][0])}>Posters</button>
      <button type="button" onClick={()=>focusRoom('minibar')}>Minibar</button>
      <button type="button" onClick={()=>focusRoom('couch')}>Couch</button>
      <button type="button" onClick={()=>focusRoom('jerseys')}>Jerseys</button>
      <button type="button" onClick={()=>focusRoom('coffee')}>Coffee</button>
      <button type="button" onClick={()=>focusRoom('books')}>Reference shelf</button>
      <button type="button" onClick={()=>focusRoom('bed')}>Bed</button>
      <button type="button" title="You can also rub the cat’s head" onClick={()=>catControl.current?.('pet')}>Pet cat</button>
      <button type="button" onClick={()=>catControl.current?.('feed')}>Feed cat</button>
      <span className="sr" role="status">{catStatus}</span>
      <button type="button" onClick={()=>focusRoom('beanbag_olive')}>Olive beanbag</button>
      <button type="button" onClick={()=>focusRoom('beanbag_russet')}>Russet beanbag</button>

    </>}
  </div>}{props.state.phase==='cleaning'&&<div className="cloth-controls" data-cloth-view={clothView}>
    {!clothPicked&&<button type="button" aria-pressed={clothView} onClick={()=>setClothView(!clothView)}>
      {clothView?'Back to desk':'Cloth on minibar'}
    </button>}
    <button type="button" aria-pressed={clothPicked} onClick={()=>clothControl.current?.()}>
      {clothPicked?'Return microfiber cloth':'Pick up microfiber cloth'}
    </button>
  </div>}</>
}
