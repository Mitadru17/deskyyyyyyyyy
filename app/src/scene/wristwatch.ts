import type {Desk} from '../scene'
import {formatBengaluru} from './clockFace'

export function watchDialAngles(time:string){
  const [hour,minute]=time.split(':').map(Number)
  // The dial's UV 12 lies on local -Z. Negative Y rotation then points clockwise to +X.
  return [-Math.PI*((hour%12)+minute/60)/6,-Math.PI*minute/30]
}

export function mountWristwatch(desk:Desk,redraw:()=>void){
  const watch=desk.objects.get('watch')
  if(!watch)return {sync:()=>{},dispose:()=>{}}
  function sync(now=new Date()){
    const production=watch!.getObjectByName('glb_visual_watch')
    const host=production??watch!
    const hour=host.getObjectByName(production?'watch_hour_pivot':'proxy_watch_hour')
    const minute=host.getObjectByName(production?'watch_minute_pivot':'proxy_watch_minute')
    if(!hour||!minute)return
    const [h,m]=watchDialAngles(formatBengaluru(now).time)
    if(h===hour.rotation.y&&m===minute.rotation.y)return
    hour.rotation.y=h;minute.rotation.y=m
    redraw()
  }
  let timer=0
  function tick(){
    window.clearTimeout(timer)
    sync()
    timer=window.setTimeout(tick,60000-Date.now()%60000+20)
  }
  tick()
  document.addEventListener('visibilitychange',tick)
  return {sync,dispose(){
    window.clearTimeout(timer)
    document.removeEventListener('visibilitychange',tick)
  }}
}
