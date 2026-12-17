import { BoxGeometry, CanvasTexture, DoubleSide, Group, Matrix4, Mesh, MeshStandardMaterial, Plane, PlaneGeometry, RepeatWrapping, SRGBColorSpace, TorusGeometry, Vector3, type Object3D, type Ray } from 'three'

import type { Mask, UV } from '../state/boot'

type WipeSurface={id:Mask,surface:Object3D}
export type WipeContact=WipeSurface&{uv:UV}

/** Hit the surface under the pointer, not an infinite extension of the last screen. */
export function wipeAtRay(ray:Ray,screens:readonly WipeSurface[],tolerance:number):WipeContact|undefined{
  const center=new Vector3(),normal=new Vector3(),point=new Vector3(),plane=new Plane()
  let contact:WipeContact|undefined,bestGap=Infinity,bestDistance=Infinity
  for(const screen of screens){
    const {surface}=screen
    surface.getWorldPosition(center)
    normal.set(0,0,1).transformDirection(surface.matrixWorld)
    plane.setFromNormalAndCoplanarPoint(normal,center)
    if(!ray.intersectPlane(plane,point))continue
    const distance=point.distanceToSquared(ray.origin)
    surface.worldToLocal(point)
    const gap=Math.max(0,Math.abs(point.x)-.5,Math.abs(point.y)-.5)
    if(gap>tolerance||gap>bestGap||(gap===bestGap&&distance>=bestDistance))continue
    contact={...screen,uv:{x:point.x+.5,y:point.y+.5}}
    bestGap=gap;bestDistance=distance
  }
  return contact
}

export function wipeFrom(previous:WipeContact|undefined,contact:WipeContact){
  return previous?.id===contact.id?previous.uv:contact.uv
}

const HAND_FRONT=.54, HAND_CLEAR=.13
const smooth=(x:number)=>x*x*(3-2*x)

/** Keep the carried cloth in front of the desk, even when the finger points below it. */
export function clothHand(ray:Ray,out:Vector3){
  const travel=(HAND_FRONT-ray.origin.z)/ray.direction.z
  ray.at(Number.isFinite(travel)&&travel>0?travel:.42,out)
  out.z=Math.max(HAND_FRONT,out.z)
  out.y=Math.max(HAND_CLEAR,out.y)
  return out
}

/** Raise the cloth at the front edge before travelling in over the desktop. */
export function clothRoute(from:Vector3,to:Vector3,t:number,out:Vector3){
  if(from.y>=HAND_CLEAR-1e-5&&to.y>=HAND_CLEAR-1e-5)return out.lerpVectors(from,to,smooth(t))
  const departing=from.y<to.y
  const low=departing?from:to,high=departing?to:from
  const lift=new Vector3(low.x,HAND_CLEAR,Math.max(low.z,HAND_FRONT))
  const rise=lift.distanceTo(low),reach=lift.distanceTo(high)
  const first=Math.max(.30,Math.min(.65,rise/Math.max(1e-6,rise+reach)))
  const u=departing?t:1-t
  return u<first?out.lerpVectors(low,lift,smooth(u/first)):out.lerpVectors(lift,high,smooth((u-first)/(1-first)))
}

export function minibarClothHome(root:Object3D){
  const minibar=root.getObjectByName('lounge_minibar')
  return minibar?.localToWorld(new Vector3(-.225,.728,.112))
}

export function createWipeCloth(root:Object3D,home?:Vector3,animate?:()=>void,restOnShelf=false){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=64
  const ctx=canvas.getContext('2d')!
  ctx.fillStyle='#708377';ctx.fillRect(0,0,64,64)
  for(let y=0;y<64;y+=2)for(let x=0;x<64;x+=4){
    ctx.fillStyle=((x/4+y/2)%2===0)?'#8b9d8c':'#50695a'
    ctx.fillRect(x,y,3,1.3)
  }
  const fabric=new CanvasTexture(canvas)
  fabric.colorSpace=SRGBColorSpace
  fabric.wrapS=fabric.wrapT=RepeatWrapping
  fabric.repeat.set(4,4)
  const mat=new MeshStandardMaterial({color:'#9ab3a0',map:fabric,roughness:.98,side:DoubleSide})
  const seam=new MeshStandardMaterial({color:'#b3c4ae',roughness:1,side:DoubleSide})
  const pad=new PlaneGeometry(.092,.065,16,12)
  const pos=pad.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i)
    const u=x/.046,v=y/.0325
    pos.setXYZ(i,x*(1-.075*v*v)+.004*Math.sin(v*2.5),y*(1-.060*u*u),
      .0026*Math.cos(u*5.4-v*4)+.004*(u*u+v*v))
  }
  pad.computeVertexNormals()
  // A thin folded hem catches monitor light without resembling an on-screen icon.
  const hem=new PlaneGeometry(.088,.0023)
  const patch=new Mesh(pad,mat), stitch=new Mesh(hem,seam)
  stitch.position.set(0,-.028,.010)
  const tip=new Group(), cloth=new Group()
  tip.add(patch,stitch)
  cloth.add(tip)
  cloth.name='microfiber cloth'
  cloth.visible=false
  const steel=new MeshStandardMaterial({color:'#6c6457',roughness:.45,metalness:.73})
  const bracket=new Mesh(new BoxGeometry(.032,.042,.015),steel)
  const hook=new Mesh(new TorusGeometry(.015,.0033,8,23,Math.PI*1.4),steel)
  hook.rotation.z=.60
  if(home&&!restOnShelf){
    bracket.position.copy(home).add(new Vector3(0,.073,-.014))
    hook.position.copy(home).add(new Vector3(0,.058,.002))
    root.add(bracket,hook)
  }
  root.add(cloth)
  const hangingRotation=cloth.quaternion.clone().setFromEuler(cloth.rotation.set(restOnShelf?-Math.PI/2:-.11,restOnShelf?0:.07,restOnShelf?.16:-.18))
  const target=new Vector3(), source=new Vector3(), point=new Vector3()
  const startRotation=cloth.quaternion.clone(),desired=cloth.quaternion.clone()
  const returnScale=restOnShelf?1.6:1.48
  let mode:'hook'|'hand'|'parked'|'screen'='hook', frameId=0, started=0, initialScale=1.48, finalScale=1.48
  const aim=new Group()
  let disposed=false
  function tick(now:number){
    frameId=0
    const t=Math.min(1,Math.max(0,(now-started)/310))
    cloth.position.copy(t===1?target:clothRoute(source,target,t,point))
    cloth.quaternion.slerpQuaternions(startRotation,desired,smooth(t))
    cloth.scale.setScalar(initialScale+(finalScale-initialScale)*smooth(t))
    animate?.()
    if(t<1)frameId=requestAnimationFrame(tick)
  }
  function travel(to:Vector3,rotation:typeof cloth.quaternion,scale:number,next:typeof mode,exact=false){
    if(disposed)return
    target.copy(to);desired.copy(rotation);finalScale=scale
    cloth.visible=true
    if(exact&&frameId){cancelAnimationFrame(frameId);frameId=0}
    if(exact||!animate||(!frameId&&mode===next)){
      cloth.position.copy(target);cloth.quaternion.copy(desired);cloth.scale.setScalar(finalScale)
      animate?.()
    }else if(mode!==next){
      source.copy(cloth.position);startRotation.copy(cloth.quaternion);initialScale=cloth.scale.x
      started=performance.now()
      if(!frameId)frameId=requestAnimationFrame(tick)
    }
    mode=next
  }
  function hang(exact=false){
    if(!home){cloth.visible=false;return}
    tip.rotation.set(0,0,0)
    travel(home,hangingRotation,returnScale,'hook',exact)
  }
  hang(true)
  const x=new Vector3(),y=new Vector3(),z=new Vector3(),center=new Vector3(),frame=new Matrix4()
  return {
    node:cloth,
    carry(position:Vector3,direction:Vector3){
      aim.position.copy(root.worldToLocal(position.clone()))
      aim.lookAt(position.clone().sub(direction))
      travel(aim.position,aim.quaternion,1,'hand')
    },
    park(){
      const rest=new Vector3(-.39,.20,.56)
      aim.position.copy(root.worldToLocal(rest.clone()))
      aim.lookAt(rest.clone().add(new Vector3(.19,.24,.72)))
      travel(aim.position,aim.quaternion,1,'parked')
    },
    hang,
    move(surface:Object3D,u:number,v:number,dx:number,dy:number,exact=false){
      const clamp=(n:number)=>Math.max(-.49,Math.min(.49,n-.5))
      surface.updateWorldMatrix(true,false)
      center.set(clamp(u),clamp(v),0).applyMatrix4(surface.matrixWorld)
      x.setFromMatrixColumn(surface.matrixWorld,0).normalize()
      y.setFromMatrixColumn(surface.matrixWorld,1).normalize()
      z.crossVectors(x,y).normalize()
      aim.position.copy(root.worldToLocal(center.addScaledVector(z,.012)))
      aim.quaternion.setFromRotationMatrix(frame.makeBasis(x,y,z))
      travel(aim.position,aim.quaternion,1,'screen',exact)
      const movement=Math.min(1,Math.hypot(dx,dy)*16)
      tip.rotation.z+=((-.23+.29*Math.tanh(dx*15))-tip.rotation.z)*.50
      tip.rotation.x=.07+movement*.17
    },
    hide(){cloth.visible=false},
    dispose(){disposed=true;if(frameId)cancelAnimationFrame(frameId);cloth.removeFromParent();bracket.removeFromParent();hook.removeFromParent();bracket.geometry.dispose();hook.geometry.dispose();steel.dispose();pad.dispose();hem.dispose();mat.dispose();seam.dispose();fabric.dispose()},
  }
}
