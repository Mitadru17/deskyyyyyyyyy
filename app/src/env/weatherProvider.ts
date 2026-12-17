import { creator } from '../config/content'

export type WeatherCondition =
  | 'clear'
  | 'partly_cloudy'
  | 'overcast'
  | 'rain'
  | 'heavy_rain'
  | 'thunder'
  | 'fog'
  | 'unknown'

export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night'

export interface WeatherSnapshot {
  city: string
  timezone: string
  observedAt: string | null
  fetchedAt: string | null
  tempC: number | null
  condition: WeatherCondition
  cloudCover: number | null
  precipitation: number | null
  sunrise: string | null
  sunset: string | null
  source: string
  status: 'live' | 'cached' | 'stale' | 'offline' | 'fixture'
  dayPhase: DayPhase
  localHour: number
}

const CACHE_KEY = 'mury.weather.v1'
const CACHE_TTL_MS = 15 * 60 * 1000
const FETCH_TIMEOUT_MS = 5000

const hourFmt = new Intl.DateTimeFormat('en-IN', {
  timeZone: creator.timezone,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

export function getBengaluruHour(now = new Date()): number {
  const parts = hourFmt.formatToParts(now)
  const h = Number(parts.find(p => p.type === 'hour')?.value ?? '12')
  const m = Number(parts.find(p => p.type === 'minute')?.value ?? '0')
  return h + m / 60
}

export function dayPhaseForHour(h: number): DayPhase {
  if (h >= 5.5 && h < 7.5) return 'dawn'
  if (h >= 7.5 && h < 17.5) return 'day'
  if (h >= 17.5 && h < 19.5) return 'dusk'
  return 'night'
}

export function conditionLabel(c: WeatherCondition): string {
  switch (c) {
    case 'clear': return 'CLEAR'
    case 'partly_cloudy': return 'PARTLY CLOUDY'
    case 'overcast': return 'OVERCAST'
    case 'rain': return 'RAIN'
    case 'heavy_rain': return 'HEAVY RAIN'
    case 'thunder': return 'THUNDER'
    case 'fog': return 'FOG'
    default: return 'UNAVAILABLE'
  }
}

function mapWmoCode(code: number): WeatherCondition {
  if (code === 0) return 'clear'
  if (code === 1 || code === 2) return 'partly_cloudy'
  if (code === 3) return 'overcast'
  if (code === 45 || code === 48) return 'fog'
  if ((code >= 51 && code <= 63) || code === 80 || code === 81) return 'rain'
  if (code === 65 || code === 66 || code === 67 || code === 82) return 'heavy_rain'
  if (code >= 95) return 'thunder'
  return 'unknown'
}

function normalizeFixtureCondition(raw: string): WeatherCondition {
  const s = raw.toLowerCase()
  if (s === 'clear') return 'clear'
  if (s === 'partly_cloudy' || s === 'cloudy') return 'partly_cloudy'
  if (s === 'overcast') return 'overcast'
  if (s === 'rain') return 'rain'
  if (s === 'heavy_rain') return 'heavy_rain'
  if (s === 'thunder') return 'thunder'
  if (s === 'fog') return 'fog'
  return 'unknown'
}

class BengaluruWeatherStore {
  private listeners = new Set<() => void>()
  private snap: WeatherSnapshot
  private timer: number | null = null
  private started = false

  constructor() {
    this.snap = this.initialSnapshot()
  }

  private readOverrides(): { weather: string | null; hour: number | null } {
    if (typeof window === 'undefined') return { weather: null, hour: null }
    const sp = new URLSearchParams(window.location.search)
    const w = sp.get('weather')
    const hRaw = sp.get('hour')
    const h = hRaw !== null && Number.isFinite(Number(hRaw)) ? Math.max(0, Math.min(23.99, Number(hRaw))) : null
    return { weather: w, hour: h }
  }

  private initialSnapshot(): WeatherSnapshot {
    const { weather, hour } = this.readOverrides()
    const localHour = hour ?? getBengaluruHour()
    const dayPhase = dayPhaseForHour(localHour)

    if (weather === 'offline') {
      return {
        city: creator.city,
        timezone: creator.timezone,
        observedAt: null,
        fetchedAt: null,
        tempC: null,
        condition: 'unknown',
        cloudCover: null,
        precipitation: null,
        sunrise: null,
        sunset: null,
        source: 'Offline / unavailable',
        status: 'offline',
        dayPhase,
        localHour,
      }
    }

    if (weather) {
      const cond = normalizeFixtureCondition(weather)
      const tempByCond: Record<WeatherCondition, number | null> = {
        clear: dayPhase === 'night' ? 21 : 27,
        partly_cloudy: 25,
        overcast: 23,
        rain: 22,
        heavy_rain: 20,
        thunder: 21,
        fog: 19,
        unknown: null,
      }
      return {
        city: creator.city,
        timezone: creator.timezone,
        observedAt: new Date().toISOString(),
        fetchedAt: new Date().toISOString(),
        tempC: tempByCond[cond],
        condition: cond,
        cloudCover: cond === 'clear' ? 8 : cond === 'partly_cloudy' ? 45 : 88,
        precipitation: cond.includes('rain') || cond === 'thunder' ? 4.2 : 0,
        sunrise: null,
        sunset: null,
        source: 'Deterministic test fixture',
        status: 'fixture',
        dayPhase,
        localHour,
      }
    }

    // Check fresh 15-min cache before issuing a network call
    try {
      const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) ?? 'null')
      if (cached && typeof cached.fetchedMs === 'number' && Date.now() - cached.fetchedMs < CACHE_TTL_MS && cached.snap) {
        return {
          ...cached.snap,
          status: 'cached',
          localHour,
          dayPhase,
        }
      }
    } catch { /* Storage optional */ }

    return {
      city: creator.city,
      timezone: creator.timezone,
      observedAt: null,
      fetchedAt: null,
      tempC: null,
      condition: 'unknown',
      cloudCover: null,
      precipitation: null,
      sunrise: null,
      sunset: null,
      source: 'Open-Meteo pending',
      status: 'offline',
      dayPhase,
      localHour,
    }
  }

  private emit() {
    for (const fn of this.listeners) fn()
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => { this.listeners.delete(fn) }
  }

  getSnapshot = (): WeatherSnapshot => this.snap

  private refreshClock() {
    const { hour } = this.readOverrides()
    const localHour = hour ?? getBengaluruHour()
    const dayPhase = dayPhaseForHour(localHour)
    if (dayPhase !== this.snap.dayPhase || Math.abs(localHour - this.snap.localHour) >= 0.05) {
      this.snap = { ...this.snap, localHour, dayPhase }
      this.emit()
    }
  }

  async fetchLive(force = false) {
    const { weather, hour } = this.readOverrides()
    if (weather && weather !== 'live') return // Deterministic test fixture active
    if (typeof navigator !== 'undefined' && navigator.webdriver && weather !== 'live') return

    if (!force && this.snap.status === 'cached' && this.snap.fetchedAt) {
      const age = Date.now() - Date.parse(this.snap.fetchedAt)
      if (age < CACHE_TTL_MS) return
    }

    const ctrl = new AbortController()
    const tid = window.setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS)
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${creator.lat}&longitude=${creator.lon}&current=temperature_2m,weather_code,cloud_cover,precipitation,is_day&daily=sunrise,sunset&timezone=Asia%2FKolkata&forecast_days=1`
      const res = await fetch(url, { signal: ctrl.signal })
      if (!res.ok) throw new Error('HTTP ' + res.status)
      const json = await res.json()
      const cur = json?.current
      if (!cur || typeof cur.weather_code !== 'number') throw new Error('Malformed Open-Meteo response')
      const localHour = hour ?? getBengaluruHour()
      const dayPhase = dayPhaseForHour(localHour)
      const fetchedAt = new Date().toISOString()
      const next: WeatherSnapshot = {
        city: creator.city,
        timezone: creator.timezone,
        observedAt: typeof cur.time === 'string' ? cur.time : fetchedAt,
        fetchedAt,
        tempC: typeof cur.temperature_2m === 'number' ? Math.round(cur.temperature_2m) : null,
        condition: mapWmoCode(cur.weather_code),
        cloudCover: typeof cur.cloud_cover === 'number' ? cur.cloud_cover : null,
        precipitation: typeof cur.precipitation === 'number' ? cur.precipitation : null,
        sunrise: json?.daily?.sunrise?.[0] ?? null,
        sunset: json?.daily?.sunset?.[0] ?? null,
        source: 'Open-Meteo (Bengaluru 12.97, 77.59)',
        status: 'live',
        dayPhase,
        localHour,
      }
      this.snap = next
      try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify({ fetchedMs: Date.now(), snap: next }))
      } catch { /* Optional */ }
      this.emit()
    } catch {
      const localHour = hour ?? getBengaluruHour()
      const dayPhase = dayPhaseForHour(localHour)
      if (this.snap.tempC !== null && this.snap.status === 'live') {
        this.snap = { ...this.snap, status: 'stale', localHour, dayPhase }
      } else {
        this.snap = {
          city: creator.city,
          timezone: creator.timezone,
          observedAt: null,
          fetchedAt: null,
          tempC: null,
          condition: 'unknown',
          cloudCover: null,
          precipitation: null,
          sunrise: null,
          sunset: null,
          source: 'Weather unavailable',
          status: 'offline',
          dayPhase,
          localHour,
        }
      }
      this.emit()
    } finally {
      window.clearTimeout(tid)
    }
  }

  start() {
    if (this.started || typeof window === 'undefined') return
    this.started = true
    void this.fetchLive(false)
    this.timer = window.setInterval(() => this.refreshClock(), 30000)
    document.addEventListener('visibilitychange', this.onVisible)
  }

  private onVisible = () => {
    if (!document.hidden) {
      this.refreshClock()
      void this.fetchLive(false)
    }
  }

  stop() {
    if (!this.started) return
    this.started = false
    if (this.timer !== null) window.clearInterval(this.timer)
    this.timer = null
    document.removeEventListener('visibilitychange', this.onVisible)
  }
}

export const weatherStore = new BengaluruWeatherStore()
