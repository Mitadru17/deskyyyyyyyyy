import type { DisplayId } from './screen'

export interface DesktopIcon {
  id: string
  label: string
  glyph: string
  kind: 'app' | 'easter_egg'
  accent: string
  note?: string
}

export interface DesktopConfig {
  id: DisplayId
  code: string
  title: string
  topColor: string
  bottomColor: string
  accent: string
  icons: DesktopIcon[]
}

export const DESKTOPS: Record<DisplayId, DesktopConfig> = {
  laptop: {
    id: 'laptop',
    code: '01 / MURY · LEGION',
    title: 'Code & Profile',
    topColor: '#08110f',
    bottomColor: '#112a21',
    accent: '#3eff74',
    icons: [
      { id: 'about', label: 'About Me', glyph: 'ID', kind: 'app', accent: '#3eff74' },
      { id: 'contact', label: 'Contact', glyph: '@', kind: 'app', accent: '#62eaff' },
      { id: 'links', label: 'Links', glyph: '↗', kind: 'app', accent: '#e7ff38' },
      { id: 'general', label: 'General Info', glyph: 'SYS', kind: 'app', accent: '#f4f1e8' },
      { id: 'resume', label: 'Resume', glyph: 'CV', kind: 'app', accent: '#ff478f' },
      { id: 'unfinished_ideas', label: 'unfinished_ideas.txt', glyph: 'TXT', kind: 'easter_egg', accent: '#7c8f86', note: 'Decorative prop — locked draft' },
      { id: 'one_more_revision', label: 'one_more_revision.exe', glyph: 'EXE', kind: 'easter_egg', accent: '#7c8f86', note: 'Decorative prop — inert file' },
    ],
  },
  monitor: {
    id: 'monitor',
    code: '02 / MURY · DESIGN',
    title: 'Design Archive',
    topColor: '#071448',
    bottomColor: '#1238c4',
    accent: '#ff478f',
    icons: [
      { id: 'gallery', label: 'Graphic Design', glyph: 'GW', kind: 'app', accent: '#ff478f' },
      { id: 'uiux', label: 'UI / UX', glyph: 'UI', kind: 'app', accent: '#e7ff38' },
      { id: 'skills', label: 'Skills & Tools', glyph: 'TL', kind: 'app', accent: '#62eaff' },
      { id: 'branding', label: 'Branding', glyph: 'ID', kind: 'app', accent: '#f4f1e8' },
      { id: 'selected_design', label: 'Selected Design', glyph: 'SD', kind: 'app', accent: '#ff8a5b' },
      { id: 'pixels_psd', label: 'pixels_final_FINAL.psd', glyph: 'PSD', kind: 'easter_egg', accent: '#9bb4f0', note: 'Decorative prop — locked archive' },
      { id: 'font_hoard', label: 'font_hoard.zip', glyph: 'ZIP', kind: 'easter_egg', accent: '#9bb4f0', note: 'Decorative prop — inert file' },
    ],
  },
  upper_monitor: {
    id: 'upper_monitor',
    code: '03 / MURY · SELECTED WORK',
    title: 'Work & Studios',
    topColor: '#0e1022',
    bottomColor: '#1d2454',
    accent: '#e7ff38',
    icons: [
      { id: 'projects', label: 'Projects', glyph: 'PR', kind: 'app', accent: '#e7ff38' },
      { id: 'xhanium', label: 'Xhanium', glyph: 'XH', kind: 'app', accent: '#ff478f' },
      { id: 'arthouse', label: 'ARTHOUSE', glyph: 'AH', kind: 'app', accent: '#62eaff' },
      { id: 'experience', label: 'Experience', glyph: 'EX', kind: 'app', accent: '#f4f1e8' },
      { id: 'builds', label: 'Featured Builds', glyph: 'BL', kind: 'app', accent: '#54f2a4' },
      { id: 'sidequest', label: 'sidequest.exe', glyph: 'EXE', kind: 'easter_egg', accent: '#949dc2', note: 'Decorative prop — inert file' },
      { id: 'build_cache', label: 'build_cache', glyph: 'DIR', kind: 'easter_egg', accent: '#949dc2', note: 'Decorative prop — read-only' },
    ],
  },
  tablet: {
    id: 'tablet',
    code: '04 / MURY · MOTION',
    title: 'Video Archive',
    topColor: '#101420',
    bottomColor: '#182438',
    accent: '#36e5ff',
    icons: [
      { id: 'videos', label: 'Video Files', glyph: 'VID', kind: 'app', accent: '#36e5ff' },
      { id: 'render_queue', label: 'render_queue', glyph: 'QUE', kind: 'easter_egg', accent: '#8b9ab8', note: 'Decorative prop — empty queue' },
    ],
  },
}

export interface DesktopRuntimeState {
  openAppId: string | null
  activeVideoId: string | null
  videoTimeSec: number
  videoPlaying: boolean
  easterNote: string | null
}

type DesktopMap = Record<DisplayId, DesktopRuntimeState>

const KEY = 'mury.desktops.v3'

function defaultState(): DesktopMap {
  return {
    laptop: { openAppId: null, activeVideoId: null, videoTimeSec: 0, videoPlaying: false, easterNote: null },
    monitor: { openAppId: null, activeVideoId: null, videoTimeSec: 0, videoPlaying: false, easterNote: null },
    upper_monitor: { openAppId: null, activeVideoId: null, videoTimeSec: 0, videoPlaying: false, easterNote: null },
    tablet: { openAppId: null, activeVideoId: null, videoTimeSec: 0, videoPlaying: false, easterNote: null },
  }
}

function loadState(): DesktopMap {
  const base = defaultState()
  if (typeof window === 'undefined') return base
  try {
    const raw = JSON.parse(sessionStorage.getItem(KEY) ?? 'null')
    if (!raw || typeof raw !== 'object') return base
    for (const id of ['laptop', 'monitor', 'upper_monitor', 'tablet'] as const) {
      const r = raw[id]
      if (!r || typeof r !== 'object') continue
      const validIcon = typeof r.openAppId === 'string' && DESKTOPS[id].icons.some(i => i.id === r.openAppId && i.kind === 'app')
      base[id] = {
        openAppId: validIcon ? r.openAppId : null,
        activeVideoId: typeof r.activeVideoId === 'string' ? r.activeVideoId : null,
        videoTimeSec: typeof r.videoTimeSec === 'number' && Number.isFinite(r.videoTimeSec) ? r.videoTimeSec : 0,
        videoPlaying: false,
        easterNote: null,
      }
    }
  } catch { /* Optional storage */ }
  return base
}

class DesktopStore {
  private listeners = new Set<() => void>()
  private map: DesktopMap = loadState()

  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => { this.listeners.delete(fn) }
  }

  getSnapshot = (): DesktopMap => this.map

  private save() {
    try { sessionStorage.setItem(KEY, JSON.stringify(this.map)) } catch { /* Optional */ }
    for (const fn of this.listeners) fn()
  }

  openApp(display: DisplayId, appId: string) {
    const icon = DESKTOPS[display].icons.find(i => i.id === appId)
    if (!icon) return
    if (icon.kind === 'easter_egg') {
      this.map = { ...this.map, [display]: { ...this.map[display], easterNote: icon.note ?? 'Decorative prop' } }
      this.save()
      return
    }
    this.map = { ...this.map, [display]: { ...this.map[display], openAppId: appId, easterNote: null } }
    this.save()
  }

  closeApp(display: DisplayId) {
    this.map = { ...this.map, [display]: { ...this.map[display], openAppId: null, easterNote: null, videoPlaying: false } }
    this.save()
  }

  setVideoState(patch: Partial<Pick<DesktopRuntimeState, 'activeVideoId' | 'videoTimeSec' | 'videoPlaying'>>) {
    this.map = { ...this.map, tablet: { ...this.map.tablet, ...patch } }
    this.save()
  }

  pauseTabletVideo() {
    if (!this.map.tablet.videoPlaying) return
    this.map = { ...this.map, tablet: { ...this.map.tablet, videoPlaying: false } }
    this.save()
  }
}

export const desktopStore = new DesktopStore()
