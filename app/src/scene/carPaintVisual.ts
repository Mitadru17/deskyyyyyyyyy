import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

export const authoredCarUrl='/models/objects/sourced-road-cars.glb'
export type AuthoredRoadCar='hatch'|'sedan'|'crossover'
const keys=['hatch','sedan','crossover'] as const
let sourcePending:Promise<Map<AuthoredRoadCar,T.BufferGeometry>>|undefined
interface SourceMaterial{material:T.MeshPhysicalMaterial; night:{value:number}}
const paintMaterials=new WeakMap<T.MeshBasicMaterial,SourceMaterial>()

function sourceLooks(){
  if(sourcePending)return sourcePending
  sourcePending=new GLTFLoader().loadAsync(authoredCarUrl).then(({scene})=>{
    scene.updateMatrixWorld(true)
    const ready=new Map<AuthoredRoadCar,T.BufferGeometry>()
    for(const key of keys){
      const mesh=scene.getObjectByName(key)
      if(!(mesh instanceof T.Mesh))throw new Error('Missing exterior source car '+key)
      const geo=mesh.geometry.clone()
      const xyz=geo.getAttribute('position'),normal=geo.getAttribute('normal')
      if(!xyz||!normal||!geo.getAttribute('_street_finish'))throw new Error('Incomplete paint channels '+key)
      const decode=(a:T.BufferAttribute|T.InterleavedBufferAttribute)=>{
        const values=new Float32Array(a.count*3)
        for(let i=0;i<a.count;i++){values[i*3]=a.getX(i);values[i*3+1]=a.getY(i);values[i*3+2]=a.getZ(i)}
        return new T.BufferAttribute(values,3)
      }
      geo.setAttribute('position',decode(xyz))
      geo.setAttribute('normal',decode(normal))
      geo.applyMatrix4(mesh.matrixWorld);geo.normalizeNormals()
      geo.computeBoundingSphere()
      ready.set(key,geo)
    }
    return ready
  }).catch(error=>{sourcePending=undefined;throw error})
  return sourcePending
}
export function preloadAuthoredRoadCars(){void sourceLooks().catch(()=>{})}

function makePaint(base:T.MeshBasicMaterial):SourceMaterial{
  const night={value:0}
  const material=new T.MeshPhysicalMaterial({
    color:0xffffff, vertexColors:true, roughness:.4,metalness:.3,
    clearcoat:.70,clearcoatRoughness:.24,toneMapped:false,envMapIntensity:1.14,
  })
  material.customProgramCacheKey=()=> 'road-car-coat-v1'
  material.onBeforeCompile=shader=>{
    shader.uniforms.streetNight=night
    shader.vertexShader='attribute vec4 _street_finish; varying vec4 vStreetFinish;\n'+shader.vertexShader
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vStreetFinish=_street_finish;')
    shader.fragmentShader='varying vec4 vStreetFinish; uniform float streetNight;\n'+shader.fragmentShader
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=clamp(vStreetFinish.x, .13, .86);')
    shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n metalnessFactor=clamp(vStreetFinish.y, 0., .7);')
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n material.clearcoat *= vStreetFinish.w;')
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vStreetFinish.z * mix(.18,3.48,streetNight);')
    // The road sits outside the desk PMREM. Add a broad soft daylight fill
    // and a narrow sky streak on the reflective windscreen rather than
    // using the room's warm rectangular indoor environment alone.
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eyeRoad=normalize(vViewPosition);
      float glare=pow(1.0-max(dot(normal,eyeRoad),0.0),2.6);
      float glassRoad=step(vStreetFinish.x,.208)*step(.73,vStreetFinish.w);
      vec3 skyRoad=mix(vec3(.48,.58,.65),vec3(.23,.32,.43),streetNight);
      outgoingLight += diffuseColor.rgb* mix(.29,.19,streetNight);
      outgoingLight += skyRoad*glare*vStreetFinish.w*mix(.083,.049,streetNight);
      outgoingLight += skyRoad*glassRoad*.10*(.42+.58*pow(abs(dot(normal,normalize(vec3(-.34,.92,.24)))),4.0));
      #include <opaque_fragment>`)
  }
  material.color.setRGB(.93,.93,.93)
  material.name='Source car paint, genuine windows and lens finish'
  base.addEventListener('dispose',()=>material.dispose())
  return {material,night}
}

export function attachAuthoredRoadCar(mesh:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>,key:AuthoredRoadCar,invalidate?:()=>void){
  const base=mesh.material,previous=mesh.onBeforeRender
  let started=false,disposed=false
  base.addEventListener('dispose',()=>{disposed=true})
  mesh.onBeforeRender=function(...args){
    previous.apply(this,args)
    if(started||disposed)return
    started=true
    void sourceLooks().then(parts=>{
      if(disposed||!mesh.parent?.parent)return
      const g=parts.get(key)
      if(!g)return
      let saved=paintMaterials.get(base)
      if(!saved){saved=makePaint(base);paintMaterials.set(base,saved)}
      const old=mesh.geometry
      mesh.geometry=g.clone()
      ;(mesh as T.Mesh).material=saved.material
      mesh.userData.sourcedVehicle=key
      mesh.userData.authoredRoadCar=true
      mesh.onBeforeRender=function(...renderArgs){
        previous.apply(this,renderArgs)
        // Existing motion chooses the scene day phase through the shared
        // fallback tint; use it to fade real light lenses and night reflection.
        const phase=base.color.b-base.color.r
        saved!.night.value=phase>.10?1:base.color.r-base.color.b>.19?.50:0
        const dark=saved!.night.value
        saved!.material.color.setRGB(1-.39*dark,1-.32*dark,1-.23*dark)
        saved!.material.envMapIntensity=1.03-.21*dark
      }
      old.dispose()
      invalidate?.()
    }).catch(()=>{mesh.onBeforeRender=previous})
  }
}
