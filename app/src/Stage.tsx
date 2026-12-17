import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useRef, useState, type Dispatch } from 'react'
import { PCFShadowMap, SRGBColorSpace, NoToneMapping, Raycaster, Vector2, Vector3, Plane, PMREMGenerator } from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createScene } from './scene'
import {useScreenCamera} from './scene/screenCamera'
import type {Focus} from './state/screen'
import {InspectionPass} from './scene/InspectionPass'
import { pick, type Projection } from './view'
import { lighting, type Mood } from './lighting'
import { loadProductionModels, type LoadedModelsHandle } from './scene/glbLoader'
import { mountClockFace } from './scene/clockFace'
import { mountDesktopTextures } from './scene/desktopCanvas'
import { createOutdoors } from './scene/outdoors'
import { weatherStore, type WeatherSnapshot } from './env/weatherProvider'
import { audioEngine } from './audio/audioEngine'
import type { Id } from './catalog'
import { masks, stroke, threshold, type Action, type Boot, type Mask, type UV } from './state/boot'

type Props = {
  screen:Focus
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
  hover:(id:Id|null)=>void
  fail:()=>void
}

function Model({screen,state,mood,brightness,roomLightOn,lampOn,rightCurtainOpen,balconyOpen,speakerPlaying,speakerVolume,weather,onVolumeSave,send,reduced,project,choose,hover,fail}:Props) {
  const [desk]=useState(createScene)
  const [lights]=useState(()=>lighting(desk))
  const [outdoors]=useState(()=>createOutdoors(desk))
  const glbRef=useRef<LoadedModelsHandle|null>(null)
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
    const handle=loadProductionModels(desk,invalidate)
    glbRef.current=handle
    return ()=>{glbRef.current=null;handle.dispose()}
  },[desk,invalidate])
  useEffect(()=>{
    const desktopTex=mountDesktopTextures(desk,invalidate)
    return ()=>desktopTex.dispose()
  },[desk,invalidate])
  useEffect(()=>{
    const clock=mountClockFace(desk,invalidate)
    return ()=>clock.dispose()
  },[desk,invalidate])
  useScreenCamera(
    desk,
    project,
    screen.display||screen.shelvesOpen||screen.posterFocus
      ?{mode:screen.story&&screen.shelvesOpen?'idle':screen.mode,display:screen.display,shelves:screen.shelvesOpen,poster:screen.posterFocus,arrive:screen.arrive}
      :{mode:'idle',display:null,shelves:false,poster:null,arrive:screen.arrive},
    reduced,
  )
  const latest=useRef({state,choose,mood,brightness,roomLightOn,lampOn,rightCurtainOpen,balconyOpen,speakerPlaying,speakerVolume,weather})
  useLayoutEffect(()=>{
    latest.current={state,choose,mood,brightness,roomLightOn,lampOn,rightCurtainOpen,balconyOpen,speakerPlaying,speakerVolume,weather}
    invalidate()
  },[state,mood,brightness,roomLightOn,lampOn,rightCurtainOpen,balconyOpen,speakerPlaying,speakerVolume,weather,reduced,choose,invalidate])
  useEffect(()=>{
    if(reduced||screen.mode!=='idle'||state.phase!=='explore')return
    const timer=window.setInterval(()=>{if(!document.hidden)invalidate()},65)
    return ()=>window.clearInterval(timer)
  },[reduced,screen.mode,state.phase,invalidate])
  useFrame(()=>{
    const now=performance.now()
    const {mood:m,brightness:b,roomLightOn:rl,lampOn:lo,rightCurtainOpen:rc,balconyOpen:bo,speakerPlaying:sp,speakerVolume:sv,weather:w}=latest.current
    const ext=outdoors.update(now,w,{reduced,rightOpen:rc,balconyOpen:bo,hidden:typeof document!=='undefined'&&document.hidden})
    if(lights.update(state,reduced,now,glbRef.current?.emissives,scene,m,b,rl,lo,rc,bo,sp,sv,ext.spillColor,ext.spillMult,glbRef.current?.getSpeakerVolKnob()))invalidate()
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
  const shelfInteractive=screen.shelvesOpen&&screen.mode==='focused'&&!screen.story&&!screen.utility
  useEffect(()=>{
    if(screen.mode!=='idle'&&!shelfInteractive)return
    const canvas=gl.domElement
    const ray=new Raycaster()
    let drag:{pointer:number,id:Mask,last:UV}|undefined
    let pressed:number|undefined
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
    function down(e:PointerEvent){
      if(e.button!==0||!e.isPrimary||drag)return
      pressed=e.pointerId
      if(shelfInteractive||latest.current.state.phase!=='cleaning')return
      let distance=Infinity
      for(const id of masks){
        if(latest.current.state.tiles[id].size>=threshold)continue
        const pos=uv(e,id)
        if(!pos)continue
        const gap=Math.max(Math.abs(pos.x-.5),Math.abs(pos.y-.5))-.5
        if(gap<(e.pointerType==='touch'?.11:.02)&&gap<distance){
          drag={pointer:e.pointerId,id,last:pos};distance=gap
        }
      }
      if(drag){
        pressed=undefined
        canvas.setPointerCapture(e.pointerId)
        move(e)
      }
    }
    function move(e:PointerEvent) {
      if(drag){
        if(e.pointerId!==drag.pointer)return
        const pos=uv(e,drag.id)
        if(pos){
          send({type:'WIPE_SURFACE',id:drag.id,cells:stroke(drag.last,pos,e.pointerType==='touch')})
          drag.last=pos
        }
      }else if(e.pointerType!=='touch'&&latest.current.state.phase==='explore')hover(read(e))
    }
    function cancel(){
      const id=drag?.pointer
      drag=undefined;pressed=undefined
      if(id!==undefined&&canvas.hasPointerCapture(id))canvas.releasePointerCapture(id)
    }
    function leave(){hover(null)}
    function press(e:PointerEvent){
      if(!e.isPrimary||e.button!==0)return
      if(drag?.pointer===e.pointerId)move(e)
      else if(pressed===e.pointerId){
        if(shelfInteractive){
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
    function key(e:KeyboardEvent){if(e.key==='Escape')cancel()}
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
  },[gl,camera,desk,hover,screen.mode,shelfInteractive,onVolumeSave,send,state.phase,size.width,size.height])
  useEffect(()=>()=>{outdoors.dispose();lights.dispose();desk.dispose()},[desk,lights,outdoors])
  return <>
    <primitive object={desk.root} />
    {screen.story&&<InspectionPass focus={screen} id={screen.story} desk={desk} reduced={reduced}/>}
  </>
}

export default function Stage(props:Props){
  const maxDpr=typeof window!=='undefined'&&window.innerWidth<768?1.5:2
  return <Canvas frameloop="demand" dpr={[1,maxDpr]} shadows={{type:PCFShadowMap}}
    camera={{near:.025,far:10}} flat
    gl={{antialias:true,alpha:true,toneMapping:NoToneMapping,outputColorSpace:SRGBColorSpace}}
    fallback={<span>WebGL unavailable</span>}>
    <color attach="background" args={['#171526']}/>
    <Model {...props} />
  </Canvas>
}
