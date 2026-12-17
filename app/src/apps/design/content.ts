export const sections=['Poster Wall','Identity','UI / UX','Process'] as const
export type Section=typeof sections[number]
export const pending={
  Identity:'Xhanium & ARTHOUSE identity studies',
  'UI / UX':'Interface screens and case studies',
  Process:'Contact prints, sketches and working drafts',
}
export type Poster={
  id:'poster_01'|'poster_02'|'poster_03'
  title:string
  type:'Poster'
  status:'draft'|'approved'|'missing'
  date:string|null
  media:string|null
  approvedURL:string|null
  caption:string|null
  alt:string|null
  credit:string|null
  license:string|null
  location:string
}
function slot(id:Poster['id'],location:string):Poster{
  return {id,title:'Poster '+id.slice(-2),type:'Poster',location,status:'missing',
    date:null,media:null,approvedURL:null,caption:null,alt:null,credit:null,license:null}
}
export const posters=[
  slot('poster_01','Left wall · outer frame'),
  slot('poster_02','Left wall · inner frame'),
  slot('poster_03','Right wall · single frame')
]
