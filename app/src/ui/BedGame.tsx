import {useEffect,useId,useRef,useState} from 'react'
import './bed-game.css'

const motifs=[
  {icon:'✦',name:'Star'},{icon:'☾',name:'Moon'},{icon:'◇',name:'Diamond'},
] as const
const layouts=[[0,1,2,1,0,2],[2,1,0,2,0,1],[1,0,2,0,1,2]] as const

/** Untimed two-at-a-time matching, with plain buttons for touch and keyboard. */
export function BedGame(){
  const title=useId()
  const [open,setOpen]=useState(false)
  const [round,setRound]=useState(0)
  const [flips,setFlips]=useState<number[]>([])
  const [matched,setMatched]=useState<number[]>([])
  const [moves,setMoves]=useState(0)
  const timer=useRef<number|undefined>(undefined)
  const trigger=useRef<HTMLButtonElement|null>(null)
  const first=useRef<HTMLButtonElement|null>(null)
  const focusOnOpen=useRef(false)
  const layout=layouts[round%layouts.length]
  useEffect(()=>()=>window.clearTimeout(timer.current),[])
  useEffect(()=>{if(open&&focusOnOpen.current){first.current?.focus();focusOnOpen.current=false}},[open,round])
  const won=matched.length===layout.length
  function reset(){
    window.clearTimeout(timer.current)
    setFlips([]);setMatched([]);setMoves(0)
  }
  function turn(index:number){
    if(won||flips.includes(index)||flips.length>=2||matched.includes(index))return
    if(flips.length===0){setFlips([index]);return}
    setMoves(moves+1)
    if(layout[flips[0]]===layout[index]){
      setMatched([...matched,flips[0],index])
      setFlips([])
    }else{
      setFlips([flips[0],index])
      timer.current=window.setTimeout(()=>setFlips([]),650)
    }
  }
  if(!open)return <button ref={trigger} type="button" onClick={()=>{focusOnOpen.current=true;setOpen(true)}}>Play Pillow Pairs</button>
  const feedback=won?`All 3 pairs in ${moves} ${moves===1?'turn':'turns'}. Good night.`:
    flips.length===2?'Not a pair. Try again.':
    `${matched.length/2} of 3 pairs · ${moves} ${moves===1?'turn':'turns'}`
  return <section className="bed-game" aria-labelledby={title}>
    <header><strong id={title}>Pillow Pairs</strong>
      <button type="button" onClick={()=>{reset();setOpen(false);requestAnimationFrame(()=>trigger.current?.focus())}}>Close game</button>
    </header>
    <p>Turn over pillows to match the three stitched pairs.</p>
    <div className="bed-game-pads" aria-label="Six pillows">
      {layout.map((motif,index)=>{
        const pair=matched.includes(index), face=pair||flips.includes(index), symbol=motifs[motif]
        return <button type="button" key={index} ref={index===0?first:undefined} data-face={face} data-matched={pair}
          aria-label={face?`Pillow ${index+1}: ${symbol.name}${pair?' (matched)':''}`:`Turn pillow ${index+1}`}
          aria-disabled={pair||flips.length===2||flips.includes(index)} onClick={()=>turn(index)}>{face?symbol.icon:'?'}</button>
      })}
    </div>
    <footer><span aria-live="polite">{feedback}</span>
      {won&&<button type="button" onClick={()=>{reset();focusOnOpen.current=true;setRound(round+1)}}>Play again</button>}
    </footer>
  </section>
}
