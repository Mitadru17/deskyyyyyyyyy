import {useEffect,useRef,useState} from 'react'
import {grossWpm,releaseKeys,tapKey} from '../scene/keyboardCaps'

export function TypingTest(){
  const [value,setValue]=useState('')
  const [wpm,setWpm]=useState(0)
  const count=useRef({start:0,last:0,characters:0,text:''})
  const input=useRef<HTMLInputElement>(null)
  const physical=useRef(false)
  function update(){
    const {start,last,characters}=count.current
    setWpm(start?grossWpm(characters,Math.min(performance.now(),last+1250)-start):0)
  }
  useEffect(()=>{
    const timer=setInterval(update,250)
    return ()=>{clearInterval(timer);releaseKeys()}
  },[])
  const reset=()=>{
    count.current={start:0,last:0,characters:0,text:''}
    setValue('');setWpm(0);releaseKeys();input.current?.focus()
  }
  return <section className="typing-test" aria-label="Keyboard speed test">
    <div className="typing-title"><strong>FREE TYPE</strong><output aria-label="Words per minute">{wpm} <small>WPM</small></output></div>
    <div className="typing-controls"><input ref={input} aria-label="Type anything to measure WPM" value={value}
      maxLength={360} placeholder="Type anything…" autoComplete="off" autoCapitalize="none" spellCheck={false}
      onKeyDown={e=>{
        if(e.key==='Escape')return
        e.stopPropagation()
        if(e.ctrlKey||e.metaKey||e.altKey)return
        physical.current=e.key.length===1
        tapKey(e.code)
      }}
      onKeyUp={()=>{physical.current=false}}
      onPaste={e=>e.preventDefault()}
      onChange={e=>{
        const next=e.currentTarget.value,prev=count.current.text
        const now=performance.now(),inputType=(e.nativeEvent as InputEvent).inputType
        if(next.length>prev.length&&inputType!=='insertFromPaste'){
          if(!count.current.start)count.current.start=now
          count.current.last=now
          count.current.characters+=Array.from((e.nativeEvent as InputEvent).data??next.slice(prev.length)).length
          if(!physical.current){
            const ch=((e.nativeEvent as InputEvent).data??next.at(-1)??'').toUpperCase()
            tapKey(/[A-Z]/.test(ch)&&ch.length===1?'Key'+ch:/^[0-9]$/.test(ch)?'Digit'+ch:ch===' '?'Space':({
              '.':'Period',',':'Comma','/':'Slash',';':'Semicolon','-':'Minus','=':'Equal',"'":'Quote','[':'BracketLeft',']':'BracketRight'
            } as Record<string,string>)[ch]??'')
          }
        }
        count.current.text=next;setValue(next);update()
      }}/>
      <button onClick={reset}>Reset</button>
    </div>
    <small>Any text counts. Five typed characters = one word.</small>
  </section>
}
