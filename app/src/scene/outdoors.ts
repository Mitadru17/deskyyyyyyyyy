import * as T from 'three'
import type { Desk } from '../scene'
import type { DayPhase, WeatherCondition, WeatherSnapshot } from '../env/weatherProvider'

function skyPalette(phase: DayPhase, cond: WeatherCondition) {
  const overcast = cond === 'overcast' || cond === 'rain' || cond === 'heavy_rain' || cond === 'thunder' || cond === 'fog'
  if (phase === 'dawn') {
    return {
      top: overcast ? '#4e586d' : '#3a4a78',
      mid: overcast ? '#787e8e' : '#b26e84',
      bot: overcast ? '#9ea3ac' : '#f2ad7b',
      city: '#2c3045',
      tree: '#244538',
      litWin: '#ffd88a',
      litAlpha: 0.45,
      spillColor: overcast ? '#8fa1bf' : '#ffb884',
      spillMult: overcast ? 0.52 : 0.85,
    }
  }
  if (phase === 'day') {
    return {
      top: overcast ? '#5b6778' : '#2f72c4',
      mid: overcast ? '#7d8897' : '#65a9e6',
      bot: overcast ? '#a8b1bc' : '#b7dcfa',
      city: overcast ? '#424b59' : '#3d4c63',
      tree: overcast ? '#2b523d' : '#266942',
      litWin: '#d6ecff',
      litAlpha: 0.16,
      spillColor: overcast ? '#b0bfcf' : '#fff0db',
      spillMult: overcast ? 0.72 : 1.12,
    }
  }
  if (phase === 'dusk') {
    return {
      top: overcast ? '#343b52' : '#262b5c',
      mid: overcast ? '#565c72' : '#96477a',
      bot: overcast ? '#7c7e8c' : '#e8825a',
      city: '#222238',
      tree: '#1e3a2e',
      litWin: '#ffcf73',
      litAlpha: 0.72,
      spillColor: overcast ? '#7a84a3' : '#ff9868',
      spillMult: overcast ? 0.44 : 0.78,
    }
  }
  // night
  return {
    top: '#0c1530',
    mid: '#192a54',
    bot: '#2c3f6e',
    city: '#131b2e',
    tree: '#132820',
    litWin: '#ffe08c',
    litAlpha: 0.88,
    spillColor: '#4868b8',
    spillMult: 0.34,
  }
}

function drawWindowCanvas(canvas: HTMLCanvasElement, snap: WeatherSnapshot) {
  const ctx = canvas.getContext('2d')!
  const w = canvas.width, h = canvas.height
  const p = skyPalette(snap.dayPhase, snap.condition)
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, p.top); g.addColorStop(0.55, p.mid); g.addColorStop(1, p.bot)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)

  // Sun or moon when clear/partly cloudy
  if (snap.condition === 'clear' || snap.condition === 'partly_cloudy' || snap.condition === 'unknown') {
    ctx.save()
    ctx.fillStyle = snap.dayPhase === 'night' ? '#eef3ff' : '#fff4cf'
    ctx.globalAlpha = snap.dayPhase === 'night' ? 0.85 : 0.9
    const cy = snap.dayPhase === 'day' ? 88 : 138
    ctx.beginPath()
    ctx.arc(snap.dayPhase === 'night' ? 235 : 95, cy, snap.dayPhase === 'night' ? 16 : 24, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  // Distinct Bengaluru right-window silhouette: mid-rise apartments, rooftop water tank, lush rain-trees
  ctx.fillStyle = p.city
  ctx.fillRect(8, 255, 76, h - 255)
  ctx.fillRect(112, 222, 92, h - 222)
  ctx.fillRect(222, 248, 88, h - 248)
  // Rooftop water tank silhouette (classic Bengaluru terrace detail)
  ctx.fillRect(138, 200, 28, 22)
  ctx.fillRect(142, 194, 20, 6)

  // Window lights
  ctx.save()
  ctx.fillStyle = p.litWin
  ctx.globalAlpha = p.litAlpha
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 3; col++) {
      if ((row + col) % 2 === 0) ctx.fillRect(124 + col * 24, 240 + row * 24, 11, 11)
      if ((row * 2 + col) % 3 === 0) ctx.fillRect(234 + col * 24, 265 + row * 22, 10, 10)
    }
  }
  ctx.restore()

  // Foreground tropical tree canopy
  ctx.fillStyle = p.tree
  ctx.beginPath()
  ctx.arc(58, 342, 54, 0, Math.PI * 2)
  ctx.arc(165, 355, 48, 0, Math.PI * 2)
  ctx.arc(266, 344, 46, 0, Math.PI * 2)
  ctx.fill()

  if (snap.condition === 'rain' || snap.condition === 'heavy_rain' || snap.condition === 'thunder' || snap.condition === 'fog') {
    ctx.fillStyle = 'rgba(185, 200, 220, 0.22)'
    ctx.fillRect(0, 0, w, h)
  }
}

function drawBalconyCanvas(canvas: HTMLCanvasElement, snap: WeatherSnapshot) {
  const ctx = canvas.getContext('2d')!
  const w = canvas.width, h = canvas.height
  const p = skyPalette(snap.dayPhase, snap.condition)
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, p.top); g.addColorStop(0.6, p.mid); g.addColorStop(1, p.bot)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)

  // Distinct left-balcony composition (terraces & angled blocks descending left->right)
  ctx.fillStyle = p.city
  ctx.fillRect(0, 210, 82, h - 210)
  ctx.fillRect(92, 244, 70, h - 244)
  ctx.fillRect(174, 198, 82, h - 198)

  ctx.save()
  ctx.fillStyle = p.litWin
  ctx.globalAlpha = p.litAlpha
  for (let i = 0; i < 12; i++) {
    ctx.fillRect(16 + (i % 3) * 20, 226 + Math.floor(i / 3) * 26, 9, 12)
    ctx.fillRect(188 + (i % 2) * 24, 218 + Math.floor(i / 2) * 24, 10, 10)
  }
  ctx.restore()

  ctx.fillStyle = p.tree
  ctx.beginPath()
  ctx.arc(118, 336, 44, 0, Math.PI * 2)
  ctx.arc(225, 348, 38, 0, Math.PI * 2)
  ctx.fill()

  if (snap.condition === 'rain' || snap.condition === 'heavy_rain' || snap.condition === 'thunder' || snap.condition === 'fog') {
    ctx.fillStyle = 'rgba(180, 195, 215, 0.24)'
    ctx.fillRect(0, 0, w, h)
  }
}

function createRainField(width: number, height: number, count: number, zLocal: number) {
  const positions = new Float32Array(count * 6)
  const seeds = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    const x = (Math.random() - 0.5) * width
    const y = (Math.random() - 0.5) * height
    seeds[i] = 0.8 + Math.random() * 0.6
    const off = i * 6
    positions[off] = x; positions[off + 1] = y; positions[off + 2] = zLocal
    positions[off + 3] = x - 0.01; positions[off + 4] = y - 0.055; positions[off + 5] = zLocal
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(positions, 3))
  const mat = new T.LineBasicMaterial({ color: '#b7d4ff', transparent: true, opacity: 0.55 })
  const lines = new T.LineSegments(geo, mat)
  lines.userData.decoration = true
  lines.userData.roomExtent = true
  lines.visible = false
  return { lines, geo, mat, seeds, width, height, count }
}

function createBirdMesh() {
  const g = new T.Group()
  g.userData.decoration = true
  g.userData.roomExtent = true
  const body = new T.Mesh(
    new T.SphereGeometry(0.014, 10, 8),
    new T.MeshStandardMaterial({ color: '#242530', roughness: 0.75 }),
  )
  body.scale.set(1.3, 0.9, 0.9)
  const beak = new T.Mesh(
    new T.ConeGeometry(0.004, 0.012, 6),
    new T.MeshStandardMaterial({ color: '#f2b84b', roughness: 0.6 }),
  )
  beak.rotation.z = -Math.PI / 2
  beak.position.set(0.02, 0.002, 0)
  const wing = new T.Mesh(
    new T.BoxGeometry(0.016, 0.003, 0.026),
    new T.MeshStandardMaterial({ color: '#323445', roughness: 0.8 }),
  )
  wing.position.set(-0.002, 0.006, 0)
  g.add(body, beak, wing)
  g.visible = false
  return g
}

export function createOutdoors(desk: Desk) {
  const { winSky, balcSky, sillPot, plantU, plantL, bigPlant, win, balc } = desk.roomNodes
  const winMat = winSky.material as T.MeshBasicMaterial
  const balcMat = balcSky.material as T.MeshBasicMaterial

  const winRain = createRainField(0.46, 0.78, 42, -0.07)
  win.add(winRain.lines)
  const balcRain = createRainField(0.32, 0.74, 28, -0.04)
  balc.add(balcRain.lines)

  const winBird = createBirdMesh()
  winBird.position.set(-0.12, -0.37, -0.05)
  win.add(winBird)

  let lastKey = ''
  let prevNow = 0
  let birdClock = 0

  function update(
    now: number,
    snap: WeatherSnapshot,
    opts: { reduced: boolean; rightOpen: boolean; balconyOpen: boolean; hidden: boolean },
  ) {
    const key = snap.dayPhase + '|' + snap.condition
    if (key !== lastKey) {
      lastKey = key
      if (winMat.map?.image instanceof HTMLCanvasElement) {
        drawWindowCanvas(winMat.map.image, snap)
        winMat.map.needsUpdate = true
      }
      if (balcMat.map?.image instanceof HTMLCanvasElement) {
        drawBalconyCanvas(balcMat.map.image, snap)
        balcMat.map.needsUpdate = true
      }
    }

    const dt = prevNow ? Math.min(0.1, (now - prevNow) / 1000) : 0.016
    prevNow = now

    const rainy = snap.condition === 'rain' || snap.condition === 'heavy_rain' || snap.condition === 'thunder'
    const animateWeather = !opts.reduced && !opts.hidden

    // Exterior rain particles only
    winRain.lines.visible = rainy
    balcRain.lines.visible = rainy && opts.balconyOpen
    if (rainy && animateWeather) {
      const speedMult = snap.condition === 'heavy_rain' || snap.condition === 'thunder' ? 1.5 : 1.0
      for (const rf of [winRain, balcRain]) {
        if (!rf.lines.visible) continue
        const pos = rf.geo.attributes.position as T.BufferAttribute
        const arr = pos.array as Float32Array
        for (let i = 0; i < rf.count; i++) {
          const off = i * 6
          const dy = dt * 1.45 * rf.seeds[i] * speedMult
          arr[off + 1] -= dy
          arr[off + 4] -= dy
          if (arr[off + 1] < -rf.height / 2) {
            arr[off + 1] = rf.height / 2
            arr[off + 4] = rf.height / 2 - 0.055
          }
        }
        pos.needsUpdate = true
      }
    }

    // Subtle restrained plant leaf motion
    if (animateWeather) {
      const t = now * 0.0014
      const amp = opts.rightOpen ? 0.022 : 0.008
      sillPot.rotation.z = Math.sin(t * 1.3) * amp
      bigPlant.rotation.z = Math.sin(t * 0.9 + 1.1) * (amp * 0.7)
      plantU.rotation.z = Math.sin(t * 0.8 + 2.4) * (amp * 0.45)
      plantL.rotation.z = Math.cos(t * 0.85 + 0.7) * (amp * 0.5)
    } else {
      sillPot.rotation.z = 0
      bigPlant.rotation.z = 0
      plantU.rotation.z = 0
      plantL.rotation.z = 0
    }

    // Occasional restrained bird perch when clear/cloudy & daytime
    if (!rainy && animateWeather && opts.rightOpen && snap.dayPhase !== 'night') {
      birdClock += dt
      const cycle = birdClock % 28
      if (cycle < 4.5) {
        winBird.visible = true
        const u = Math.sin((cycle / 4.5) * Math.PI)
        winBird.position.set(-0.10, -0.375 + u * 0.025, -0.05)
        winBird.rotation.y = Math.sin(cycle * 2.1) * 0.35
      } else {
        winBird.visible = false
      }
    } else {
      winBird.visible = false
    }

    const pal = skyPalette(snap.dayPhase, snap.condition)
    return {
      spillColor: pal.spillColor,
      spillMult: pal.spillMult,
      animating: animateWeather && (rainy || (opts.rightOpen && !opts.hidden)),
    }
  }

  return {
    update,
    dispose() {
      winRain.geo.dispose(); winRain.mat.dispose()
      balcRain.geo.dispose(); balcRain.mat.dispose()
      winBird.traverse(n => {
        if (n instanceof T.Mesh) { n.geometry.dispose(); (n.material as T.Material).dispose() }
      })
    },
  }
}
