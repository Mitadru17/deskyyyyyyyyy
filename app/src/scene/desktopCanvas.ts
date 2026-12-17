import * as T from 'three'
import type { Desk } from '../scene'
import type { DisplayId } from '../state/screen'
import { DESKTOPS, desktopStore, type DesktopConfig, type DesktopIcon } from '../state/desktops'
import { paint, randomSequence } from '../textures'
import { drawLaptopIcon,laptopIconPaths } from '../apps/laptopIcons'

const RESOLUTION: Record<DisplayId, [number, number]> = {
  laptop: [1024, 640],
  monitor: [1024, 576],
  upper_monitor: [1280, 548],
  tablet: [960, 588],
}

const wallpaperUrls = new Map<DisplayId, string>()

function drawWallpaper(ctx: CanvasRenderingContext2D, cfg: DesktopConfig, w: number, h: number) {
  const rand = randomSequence(cfg.id.length * 97 + 13)
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, cfg.topColor)
  g.addColorStop(1, cfg.bottomColor)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)

  // Subtle architectural grid + MURY horizon bands (keeps each screen unmistakably personal)
  ctx.strokeStyle = 'rgba(255,255,255,0.055)'
  ctx.lineWidth = 1
  const step = Math.round(h / 10)
  for (let x = step; x < w; x += step) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke()
  }
  for (let y = step; y < h; y += step) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke()
  }

  // Layered silhouette horizon at bottom third
  const bands = cfg.id === 'monitor'
    ? ['#1e5ae0', '#143ec2', '#0e288a', '#08175a']
    : cfg.id === 'laptop'
      ? ['#14382a', '#0e281e', '#0a1c15']
      : cfg.id === 'upper_monitor'
        ? ['#242c66', '#191f4a', '#111433']
        : ['#1d2f4a', '#162338', '#0f1726']
  bands.forEach((col, layer) => {
    ctx.beginPath()
    ctx.moveTo(0, h)
    for (let x = 0; x <= w; x += 4) {
      const y = 0.72 + layer * 0.065 - Math.abs(x / w - 0.55) * 0.18 + Math.sin(x / 68 + layer * 19) * 0.025 + rand() * 0.014
      ctx.lineTo(x, y * h)
    }
    ctx.lineTo(w, h)
    ctx.fillStyle = col
    ctx.fill()
  })

  // Center emblem watermark in negative space
  ctx.save()
  ctx.globalAlpha = 0.14
  ctx.strokeStyle = cfg.accent
  ctx.lineWidth = 3
  const boxH = h * 0.44
  ctx.strokeRect(w * 0.56 - boxH * 0.5, h * 0.52 - boxH * 0.5, boxH, boxH)
  ctx.fillStyle = cfg.accent
  ctx.font = `900 ${Math.round(h * 0.14)}px Impact, Arial Black, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(cfg.id === 'upper_monitor' ? 'SELECTED WORK' : cfg.id==='laptop'?'MURY':cfg.id.toUpperCase(), w * 0.56, h * 0.52, w * 0.6)
  if(cfg.id==='laptop'){
    ctx.font=`bold ${Math.round(h*.026)}px Consolas, monospace`
    ctx.fillText('ROOM ARCHIVE',w*.56,h*.625)
  }
  ctx.restore()
}

export function getWallpaperDataUrl(display: DisplayId): string {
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
  drawWallpaper(ctx, cfg, w, h)

  // Top bar matching DesktopScreen .desk-os-bar (~7.5% height)
  const barH = Math.round(h * 0.085)
  ctx.fillStyle = '#090a11'
  ctx.fillRect(0, 0, w, barH)
  ctx.fillStyle = cfg.accent
  ctx.font = `bold ${Math.round(barH * 0.44)}px Consolas, monospace`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(cfg.code, w * 0.025, barH / 2)

  // Left-side desktop icons grid matching DOM .desk-icon-grid coordinates
  const padX = Math.round(w * 0.03)
  const padY = barH + Math.round(h * 0.045)
  const tileW = Math.round(Math.min(118, w * 0.13))
  const tileH = Math.round(Math.min(84, h * 0.145))
  const gapY = Math.round(h * 0.028)
  const gapX = Math.round(w * 0.022)
  const rowsPerCol = display === 'upper_monitor' ? 3 : 4

  cfg.icons.forEach((icon: DesktopIcon, i: number) => {
    const col = Math.floor(i / rowsPerCol)
    const row = i % rowsPerCol
    const x = padX + col * (tileW + gapX)
    const y = padY + row * (tileH + gapY)
    const isEgg = icon.kind === 'easter_egg'

    ctx.fillStyle = isEgg ? 'rgba(18, 22, 34, 0.72)' : 'rgba(12, 14, 24, 0.88)'
    ctx.fillRect(x, y, tileW, tileH)
    ctx.strokeStyle = openAppId === icon.id ? '#ffffff' : isEgg ? 'rgba(255,255,255,0.25)' : icon.accent
    ctx.lineWidth = openAppId === icon.id ? 3 : 2
    ctx.strokeRect(x, y, tileW, tileH)

    // The real laptop texture uses the exact mark paths rendered in the app grid.
    const paths=display==='laptop'?laptopIconPaths(icon.id):undefined
    ctx.fillStyle=icon.accent
    if(paths&&typeof Path2D!=='undefined'){
      const size=Math.round(tileH*.42)
      ctx.fillRect(x+8,y+8,size+6,size+4)
      drawLaptopIcon(ctx,paths,x+11,y+10,size)
    }else{
      ctx.fillRect(x + 8, y + 8, Math.round(tileW * 0.38), Math.round(tileH * 0.34))
      ctx.fillStyle='#0c0d14'
      ctx.font=`bold ${Math.round(tileH * 0.22)}px Consolas, monospace`
      ctx.textAlign='center'
      ctx.textBaseline='middle'
      ctx.fillText(icon.glyph,x + 8 + Math.round(tileW * 0.19),y + 8 + Math.round(tileH * 0.17))
    }

    // Label
    ctx.fillStyle = isEgg ? '#b8bfd0' : '#f4f1e8'
    ctx.font = `bold ${Math.round(tileH * 0.17)}px Consolas, monospace`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'bottom'
    ctx.fillText(icon.label.slice(0, 14), x + 8, y + tileH - 7, tileW - 14)
  })

  // If an app window is open in DesktopModel, draw matching compact window preview on idle surface
  if (openAppId) {
    const wx = Math.round(w * 0.28), wy = Math.round(barH + h * 0.08)
    const ww = Math.round(w * 0.67), wh = Math.round(h - wy - h * 0.06)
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
    const tex = paint(w, h, () => {})
    tex.dispose()
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    renderDesktopToCanvas(canvas, id, desktopStore.getSnapshot()[id].openAppId)
    map.needsUpdate = true
    surface.material.map = map
    surface.material.needsUpdate = true
    textures.set(id, { map, canvas, prevMap, key: desktopStore.getSnapshot()[id].openAppId ?? '' })
  }

  function sync() {
    const snap = desktopStore.getSnapshot()
    let changed = false
    for (const [id, entry] of textures) {
      const k = snap[id].openAppId ?? ''
      if (k !== entry.key) {
        entry.key = k
        renderDesktopToCanvas(entry.canvas, id, snap[id].openAppId)
        entry.map.needsUpdate = true
        changed = true
      }
    }
    if (changed) onUpdate()
  }

  const unsub = desktopStore.subscribe(sync)

  return {
    getMap(id: DisplayId) {
      return textures.get(id)?.map ?? null
    },
    dispose() {
      unsub()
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
