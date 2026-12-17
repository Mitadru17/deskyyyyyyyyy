import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { falloff } from './textures'
import type { Id } from './catalog'

export type Vec = [number,number,number]
export type Surface = 'solid' | 'lit'
export const black='#171a27', dark='#282b39', trim='#4d5365', ink='#090b16', pink='#ff408d', cyan='#62eaff'
export function group(parent:T.Object3D,name:string,pos:Vec) {
  const node = new T.Group()
  node.name=name
  node.position.set(...pos)
  parent.add(node)
  return node
}

// Shared unit primitives and swatches. All distances are provisional meters.
export function createKit() {
  const root = new T.Group()
  root.name='desk_archive'
  const materials=new Map<string,T.Material>()
  const geometries=new Map<string,T.BufferGeometry>()
  const objects = new Map<Id,T.Group>()
  const anchors = new Map<Id,T.Object3D>()
  const masks:T.Group[]=[]
  const previews:T.Mesh[]=[]
  const setup:T.Group[]=[]
  const rolloff=falloff()
  function object(id:Id,parent:T.Object3D,pos:Vec,anchor:Vec=[0,0,0]){
    if(objects.has(id))throw Error('Duplicate '+id)
    const o=group(parent,'obj_'+id,pos)
    o.userData.id=id
    objects.set(id,o)
    anchors.set(id, group(o,'hit_'+id,anchor))
    return o
  }
  function geom(key:string,make:()=>T.BufferGeometry){
    if(!geometries.has(key))geometries.set(key,make())
    return geometries.get(key)!
  }
  function swatch(color:string,type:Surface='solid'){
    const key=type+color
    if(!materials.has(key)) materials.set(key,type==='lit'?new T.MeshBasicMaterial({color}):
      new T.MeshStandardMaterial({color,roughness:.68,metalness:.08}))
    return materials.get(key)!
  }
  function mesh(parent:T.Object3D,geo:T.BufferGeometry,pos:Vec,color:string|T.Material,type:Surface='solid'){
    const m=new T.Mesh(geo,typeof color==='string'?swatch(color,type):color)
    m.position.set(...pos)
    m.castShadow=m.receiveShadow=type==='solid'
    parent.add(m)
    return m
  }
  function box(parent:T.Object3D,pos:Vec,size:Vec,color:string|T.Material,r=0,type:Surface='solid'){
    const geo=r?geom('round'+size+r,()=>new RoundedBoxGeometry(...size,1,r)):
      geom('box',()=>new T.BoxGeometry())
    const m=mesh(parent,geo,pos,color,type)
    if(!r)m.scale.set(...size)
    return m
  }
  function oval(parent:T.Object3D,pos:Vec,size:Vec,color:string,type:Surface='solid'){
    const m=mesh(parent,geom('oval',()=>new T.SphereGeometry(.5,16,12)),pos,color,type)
    m.scale.set(...size)
    return m
  }
  function cyl(parent:T.Object3D,pos:Vec,r:number,h:number,color:string,n=28,type:Surface='solid'){
    const m=mesh(parent,geom('cyl'+n,()=>new T.CylinderGeometry(1,1,1,n)),pos,color,type)
    m.scale.set(r,h,r)
    return m
  }
  function cord(parent:T.Object3D,points:Vec[],radius:number,color:string,type:Surface='solid'){
    const path=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)))
    return mesh(parent,new T.TubeGeometry(path,32,radius,7,false),[0,0,0],color,type)
  }
  function plane(parent:T.Object3D,pos:Vec,w:number,h:number,material:T.Material){
    const m=mesh(parent,geom('plane',()=>new T.PlaneGeometry()),pos,material,'lit')
    m.scale.set(w,h,1)
    return m
  }
  function graphic(parent:T.Object3D,pos:Vec,w:number,h:number,map:T.Texture,transparent=false){
    return plane(parent,pos,w,h,new T.MeshBasicMaterial({map,transparent,depthWrite:!transparent}))
  }
  function haze(parent:T.Object3D,pos:Vec,w:number,h:number,color:string,opacity:number,floor=false){
    const material=new T.MeshBasicMaterial({color,opacity,transparent:true,map:rolloff,depthWrite:false})
    const m=plane(parent,pos,w,h,material)
    if(floor)m.rotation.x=-Math.PI/2
    m.userData.decoration=true
    return m
  }
  function contact(parent:T.Object3D,x:number,z:number,w:number,h:number){
    return haze(parent,[x,.00025,z],w,h,'#00000a',.9,true)
  }
  function dispose(){
    const mats=new Set<T.Material>(),geos=new Set<T.BufferGeometry>(),maps=new Set<T.Texture>()
    root.traverse(node=>{
      if(node instanceof T.Mesh){
        geos.add(node.geometry)
        mats.add(node.material)
        if(node.material.map)maps.add(node.material.map)
      }
      if(node instanceof T.DirectionalLight)node.shadow.dispose()
    })
    for(const item of [...mats,...geos,...maps])item.dispose()
  }
  return {root,objects,anchors,masks,previews,setup,object,mesh,box,oval,cyl,cord,graphic,haze,contact,swatch,dispose}
}
export type Kit=ReturnType<typeof createKit>
