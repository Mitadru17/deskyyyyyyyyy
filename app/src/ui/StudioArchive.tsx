import {useState} from 'react'
import {keepsakePhotos,studioBooks} from '../config/studioArchive'
import './studio-archive.css'

const photoPath=/^\/keepsakes\/[\w-]+\.(?:webp|avif|jpg|jpeg|png)$/i

export function StudioReadList(){
  return <section className="studio-archive studio-books" aria-label="Selected reading">
    <div className="studio-archive-heading"><span>01–09 / SHELF INDEX</span><strong>Selected reading</strong></div>
    <ul tabIndex={0} aria-label="Nine suggested books">{studioBooks.map(book=><li key={book.title}>
      <span className="studio-spine-chip" style={{backgroundColor:book.color}} aria-hidden="true"/>
      <div><strong>{book.title}</strong><small>{book.author} <span aria-hidden="true">·</span> {book.category}</small></div>
    </li>)}</ul>
  </section>
}

export function KeepsakeGallery(){
  const photos=keepsakePhotos.filter(({src,alt})=>photoPath.test(src)&&alt.trim()).slice(0,8)
  const [index,setIndex]=useState(0)
  const active=photos.length?index%photos.length:0
  const selected=photos[active]
  return <section className="studio-archive studio-keepsake" aria-label="Keepsake photographs">
    <div className="studio-archive-heading"><span>ANALOG ARCHIVE / {photos.length?'PHOTO '+String(index+1).padStart(2,'0'):'PHOTO SLOTS'}</span><strong>Keepsakes</strong></div>
    {selected?<figure>
      <img src={selected.src} alt={selected.alt} decoding="async"/>
      {selected.caption&&<figcaption>{selected.caption}</figcaption>}
    </figure>:<><div className="studio-photo-empty" aria-hidden="true">
      <span>01</span><span>02</span><span>03</span>
    </div><p>No photos in the box yet.</p></>}
    {photos.length>1&&<div className="studio-photo-nav">
      <button type="button" onClick={()=>setIndex((index+photos.length-1)%photos.length)} aria-label="Previous photo">←</button>
      <small aria-live="polite">{index+1} / {photos.length}</small>
      <button type="button" onClick={()=>setIndex((index+1)%photos.length)} aria-label="Next photo">→</button>
    </div>}
  </section>
}
