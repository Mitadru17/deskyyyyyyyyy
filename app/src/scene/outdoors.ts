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

  if (snap.condition === 'rain' || snap.condition === 'heavy_rain' || snap.condition === 'thunder' || snap.condition === 'fog') {
    ctx.fillStyle = 'rgba(180, 195, 215, 0.24)'
    ctx.fillRect(0, 0, w, h)
  }
}

// Local to each existing aperture. These are actual depth layers, not a picture
// of buildings on the sky plane, and do not participate in camera fitting or picking.
function createVista(parent: T.Group, balcony: boolean) {
  const root = new T.Group()
  root.userData.decoration = true
  root.name = balcony ? 'balcony_depth_layers' : 'window_residential_depth_layers'
  parent.add(root)
  const walls = new T.MeshBasicMaterial()
  const sides = new T.MeshBasicMaterial()
  const glass = new T.MeshBasicMaterial()
  const leaves = new T.MeshBasicMaterial()
  const box = new T.BoxGeometry()
  const sphere = new T.IcosahedronGeometry(1, 2)
  const groups = new Map<T.Material, { geometry: T.BufferGeometry; objects: T.Object3D[] }>()
  function add(material: T.Material, x: number, y: number, z: number, w: number, h: number, d: number, leaf = false) {
    const o = new T.Object3D()
    o.position.set(x, y, z)
    o.scale.set(w, h, d)
    o.rotation.z = leaf ? Math.sin(x * 42) * .35 : 0
    o.updateMatrix()
    if (!groups.has(material)) groups.set(material, { geometry: leaf ? sphere : box, objects: [] })
    groups.get(material)!.objects.push(o)
  }
  const buildings = balcony
    ? [[-.28,.21,.14],[-.11,.25,.10],[.04,.19,.14],[.22,.29,.15],[.34,.17,.10]]
    : [[-.30,.28,.13],[-.15,.20,.11],[0,.31,.15],[.16,.24,.12],[.29,.22,.12]]
  for (const [i, [x, h, w]] of buildings.entries()) {
    const y = -.35, z = i % 2 ? -.137 : -.158
    add(sides,x,y+h/2,z,w,h,.060)
    add(walls,x-.004,y+h/2,z+.030,w-.012,h,.003)
    add(sides,x,y+h,z+.009,w+.007,.010,.064)
    if (i === 2 || i === 3) add(sides,x+.016,y+h+.015,z+.004,.041,.026,.028)
    for (let floor = 0; floor < Math.floor((h-.025)/.044); floor++) {
      for (const col of [-1,0,1]) {
        const px = x + col * w * .27, py = y + h - .027 - floor*.044
        add(sides,px,py,z+.033,.019,.025,.003)
        if ((floor + 2*col + i) % 4 !== 0) add(glass,px,py,z+.036,.012,.017,.002)
      }
      if (i % 2 === 0) add(sides,x+.017,y+h-.043-floor*.044,z+.042,w*.64,.006,.016)
    }
  }
  for (const [i,x] of (balcony ? [-.31,.08,.29] : [-.29,-.12,.15,.33]).entries()) {
    const y = -.30 + Math.sin(i*2.3)*.028, z = -.075 - i*.007
    add(sides,x,y-.055,z,.012,.15,.013)
    for (let n=0;n<8;n++) {
      const a=n*2.399
      const r=.035+(n%4)*.009
      add(leaves,x+Math.cos(a)*.048,y+Math.sin(a)*.024+(n%3)*.014,z+Math.sin(n*1.7)*.016,r*1.16,r*.70,r*.56,true)
    }
  }
  for (const [mat,{geometry,objects}] of groups) {
    const mesh = new T.InstancedMesh(geometry,mat,objects.length)
    mesh.userData.decoration = true
    objects.forEach((o,i)=>mesh.setMatrixAt(i,o.matrix))
    mesh.computeBoundingSphere()
    root.add(mesh)
  }
  const target = [new T.Color(),new T.Color(),new T.Color(),new T.Color()]
  const materials = [walls,sides,glass,leaves]
  return {
    setPalette(p: ReturnType<typeof skyPalette>, phase: DayPhase, immediate: boolean) {
      target[0].set(p.city).lerp(new T.Color(p.bot),phase==='day'?.26:.10)
      target[1].set(p.city).multiplyScalar(.68)
      target[2].set(p.city).lerp(new T.Color(p.litWin),p.litAlpha*.59)
      target[3].set(p.tree)
      if (immediate) materials.forEach((m,i)=>m.color.copy(target[i]))
    },
    tick(dt: number) { materials.forEach((m,i)=>m.color.lerp(target[i],1-Math.exp(-dt*3))) },
    dispose() { parent.remove(root); box.dispose(); sphere.dispose(); materials.forEach(m=>m.dispose()) },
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

  const winVista = createVista(win, false)
  const balcVista = createVista(balc, true)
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
      const previous = lastKey
      lastKey = key
      const palette = skyPalette(snap.dayPhase, snap.condition)
      winVista.setPalette(palette, snap.dayPhase, !previous || opts.reduced)
      balcVista.setPalette(palette, snap.dayPhase, !previous || opts.reduced)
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
    winVista.tick(dt)
    balcVista.tick(dt)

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
      winVista.dispose(); balcVista.dispose()
      winRain.geo.dispose(); winRain.mat.dispose()
      balcRain.geo.dispose(); balcRain.mat.dispose()
      winBird.traverse(n => {
        if (n instanceof T.Mesh) { n.geometry.dispose(); (n.material as T.Material).dispose() }
      })
    },
  }
}
