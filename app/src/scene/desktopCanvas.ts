import * as T from 'three'
import type { Desk } from '../scene'
import type { DisplayId } from '../state/screen'
import { DESKTOPS, desktopStore, type DesktopConfig, type DesktopIcon } from '../state/desktops'
import { drawLaptopIcon,laptopIconPaths } from '../apps/laptopIcons'
import { wallpaperImage,wallpaperSnapshot,watchWallpaper } from '../state/desktopWallpaper'

const RESOLUTION: Record<DisplayId, [number, number]> = {
  laptop: [1024, 640],
  monitor: [1024, 576],
  upper_monitor: [1280, 548],
  tablet: [960, 588],
}

const wallpaperUrls = new Map<DisplayId, string>()

function drawWallpaper(ctx: CanvasRenderingContext2D, cfg: DesktopConfig, w: number, h: number) {
  // Original layered satin-fold artwork. No OS product art is copied.
  const palette=({
    laptop:['#071c1a','#167765','#74ddaf','#071713'],
    monitor:['#090e30','#265cce','#9f8cfb','#16112e'],
    upper_monitor:['#1e1632','#7a4b92','#fcc3aa','#241733'],
    tablet:['#10182b','#385dbd','#79cdda','#10172a'],
  } as const)[cfg.id]
  if(cfg.id==='laptop'||cfg.id==='monitor'){
    // Ref: the owner's photographed Legion setup. Original rendered image,
    // not a copy of Lenovo artwork; the owner can load the exact file locally.
    ctx.save();ctx.scale(w/1200,h/700)
    const sky=ctx.createLinearGradient(0,0,0,700)
    sky.addColorStop(0,'#08122e');sky.addColorStop(.57,'#314a86');sky.addColorStop(1,'#0b1338')
    ctx.fillStyle=sky;ctx.fillRect(0,0,1200,700)
    for(let i=0;i<26;i++){
      const x=40+(i*239)%1170,y=78+(i*83)%396,r=88+(i*71)%193
      const fog=ctx.createRadialGradient(x,y,3,x,y,r)
      fog.addColorStop(0,i%3===0?'#a0b7d544':'#637ba34d');fog.addColorStop(1,'#abbcdf00')
      ctx.fillStyle=fog;ctx.fillRect(x-r,y-r,r*2,r*2)
    }
    const ridges=[
      {y:460,p:'#4a628c',amp:70},{y:501,p:'#2d4779',amp:85},
      {y:566,p:'#182952',amp:90},{y:640,p:'#0c1b37',amp:100}]
    ridges.forEach(({y,p,amp},j)=>{
      ctx.beginPath();ctx.moveTo(0,700)
      for(let x=0;x<=1200;x+=12){
        const h=y+amp*(.49*Math.sin(x*.010+1.8*j)+.28*Math.sin(x*.017+.43*j)+.10*Math.cos(x*.095+j))
        ctx.lineTo(x,h)
      }
      ctx.lineTo(1200,700);ctx.closePath();ctx.fillStyle=p;ctx.fill()
    })
    for(let i=0;i<6;i++){
      const pad=18*i, x=385+pad, y=141+pad, rw=435-2*pad, rh=352-2*pad
      const border=ctx.createLinearGradient(x,y,x+rw,y+rh)
      border.addColorStop(0,'#f589dacc');border.addColorStop(.51,'#a874f7a0');border.addColorStop(1,'#83c8ffbf')
      ctx.strokeStyle=border;ctx.lineWidth=i===0?3:1.7;ctx.shadowColor='#d14cff88';ctx.shadowBlur=10
      ctx.strokeRect(x,y,rw,rh)
    }
    ctx.shadowBlur=0;ctx.fillStyle='#ecf2ff';ctx.font='650 15px system-ui,sans-serif';ctx.textAlign='center'
    if('letterSpacing'in ctx)ctx.letterSpacing='3px'
    ctx.fillText('MURY  /  ROOM ARCHIVE',602,326)
    ctx.restore()
    return
  }
  const base=ctx.createLinearGradient(0,0,w,h)
  base.addColorStop(0,palette[0]);base.addColorStop(.55,palette[3]);base.addColorStop(1,palette[0])
  ctx.fillStyle=base;ctx.fillRect(0,0,w,h)
  ctx.save();ctx.scale(w/1000,h/600)
  for(let i=0;i<6;i++){
    const dy=i*29
    const fold=ctx.createLinearGradient(390,260+dy,650,520+dy)
    fold.addColorStop(0,palette[3]);fold.addColorStop(.38,palette[1]);fold.addColorStop(.49,palette[2]);fold.addColorStop(.56,palette[1]);fold.addColorStop(1,palette[0])
    ctx.globalAlpha=.86-i*.063
    ctx.fillStyle=fold
    ctx.beginPath()
    ctx.moveTo(230,650+dy)
    ctx.bezierCurveTo(460,594+dy,205,320+dy,572,267+dy)
    ctx.bezierCurveTo(814,236+dy,746,39+dy,1020,18+dy)
    ctx.lineTo(1040,106+dy)
    ctx.bezierCurveTo(790,105+dy,902,302+dy,574,358+dy)
    ctx.bezierCurveTo(308,415+dy,571,623+dy,362,688+dy)
    ctx.closePath();ctx.fill()
  }
  ctx.restore()
  const vignette=ctx.createRadialGradient(w*.67,h*.47,h*.17,w*.48,h*.49,w*.65)
  vignette.addColorStop(0,'#08102200');vignette.addColorStop(1,'#0b102c95')
  ctx.fillStyle=vignette;ctx.fillRect(0,0,w,h)

}

export function getWallpaperDataUrl(display: DisplayId): string {
  const custom=wallpaperSnapshot()
  if(custom)return custom
  const cached = wallpaperUrls.get(display)
  if (cached) return cached
  const [w, h] = RESOLUTION[display]
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  drawWallpaper(c.getContext('2d')!, DESKTOPS[display], w, h)
  const url = c.toDataURL('image/png')
  wallpaperUrls.set(display, url)
  return url
}

export function renderDesktopToCanvas(canvas: HTMLCanvasElement, display: DisplayId, openAppId: string | null) {
  const ctx = canvas.getContext('2d')!
  const w = canvas.width, h = canvas.height
  const cfg = DESKTOPS[display]
  const custom=wallpaperImage()
  if(custom){
    const scale=Math.max(w/custom.naturalWidth,h/custom.naturalHeight), iw=custom.naturalWidth*scale, ih=custom.naturalHeight*scale
    ctx.drawImage(custom,(w-iw)/2,(h-ih)/2,iw,ih)
  }else drawWallpaper(ctx, cfg, w, h)

  const taskH = Math.round(h * .080)
  const yTask=h-taskH
  ctx.fillStyle='rgba(14,20,32,.93)';ctx.fillRect(0,yTask,w,taskH)
  ctx.fillStyle='#afbed24a';ctx.fillRect(0,yTask,w,1)
  const barH=Math.round(h*.036)
  const padX=w*.022, padY=barH+h*.035
  const tileW=Math.min(108,w*.12),tileH=Math.min(86,h*.147)
  const gapY=h*.022,gapX=w*.011
  const rowsPerCol=display==='upper_monitor'?3:4
  function appMark(icon:DesktopIcon,x:number,y:number,size:number){
    const g=ctx.createLinearGradient(x,y,x,y+size)
    g.addColorStop(0,'#f7ffff');g.addColorStop(.34,icon.accent);g.addColorStop(1,icon.accent)
    ctx.fillStyle=g
    ctx.beginPath();ctx.roundRect(x,y,size,size,size*.23);ctx.fill()
    ctx.strokeStyle='#25334480';ctx.lineWidth=1.1;ctx.stroke()
    const paths=laptopIconPaths(icon.id)
    if(paths)drawLaptopIcon(ctx,paths,x+size*.12,y+size*.12,size*.76)
  }
  cfg.icons.forEach((icon,i)=>{
    const col=Math.floor(i/rowsPerCol), row=i%rowsPerCol
    const x=padX+col*(tileW+gapX), y=padY+row*(tileH+gapY)
    const size=Math.round(tileH*.63)
    if(icon.id===openAppId){
      ctx.fillStyle='#aee5ff35';ctx.beginPath();ctx.roundRect(x,y-3,tileW,tileH+6,7);ctx.fill()
    }
    appMark(icon,x+(tileW-size)/2,y,size)
    ctx.fillStyle='#fcfdff';ctx.font=`600 ${Math.round(tileH*.19)}px system-ui, sans-serif`
    ctx.textAlign='center';ctx.textBaseline='bottom';ctx.shadowColor='#040813';ctx.shadowBlur=6
    ctx.fillText(icon.label,x+tileW/2,y+tileH,tileW+1)
    ctx.shadowBlur=0
  })
  const dock=cfg.icons.filter(icon=>icon.kind==='app').slice(0,4)
  const step=taskH*.94, size=taskH*.64
  const start=w/2-(dock.length+1)*step/2
  ctx.fillStyle=cfg.accent
  for(let i=0;i<4;i++)ctx.fillRect(start+7+(i%2)*size*.41,yTask+taskH*.26+Math.floor(i/2)*size*.41,size*.34,size*.34)
  dock.forEach((icon,i)=>appMark(icon,start+step*(i+1),yTask+(taskH-size)/2,size))
  ctx.fillStyle='#e6f3ff';ctx.font=`600 ${Math.round(taskH*.28)}px system-ui, sans-serif`;ctx.textBaseline='middle'
  ctx.textAlign='left';ctx.fillText(cfg.title,w*.025,yTask+taskH*.54)
  ctx.textAlign='right';ctx.fillText('◉   ▴   ENG',w*.98,yTask+taskH*.54)

  // If an app window is open in DesktopModel, draw matching compact window preview on idle surface
  if (openAppId) {
    const wx = Math.round(w * 0.28), wy = Math.round(barH + h * 0.08)
    const ww = Math.round(w * 0.67), wh = Math.round(h - wy - h * 0.115)
    ctx.fillStyle = '#f2eee4'
    ctx.fillRect(wx, wy, ww, wh)
    ctx.fillStyle = '#15151b'
    ctx.fillRect(wx, wy, ww, Math.round(wh * 0.12))
    ctx.fillStyle = cfg.accent
    ctx.font = `bold ${Math.round(wh * 0.06)}px Consolas, monospace`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    const icon = cfg.icons.find(ic => ic.id === openAppId)
    ctx.fillText(icon ? icon.label.toUpperCase() : openAppId.toUpperCase(), wx + 14, wy + Math.round(wh * 0.06))
  }
}

export function mountDesktopTextures(desk: Desk, onUpdate: () => void) {
  const textures = new Map<DisplayId, { map: T.CanvasTexture; canvas: HTMLCanvasElement; prevMap: T.Texture | null; key: string }>()
  const ids: DisplayId[] = ['laptop', 'monitor', 'upper_monitor', 'tablet']

  for (const id of ids) {
    const surface = desk.objects.get(id)?.getObjectByName('screen_surface') as T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial> | undefined
    if (!surface) continue
    const [w, h] = RESOLUTION[id]
    const canvas = document.createElement('canvas')
    canvas.width = w; canvas.height = h
    const prevMap = surface.material.map
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    renderDesktopToCanvas(canvas, id, desktopStore.getSnapshot()[id].openAppId)
    map.needsUpdate = true
    surface.material.map = map
    surface.material.needsUpdate = true
    textures.set(id, { map, canvas, prevMap, key: desktopStore.getSnapshot()[id].openAppId ?? '' })
  }

  function sync(force=false) {
    const snap = desktopStore.getSnapshot()
    let changed = false
    for (const [id, entry] of textures) {
      const k = snap[id].openAppId ?? ''
      if (force || k !== entry.key) {
        entry.key = k
        renderDesktopToCanvas(entry.canvas, id, snap[id].openAppId)
        entry.map.needsUpdate = true
        changed = true
      }
    }
    if (changed) onUpdate()
  }

  const unsub = desktopStore.subscribe(()=>sync())
  const unwall=watchWallpaper(()=>sync(true))

  return {
    getMap(id: DisplayId) {
      return textures.get(id)?.map ?? null
    },
    dispose() {
      unsub();unwall()
      for (const [id, entry] of textures) {
        const surface = desk.objects.get(id)?.getObjectByName('screen_surface') as T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial> | undefined
        if (surface) {
          surface.material.map = entry.prevMap
          surface.material.needsUpdate = true
        }
        entry.map.dispose()
      }
    },
  }
}
