import * as T from 'three'

type Animate=(now:number,amount:number,reduced:boolean,camera?:T.Camera)=>boolean
const mounted=new WeakMap<T.Object3D,Animate>()

export function mountAirflow(ac:T.Object3D){
  const previous=mounted.get(ac)
  if(previous)return previous
  const stream=new T.Group()
  stream.name='room_ac_cool_breeze'
  stream.visible=false
  stream.position.set(0,-.093,.116)
  stream.userData.decoration=true
  ac.add(stream)
  const strands=Array.from({length:4},(_,i)=>{
    const shape=new T.BufferGeometry()
    shape.setAttribute('position',new T.BufferAttribute(new Float32Array(24*3),3))
    const rgb=new Float32Array(24*3)
    for(let j=0;j<24;j++){
      const fade=Math.sin(Math.PI*j/23)**.66
      rgb.set([.22*fade,.60*fade,.91*fade],j*3)
    }
    shape.setAttribute('color',new T.BufferAttribute(rgb,3))
    const ink=new T.LineBasicMaterial({transparent:true,opacity:0,depthWrite:false,vertexColors:true,blending:T.AdditiveBlending,toneMapped:false})
    const line=new T.Line(shape,ink)
    line.frustumCulled=false
    line.raycast=()=>{} // Breeze is visual only, never a power hit target.
    stream.add(line)
    return {shape,ink,i}
  })
  const projected=new T.Vector3()
  const animate:Animate=(now,amount,reduced,camera)=>{
    if(camera)stream.getWorldPosition(projected).project(camera)
    const seen=!camera||(Math.abs(projected.x)<1.27&&Math.abs(projected.y)<1.24&&projected.z<1&&projected.z> -1)
    stream.visible=amount>.04&&seen
    if(!stream.visible)return false
    for(const {shape,ink,i} of strands){
      const phase=reduced?i*.78:((now*.00091+i*.245)%1)*2*Math.PI
      const p=shape.attributes.position
      for(let j=0;j<24;j++){
        const t=j/23
        p.setXYZ(j,-.27+i*.18+.026*t*Math.sin(t*8+phase),-.148*t-.018*t*Math.sin(t*8+phase+.66),.07+.355*t)
      }
      p.needsUpdate=true
      ink.opacity=amount*(.31+.17*Math.sin(phase))
    }
    return !reduced
  }
  mounted.set(ac,animate)
  return animate
}
