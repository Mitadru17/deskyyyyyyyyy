import * as T from 'three'

type Animate=(now:number,amount:number,reduced:boolean,camera?:T.Camera)=>boolean
const mounted=new WeakMap<T.Object3D,Animate>()

export function mountAirflow(ac:T.Object3D){
  const previous=mounted.get(ac)
  if(previous)return previous
  const stream=new T.Group()
  stream.name='room_ac_cool_breeze';stream.visible=false
  stream.position.set(0,-.093,.116);stream.userData.decoration=true;ac.add(stream)
  const strands=Array.from({length:4},(_,i)=>{
    const shape=new T.PlaneGeometry(1,1,28,2)
    const ink=new T.ShaderMaterial({
      uniforms:{ease:{value:0},phase:{value:0}},transparent:true,depthWrite:false,side:T.DoubleSide,
      vertexShader:`varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform float ease;uniform float phase;varying vec2 vUv;void main(){
        float feather=pow(max(0.,1.-abs(vUv.y*2.-1.)),1.9);
        float envelope=smoothstep(0.,.10,vUv.x)*(1.-smoothstep(.48,1.,vUv.x));
        float trail=.73+.27*sin(vUv.x*13.-phase);
        gl_FragColor=vec4(.56,.79,.93,ease*feather*envelope*trail*.32);
      }`,
    })
    const ribbon=new T.Mesh(shape,ink);ribbon.frustumCulled=false
    ribbon.raycast=()=>{} // Pure decoration; AC housing remains the actual control.
    stream.add(ribbon)
    return {shape,ink,i}
  })
  const projected=new T.Vector3()
  const animate:Animate=(now,amount,reduced,camera)=>{
    if(camera)stream.getWorldPosition(projected).project(camera)
    const seen=!camera||(Math.abs(projected.x)<1.27&&Math.abs(projected.y)<1.24&&projected.z<1&&projected.z> -1)
    stream.visible=amount>.008&&seen
    if(!stream.visible)return false
    const ease=T.MathUtils.smoothstep(amount,0,1)
    for(const {shape,ink,i} of strands){
      const phase=reduced?i*.94:now*.0024+i*1.24
      const p=shape.attributes.position
      for(let j=0;j<p.count;j++){
        const t=(j%29)/28, v=1-Math.floor(j/29)
        const y=-.046*t-.046*t*t-.021*t*Math.sin(t*7-phase+.66)
        const width=(.003+.009*Math.sin(Math.PI*t))*(.61+.39*ease)
        p.setXYZ(j,-.245+i*.163+.024*t*Math.sin(t*7-phase)+v*width,y+v*width*.47,.009+t*(.18+.28*ease))
      }
      p.needsUpdate=true;ink.uniforms.ease.value=ease;ink.uniforms.phase.value=phase
    }
    return !reduced
  }
  mounted.set(ac,animate)
  return animate
}
