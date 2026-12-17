import {useEffect} from 'react'
import {posters} from '../apps/design/content'
import type {PosterId} from '../state/screen'
import './poster.css'

type Props={
  posterId:PosterId
  exit:()=>void
}

export function PosterBar({posterId,exit}:Props){
  const record=posters.find(p=>p.id===posterId)??posters[0]

  useEffect(()=>{
    document.querySelector<HTMLElement>('.poster-back')?.focus({preventScroll:true})
    function onKey(e:KeyboardEvent){
      if(e.key==='Escape'){
        e.preventDefault()
        e.stopPropagation()
        if(!e.repeat)exit()
      }
    }
    window.addEventListener('keydown',onKey)
    return ()=>window.removeEventListener('keydown',onKey)
  },[exit])

  return <div className="poster-hud" role="dialog" aria-modal="true" aria-label={record.title} data-poster-view={posterId}>
    <div className="poster-top">
      <div className="poster-badge">WALL PRINT {record.id.slice(-2)} · DIRECT FOCUS</div>
      <button className="poster-back" onClick={exit}>← Back to room</button>
    </div>
    <div className="poster-meta">
      <strong>{record.title}</strong>
      <span>{record.location}</span>
      <small>{record.status==='approved'&&record.media?record.caption:'ARTWORK TO BE ADDED — Placeholder until owner uploads final print'}</small>
    </div>
  </div>
}
