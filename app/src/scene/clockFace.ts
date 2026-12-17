import * as T from 'three'
import type {Desk} from '../scene'
import {conditionLabel,weatherStore} from '../env/weatherProvider'

const timeFmt=new Intl.DateTimeFormat('en-IN',{
  timeZone:'Asia/Kolkata',
  hour:'2-digit',
  minute:'2-digit',
  hourCycle:'h23',
})

const dateFmt=new Intl.DateTimeFormat('en-IN',{
  timeZone:'Asia/Kolkata',
  weekday:'short',
  day:'2-digit',
  month:'short',
  year:'numeric',
})

export function formatBengaluru(now=new Date()){
  return {
    time:timeFmt.format(now),
    date:dateFmt.format(now).toUpperCase(),
  }
}

export function mountClockFace(desk:Desk,onUpdate:()=>void){
  const host=desk.objects.get('clock')
  const face=host?.getObjectByName('clock_face') as T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>|undefined
  if(!face)return {dispose:()=>{}}

  const prevMap=face.material.map
  const prevZ=face.position.z
  face.position.z=0.0286

  const canvas=document.createElement('canvas')
  canvas.width=512
  canvas.height=208
  const ctx=canvas.getContext('2d')
  if(!ctx){face.position.z=prevZ;return {dispose:()=>{}}}
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=4

  face.material.map=texture
  face.material.needsUpdate=true

  let last=''

  function draw(){
    if(!ctx)return
    const {time,date}=formatBengaluru()
    const w=weatherStore.getSnapshot()
    const weatherText=w.tempC!==null?`${w.tempC}°C · ${w.status==='stale'?'LAST KNOWN':w.status==='fixture'?'TEST':conditionLabel(w.condition)}`:'TEMP — / UNAVAILABLE'
    const key=time+'|'+date+'|'+weatherText
    if(key===last)return
    last=key
    ctx.fillStyle='#090d12'
    ctx.fillRect(0,0,512,208)
    ctx.strokeStyle='#1d2b36'
    ctx.lineWidth=4
    ctx.strokeRect(6,6,500,196)
    ctx.fillStyle='#8aa2b8'
    ctx.font='700 21px Consolas, monospace'
    ctx.textAlign='left'
    ctx.fillText('BENGALURU · IST',22,36)
    ctx.textAlign='right'
    ctx.fillStyle=w.tempC!==null?'#62eaff':'#ff6b9d'
    ctx.fillText(weatherText,490,36,260)
    ctx.textAlign='center'
    ctx.fillStyle='#d8ff4f'
    ctx.font='900 108px Consolas, monospace'
    ctx.fillText(time,256,144)
    ctx.fillStyle='#94a8bb'
    ctx.font='700 20px Consolas, monospace'
    ctx.fillText(date+' · UTC+05:30',256,186)
    texture.needsUpdate=true
    onUpdate()
  }

  draw()
  const onVisible=()=>{if(!document.hidden)draw()}
  document.addEventListener('visibilitychange',onVisible)
  const unsub=weatherStore.subscribe(draw)
  const timer=window.setInterval(draw,15000)

  return {
    dispose(){
      unsub()
      document.removeEventListener('visibilitychange',onVisible)
      window.clearInterval(timer)
      face.position.z=prevZ
      face.material.map=prevMap
      face.material.needsUpdate=true
      texture.dispose()
    },
  }
}
