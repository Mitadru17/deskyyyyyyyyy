import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {DayPhase} from '../env/weatherProvider'

const plateUrl='/scene-art/bengaluru-wayfinding.png'
type Finish='navy'|'steel'|'bench'|'glass'|'white'|'yellow'|'stone'
const finish:Record<Finish,string>={navy:'#2f4350',steel:'#687576',bench:'#706453',glass:'#667e81',white:'#e9ded0',yellow:'#caaa59',stone:'#ad9f88'}

/* Authored sign faces and bus shelter, fitted to the ORR-inspired local grid.
   All city signage is scenery, never a hotspot or a map of a real route. */
export function createBengaluruStreetDetails(parent:T.Group,ground:number,setback:number){
  const root=new T.Group()
  root.name='balcony_bengaluru_wayfinding'
  root.position.z=-setback
  root.userData.decoration=root.userData.excludeFit=true
  root.visible=false;parent.add(root)
  const model:T.BufferGeometry[]=[],faces:T.BufferGeometry[]=[]
  const facade=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
  const ink=new T.MeshBasicMaterial({color:'#e8e9de',toneMapped:false})
  let alive=true,requested=false,texture:T.Texture|undefined
  const loader=new T.TextureLoader()
  function solid(x:number,y:number,z:number,w:number,h:number,d:number,c:Finish){
    const shape=new T.BoxGeometry(w,h,d).translate(x,ground+y,z)
    const normal=shape.attributes.normal
    const colors=new Float32Array(normal.count*3)
    const rgb=new T.Color(finish[c])
    for(let i=0;i<normal.count;i++){
      const light=.88+.12*normal.getY(i)-.06*normal.getX(i)+.05*normal.getZ(i)
      colors[i*3]=rgb.r*light;colors[i*3+1]=rgb.g*light;colors[i*3+2]=rgb.b*light
    }
    shape.setAttribute('color',new T.BufferAttribute(colors,3))
    model.push(shape)
  }
  function sign(n:number,x:number,y:number,z:number,w:number,h:number){
    solid(x,y,z,w+.01,h+.006,.014,'navy')
    const shape=new T.PlaneGeometry(w,h),uv=shape.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,.005+.99*uv.getX(i),(3-n)/4+.003+uv.getY(i)*.244)
    faces.push(shape.translate(x,ground+y,z+.0075))
  }
  // The waiting bay occupies the forecourt side of the pavement, not the travel lane.
  const x=-2.73,z=-.827
  for(const dx of [-.145,.145]){
    solid(x+dx,.140,z-.063,.013,.242,.014,'steel')
    solid(x+dx,.049,z-.062,.031,.025,.035,'stone')
    solid(x+dx,.086,z-.014,.012,.089,.025,'navy')
  }
  solid(x,.267,z-.035,.346,.018,.139,'steel')
  solid(x,.236,z+.033,.341,.011,.022,'navy')
  solid(x,.142,z-.066,.281,.133,.007,'glass')
  solid(x,.091,z-.016,.303,.019,.055,'bench')
  solid(x,.029,z-.042,.381,.021,.118,'stone')
  solid(x,.249,z+.026,.252,.004,.009,'white')
  sign(0,x,.220,z+.028,.275,.063)
  // Bilingual sign established as a wayfinding convention, not a business ad.
  // Placed on modeled glazing and original plaster, not floating badges.
  sign(1,-1.61,.222,-3.025,.20,.054)
  sign(2,-2.74,.168,-1.529,.172,.049)
  const pole=-.83
  solid(pole,.135,-1.46,.013,.244,.013,'steel')
  sign(3,pole,.261,-1.46,.194,.048)
  for(const dx of [-.054,0,.054])solid(x+dx,.022,z+.073,.025,.003,.018,'yellow')
  const shellGeom=mergeGeometries(model)!,labelGeom=mergeGeometries(faces)!
  model.forEach(g=>g.dispose());faces.forEach(g=>g.dispose())
  const shell=new T.Mesh(shellGeom,facade),labels=new T.Mesh(labelGeom,ink)
  shell.name='bus shelter, bench and physical sign frames';labels.name='original Kannada and English sign atlas'
  labels.visible=false
  root.add(shell,labels)
  // Pools sit on the pavement under matching modeled lanterns. They are
  // falloff on the ground, not point lights or additional shadow maps.
  const planes=[-7.63,-5.02,-2.17,.39,2.47,4.39,6.09].map(x=>
    new T.PlaneGeometry(.277,.127).rotateX(-Math.PI/2).translate(x+.018,ground+.030,-.867))
  const poolsGeo=mergeGeometries(planes)!
  planes.forEach(g=>g.dispose())
  const poolsMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
    uniforms:{strength:{value:0}},
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float strength;varying vec2 v;void main(){
      float edge=1.-smoothstep(.05,1.,length((v-.5)*2.));
      gl_FragColor=vec4(.76,.52,.30,edge*edge*strength);
      #include <colorspace_fragment>
    }`
  })
  const pools=new T.Mesh(poolsGeo,poolsMat)
  pools.name='warm falloff beneath modeled street lanterns'
  pools.visible=false
  root.add(pools)
  function update(active:boolean,phase:DayPhase){
    root.visible=active
    if(!active)return
    if(!requested&&typeof Image!=='undefined'){
      requested=true
      loader.load(plateUrl,next=>{
        if(!alive){next.dispose();return}
        next.colorSpace=T.SRGBColorSpace;next.anisotropy=4
        texture=next;ink.map=next;ink.needsUpdate=true;labels.visible=true
      },undefined,()=>{labels.visible=false})
    }
    pools.visible=phase==='night'||phase==='dusk'
    poolsMat.uniforms.strength.value=phase==='night'?.20:.10
    facade.color.set(phase==='night'?'#a6aabe':phase==='dusk'?'#c6b39f':'#efe8dd')
    ink.color.set(phase==='night'?'#c4cfda':phase==='dusk'?'#e7d8c7':'#fffaf1')
  }
  return {root,update,dispose(){alive=false;texture?.dispose();shellGeom.dispose();labelGeom.dispose();facade.dispose();ink.dispose();poolsGeo.dispose();poolsMat.dispose();root.removeFromParent()}}
}
