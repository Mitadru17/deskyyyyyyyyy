import {audioEngine} from '../audio/audioEngine'

let ctx:AudioContext|undefined
let buffer:AudioBuffer|undefined
let last=-Infinity

// Only a direct pet gesture starts this. It obeys the room's existing
// sound-effects setting and never keeps an audio source running in idle.
export function playCatPurr(){
  const state=audioEngine.getSnapshot(),now=performance.now()
  if(state.sfxMuted||state.volume<=0||now-last<1050||typeof window==='undefined')return
  try {
    const AC=window.AudioContext||(window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext
    if(!AC)return
    ctx??=new AC()
    if(ctx.state==='suspended')void ctx.resume().catch(()=>{})
    if(!buffer){
      buffer=ctx.createBuffer(1,Math.floor(ctx.sampleRate*1.08),ctx.sampleRate)
      const data=buffer.getChannelData(0)
      let r=17,lp=0
      for(let i=0;i<data.length;i++){
        r=(r*16807)%2147483647
        lp=.975*lp+.025*(r/1073741824-1)
        const t=i/ctx.sampleRate,amp=Math.min(1,t/.15,(1.08-t)/.26)
        const pulse=.43+.57*Math.pow(.5+.5*Math.sin(2*Math.PI*(27*t+1.3*t*t)),1.7)
        data[i]=amp*pulse*(.60*lp+.17*Math.sin(2*Math.PI*86*t))
      }
    }
    const node=ctx.createBufferSource(),gain=ctx.createGain()
    node.buffer=buffer;gain.gain.value=.28*state.volume*(state.ducked?.25:1)
    node.connect(gain).connect(ctx.destination)
    node.onended=()=>{node.disconnect();gain.disconnect()}
    node.start();last=now
  }catch{/* No purr on browsers without user-gesture audio. */}
}
