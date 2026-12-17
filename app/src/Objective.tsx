import type {CSSProperties} from 'react'
import {lookup,type Id} from './catalog'
import {objective,remaining,masks,papers,threshold,type Boot} from './state/boot'

export const wipeNames=['Laptop','Main','Upper']
export function Ticket({state,hint,live}:{state:Boot,hint:string,live:boolean}){
  const job=objective(state)
  const count=remaining(state)
  const instruction=state.phase==='seat_ready'&&!live?'Use Sit down to continue.':job?.hint
  return <>
    <div className="sr" role="status" aria-live="polite" aria-atomic="true">
      {job&&<>{job.step>0&&<>Boot {job.step} of 4. </>}{job.title}. {instruction} {state.phase==='cleaning'&&
        <>{count.trash} papers and {count.dust} screens left.</>}</>}
      {state.phase==='seating'&&'Taking a seat.'}
      {hint}
      {state.phase==='explore'&&(state.stamp?'Setup complete. Explore the desk.':'Explore the desk.')}
    </div>
    {job&&<aside className="ticket" aria-label="Current objective">
      <div className="step">{job.step===0?'ARRIVAL':<>BOOT 0{job.step} / 04 <span>{[1,2,3,4].map(n=><i key={n} className={job.step>=n?'filled':''}/>)}</span></>}</div>
      <h2>{job.title}</h2>
      {state.phase==='cleaning'?<div className="counts">
        <span id="bin"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1 4H15 M5 3V1H11V3 M3 6L4 15H12L13 6 M7 7V13 M9 7V13"/></svg>
          {count.trash} paper{count.trash===1?'':'s'}</span>
        <span>{count.dust} screen{count.dust===1?'':'s'}</span>
      </div>:<div className="instruction">{instruction}</div>}
    </aside>}
    {hint&&<div className="hint" aria-hidden="true">{hint}</div>}
  </>
}

export function Markers({state,locate,position,live}:{state:Boot,locate:(id:Id)=>void,position:(id:Id)=>CSSProperties,live:boolean}){
  const job=objective(state)
  if(!job||state.phase==='seat_ready')return null
  return <>
    {(['switch_room','switch_laptop','switch_monitors'] as const).map(id=>{
      const active=id===job.id
      return <button key={id} data-switch={id} data-next={active} aria-label={lookup(id).label}
        tabIndex={active?0:-1} aria-disabled={!active} style={position(id)}
        className={'power '+(active?'on':'blocked')} onClick={()=>locate(id)}>
        {active&&<><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 6V19 M12 11A12 12 0 1 0 28 11"/></svg>
          <span>{job.action}</span></>}
      </button>
    })}
    {state.phase==='cleaning'&&<>
      {papers.map((id,n)=>!state.removed.has(id)&&
        <button data-next="true" data-paper={id} key={id} style={position(id)}
          className={'pickup'+(live?' pickup-live':'')} aria-label={'Remove '+lookup(id).label.toLowerCase()}
          onPointerUp={e=>{
            // A swipe may suppress the next compatibility click on touch devices.
            if(e.pointerType!=='touch'||!e.isPrimary)return
            if(e.currentTarget.contains(document.elementFromPoint(e.clientX,e.clientY)))locate(id)
          }} onClick={()=>locate(id)}>
          <span>×</span><em>{n+1}</em>
        </button>)}
      {masks.map((id,n)=>{
        const count=state.tiles[id].size
        if(count>=threshold)return null
        return <div key={id} className="wipe-cue" data-dust={id} data-count={count} aria-hidden="true"
          style={position((['laptop','monitor','upper_monitor'] as const)[n])}>
          {live?'↔ ':''}{count?Math.floor(100*count/threshold)+'%':wipeNames[n]}
        </div>
      })}
    </>}
  </>
}
