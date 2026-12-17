// Input sampling is local to the mouse study, never a global listener.
export type MouseAction='left'|'middle'|'right'|'back'|'forward'|'scrollUp'|'scrollDown'
const labels:Record<MouseAction,string>={left:'Left click',middle:'Wheel click',right:'Right click',back:'Back button',forward:'Forward button',scrollUp:'Wheel up',scrollDown:'Wheel down'}
let sample:{id:MouseAction,at:number}|null=null
const listeners=new Set<()=>void>()
export function mouseLabel(id:MouseAction){return labels[id]}
export function pointerMouseAction(button:number):MouseAction|null{
  return (['left','middle','right','back','forward'] as const)[button]??null
}
export function sampleMouse(id:MouseAction){
  sample={id,at:performance.now()}
  for(const fn of listeners)fn()
}
export function onMouseMotion(fn:()=>void){listeners.add(fn);return ()=>{listeners.delete(fn)}}
export function resetMouseMotion(){sample=null}
export function mousePulse(now:number){
  if(!sample)return null
  const u=(now-sample.at)/175
  if(u<0||u>=1)return null
  const v=Math.sin(Math.PI*u)*(1-u*.26)
  return {id:sample.id,roll:sample.id==='left'||sample.id==='back'?-.026*v:sample.id==='right'||sample.id==='forward'?.026*v:0,pitch:sample.id==='scrollUp'?.023*v:-.021*v}
}
