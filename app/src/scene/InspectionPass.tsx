import {useLayoutEffect,useMemo,useRef} from 'react'
import {useFrame,useThree} from '@react-three/fiber'
import * as T from 'three'
import type {Focus} from '../state/screen'
import type {Desk} from '../scene'
import {bindKeyboardCaps,onKeyMotion} from './keyboardCaps'
import {mousePulse,onMouseMotion} from './mouseInput'
import {inspectionPose,type InspectionId} from './inspectionPose'
import {bindEarbudExplode,isEarbudExpanded,onEarbudMotion,setEarbudExpanded,setEarbudRigLoaded} from './earbudExplode'

// During the handoff erase only the desk pass, exposing the print layout below
// the transparent canvas. The original prop is drawn once with its own lights.
function makePass(bottle:boolean){
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,depthTest:false,blending:T.CustomBlending,
    blendSrc:T.ZeroFactor,blendDst:T.OneMinusSrcAlphaFactor
  }))
  const ortho=new T.OrthographicCamera(-1,1,1,-1,0,2)
  ortho.position.z=1
  const lights=new T.Group()
  const key=new T.DirectionalLight('#fff4e2',bottle?1.85:2.95)
  key.position.set(2,3,3)
  const rim=new T.DirectionalLight(bottle?'#89aebf':'#f79ece',bottle?1.25:3)
  rim.position.set(-2,1,-1)
  lights.add(key,rim,new T.HemisphereLight('#f4f4ff','#a5a9ff',bottle?1.0:1.75))
  lights.children.forEach(light=>light.layers.set(1))
  return {quad,ortho,lights}
}

type Props={desk:Desk,focus:Focus,id:InspectionId,reduced:boolean}
export function InspectionPass({desk,focus,id,reduced}:Props){
  const {camera,size,invalidate}=useThree()
  const {mode,rotation,invalidateTurn,arrive}=focus
  const pose=useMemo(()=>inspectionPose(desk,id),[desk,id])
  const bottle=id==='water_bottle'
  const pass=useMemo(()=>makePass(bottle),[bottle])
  const layers=useMemo(()=>new Map<T.Object3D,number>(),[pose])
  const visual=useRef<T.Object3D|undefined>(undefined)
  const earbuds=useRef<ReturnType<typeof bindEarbudExplode>>(null)
  useLayoutEffect(()=>{
    if(id!=='earbuds')return
    const detach=onEarbudMotion(invalidate)
    return ()=>{detach();earbuds.current?.reset();earbuds.current=null;setEarbudExpanded(false);setEarbudRigLoaded(false)}
  },[id,invalidate])
  const keyboard=useRef<ReturnType<typeof bindKeyboardCaps>|null>(null)
  useLayoutEffect(()=>{
    if(id!=='keyboard')return
    const detach=onKeyMotion(invalidate)
    return ()=>{detach();keyboard.current?.reset();keyboard.current=null}
  },[id,invalidate])
  useLayoutEffect(()=>{
    if(id!=='mouse')return
    return onMouseMotion(invalidate)
  },[id,invalidate])
  const travel=useRef({t:0,last:0,done:false,yaw:0,pitch:0,refit:true})
  useLayoutEffect(()=>{
    pose.node.traverse(o=>{layers.set(o,o.layers.mask);o.layers.set(1)})
    invalidateTurn.current=invalidate
    return ()=>{
      pose.reset()
      layers.forEach((mask,o)=>{o.layers.mask=mask})
      layers.clear()
      invalidateTurn.current=null
      pass.quad.geometry.dispose()
      pass.quad.material.dispose()
      invalidate()
    }
  },[pose,pass,layers,invalidate,invalidateTurn])
  // The parent measures the whole desk in its layout effect. Restore the
  // anchor before it refits on resize, then sample the same flight in useFrame.
  useLayoutEffect(()=>{
    pose.reset()
    travel.current.refit=true
  },[pose,size.width,size.height])
  useLayoutEffect(()=>{
    travel.current.last=performance.now()
    travel.current.done=false
    invalidate()
  },[mode,invalidate,reduced])

  useFrame(({scene,gl})=>{
    if(!(camera instanceof T.PerspectiveCamera))return
    const s=travel.current,now=performance.now(),ms=Math.max(0,now-s.last)
    s.last=now
    const going=mode!=='exiting'
    const goal=going?1:0
    s.t=reduced?goal:T.MathUtils.clamp(s.t+Math.min(ms,64)/(going?1030:-780),0,1)
    const k=reduced?1:1-Math.exp(-Math.min(ms,40)/58)
    const turn=rotation.current
    if(mode==='focused'){
      s.yaw+=k*(turn.yaw-s.yaw)
      s.pitch+=k*(turn.pitch-s.pitch)
    }
    const loaded=pose.node.getObjectByName('glb_visual_'+id)
    if(loaded!==visual.current){
      visual.current=loaded
      if(id==='keyboard'&&loaded)keyboard.current=bindKeyboardCaps(loaded)
      if(id==='earbuds'){
        earbuds.current?.reset()
        earbuds.current=loaded?bindEarbudExplode(loaded):null
        setEarbudRigLoaded(!!earbuds.current)
      }
      pose.visibleBounds()
      s.refit=true
    }
    if(s.refit){
      const portrait=window.matchMedia('(max-aspect-ratio:1/1) and (min-height:541px)').matches
      pose.fit(camera,size.width,size.height,portrait)
      s.refit=false
    }
    pose.apply(camera,s.t,s)
    if(keyboard.current?.update(now,reduced))invalidate()
    if(earbuds.current?.update(now,mode==='focused'&&isEarbudExpanded(),reduced))invalidate()
    if(id==='mouse'&&mode==='focused'&&!reduced){
      const pulse=mousePulse(now)
      if(pulse){
        pose.node.rotateZ(pulse.roll);pose.node.rotateX(pulse.pitch)
        pose.node.updateMatrixWorld(true)
        invalidate()
      }
    }
    // Production GLBs can resolve after the lift starts.
    pose.node.traverse(o=>{if(!layers.has(o)){layers.set(o,o.layers.mask);o.layers.set(1)}})
    const amount=T.MathUtils.smoothstep(s.t,.44,.84)
    const original=scene.background,auto=gl.autoClear,mask=camera.layers.mask
    try{
      gl.autoClear=false
      gl.clear()
      if(amount<1){
        camera.layers.set(0)
        gl.render(scene,camera)
        if(amount>0){
          pass.quad.material.opacity=amount
          gl.render(pass.quad,pass.ortho)
        }
      }
      scene.background=null
      camera.layers.set(1)
      if(amount>0)gl.clearDepth()
      gl.render(scene,camera)
    }finally{
      camera.layers.mask=mask
      scene.background=original
      gl.autoClear=auto
    }
    if(s.t!==goal||mode==='focused'&&(Math.abs(turn.yaw-s.yaw)+Math.abs(turn.pitch-s.pitch)>.025))invalidate()
    if(s.t===goal&&!s.done&&mode!=='focused'){
      s.done=true
      arrive(null)
    }
  },1)
  return <primitive object={pass.lights}/>
}
