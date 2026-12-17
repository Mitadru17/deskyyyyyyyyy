import * as T from 'three'
import type { DayPhase, WeatherCondition } from '../env/weatherProvider'
import { setBalconyView } from './screenCamera'

export const balconyHorizonUrl='/scene-art/bengaluru-distant-blue-hour.webp'
const photoAspect=1672/941

/** Distant photographic art only. The porch, buildings, trees, pavement and
 * all movers in front of this plate are separate, depth-tested 3D geometry. */
export function createBalconyHorizon(parent:T.Group,onVisualChanged?:()=>void){
  const geo=new T.PlaneGeometry(1,1)
  const material=new T.MeshBasicMaterial({
    color:0xffffff,transparent:true,opacity:0,depthTest:true,depthWrite:false,toneMapped:false,
  })
  const mesh=new T.Mesh(geo,material)
  mesh.name='bengaluru_distant_horizon_plate'
  mesh.userData.decoration=mesh.userData.excludeFit=true
  mesh.renderOrder=-98
  mesh.matrixAutoUpdate=false
  mesh.frustumCulled=false
  mesh.visible=false
  parent.add(mesh)
  const shot=new T.PerspectiveCamera()
  const view=new T.Matrix4()
  const inverse=new T.Matrix4()
  const daytime=new T.Color('#fff9ed'), cloudy=new T.Color('#d4dce3'), night=new T.Color('#c6d5ed'), dawn=new T.Color('#f2d4c8')
  let asked=false,ended=false,loaded=false
  let shape='', colorKey=''
  return {
    update(doorOpen:boolean,camera:T.PerspectiveCamera|undefined,phase:DayPhase,weather:WeatherCondition){
      if(typeof document!=='undefined'&&typeof document.createElementNS==='function'&&!asked&&doorOpen){
        asked=true
        new T.TextureLoader().load(balconyHorizonUrl,texture=>{
          if(ended){texture.dispose();return}
          texture.colorSpace=T.SRGBColorSpace
          texture.anisotropy=4
          material.map=texture;material.needsUpdate=true;loaded=true
          onVisualChanged?.()
        },undefined,()=>{})
      }
      if(!camera||!loaded||!doorOpen){mesh.visible=false;return}
      const aspect=camera.aspect
      const stamp=aspect+'|'+camera.near+'|'+camera.far
      if(shape!==stamp){
        shape=stamp
        shot.near=camera.near;shot.far=camera.far
        setBalconyView(shot,aspect*900,900)
        const proj=shot.projectionMatrix.elements,d=camera.far*.73
        const width=2*d/proj[0],height=2*d/proj[5]
        // Keep native photo framing on wide screens and crop, never stretch,
        // on tall screens. The crop is biased towards the two glass buildings.
        const photoWidth=Math.max(width*1.01,height*photoAspect)
        const photoHeight=photoWidth/photoAspect
        const paddingX=Math.max(0,photoWidth-width)
        const centerX=d*proj[8]/proj[0]+paddingX*.075
        const centerY=d*proj[9]/proj[5]
        view.makeScale(photoWidth,photoHeight,1).setPosition(centerX,centerY,-d)
        parent.updateWorldMatrix(true,false)
        mesh.matrix.copy(inverse.copy(parent.matrixWorld).invert()).multiply(shot.matrixWorld).multiply(view)
        mesh.matrixWorldNeedsUpdate=true
      }
      const key=phase+'|'+weather
      if(colorKey!==key){
        colorKey=key
        material.color.copy(phase==='day'?daytime:phase==='dawn'?dawn:night)
        if(weather==='rain'||weather==='heavy_rain'||weather==='thunder'||weather==='fog')material.color.lerp(cloudy,.58)
      }
      // A world-fixed backdrop does not drift with the zoom. Make it visible
      // once the camera approaches the portal, to avoid revealing its edges
      // during a room-level turn and preserve the separate indoor window.
      const dist=camera.position.distanceTo(shot.position)
      const alignment=Math.abs(camera.quaternion.dot(shot.quaternion))
      const blend=(1-T.MathUtils.smoothstep(dist,.16,.72))*T.MathUtils.smoothstep(alignment,.94,.999)
      material.opacity=blend
      mesh.visible=blend>.01
    },
    dispose(){ended=true;mesh.removeFromParent();geo.dispose();material.map?.dispose();material.dispose()},
  }
}
