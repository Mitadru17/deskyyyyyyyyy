import * as T from 'three'
import type {Desk} from '../scene'
import {formatBengaluru} from './clockFace'

export function watchDialAngles(time:string,second=0){
  const [hour,minute]=time.split(':').map(Number)
  // The dial's UV 12 lies on local -Z. Negative Y rotation points clockwise to +X.
  return [-Math.PI*((hour%12)+minute/60+second/3600)/6,
    -Math.PI*(minute+second/60)/30,-Math.PI*second/30]
}

export function mountWristwatch(desk:Desk,redraw:()=>void){
  const watch=desk.objects.get('watch')
  if(!watch)return {sync:()=>{},setInspect:()=>{},dispose:()=>{}}
  const second=new T.Group()
  second.name='watch_second_pivot'
  second.visible=false
  const hand=new T.Mesh(new T.BoxGeometry(.00055,.000050,.022),new T.MeshStandardMaterial({
    color:'#a73b3c',roughness:.47,emissive:'#5c2022',emissiveIntensity:.22,
  }))
  hand.position.z=-.008
  second.add(hand)
  watch.add(second)
  let inspecting=false,timer=0
  function sync(now=new Date()){
    const production=watch!.getObjectByName('glb_visual_watch')
    const host=production??watch!
    const hour=host.getObjectByName(production?'watch_hour_pivot':'proxy_watch_hour')
    const minute=host.getObjectByName(production?'watch_minute_pivot':'proxy_watch_minute')
    if(!hour||!minute)return
    const [h,m,s]=watchDialAngles(formatBengaluru(now).time,inspecting?now.getUTCSeconds():0)
    const y=production?.015665:.02170
    const dirty=h!==hour.rotation.y||m!==minute.rotation.y||s!==second.rotation.y||
      y!==second.position.y||second.visible!==inspecting
    hour.rotation.y=h;minute.rotation.y=m;second.rotation.y=s
    second.position.y=y;second.visible=inspecting
    if(dirty)redraw()
  }
  function tick(){
    window.clearTimeout(timer)
    sync()
    if(document.hidden)return
    const period=inspecting?1000:60000
    timer=window.setTimeout(tick,period-Date.now()%period+20)
  }
  tick()
  document.addEventListener('visibilitychange',tick)
  return {sync,setInspect(active:boolean){
    if(inspecting!==active){inspecting=active;tick()}
  },dispose(){
    window.clearTimeout(timer)
    document.removeEventListener('visibilitychange',tick)
    second.removeFromParent()
    hand.geometry.dispose();hand.material.dispose()
  }}
}
