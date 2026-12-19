import {accessoryColors,accessoryDefaults,isAccessory,type AccessoryColors,type AccessoryId} from './state/accessoryColors'
import * as T from 'three'
import {paint} from './textures'
import {power,rows,columns,threshold,type Boot,type Mask,type Paper} from './state/boot'
import type {Desk} from './scene'
import type {WeatherSnapshot} from './env/weatherProvider'
import type {GlbEmissiveBinding} from './scene/glbLoader'
import { positionRightWindowCurtains } from './scene/curtain'

export type Mood = 'late_shift' | 'print_room' | 'after_hours' | 'lights_low'
export interface MoodConfig {
  label: string
  keyColor: string
  keyMult: number
  stackColor: string
  washColor: string
  pinkAccent: string
  cyanAccent: string
  envMult: number
}
export const MOODS: Record<Mood, MoodConfig> = {
  late_shift:  { label: 'LATE SHIFT',  keyColor: '#fff0dc', keyMult: 1.0,  stackColor: '#395bff', washColor: '#273cff', pinkAccent: '#ff408d', cyanAccent: '#62eaff', envMult: 1.0 },
  print_room:  { label: 'PRINT ROOM',  keyColor: '#fff4e6', keyMult: 1.18, stackColor: '#ff5298', washColor: '#ff408d', pinkAccent: '#ff408d', cyanAccent: '#eeff52', envMult: 1.15 },
  after_hours: { label: 'AFTER HOURS', keyColor: '#e0f0e8', keyMult: 0.92, stackColor: '#4be89a', washColor: '#6f42ff', pinkAccent: '#b26bff', cyanAccent: '#54f2a4', envMult: 0.95 },
  lights_low:  { label: 'LIGHTS LOW',  keyColor: '#ffd4a6', keyMult: 0.52, stackColor: '#25399c', washColor: '#1d276b', pinkAccent: '#d44878', cyanAccent: '#428ca8', envMult: 0.55 },
}

export function lighting(desk:Desk){
  const {key,hemi,wash,bounce,stack,notebook,lampLight,winSpill,ceilingLight}=desk.light
  key.position.set(-1.08,1.86,1.06)
  const roomRocker=desk.root.getObjectByName('room_switch_rocker')
  const {shadeMat,rcLeft,rcRight,shapeLeft,shapeRightLeft,shapeRightRight}=desk.roomNodes
  const speakerVolKnob=desk.objects.get('speaker')?.getObjectByName('speaker_volume_knob')
  const speakerInd=desk.objects.get('speaker')?.getObjectByName('speaker_indicator') as T.Mesh<T.BoxGeometry,T.MeshBasicMaterial>|undefined
  const screen=(id:'laptop'|'monitor'|'upper_monitor'|'tablet')=>{
    const glass=desk.objects.get(id)!.getObjectByName('screen_surface') as T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>
    glass.material.transparent=true
    glass.material.depthWrite=false
    const led=glass.parent!.children.at(-1)!
    return {id,glass,led,slate:glass.material.map}
  }
  const screens=[screen('laptop'),screen('monitor'),screen('upper_monitor'),screen('tablet')]
  const refreshSlates=()=>{
    for(const item of screens){
      const m=item.glass.material.map
      if(m&&m!==startup)item.slate=m
    }
  }
  const startup=paint(640,400,c=>{
    c.fillStyle='#080e18';c.fillRect(0,0,640,400)
    c.textAlign='center';c.fillStyle='#72ffb5';c.font='90px Impact, sans-serif';c.fillText('M / 01',320,216)
    c.font='bold 20px monospace';c.fillText('M U R Y   +   S Y S T E M',320,260)
    for(let n=0;n<8;n++)c.fillRect(253+n*17,298,12,5)
  })
  const dust=desk.masks.map(node=>{
    const plane=node.getObjectByName('dust_mask') as T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>
    const texture=plane.material.map!
    const layer=texture.image as HTMLCanvasElement
    const ctx=layer.getContext('2d')!
    const source=ctx.getImageData(0,0,layer.width,layer.height)
    const id=node.userData.id as Mask
    let size=0
    function erase(tiles:ReadonlySet<number>){
      if(size===tiles.size)return
      if(!tiles.size)ctx.putImageData(source,0,0)
      ctx.save()
      ctx.globalCompositeOperation='destination-out'
      const w=layer.width/columns,h=layer.height/rows
      ctx.beginPath()
      for(const n of tiles){
        const x=(n%columns+.5)*w,y=(rows-.5-Math.floor(n/columns))*h
        ctx.moveTo(x+w,y);ctx.ellipse(x,y,.84*w,.84*h,0,0,Math.PI*2)
      }
      ctx.fill();ctx.restore();texture.needsUpdate=true;size=tiles.size
    }
    return {id,node,plane,erase}
  })
  const clock=desk.objects.get('clock')!.getObjectByName('clock_face')!
  const rgb:{mat:T.MeshBasicMaterial,color:T.Color,accessory?:AccessoryId}[]=[]
  const green=(desk.objects.get('laptop')!.getObjectByName('key_deck')!.children[0] as T.Mesh<T.BoxGeometry,T.MeshBasicMaterial>).material
  desk.root.traverse(o=>{
    if(!(o instanceof T.Mesh)||(!isAccessory(o.userData.accessoryAccent)&&o.material.userData?.type!=='lit')||o.material===green)return
    rgb.push({mat:o.material,color:o.material.color.clone(),accessory:isAccessory(o.userData.accessoryAccent)?o.userData.accessoryAccent:undefined})
  })
  const tracks=new Map<string,{from:number,to:number,value:number,start:number}>()
  const roomSwitches=(['switch_room','switch_laptop','switch_monitors','switch_tablet'] as const).map(id=>
    (desk.root.getObjectByName(id) as T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>|undefined)?.material)
  const palette=Object.fromEntries(Object.entries(MOODS).map(([id,c])=>[id,{
    key:new T.Color(c.keyColor),pink:new T.Color(c.pinkAccent),cyan:new T.Color(c.cyanAccent),
  }])) as Record<Mood,{key:T.Color,pink:T.Color,cyan:T.Color}>
  let moving=false, curtainsMoving=false, lastRight=NaN, lastBalcony=NaN
  function update(
    s:Boot,
    reduced:boolean,
    now:number,
    glbEmissives:GlbEmissiveBinding[]=[],
    threeScene?:T.Scene,
    mood:Mood='late_shift',
    brightness=1.0,
    roomLightOn=true,
    lampOn=false,
    rightCurtainOpen=true,
    balconyOpen=false,
    speakerPlaying=false,
    speakerVolume=0.65,
    spillColor='#7fa4ff',
    spillMult=0.6,
    glbSpeakerVolKnob?:T.Object3D,
    sky?:Pick<WeatherSnapshot,'dayPhase'|'condition'>,
    accessories:AccessoryColors=accessoryDefaults,
  ){
    moving=false
    const p=power(s)
    const effectiveRoom=s.phase==='explore'?roomLightOn:p.room
    const cfg=MOODS[mood]
    const bright=Math.max(0.25,Math.min(1.5,brightness))
    function fade(id:string,on:boolean,ms=270){
      const to=Number(on)
      let t=tracks.get(id)
      if(!t||t.to!==to){
        const from=t?.value??to
        t={from,to,value:from,start:now}
        tracks.set(id,t)
      }
      const immediate=reduced||!p.room
      const u=immediate?1:Math.min(1,(now-t.start)/ms)
      t.value=t.from+(to-t.from)*(1-(1-u)**3)
      if(u<1&&t.from!==to)moving=true
      return t.value
    }
    const room=fade('room',effectiveRoom,260),bank=fade('bank',p.monitor),lap=fade('keys',p.laptop,390)
    const lamp=fade('lamp',s.phase==='explore'&&lampOn,240)
    const rCurt=fade('rightCurtain',s.phase==='explore'?rightCurtainOpen:true,760)
    const bCurt=fade('balcony',s.phase==='explore'?balconyOpen:false,760)
    curtainsMoving=rCurt!==lastRight||bCurt!==lastBalcony
    lastRight=rCurt;lastBalcony=bCurt
    // Animate right window curtains smoothly
    positionRightWindowCurtains(rcLeft,rcRight,rCurt)
    shapeRightLeft(rCurt);shapeRightRight(rCurt)
    winSpill.color.set(spillColor)
    winSpill.intensity=(0.06+0.48*rCurt*spillMult)*Math.max(0.25,Number(effectiveRoom))+desk.roomNodes.daylight.update(sky,rCurt)
    // Translate the opaque panel without shrinking or bending it.
    shapeLeft(bCurt)
    // Update physical speaker volume knob rotation & live playing indicator
    const knobRotY=T.MathUtils.degToRad(-135+speakerVolume*270)
    if(speakerVolKnob)speakerVolKnob.rotation.y=knobRotY
    if(glbSpeakerVolKnob)glbSpeakerVolKnob.rotation.y=knobRotY
    if(speakerInd)speakerInd.material.color.set(speakerPlaying?'#54ff78':'#333848')
    const moodWeight=s.phase==='explore'?1:0
    const kMult=1+(cfg.keyMult*bright-1)*moodWeight
    ceilingLight.diffuser.emissiveIntensity=room*1.42
    ceilingLight.spill.intensity=room*3.8
    if(roomRocker)roomRocker.rotation.x=T.MathUtils.lerp(-.095,.095,room)
    key.intensity=room*2.00*kMult
    key.color.set('#ffe1be').lerp(palette[mood].key,bank)
    hemi.intensity=0.27+room*0.67
    lampLight.intensity=lamp*1.36
    shadeMat.emissiveIntensity=0.04+lamp*1.35
    if(threeScene){
      threeScene.environmentIntensity=(0.055+room*0.19+lamp*0.07)*(1+(cfg.envMult*bright-1)*moodWeight)
    }
    clock.visible=s.phase==='explore'||p.tablet
    ;(stack.material as T.MeshBasicMaterial).color.set(cfg.stackColor)
    stack.material.opacity=.47*bank*(1+(bright-1)*0.5*moodWeight)
    notebook.material.opacity=.27*lap
    stack.visible=stack.material.opacity>.002
    notebook.visible=notebook.material.opacity>.002
    ;(wash.material as T.MeshBasicMaterial).color.set(cfg.washColor)
    wash.material.opacity=.62*bank*(1+(bright-1)*0.35*moodWeight)
    bounce.material.opacity=.30*bank
    green.color.set('#54f2a4').multiplyScalar(lap)
    const rgbLevel=fade('rgb',s.phase==='explore'||p.tablet)*(0.25+(bright-0.25)*1.1)
    const {pink:pinkCol,cyan:cyanCol}=palette[mood]
    for(const {mat,color,accessory} of rgb){
      const tint=accessory&&accessories[accessory]
      if(tint&&s.phase==='explore')mat.color.set(accessoryColors[tint]).multiplyScalar(tint==='off'?1:rgbLevel)
      else mat.color.copy(color).multiplyScalar(rgbLevel)
    }
    for(const b of glbEmissives){
      if(b.role==='lamp_shade'){
        b.material.emissive.copy(b.baseEmissive)
        b.material.emissiveIntensity=0.04+lamp*1.45
        continue
      }
      if(b.role==='speaker_led'){
        const col=speakerPlaying?'#54ff78':'#333848'
        b.material.emissive.set(col)
        b.material.color.set(col)
        b.material.emissiveIntensity=speakerPlaying?2.6:0.15
        continue
      }
      const level=b.role==='laptop_keys'?lap:b.role==='bank_led'?bank:rgbLevel
      const tint=b.accessory&&accessories[b.accessory]
      if(tint&&s.phase==='explore'){
        b.material.color.set(accessoryColors[tint])
        b.material.emissive.set(accessoryColors[tint])
        b.material.emissiveIntensity=tint==='off'?0:b.baseIntensity*rgbLevel
        continue
      }
      if(b.role==='rgb_pink'){
        b.material.emissive.copy(pinkCol)
        b.material.color.copy(pinkCol)
      }else if(b.role==='rgb_cyan'||b.role==='keyboard_rgb'){
        const targetCol=moodWeight?cyanCol:b.baseEmissive
        b.material.emissive.copy(targetCol)
        if(b.role==='rgb_cyan')b.material.color.copy(targetCol)
      }else b.material.emissive.copy(b.baseEmissive)
      b.material.emissiveIntensity=b.baseIntensity*level
    }
    // Keep screens present for their short power-down fade instead of hiding
    // them on the first switch frame.
    for(const item of screens){
      const {id,glass,led}=item
      led.visible=p[id]
      if(glass.material.map&&glass.material.map!==startup&&glass.material.map!==item.slate)refreshSlates()
      glass.material.map=id==='laptop'&&s.phase==='laptop_booting'?startup:item.slate
      glass.material.opacity=fade(id,p[id],id==='laptop'?400:280)
      glass.visible=glass.material.opacity>.002
    }
    for(const item of desk.setup)item.visible=!s.removed.has(item.userData.id as Paper)
    for(const {id,node,plane,erase} of dust){
      const tiles=s.tiles[id],dirty=tiles.size<threshold
      if(dirty)erase(tiles)
      plane.material.opacity=fade(id,dirty,240)
      node.visible=plane.material.opacity>0
    }
    roomSwitches[0]?.color.setScalar(.95)
    roomSwitches[1]?.color.setScalar(p.laptop?.95:.17)
    roomSwitches[2]?.color.setScalar(p.monitor?.95:.17)
    roomSwitches[3]?.color.setScalar(p.tablet?.95:.17)
    return moving
  }
  return {update,shadowGeometryChanged:()=>curtainsMoving,dispose(){
    screens[0].glass.material.map=screens[0].slate
    startup.dispose()
  }}
}
