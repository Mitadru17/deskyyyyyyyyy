import {useEffect,useLayoutEffect,useRef,useState,type KeyboardEvent} from 'react'
import type {Frame,Mode} from '../../state/screen'
import {pending,posters,sections,type Section,type Poster} from './content'
import './design.css'

const key='mury.design.v1'
type Place={section:Section,index:number,detail:boolean,single:boolean}
const start:Place={section:'Poster Wall',index:0,detail:false,single:false}
const number=(n:number)=>String(n).padStart(2,'0')

function resume(poster:number|null):Place{
  let place=start
  try{
    const p=JSON.parse(sessionStorage.getItem(key)??'null')
    if(p&&sections.includes(p.section)&&Number.isInteger(p.index)&&posters[p.index]&&
        typeof p.detail==='boolean'&&typeof p.single==='boolean')
      place={section:p.section,index:p.index,detail:p.section==='Poster Wall'&&p.detail,single:p.single}
  }catch{/* Session storage is optional. */}
  return poster===null?place:{...place,section:'Poster Wall',index:poster,detail:true}
}

function Print({item}:{item:Poster}){
  const [missing,markMissing]=useState(false)
  const available=item.status==='approved'&&item.media&&!missing
  return <span className="print" data-id={item.id}>
    {available?<img alt={item.alt??item.title} src={item.media!} onError={()=>markMissing(true)}/>:
      <span className="paper-label">Artwork to be added</span>}
    <span className="tape" aria-hidden="true"/>
    <span className="folio">{item.id.slice(-2)}</span>
  </span>
}

function Tabs({section,change}:{section:Section,change:(section:Section)=>void}){
  function keys(e:KeyboardEvent<HTMLButtonElement>,index:number){
    const count=sections.length
    const pos=({ArrowLeft:(index+count-1)%count,ArrowRight:(index+1)%count,Home:0,End:count-1} as Record<string,number>)[e.key]
    if(pos===undefined)return
    e.preventDefault()
    change(sections[pos])
    document.getElementById('section-'+pos)?.focus({preventScroll:true})
  }
  return <div role="tablist" aria-label="Design collections" className="collections">
    {sections.map((title,i)=><button key={title} id={'section-'+i} role="tab"
      aria-controls="collection" aria-selected={section===title} tabIndex={title===section?0:-1}
      onClick={()=>change(title)} onKeyDown={e=>keys(e,i)}>{title}</button>)}
  </div>
}

function Archive({place,update,back}:{place:Place,update:(p:Place)=>void,back:()=>void}){
  const {index,section,detail,single}=place
  const item=posters[index]
  const wall=section==='Poster Wall'
  const root=useRef<HTMLDivElement>(null)
  const wasDetail=useRef(false)
  useLayoutEffect(()=>{
    if(detail&&!wasDetail.current)root.current?.querySelector<HTMLElement>('.record-back')?.focus({preventScroll:true})
    else if(!detail&&wasDetail.current){
      const cards=root.current?.querySelectorAll<HTMLElement>('[data-record="'+index+'"]')
      Array.from(cards??[]).find(c=>c.offsetWidth)?.focus({preventScroll:true})
    }
    wasDetail.current=detail
  },[detail,index])
  function move(to:number){
    if(!posters[to])return
    update({...place,index:to})
  }
  const open=(n:number)=>update({...place,index:n,detail:true})
  const card=(p:Poster,n:number)=><button key={p.id} data-record={n} className="print-button"
    aria-label={'Open '+p.title} onClick={()=>open(n)}><Print item={p}/></button>
  return <div className="archive" ref={root} data-single={single} data-detail={detail}>
    {detail?<>
      <div className="record" data-current={item.id}>
        <Print item={item} key={item.id}/>
        <div className="record-copy">
          <button className="record-back" onClick={back}>← Poster Wall</button>
          <h2>{item.title}</h2>
          <p>{item.location}</p>
          <span className="status-tag">{item.status==='approved'?'Print archive':'Archive in progress'}</span>
          {item.caption&&item.status==='approved'&&<p>{item.caption}</p>}
        </div>
      </div>
    </>:<>
      <div className="archive-title">
        <h2><span className="wide-title">{section}</span><span className="phone-title">Design<br/>Archive</span>
          <svg aria-hidden="true" viewBox="0 0 62 92"><path fill="currentColor" d="M30 0Q32 42 62 46Q33 48 31 92Q28 51 0 46Q28 39 30 0"/></svg>
        </h2>
        <Tabs section={section} change={next=>update({...place,section:next})}/>
      </div>
      <div id="collection" role="tabpanel" aria-labelledby={'section-'+sections.indexOf(section)}>
        {wall?<><div className="contact-sheet">{posters.map(card)}</div>
          <div className="one-print">{card(item,index)}</div></>:
          <div className="pending">
            <span className="status-tag">Archive in progress</span>
            <h3>{pending[section]}</h3>
            <p>Work to be added</p>
          </div>}
      </div>
    </>}
    <div className="archive-tools">
      {wall?<>
        {!detail&&<button className="view-switch" onClick={()=>update({...place,single:!single})}>
          {single?'▦  Contact sheet':'▣  Single print'}</button>}
        <div className="pager">
          <button aria-label="Previous poster" aria-disabled={index===0} onClick={()=>move(index-1)}>← Prev</button>
          <span role="status">{number(index+1)} / {number(posters.length)}</span>
          <button aria-label="Next poster" aria-disabled={index===posters.length-1} onClick={()=>move(index+1)}>Next →</button>
        </div>
        <span className="range">01 — {number(posters.length)} / {number(posters.length)}</span>
      </>:<button onClick={()=>{
        update({...place,section:'Poster Wall'})
        document.getElementById('section-0')?.focus()
      }}>← Poster Wall</button>}
    </div>
  </div>
}

type Props={mode:Mode,rect:Frame|null,poster:number|null,exit:()=>void,reduced:boolean}
export function DesignScreen({mode,rect,poster,exit,reduced}:Props){
  const dialog=useRef<HTMLDialogElement>(null)
  const [place,update]=useState(()=>resume(poster))
  const focused=mode==='focused'
  const back=()=>update({...place,detail:false})
  useLayoutEffect(()=>{
    const el=dialog.current!
    el.showModal()
    return ()=>el.close()
  },[])
  useLayoutEffect(()=>{
    if(focused)dialog.current?.querySelector<HTMLElement>('.record-back,[role=tab][aria-selected=true]')?.focus({preventScroll:true})
  },[focused])
  useEffect(()=>{
    if(!focused)return
    try{sessionStorage.setItem(key,JSON.stringify(place))}catch{/* Browsing can continue without storage. */}
  },[place,focused])
  function dismiss(){
    if(focused&&place.detail)back()
    else exit()
  }
  return <dialog ref={dialog} className="design-screen" aria-label="Design archive"
    data-mode={mode} data-reduced={reduced} data-projected={!!rect}
    onKeyDown={e=>{
      if(e.key!=='Escape')return
      e.preventDefault()
      e.stopPropagation()
      if(!e.repeat)dismiss()
    }}
    onCancel={e=>{e.preventDefault();dismiss()}}>
    {!focused?<button className="cancel-push" onClick={exit}>{mode==='exiting'?'Returning…':'← Back to desk'}</button>:
      <div className="design-glass" style={rect??undefined}>
        <div className="design-bar">
          <strong><span>MURY / </span>02 / DESIGN<span> ARCHIVE</span></strong>
          <button onClick={exit}>← <span>Back to </span>desk</button>
        </div>
        <Archive place={place} update={update} back={back}/>
      </div>}
  </dialog>
}
