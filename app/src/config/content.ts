export interface Track {
  id: string
  title: string
  audioPath: string
  artistCredit?: string
  license?: string
}

export interface VideoEntry {
  id: string
  title: string
  filePath: string
  thumbnailPath?: string
  captionsPath?: string
  duration?: string
}

export const creator = {
  displayName: 'Mitadru Roy',
  alias: 'MURY',
  publicBio:
    'Computer science student based in Bengaluru working across design, frontend engineering, video editing, motion and interactive 3D experiences.',
  city: 'Bengaluru, India',
  timezone: 'Asia/Kolkata',
  lat: 12.97,
  lon: 77.59,
  resumePath: null as string | null,
  contactLinks: [] as { label: string; url: string }[],
} as const

// Owner supplies audio tracks later. Keeping this array empty ensures an honest
// NO TRACKS LOADED / MUSIC COMING SOON state with zero fabricated playback.
export const tracks: Track[] = []

// Owner supplies video edits later. Keeping this array empty ensures an honest
// VIDEOS TO BE ADDED state with zero fake files or placeholder streams.
export const videos: VideoEntry[] = []
