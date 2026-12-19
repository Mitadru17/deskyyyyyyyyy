import {useEffect,useRef,type MutableRefObject} from 'react'
import {useThree} from '@react-three/fiber'
import type {Object3D} from 'three'
import {createRoomCat,type CatAction,type CatStatus} from './roomCat'
import {playCatPurr} from './CatPurr'
export type {CatAction,CatStatus} from './roomCat'

type Props={root:Object3D,active:boolean,ready:boolean,reduced:boolean,
  control:MutableRefObject<((action:CatAction)=>void)|null>,report:(status:CatStatus)=>void}

export function RoomCatLayer({root,active,ready,reduced,control,report}:Props){
  const cat=useRef<ReturnType<typeof createRoomCat>|null>(null)
  const {gl,camera,invalidate}=useThree()
  useEffect(()=>{
    if(!ready||!active||cat.current)return
    cat.current=createRoomCat(root,report)
    invalidate()
  },[active,invalidate,ready,report,root])
  useEffect(()=>()=>{cat.current?.dispose();cat.current=null},[root])
  useEffect(()=>{
    const c=cat.current
    if(!c||!active)return
    let response:number|undefined
    const invoke=(id:CatAction)=>{
      const acted=c.action(id,performance.now(),reduced);invalidate()
      if(acted&&id==='pet')playCatPurr()
      // Reduced motion has no loop. Resume semantic status without enabling locomotion.
      if(reduced){
        window.clearTimeout(response)
        response=window.setTimeout(()=>{
          c.update(performance.now(),true,false,camera);invalidate()
        },2800)
      }
    }
    control.current=invoke
    c.update(performance.now(),reduced,!reduced,camera)
    const unbind=c.bind(gl.domElement,camera,invoke)
    const timer=reduced?undefined:window.setInterval(()=>{
      if(document.hidden)return
      if(c.update(performance.now(),false,true,camera))invalidate()
    },35)
    return ()=>{control.current=null;unbind();window.clearTimeout(response);window.clearInterval(timer)}
  },[active,camera,control,gl,invalidate,reduced])
  return null
}
