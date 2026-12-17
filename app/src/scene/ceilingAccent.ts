import * as T from 'three'
import type {CeilingAccent} from '../state/ceilingAccent'

export function ceilingAccentSample(settings:CeilingAccent,now:number,side:number,reduced:boolean){
  const dynamic=!reduced&&settings.brightness>0&&(settings.mode==='rgb'||settings.mode==='breathe')
  const gain=settings.mode==='off'?0:settings.brightness*(settings.mode==='breathe'&&dynamic
    ?.64+.36*Math.sin(now*.00174+1.56):1)
  const hue=((dynamic?now/8500:0)+side*.17)%1
  return {gain,hue,dynamic}
}

export function attachCeilingAccent(room:T.Object3D){
  const parent=new T.Group()
  parent.name='recessed ceiling perimeter LEDs'
  parent.userData.decoration=true
  parent.visible=false
  room.add(parent)
  // Two tiny batches: visible silicone diffuser and indirect gradient on the plaster.
  // Neither casts shadows nor adds a costly real-time point light.
  const diffuser=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false})
  const strips=new T.InstancedMesh(new T.BoxGeometry(),diffuser,4)
  strips.name='four architectural light runs'
  const band=new Uint8Array(64*4)
  for(let i=0;i<64;i++){
    band[i*4]=band[i*4+1]=band[i*4+2]=255
    band[i*4+3]=Math.round(186*Math.pow(i/63,3.1))
  }
  const gradient=new T.DataTexture(band,1,64)
  gradient.magFilter=T.LinearFilter;gradient.minFilter=T.LinearFilter;gradient.needsUpdate=true
  const spillMat=new T.MeshBasicMaterial({map:gradient,color:0xffffff,transparent:true,opacity:0,depthWrite:false,
    side:T.DoubleSide,toneMapped:false,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-1})
  const spill=new T.InstancedMesh(new T.PlaneGeometry(),spillMat,4)
  spill.name='soft plaster bounce'
  const marker=new T.Object3D(),tint=new T.Color()
  const coords=[
    [.105,-.416,7.04,0],
    [3.610,2.050,4.93,-Math.PI/2],
    [.105,4.542,7.04,Math.PI],
    [-3.398,2.050,4.93,Math.PI/2],
  ] as const
  for(const [i,[x,z,width,angle]] of coords.entries()){
    marker.position.set(x,2.086,z);marker.rotation.set(0,angle,0)
    marker.scale.set(width,.012,.013);marker.updateMatrix();strips.setMatrixAt(i,marker.matrix)
    marker.position.y=1.967;marker.scale.set(width,.249,1);marker.updateMatrix();spill.setMatrixAt(i,marker.matrix)
  }
  parent.add(strips,spill)
  let last=''
  function update(settings:CeilingAccent,now:number,reduced:boolean,visible:boolean,viewAnimating:boolean){
    const {gain,dynamic}=ceilingAccentSample(settings,now,0,reduced||!viewAnimating)
    const show=visible&&gain>.002
    parent.visible=show
    if(!show)return false
    const state=[settings.mode,settings.color,settings.brightness,dynamic?Math.round(now/45):0].join(',')
    if(state!==last){
      last=state
      for(let i=0;i<4;i++){
        const {hue}=ceilingAccentSample(settings,now,i,reduced||!viewAnimating)
        if(settings.mode==='rgb')tint.setHSL(hue,.83,.57)
        else tint.set(settings.color)
        spill.setColorAt(i,tint)
        strips.setColorAt(i,tint.multiplyScalar(.25+.75*gain))
      }
      strips.instanceColor!.needsUpdate=true;spill.instanceColor!.needsUpdate=true
      spillMat.opacity=gain*.34
    }
    return dynamic
  }
  return {update,dispose(){parent.removeFromParent();strips.geometry.dispose();spill.geometry.dispose();diffuser.dispose();spillMat.dispose();gradient.dispose()}}
}
