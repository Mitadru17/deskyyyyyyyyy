import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {preloadAuthoredRoadCars} from './carPaintVisual'

export const streetFleetUrl='/models/objects/bengaluru-street-fleet.glb'
export type StreetFleetKey='hatch'|'sedan'|'crossover'|'bus'|'rickshaw'
const keys=['hatch','sedan','crossover','bus','rickshaw'] as const
type SourcePart={geometry:T.BufferGeometry;map:T.Texture}
let incoming:Promise<Map<StreetFleetKey,SourcePart>>|null=null
const materials=new WeakMap<T.MeshBasicMaterial,T.MeshBasicMaterial>()

function fleetGeometry(){
  if(incoming)return incoming
  incoming=new GLTFLoader().loadAsync(streetFleetUrl).then(({scene})=>{
    const found=new Map<StreetFleetKey,SourcePart>()
    scene.updateMatrixWorld(true)
    for(const key of keys){
      const part=scene.getObjectByName(key)
      if(!(part instanceof T.Mesh)||!(part.material instanceof T.MeshStandardMaterial)||!part.material.map)throw new Error('Traffic source mesh missing '+key)
      const map=part.material.map
      map.anisotropy=4
      // KHR_mesh_quantization normalizes positions and uses a .25 unit
      // mount in the fleet GLB. Bake that transform exactly once before
      // each lane car clones the template.
      const geometry=part.geometry.clone()
      const position=geometry.getAttribute('position')
      const decoded=new Float32Array(position.count*3)
      for(let i=0;i<position.count;i++){
        decoded[i*3]=position.getX(i);decoded[i*3+1]=position.getY(i);decoded[i*3+2]=position.getZ(i)
      }
      geometry.setAttribute('position',new T.BufferAttribute(decoded,3))
      geometry.applyMatrix4(part.matrixWorld)
      geometry.computeVertexNormals()
      geometry.computeBoundingBox()
      const height=geometry.boundingBox?.max.y || 1
      const xyz=geometry.getAttribute('position'), normal=geometry.getAttribute('normal')
      const color=new Uint8Array(xyz.count*3)
      for(let i=0;i<xyz.count;i++){
        const y=xyz.getY(i)/height, up=normal.getY(i)
        const shade=(.80+.15*Math.max(0,up)-.07*Math.max(0,-up)+.04*Math.abs(normal.getZ(i)))*(.88+.12*Math.max(0,Math.min(1,y*2.5)))
        color.fill(Math.round(255*shade),i*3,i*3+3)
      }
      geometry.setAttribute('color',new T.BufferAttribute(color,3,true))
      geometry.deleteAttribute('normal')
      geometry.computeBoundingSphere()
      found.set(key,{geometry,map})
    }
    return found
  }).catch(error=>{incoming=null;throw error})
  return incoming
}

export function preloadStreetFleet(){preloadAuthoredRoadCars();void fleetGeometry().catch(()=>{})}

// A real scene mesh remains in its lane the entire time. The authored
// geometry is a no-network fallback; passing the first visible render gate
// downloads one same-origin atlas for every car, bus and rickshaw together.
export function attachStreetFleetVisual(mesh:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>,key:StreetFleetKey,invalidate?:()=>void){
  const previous=mesh.onBeforeRender
  const base=mesh.material
  let started=false,disposed=false
  const clean=()=>{disposed=true}
  base.addEventListener('dispose',clean)
  mesh.onBeforeRender=function(...args){
    previous.apply(this,args)
    if(started||disposed)return
    started=true
    void fleetGeometry().then(parts=>{
      if(disposed||!mesh.parent?.parent)return
      const next=parts.get(key)
      if(!next)return
      let material=materials.get(base)
      if(!material){
        material=base.clone()
        material.color=base.color // keep the original per-phase tint and traffic scene lighting
        material.map=next.map
        materials.set(base,material)
        base.addEventListener('dispose',()=>material?.dispose())
      }
      const old=mesh.geometry
      mesh.geometry=next.geometry.clone()
      mesh.material=material
      mesh.userData.sourcedVehicle=key
      mesh.onBeforeRender=previous
      old.dispose()
      invalidate?.()
    }).catch(()=>{
      // The stable geometry fallback remains usable. This mesh does not
      // reattempt every moving frame during a network error.
      mesh.onBeforeRender=previous
    })
  }
  return ()=>{clean();base.removeEventListener('dispose',clean);mesh.onBeforeRender=previous}
}
