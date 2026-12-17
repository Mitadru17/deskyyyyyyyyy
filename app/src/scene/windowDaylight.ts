import * as T from 'three'
import {group,type Kit} from '../kit'
import {paint} from '../textures'
import type {DayPhase, WeatherSnapshot} from '../env/weatherProvider'

type Sky=Pick<WeatherSnapshot,'dayPhase'|'condition'>
type Corner={x:number,z:number,u:number,v:number}
type Receiver={y:number;bounds:[number,number,number,number]}
const floor:Receiver={y:-.738,bounds:[-3.40,3.61,-.47,5.0]}
const desk:Receiver={y:.0055,bounds:[-1.066,1.066,-.454,.437]}
const sun={
  dawn:{direction:[-.48,-.66,1],color:'#f6c69e',strength:.26},
  day:{direction:[-.66,-.89,1],color:'#ffedc7',strength:.27},
  dusk:{direction:[-.69,-.69,1],color:'#e8a17a',strength:.22},
} as const

function stopAt(vertices:Corner[],axis:'x'|'z',edge:number,sign:number){
  const out:Corner[]=[]
  for(let i=0;i<vertices.length;i++){
    const a=vertices[i],b=vertices[(i+1)%vertices.length]
    const aIn=(a[axis]-edge)*sign>=0,bIn=(b[axis]-edge)*sign>=0
    if(aIn)out.push(a)
    if(aIn!==bIn){
      const t=(edge-a[axis])/(b[axis]-a[axis])
      out.push({x:T.MathUtils.lerp(a.x,b.x,t),z:T.MathUtils.lerp(a.z,b.z,t),
        u:T.MathUtils.lerp(a.u,b.u,t),v:T.MathUtils.lerp(a.v,b.v,t)})
    }
  }
  return out
}
function projected(window:T.Object3D,receiver:Receiver,direction:readonly [number,number,number],host:T.Object3D){
  // Stay just inside the actual jambs, using pane coordinates rather than a tinted overlay.
  const corner=[[-.217,-.383,0,0],[.217,-.383,1,0],[.217,.383,1,1],[-.217,.383,0,1]]
  let poly=corner.map(([x,y,u,v])=>{
    const p=window.localToWorld(new T.Vector3(x,y,.016))
    const t=(receiver.y-p.y)/direction[1]
    return {x:p.x+t*direction[0],z:p.z+t*direction[2],u,v}
  })
  const [xmin,xmax,zmin,zmax]=receiver.bounds
  poly=stopAt(stopAt(stopAt(stopAt(poly,'x',xmin,1),'x',xmax,-1),'z',zmin,1),'z',zmax,-1)
  const pos=poly.flatMap(q=>host.worldToLocal(new T.Vector3(q.x,receiver.y,q.z)).toArray())
  const uv=poly.flatMap(q=>[q.u,q.v])
  const index:number[]=[]
  for(let i=1;i<poly.length-1;i++)index.push(0,i+1,i)
  const shape=new T.BufferGeometry()
  shape.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  shape.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  shape.setIndex(index)
  return shape
}
function mask(){
  return paint(128,192,ctx=>{
    ctx.fillStyle='white';ctx.fillRect(0,0,128,192)
    ctx.globalCompositeOperation='destination-out'
    const fade=(x:number,y:number,xx:number,yy:number,w:number,h:number)=>{
      const g=ctx.createLinearGradient(x,y,xx,yy)
      g.addColorStop(0,'#000');g.addColorStop(1,'#0000')
      ctx.fillStyle=g;ctx.fillRect(Math.min(x,xx),Math.min(y,yy),w,h)
    }
    fade(0,0,11,0,11,192);fade(128,0,117,0,11,192)
    fade(0,0,0,14,128,14);fade(0,192,0,178,128,14)
    // Narrow soft shadows from the vertical mullion and upper transom.
    let g=ctx.createLinearGradient(58,0,70,0)
    g.addColorStop(0,'#0000');g.addColorStop(.45,'#000b');g.addColorStop(.55,'#000b');g.addColorStop(1,'#0000')
    ctx.fillStyle=g;ctx.fillRect(58,0,12,192)
    g=ctx.createLinearGradient(0,50,0,72)
    g.addColorStop(0,'#0000');g.addColorStop(.42,'#000b');g.addColorStop(.56,'#000b');g.addColorStop(1,'#0000')
    ctx.fillStyle=g;ctx.fillRect(0,50,128,22)
    ctx.globalCompositeOperation='source-over'
  })
}
function weatherGain(condition:Sky['condition']){
  switch(condition){
    case 'clear':return 1
    case 'partly_cloudy':return .69
    case 'unknown':return .52
    case 'overcast':return .25
    default:return .12
  }
}

export function addWindowDaylight(k:Kit,parent:T.Object3D,window:T.Object3D){
  const root=group(parent,'window_projected_daylight',[0,0,0])
  root.visible=false;root.userData.decoration=true;root.userData.roomExtent=true
  const m=new T.MeshBasicMaterial({map:mask(),transparent:true,depthWrite:false,opacity:0,toneMapped:false,blending:T.AdditiveBlending})
  const floorPool=k.mesh(root,new T.BufferGeometry(),[0,0,0],m,'lit')
  floorPool.name='right_window_sun_on_floor'
  const deskPool=k.mesh(root,new T.BufferGeometry(),[0,0,0],m,'lit')
  deskPool.name='right_window_sun_on_desk'
  let lastPhase:DayPhase|undefined
  return {root,floorPool,deskPool,update(sky:Sky|undefined,opening:number){
    const phase=sky?.dayPhase??'night'
    if(!sky||phase==='night'||opening<=.002){
      root.visible=false
      return 0
    }
    const preset=sun[phase]
    if(phase!==lastPhase){
      floorPool.geometry.dispose()
      deskPool.geometry.dispose()
      floorPool.geometry=projected(window,floor,preset.direction,root)
      deskPool.geometry=projected(window,desk,preset.direction,root)
      floorPool.visible=floorPool.geometry.getAttribute('position').count>0
      deskPool.visible=deskPool.geometry.getAttribute('position').count>0
      m.color.set(preset.color)
      lastPhase=phase
    }
    const gain=weatherGain(sky.condition)*T.MathUtils.smoothstep(opening,0,1)
    root.visible=gain>.002
    m.opacity=preset.strength*gain
    return .16*gain
  }}
}
