import { CanvasTexture, SRGBColorSpace } from 'three'

type Context = CanvasRenderingContext2D
export function paint(w: number, h: number, draw: (ctx: Context) => void) {
  const surface = document.createElement('canvas')
  surface.width = w
  surface.height = h
  draw(surface.getContext('2d')!)
  const map = new CanvasTexture(surface)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  return map
}

export function randomSequence(seed: number) {
  return () => ((seed = Math.imul(1664525,seed) + 1013904223 >>> 0) / 4294967296)
}

export function falloff() {
  return paint(128,128, ctx => {
    const g = ctx.createRadialGradient(64,64,0,64,64,64)
    for (const [at, alpha] of [[0,1],[.42,.66],[.7,.2],[1,0]]) g.addColorStop(at,'rgba(255,255,255,'+alpha+')')
    ctx.fillStyle = g
    ctx.fillRect(0,0,128,128)
  })
}

// Static role slates, original artwork for measuring readability at the idle camera.
export function slate(title: string, ratio: number, index: number) {
  const w = 1024, h = Math.round(w / ratio), rand = randomSequence(101 + index)
  return paint(w,h,ctx => {
    const g = ctx.createLinearGradient(0,0,0,h)
    for (const [at,color] of [[0,'#041668'],[.35,'#103dff'],[.68,'#009dff'],[1,'#080951']] as const)
      g.addColorStop(at,color)
    ctx.fillStyle=g
    ctx.fillRect(0,0,w,h)
    ctx.lineWidth=3
    for (let i=0;i<4;i++) {
      ctx.strokeStyle=['#fc73b8','#7eabff','#ffc9e8','#ff6ea3'][i]
      const side = h * (.71-.062*i)
      ctx.strokeRect((w-side)/2,h*.48-side/2,side,side)
    }
    for (let layer=0; layer<5; layer++) {
      ctx.beginPath()
      ctx.moveTo(0,h)
      for(let x=0;x<=w;x+=2){
        const y = .69 + layer*.058 - Math.abs(x/w-.49)*.36 +
          Math.sin(x/71+layer*27+index)*.041 + Math.sin(x/17+layer)*.016 + rand()*.033
        ctx.lineTo(x,y*h)
      }
      ctx.lineTo(w,h)
      ctx.fillStyle=['#2672e8','#1652d1','#122c90','#0b166e','#071153'][layer]
      ctx.fill()
    }
    for(let i=0;i<26000;i++){
      ctx.fillStyle=rand()>.45?'#aeffff21':'#060f4325'
      ctx.fillRect(rand()*w,rand()*h,2,1)
    }
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.font='bold 24px Consolas,monospace'
    ctx.fillStyle='#ecfaff'
    ctx.fillText('0'+index+'    /    M U R Y',w/2,h*.105)
    ctx.font= Math.round(h*.32)+'px Impact, Arial Black, sans-serif'
    ctx.fillStyle='#051f97'
    ctx.fillText(title.toUpperCase(),w/2+5,h*.49+6,w*.84)
    ctx.fillStyle='#94faff'
    ctx.fillText(title.toUpperCase(),w/2,h*.49,w*.84)
    for (let i=0;i<4;i++){
      ctx.fillStyle=['#e6ff35','#ff4896','#eef0ff','#42ffcf'][i]
      ctx.fillRect(466+i*26,h-34,17,15)
    }
  })
}

export function dust() {
  const rand=randomSequence(37)
  return paint(512,320,ctx=>{
    ctx.fillStyle='#f4e7d124'
    ctx.fillRect(0,0,512,320)
    for(let i=0;i<3600;i++){
      ctx.fillStyle=i%9?'#f0e8e084':'#ffffffcc'
      ctx.beginPath()
      ctx.arc(rand()*512,rand()*320,rand()**4*1.65+.3,0,Math.PI*2)
      ctx.fill()
    }
    ctx.strokeStyle='#fff3de18'
    for(let i=0;i<38;i++){
      ctx.lineWidth=rand()*3
      ctx.beginPath()
      ctx.arc(180,450,325+rand()*69,4.38,5.76)
      ctx.stroke()
    }
  })
}

export function poster(n: number) {
  return paint(384,500,c=>{
    c.fillStyle='#e8e4da'
    c.fillRect(0,0,384,500)
    const rand=randomSequence(331+n)
    for(let i=0;i<16500;i++){
      c.fillStyle=rand()<.53?'#41362a12':'#fffaf44d'
      c.fillRect(rand()*384,rand()*500,1+rand(),1)
    }
    c.strokeStyle='#8f8b8b'
    c.lineWidth=2
    c.strokeRect(16,16,352,468)
    c.beginPath()
    c.moveTo(16,16);c.lineTo(368,484)
    c.moveTo(368,16);c.lineTo(16,484)
    c.stroke()
    c.fillStyle='#e8e4da'
    c.fillRect(65,184,254,130)
    c.fillStyle='#302e39'
    c.textAlign='center'
    c.font='bold 36px Consolas, monospace'
    c.fillText('ARTWORK',192,242)
    c.fillText('TO BE ADDED',192,280)
    c.fillRect(16,16,72,56)
    c.fillStyle='white'
    c.font='bold 32px Consolas,monospace'
    c.fillText('0'+n,52,54)
  })
}
