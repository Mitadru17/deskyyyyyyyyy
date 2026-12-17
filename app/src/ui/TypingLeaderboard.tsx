import {useEffect,useId,useLayoutEffect,useRef,useState,type FormEvent} from 'react'
import {
  COMMENT_LIMIT,LEADERBOARD_LIMIT,PSEUDONYM_LIMIT,loadLeaderboard,publishScore,publicText,rankLeaderboard,
  type LeaderboardEntry,type PublishedScore,
} from './leaderboardClient'
import './leaderboard.css'

const errorText=(error:unknown,fallback:string)=>error instanceof Error&&error.message?error.message:fallback
const date=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',year:'numeric'})
const number=new Intl.NumberFormat(undefined,{maximumFractionDigits:6})

type Props={wpm:number|null;alreadyPosted:boolean;onClose:()=>void;onPosted:()=>void}
export function TypingLeaderboard({wpm,alreadyPosted,onClose,onPosted}:Props){
  const titleId=useId(),publicId=useId()
  const heading=useRef<HTMLHeadingElement>(null)
  const mounted=useRef(false)
  const read=useRef<AbortController|null>(null)
  const pendingPost=useRef(false)
  const justPlaced=useRef<{entry:LeaderboardEntry,expires:number}|null>(null)
  const [entries,setEntries]=useState<LeaderboardEntry[]>([])
  const [loading,setLoading]=useState(true)
  const [readError,setReadError]=useState('')
  const [writeError,setWriteError]=useState('')
  const [posted,setPosted]=useState<PublishedScore|null>(null)
  const [name,setName]=useState('')
  const [comment,setComment]=useState('')
  const [publishing,setPublishing]=useState(false)
  const [showForm,setShowForm]=useState(false)
  const canPost=wpm!==null&&wpm>0&&!alreadyPosted&&!posted

  useLayoutEffect(()=>{heading.current?.focus()},[])
  useEffect(()=>{
    mounted.current=true
    refresh()
    return ()=>{mounted.current=false;read.current?.abort()}
  },[])

  async function refresh(){
    read.current?.abort()
    const controller=new AbortController()
    read.current=controller;setLoading(true);setReadError('')
    try{
      const rows=await loadLeaderboard(controller.signal)
      if(!controller.signal.aborted){
        const pending=justPlaced.current
        if(pending&&(pending.expires<=Date.now()||rows.some(row=>row.id===pending.entry.id)))justPlaced.current=null
        const recent=justPlaced.current
        setEntries(recent?rankLeaderboard([...rows,recent.entry]).slice(0,LEADERBOARD_LIMIT):rows)
      }
    }catch(error){
      if(!controller.signal.aborted)setReadError(errorText(error,'Could not load the leaderboard.'))
    }finally{
      if(!controller.signal.aborted)setLoading(false)
    }
  }

  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    if(!canPost||wpm===null||pendingPost.current||!name.trim())return
    pendingPost.current=true;setPublishing(true);setWriteError('')
    try{
      const result=await publishScore({name,comment,wpm})
      onPosted()
      if(!mounted.current)return
      if(result.placed){
        justPlaced.current={entry:result.entry,expires:Date.now()+45_000}
        setEntries(rows=>rankLeaderboard([...rows,result.entry]).slice(0,LEADERBOARD_LIMIT))
      }
      setPosted(result)
      void refresh()
    }catch(error){
      if(mounted.current)setWriteError(errorText(error,'Could not publish your score. Try again.'))
    }finally{
      pendingPost.current=false
      if(mounted.current)setPublishing(false)
    }
  }

  return <aside className="keyboard-leaderboard" aria-labelledby={titleId}
    onKeyDown={e=>{
      e.stopPropagation()
      if(e.key==='Escape'){e.preventDefault();onClose()}
    }}>
    <div className="keyboard-leaderboard-head">
      <div><small>KEYBOARD / 068</small><h3 id={titleId} ref={heading} tabIndex={-1}>WPM leaderboard</h3></div>
      <button type="button" onClick={onClose} aria-label="Close leaderboard">Close ×</button>
    </div>
    <div className="keyboard-leaderboard-scroll" aria-label="Leaderboard content" role="region" tabIndex={0}>
      <section className="leaderboard-publish" aria-label="Publish your score">
        <div className="leaderboard-your-score"><strong>Your result</strong><span>{wpm!==null?number.format(wpm):'0'} WPM</span></div>
        {posted?<p role="status">{posted.placed?<>Score published under <strong>{posted.entry.name}</strong>.</>:
          <>Score submitted. It did not make the top {LEADERBOARD_LIMIT}.</>} Reset Free Type to start a new run.</p>:
          alreadyPosted?<p>This run was already published. Reset Free Type to start a new run.</p>:
          !canPost?<p>Type for at least one second to record a score, then open the leaderboard again.</p>:
          !showForm?<button type="button" className="leaderboard-start-post" onClick={()=>setShowForm(true)}>Post my score</button>:
          <form onSubmit={e=>void submit(e)} aria-describedby={publicId}>
            <p id={publicId}>This is a casual public board, not a verified competition. Your pseudonym, comment, and WPM are public; the text you type for the test is never sent.</p>
            <label>Pseudonym <input value={name} maxLength={PSEUDONYM_LIMIT*2} required autoFocus
              onChange={e=>setName(publicText(e.target.value,PSEUDONYM_LIMIT))} autoComplete="off" placeholder="e.g. Night Shift"/></label>
            <label>Comment <small>(optional)</small><textarea value={comment} maxLength={COMMENT_LIMIT*2}
              onChange={e=>setComment(publicText(e.target.value,COMMENT_LIMIT))} rows={2} placeholder="Leave a note…"/></label>
            {writeError&&<p className="leaderboard-error" role="alert">{writeError}</p>}
            <button type="submit" disabled={publishing||!name.trim()}>{publishing?'Publishing…':`Publish ${number.format(wpm!)} WPM`}</button>
          </form>}
      </section>
      <div className="leaderboard-results-head"><strong>Ranked scores</strong>
        <button type="button" onClick={()=>void refresh()} disabled={loading}>Refresh</button>
      </div>
      {loading&&<p role="status">Loading scores…</p>}
      {readError&&<p className="leaderboard-error" role="alert">{readError}</p>}
      {!loading&&!readError&&!entries.length&&<p>No public scores yet. Be the first.</p>}
      {entries.length>0&&<ol className="leaderboard-entries">
        {entries.map((row,index)=><li key={row.id}>
          <span className="leaderboard-rank" aria-label={`Rank ${index+1}`}>{String(index+1).padStart(2,'0')}</span>
          <div className="leaderboard-entry-person"><strong>{row.name}</strong>
            {row.comment&&<p>{row.comment}</p>}
            <time dateTime={row.createdAt}>{date.format(new Date(row.createdAt))}</time>
          </div>
          <strong className="leaderboard-entry-score">{number.format(row.wpm)} <small>WPM</small></strong>
        </li>)}
      </ol>}
    </div>
  </aside>
}
