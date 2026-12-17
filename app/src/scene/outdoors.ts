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
  if (balcony) { root.position.set(0,0,-.456); root.scale.x=1.36 }
  root.name = balcony ? 'balcony_depth_layers' : 'window_residential_depth_layers'
  parent.add(root)
  const walls = new T.MeshBasicMaterial()
  const sides = new T.MeshBasicMaterial()
  const glass = new T.MeshBasicMaterial()
  const leaves = new T.MeshBasicMaterial()
  const box = new T.BoxGeometry()
  const sphere = new T.IcosahedronGeometry(1, 2)
  const groups = new Map<T.Material, { geometry: T.BufferGeometry; objects: T.Object3D[]; tints: string[] }>()
  function add(material: T.Material, x: number, y: number, z: number, w: number, h: number, d: number, leaf = false, tint = '#ffffff') {
    const o = new T.Object3D()
    o.position.set(x, y, z)
    o.scale.set(w, h, d)
    o.rotation.z = leaf ? Math.sin(x * 42) * .35 : 0
    o.updateMatrix()
    if (!groups.has(material)) groups.set(material, { geometry: leaf ? sphere : box, objects: [], tints: [] })
    const batch = groups.get(material)!
    batch.objects.push(o)
    batch.tints.push(tint)
  }
  // Residential terraces: cream/rendered concrete, pastel infill, deep sunshades,
  // narrow balcony bays and rooftop tanks. Both views are Bengaluru-inspired, not maps.
  const buildings = balcony
    ? [[-.28,.29,.13],[-.12,.23,.12],[.025,.34,.16],[.20,.29,.13],[.34,.19,.11]]
    : [[-.31,.26,.12],[-.185,.34,.14],[-.025,.23,.12],[.12,.32,.15],[.28,.27,.13]]
  const facadeTints=['#efcead','#e1d2b8','#e9bab1','#bad4cd','#d9d4c2']
  for (const [i, [x, h, w]] of buildings.entries()) {
    const y = -.27 - (i%3)*.021, z = i % 2 ? -.141 : -.162
    add(sides,x,y+h/2,z,w,h,.038)
    add(walls,x-.004,y+h/2,z+.019,w-.006,h,.005,false,facadeTints[i])
    add(walls,x,y+h+.008,z+.005,w+.008,.015,.046,false,'#c7bdb0')
    add(sides,x,y+h-.005,z+.027,w,.006,.014)
    if (i===1 || i===3) {
      add(walls,x-w*.23,y+h+.026,z+.001,.033,.035,.026,false,'#bfaa9b')
      add(sides,x+w*.20,y+h+.018,z+.003,.026,.023,.022,false,'#9c998e')
    }
    // Counter-sunk stair window and a shaded balcony stack break the grid.
    const stair=x+(i%2?.31:-.32)*w
    add(sides,stair,y+h/2,z+.024,.014,h-.035,.004,false,'#ababa0')
    for (let floor=0;floor<Math.floor((h-.025)/.049);floor++) {
      const py=y+h-.035-floor*.049, bay=x+(i%2?-.11:.10)*w
      add(sides,bay,py,z+.024,w*.53,.032,.003)
      add(glass,bay-.009,py,z+.027,.012,.025,.002,false,(i+floor)%3===0?'#fff4d8':'#8a98a1')
      add(glass,bay+.009,py,z+.027,.012,.025,.002,false,'#b9c4c4')
      add(walls,bay,py+.019,z+.033,w*.62,.005,.019,false,'#d0c7bb')
      add(walls,bay,py-.017,z+.038,w*.57,.006,.022,false,'#d5c4b9')
      add(sides,bay,py-.008,z+.048,w*.51,.009,.002,false,'#aaa49d')
    }
  }
  for (const [i,x] of (balcony ? [-.31,.08,.29] : [-.29,-.12,.15,.33]).entries()) {
    const y = -.30 + Math.sin(i*2.3)*.028, z = -.075 - i*.007
    add(sides,x,y-.055,z,.012,.15,.013)
    for (let n=0;n<8;n++) {
      const a=n*2.399
      const r=.035+(n%4)*.009
      add(leaves,x+Math.cos(a)*.048,y+Math.sin(a)*.024+(n%3)*.014,z+Math.sin(n*1.7)*.016,r*1.16,r*.70,r*.56,true,['#b3b686','#8caa8d','#bbc59b'][n%3])
    }
  }
  const instanceTint = new T.Color()
  for (const [mat,{geometry,objects,tints}] of groups) {
    const mesh = new T.InstancedMesh(geometry,mat,objects.length)
    mesh.userData.decoration = true
    objects.forEach((o,i)=>{mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,instanceTint.set(tints[i]))})
    mesh.computeBoundingSphere()
    root.add(mesh)
  }
  const target = [new T.Color(),new T.Color(),new T.Color(),new T.Color()]
  const materials = [walls,sides,glass,leaves]
  return {
    setPalette(p: ReturnType<typeof skyPalette>, phase: DayPhase, immediate: boolean) {
      target[0].set(p.city).lerp(new T.Color(p.bot),phase==='day'?.68:.21)
      target[1].set(p.city).lerp(new T.Color(p.bot),phase==='day'?.27:.06)
      target[2].set(p.city).lerp(new T.Color(p.litWin),p.litAlpha*.59)
      target[3].set(p.tree).lerp(new T.Color(p.bot),phase==='day'?.14:.03)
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
  const root = new T.Group()
  root.name = 'window_rock_dove'
  root.userData.decoration = true
  const slate = new T.MeshStandardMaterial({ color:'#546274', roughness:.84 })
  const head = new T.MeshStandardMaterial({ color:'#354e5e', roughness:.78 })
  const ink = new T.MeshStandardMaterial({ color:'#1f2834', roughness:.85 })
  const feet = new T.MeshStandardMaterial({ color:'#865959', roughness:.85 })
  const bodyGeo = new T.SphereGeometry(1,12,8)
  function ellipsoid(material:T.Material, x:number,y:number,z:number, sx:number,sy:number,sz:number) {
    const mesh = new T.Mesh(bodyGeo,material)
    mesh.position.set(x,y,z); mesh.scale.set(sx,sy,sz); root.add(mesh); return mesh
  }
  ellipsoid(slate,-.004,.017,0,.021,.011,.012)
  const neck = ellipsoid(head,.011,.025,0,.009,.012,.008); neck.rotation.z=-.48
  const crown = ellipsoid(head,.018,.034,0,.0075,.007,.0075)
  ellipsoid(ink,-.024,.015,0,.013,.004,.006).rotation.z=.17
  const beak=new T.Mesh(new T.ConeGeometry(.0026,.007,8),ink)
  beak.position.set(.027,.033,0); beak.rotation.z=-Math.PI/2; root.add(beak)
  for(const side of [-1,1]){
    ellipsoid(ink,.021,.036,side*.006,.0015,.0015,.0015)
    ellipsoid(feet,.002,.005,side*.005,.0012,.006,.0013)
    ellipsoid(feet,.004,.001,side*.005,.004,.001,.0017)
  }
  const wings = [-1,1].map(side=>{
    const pivot = new T.Group(); pivot.position.set(.003,.018,side*.0075); root.add(pivot)
    const wing = new T.Mesh(bodyGeo,ink)
    wing.scale.set(.019,.004,.012); wing.position.set(-.006,0,side*.006)
    pivot.add(wing); return pivot
  })
  root.visible=false
  return {root,crown,wings,dispose(){bodyGeo.dispose();beak.geometry.dispose();for(const mat of [slate,head,ink,feet])mat.dispose()}}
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

  const bird = createBirdMesh()
  const winBird = bird.root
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

    // It is already perched on first reveal, and roosts instead of flying after dark.
    const birdWeather = !rainy && !opts.hidden && opts.rightOpen
    const roosting = opts.reduced || snap.dayPhase === 'night'
    if (birdWeather && animateWeather && !roosting) birdClock += dt
    const cycle = (birdClock+1.0) % 27
    winBird.visible = birdWeather && (roosting || cycle < 8.2)
    if (winBird.visible) {
      const enter = roosting ? 1 : T.MathUtils.smoothstep(cycle,0,.95)
      const leave = roosting ? 0 : T.MathUtils.smoothstep(cycle,6.7,8.2)
      const flight = Math.max(1-enter,leave)
      winBird.position.set(-.135-(1-enter)*.145+leave*.37,-.389+flight*.090,-.024-flight*.035)
      winBird.rotation.y = -.28 + (roosting ? 0 : Math.sin(cycle*1.2)*.10)
      bird.crown.rotation.z = roosting ? 0 : Math.sin(cycle*2.1)*.09
      bird.wings.forEach((wing,i)=>{wing.rotation.x=(i===0?-1:1)*flight*(.23+.45*Math.sin(cycle*27))})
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
      win.remove(winBird)
      bird.dispose()
    },
  }
}
