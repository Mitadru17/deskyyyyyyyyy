import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

const assetPath='/models/city/'
export const balconyLots=[
  {model:'mint-apartment-lod.glb', x:3.27,z:-1.97,w:.63,h:.86,d:.59,yaw:.022,tint:'#f1dace'},
  {model:'mint-kirana-lod.glb', x:4.97,z:-1.99,w:.59,h:.29,d:.55,yaw:-.04,tint:'#f2d4ad'},
  {model:'kenney-terrace-d.glb', x:.84,z:-2.60,w:.43,h:.53,d:.23,yaw:0,tint:'#d6bdad'},
] as const

// GLBs are prefetched as the balcony doors open. Each one keeps independent
// geometry and a replaceable placement. CPU/browser tests may render the
// district without loading a texture: its lightweight proxies remain.
export function loadBalconyModular(parent:T.Group,ground:number,onVisualChanged?:()=>void){
  const root=new T.Group()
  root.name='balcony_sourced_modular_buildings'
  root.userData.decoration=root.userData.excludeFit=true
  root.visible=false
  parent.add(root)
  const paths=balconyLots.map(lot=>{
    const pivot=new T.Group()
    pivot.name=lot.model.replace('.glb','')
    pivot.position.set(lot.x,ground+.014,lot.z)
    pivot.rotation.y=lot.yaw
    pivot.userData.decoration=pivot.userData.excludeFit=true
    root.add(pivot)
    function shape(name:string,color:string,y:number,z:number,w:number,h:number,d:number){
      const geo=new T.BoxGeometry(w,h,d), mat=new T.MeshBasicMaterial({color,toneMapped:false})
      const m=new T.Mesh(geo,mat)
      mat.userData.sourceTint=new T.Color(color)
      m.name=name; m.position.set(0,y,z)
      m.userData.decoration=m.userData.excludeFit=true
      pivot.add(m)
      return m
    }
    const proxy=[
      shape('plaster shell',lot.tint,lot.h*.49,0,lot.w*.97,lot.h*.98,lot.d*.96),
      shape('parapet','#968b7c',lot.h*.975,0,lot.w,.025,lot.d),
      shape('window line','#63717b',lot.h*.66,lot.d*.482,lot.w*.78,.053,.010),
    ]
    return {lot,pivot,proxy,visual:null as T.Object3D|null}
  })
  let pending=false, disposed=false, phaseTint=new T.Color()
  const tint=new T.Color(), dusk=new T.Color('#f7e8dc')
  function disposeAsset(scene:T.Object3D,replace=false){
    const textures=new Set<T.Texture>(), materials=new Set<T.Material>(), geos=new Set<T.BufferGeometry>()
    scene.traverse(node=>{
      if(!(node instanceof T.Mesh))return
      if(!replace)geos.add(node.geometry)
      const list=Array.isArray(node.material)?node.material:[node.material]
      for(const material of list){
        materials.add(material)
        for(const value of Object.values(material))
          if(value instanceof T.Texture&&(!replace||value!==material.map))textures.add(value)
      }
    })
    materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());geos.forEach(g=>g.dispose())
  }
  const glaze=(material:T.MeshBasicMaterial,base:T.Color)=>{
    material.color.copy(tint.copy(phaseTint).lerp(dusk,.10)).multiplyScalar(1.44).multiply(base)
  }
  return {
    update(active:boolean,palette:T.Color,preload=active){
      root.visible=active
      phaseTint.copy(palette)
      if((active||preload)&&!pending&&typeof window!=='undefined'){
        pending=true
        const loader=new GLTFLoader()
        for(const path of paths){
          const {lot,pivot,proxy}=path
          loader.load(assetPath+lot.model,gltf=>{
            const scene=gltf.scene
            if(disposed){disposeAsset(scene);return}
            const bounds=new T.Box3().setFromObject(scene,true)
            const size=bounds.getSize(new T.Vector3()), middle=bounds.getCenter(new T.Vector3())
            if(Math.min(size.x,size.y,size.z)<1e-4){disposeAsset(scene);return}
            disposeAsset(scene,true)
            scene.traverse(node=>{
              node.userData.decoration=node.userData.excludeFit=true
              if(!(node instanceof T.Mesh))return
              const original=node.material as T.MeshStandardMaterial
              const base=new T.Color(lot.tint)
              const mat=new T.MeshBasicMaterial({map:original.map,toneMapped:false})
              mat.userData.sourceTint=base
              glaze(mat,base)
              node.material=mat
            })
            const finalScale=new T.Vector3(lot.w/size.x,lot.h/size.y,lot.d/size.z)
            const normalizer=new T.Group()
            normalizer.scale.copy(finalScale)
            normalizer.position.set(-middle.x*finalScale.x,-bounds.min.y*finalScale.y,-middle.z*finalScale.z)
            normalizer.add(scene)
            pivot.add(normalizer)
            path.visual=normalizer
            for(const m of proxy)m.visible=false
            onVisualChanged?.()
          },undefined,()=>{/* local neutral proxy stays when the network is unavailable */})
        }
      }
      if(!active)return
      for(const {proxy,visual} of paths){
        if(visual)visual.traverse(node=>{
          if(node instanceof T.Mesh)glaze(node.material,node.material.userData.sourceTint)
        })
        else for(const m of proxy){
          m.material.color.copy(tint.copy(phaseTint).lerp(dusk,.09)).multiplyScalar(1.30)
          m.material.color.multiply(m.material.userData.sourceTint)
        }
      }
    },
    dispose(){
      disposed=true
      parent.remove(root)
      disposeAsset(root)
    },
  }
}
