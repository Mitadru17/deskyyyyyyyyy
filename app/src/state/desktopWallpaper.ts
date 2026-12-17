const key='mury.wallpaper.v1'
const notifyListeners=new Set<()=>void>()
let src=''
let image:HTMLImageElement|null=null
let request=0
export const wallpaperSnapshot=()=>src
export const wallpaperImage=()=>image
export function watchWallpaper(listener:()=>void){
  notifyListeners.add(listener)
  return ()=>{notifyListeners.delete(listener)}
}
function notify(){for(const listener of notifyListeners)listener()}
function decode(url:string){
  const img=new Image()
  img.src=url
  return img.decode().then(()=>img)
}
async function restore(){
  try{
    const url=localStorage.getItem(key)
    if(!url?.startsWith('data:image/jpeg;base64,'))return
    const id=++request
    const next=await decode(url)
    if(id!==request)return
    src=url;image=next;notify()
  }catch{ /* Private browsing or a bad local file leaves the original wallpaper visible. */ }
}
if(typeof window!=='undefined')void restore()

export async function setWallpaperFromFile(file:File){
  if(!/^(image\/(png|jpeg|webp|avif|gif))$/.test(file.type)||file.size>12*1024*1024)throw new Error('Choose a JPG, PNG, WebP, AVIF or GIF under 12 MB.')
  const id=++request
  const url=URL.createObjectURL(file)
  try{
    const input=await decode(url)
    if(id!==request)return
    if(input.naturalWidth<160||input.naturalHeight<120)throw new Error('Use an image at least 160 × 120 pixels.')
    const c=document.createElement('canvas')
    const ratio=Math.min(1,1440/Math.max(input.naturalWidth,input.naturalHeight))
    c.width=Math.round(input.naturalWidth*ratio);c.height=Math.round(input.naturalHeight*ratio)
    const ctx=c.getContext('2d')!
    ctx.fillStyle='#121b2a';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(input,0,0,c.width,c.height)
    const encoded=c.toDataURL('image/jpeg',.85)
    const next=await decode(encoded)
    if(id!==request)return
    try{localStorage.setItem(key,encoded)}catch{ /* Shown this session even without storage */ }
    src=encoded;image=next;notify()
  }finally{URL.revokeObjectURL(url)}
}

export function resetWallpaper(){
  ++request
  try{localStorage.removeItem(key)}catch{ /* Optional storage. */ }
  if(!src)return
  src='';image=null;notify()
}
