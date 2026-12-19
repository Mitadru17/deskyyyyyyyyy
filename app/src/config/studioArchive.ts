/**
 * Original spine treatments for a suggested shelf, not a reading history.
 * Neither external cover art nor publisher assets are shipped.
 */
export const studioBooks=[
  {title:'Thinking with Type',spine:'THINKING WITH TYPE',author:'Ellen Lupton',category:'Typography',color:'#8c3e35',letter:'#fff1ce'},
  {title:'Aesthetic Programming',spine:'AESTHETIC PROGRAMMING',author:'Winnie Soon & Geoff Cox',category:'Creative coding',color:'#313e44',letter:'#e1eeb7'},
  {title:'Game Feel',spine:'GAME FEEL',author:'Steve Swink',category:'Game design',color:'#d8b57d',letter:'#1f1d29'},
  {title:'Inverting the Pyramid',spine:'INVERTING THE PYRAMID',author:'Jonathan Wilson',category:'Football',color:'#466f5d',letter:'#edf4c8'},
  {title:'The Creative Act',spine:'THE CREATIVE ACT',author:'Rick Rubin',category:'Creative practice',color:'#cfbf9e',letter:'#302b24'},
  {title:'The Design of Everyday Things',spine:'EVERYDAY THINGS',author:'Don Norman',category:'Interaction design',color:'#505a88',letter:'#f2edda'},
  {title:'The Art of Game Design',spine:'THE ART OF GAME DESIGN',author:'Jesse Schell',category:'Game design',color:'#905b42',letter:'#f9e7c9'},
  {title:'Grid Systems in Graphic Design',spine:'GRID SYSTEMS',author:'Josef Müller-Brockmann',category:'Graphic design',color:'#a3474a',letter:'#fff1d1'},
  {title:'Ways of Seeing',spine:'WAYS OF SEEING',author:'John Berger',category:'Visual culture',color:'#6e585f',letter:'#f9e9d8'},
] as const

export type KeepsakePhoto={src:string;alt:string;caption?:string}

/**
 * Public gallery, intentionally empty. Only add images the owner has
 * explicitly cleared for public viewing. Copy approved web-size images into
 * public/keepsakes/, strip metadata first, and add their /keepsakes/ URLs here.
 * No device file-picker, photo storage, remote embed, or private connector.
 */
export const keepsakePhotos:readonly KeepsakePhoto[]=[]
