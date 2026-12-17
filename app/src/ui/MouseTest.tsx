import {useEffect,useRef,useState} from 'react'
import {mouseLabel,pointerMouseAction,sampleMouse,resetMouseMotion,type MouseAction} from '../scene/mouseInput'

const zones:MouseAction[]=['left','middle','right','back','forward']
export function MouseTest(){
  const [latest,show]=useState<MouseAction|null>(null)
  const [count,setCount]=useState(0)
  const flash=useRef<number>(0)
  const [flashing,light]=useState(false)
  const wheelTime=useRef(-Infinity)
  useEffect(()=>()=>{window.clearTimeout(flash.current);resetMouseMotion()},[])
  function fire(action:MouseAction){
    window.clearTimeout(flash.current)
    sampleMouse(action);show(action);setCount(n=>n+1);light(true)
    flash.current=window.setTimeout(()=>light(false),195)
  }
  return <section className="mouse-test" aria-label="Mouse input test" data-input={latest??''}>
    <div className="mouse-readout"><strong>INPUT TEST</strong><output aria-live="polite">{latest?mouseLabel(latest):'Click or scroll'}</output><small>{count} events</small></div>
    <div className="mouse-test-zones" role="group" aria-label="Mouse buttons"
      onPointerDown={e=>{
        if(e.button===0)return
        const action=pointerMouseAction(e.button)
        if(action){e.preventDefault();fire(action)}
      }}
      onAuxClick={e=>e.preventDefault()} onContextMenu={e=>e.preventDefault()}
      onWheel={e=>{const now=performance.now();if(e.deltaY&&now-wheelTime.current>68){wheelTime.current=now;fire(e.deltaY<0?'scrollUp':'scrollDown')}}}>
      {zones.map(id=><button key={id} type="button" className="mouse-zone" data-button={id}
        data-pressed={flashing&&(id===latest||id==='middle'&&(latest==='scrollUp'||latest==='scrollDown'))}
        aria-label={mouseLabel(id)} onClick={()=>fire(id)}>{id==='middle'?'Wheel':id==='forward'?'Fwd':id.charAt(0).toUpperCase()+id.slice(1)}</button>)}
    </div>
    <div className="mouse-wheel-controls">
      <button type="button" onClick={()=>fire('scrollUp')}>Scroll ↑</button>
      <button type="button" onClick={()=>fire('scrollDown')}>Scroll ↓</button>
    </div>
  </section>
}
