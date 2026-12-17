import { tracks, type Track } from '../config/content'

export type AudioStatus = 'empty' | 'idle' | 'playing' | 'paused' | 'error'

export interface AudioState {
  unlocked: boolean
  desiredPlaying: boolean
  actualPlaying: boolean
  volume: number
  currentTrackId: string | null
  trackTitle: string | null
  status: AudioStatus
  error: string | null
  sfxMuted: boolean
  ducked: boolean
}

function makeQaWavDataUri(): string {
  // Valid 0.5s 8kHz mono PCM WAV containing a quiet 220Hz sine tone (test-only fixture for ?qaAudio=1)
  const sampleRate = 8000
  const samples = 4000
  const buf = new Uint8Array(44 + samples)
  const view = new DataView(buf.buffer)
  const str = (off: number, s: string) => { for (let i = 0; i < s.length; i++) buf[off + i] = s.charCodeAt(i) }
  str(0, 'RIFF'); view.setUint32(4, 36 + samples, true); str(8, 'WAVE')
  str(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate, true); view.setUint16(32, 1, true); view.setUint16(34, 8, true)
  str(36, 'data'); view.setUint32(40, samples, true)
  for (let i = 0; i < samples; i++) buf[44 + i] = 128 + Math.round(12 * Math.sin((2 * Math.PI * 220 * i) / sampleRate))
  let bin = ''
  for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i])
  return 'data:audio/wav;base64,' + btoa(bin)
}

class RootAudioEngine {
  private el: HTMLAudioElement | null = null
  private ctx: AudioContext | null = null
  private listeners = new Set<() => void>()
  private library: Track[] = [...tracks]
  private state: AudioState

  constructor() {
    const qaMode = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('qaAudio')
    if (qaMode && this.library.length === 0) {
      this.library = [{ id: 'qa-tone', title: 'QA Fixture Loop', audioPath: makeQaWavDataUri(), license: 'Test-only synthesized tone' }]
    }
    const first = this.library[0] ?? null
    this.state = {
      unlocked: false,
      desiredPlaying: false,
      actualPlaying: false,
      volume: 0.65,
      currentTrackId: first?.id ?? null,
      trackTitle: first?.title ?? null,
      status: first ? 'idle' : 'empty',
      error: first ? null : 'NO TRACKS LOADED / MUSIC COMING SOON',
      sfxMuted: true,
      ducked: false,
    }
    if (typeof window !== 'undefined') {
      const a = new Audio()
      a.loop = true
      a.preload = 'none'
      a.volume = this.effectiveGain()
      a.addEventListener('playing', () => this.patch({ actualPlaying: true, status: 'playing', error: null }))
      a.addEventListener('pause', () => {
        if (this.state.status !== 'empty' && this.state.status !== 'error') {
          this.patch({ actualPlaying: false, status: 'paused' })
        }
      })
      a.addEventListener('error', () => {
        this.patch({ actualPlaying: false, desiredPlaying: false, status: 'error', error: 'Track failed to load' })
      })
      this.el = a
    }
  }

  private effectiveGain(): number {
    const v = Math.max(0, Math.min(1, this.state.volume))
    return this.state.ducked ? v * 0.25 : v
  }

  private patch(next: Partial<AudioState>) {
    this.state = { ...this.state, ...next }
    if (this.el) this.el.volume = this.effectiveGain()
    for (const fn of this.listeners) fn()
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => { this.listeners.delete(fn) }
  }

  getSnapshot = (): AudioState => this.state

  unlock() {
    if (!this.state.unlocked) this.patch({ unlocked: true })
  }

  setVolume(v: number) {
    const clamped = Math.max(0, Math.min(1, v))
    this.patch({ volume: clamped })
  }

  stepVolume(delta = 0.15) {
    const next = this.state.volume + delta > 1.01 ? 0.1 : Math.min(1, this.state.volume + delta)
    this.setVolume(Math.round(next * 100) / 100)
  }

  setSfxMuted(sfxMuted: boolean) {
    this.patch({ sfxMuted })
  }

  setDucked(ducked: boolean) {
    if (this.state.ducked !== ducked) this.patch({ ducked })
  }

  togglePlay() {
    this.unlock()
    if (!this.library.length) {
      this.patch({
        desiredPlaying: false,
        actualPlaying: false,
        status: 'empty',
        error: 'NO TRACKS LOADED / MUSIC COMING SOON',
      })
      return
    }
    const track = this.library.find(t => t.id === this.state.currentTrackId) ?? this.library[0]
    if (!this.el) return
    if (this.state.desiredPlaying || !this.el.paused) {
      this.el.pause()
      this.patch({ desiredPlaying: false, actualPlaying: false, status: 'paused' })
      return
    }
    if (this.el.src !== track.audioPath) this.el.src = track.audioPath
    this.el.volume = this.effectiveGain()
    this.patch({ desiredPlaying: true, currentTrackId: track.id, trackTitle: track.title, error: null })
    const res = this.el.play()
    if (res && typeof res.then === 'function') {
      res.then(
        () => this.patch({ actualPlaying: true, status: 'playing', error: null }),
        () => this.patch({ actualPlaying: false, desiredPlaying: false, status: 'paused', error: 'Tap play to resume audio' }),
      )
    } else {
      this.patch({ actualPlaying: true, status: 'playing', error: null })
    }
  }

  playSfx(kind: 'switch' | 'lamp' | 'curtain' | 'knob') {
    this.unlock()
    if (this.state.sfxMuted || typeof window === 'undefined') return
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AC) return
      if (!this.ctx) this.ctx = new AC()
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      const now = this.ctx.currentTime
      const osc = this.ctx.createOscillator()
      const gain = this.ctx.createGain()
      const freq = kind === 'switch' ? 320 : kind === 'lamp' ? 240 : kind === 'curtain' ? 140 : 520
      const dur = kind === 'curtain' ? 0.09 : 0.035
      osc.type = kind === 'curtain' ? 'triangle' : 'sine'
      osc.frequency.setValueAtTime(freq, now)
      osc.frequency.exponentialRampToValueAtTime(freq * 0.55, now + dur)
      gain.gain.setValueAtTime(0.04, now)
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur)
      osc.connect(gain).connect(this.ctx.destination)
      osc.start(now)
      osc.stop(now + dur)
    } catch { /* Safe no-op without WebAudio */ }
  }
}

export const audioEngine = new RootAudioEngine()
