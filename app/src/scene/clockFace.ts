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

export function analogAngles(now:Date,time:string){
  const [hour,minute]=time.split(':').map(Number)
  const second=now.getUTCSeconds()
  const turn=2*Math.PI
  return [((hour%12)+minute/60+second/3600)/12*turn,
    (minute+second/60)/60*turn,second/60*turn]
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
    const now=new Date()
    const {time,date}=formatBengaluru(now)
    const w=weatherStore.getSnapshot()
    const weatherText=w.tempC!==null?`${w.tempC}°C · ${w.status==='stale'?'LAST KNOWN':w.status==='fixture'?'TEST':conditionLabel(w.condition)}`:'TEMP — / UNAVAILABLE'
    const key=time+'|'+now.getUTCSeconds()+'|'+date+'|'+weatherText
    if(key===last)return
    last=key
    ctx.fillStyle='#090d12'
    ctx.fillRect(0,0,512,208)
    ctx.strokeStyle='#1d2b36'
    ctx.lineWidth=4
    ctx.strokeRect(6,6,500,196)
    const x=107,y=104
    ctx.save()
    ctx.translate(x,y)
    ctx.strokeStyle='#334659'
    ctx.lineWidth=2
    ctx.beginPath();ctx.arc(0,0,78,0,2*Math.PI);ctx.stroke()
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6
      ctx.strokeStyle=i%3===0?'#a6bccc':'#668094'
      ctx.beginPath();ctx.moveTo(Math.sin(a)*66,-Math.cos(a)*66)
      ctx.lineTo(Math.sin(a)*72,-Math.cos(a)*72);ctx.stroke()
    }
    const [hour,minute,second]=analogAngles(now,time)
    const hand=(angle:number,length:number,width:number,color:string)=>{
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round'
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.sin(angle)*length,-Math.cos(angle)*length);ctx.stroke()
    }
    hand(hour,42,6,'#d8ff4f')
    hand(minute,58,4,'#d8ff4f')
    hand(second,64,2,'#62eaff')
    ctx.fillStyle='#e6f4f6'
    ctx.beginPath();ctx.arc(0,0,4.5,0,2*Math.PI);ctx.fill()
    ctx.restore()
    ctx.fillStyle='#94a8bb'
    ctx.textAlign='left'
    ctx.font='700 20px Consolas, monospace'
    ctx.fillText('BENGALURU · IST',207,46,282)
    ctx.fillStyle='#d8ff4f'
    ctx.font='900 68px Consolas, monospace'
    ctx.fillText(time,202,112,282)
    ctx.fillStyle='#94a8bb'
    ctx.font='700 19px Consolas, monospace'
    ctx.fillText(date,207,150,282)
    ctx.fillStyle=w.tempC!==null?'#62eaff':'#ff6b9d'
    ctx.fillText(weatherText,207,181,282)
    texture.needsUpdate=true
    onUpdate()
  }

  draw()
  const onVisible=()=>{if(!document.hidden)draw()}
  document.addEventListener('visibilitychange',onVisible)
  const unsub=weatherStore.subscribe(draw)
  const timer=window.setInterval(draw,1000)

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
