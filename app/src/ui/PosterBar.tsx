import {useEffect,useRef} from 'react'
import {posters} from '../apps/design/content'
import type {PosterId} from '../state/screen'
import {poster} from '../textures'
import './poster.css'

type Props={
  posterId:PosterId
  exit:()=>void
  fallback:boolean
}

export function PosterBar({posterId,exit,fallback}:Props){
  const print=useRef<HTMLCanvasElement>(null)
  const record=posters.find(p=>p.id===posterId)??posters[0]

  useEffect(()=>{
    if(!fallback||!print.current)return
    const texture=poster(Number(posterId.slice(-2)))
    const image=texture.image as HTMLCanvasElement
    print.current.width=image.width
    print.current.height=image.height
    print.current.getContext('2d')?.drawImage(image,0,0)
    texture.dispose()
  },[fallback,posterId])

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
    {fallback&&<canvas ref={print} className="poster-preview" aria-hidden="true"/>}
    <div className="poster-meta">
      <strong>{record.title}</strong>
      <span>{record.location}</span>
      <small>{record.status==='approved'&&record.media?record.caption:'ARTWORK TO BE ADDED — Placeholder until owner uploads final print'}</small>
    </div>
  </div>
}
