import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {Desk} from '../scene'

type Source={node:T.Mesh;material:T.Material;cast:boolean}
type Cluster={source:Source[];combined:T.Mesh}
const rigid=(o:T.Object3D)=>o.visible&&!o.name.includes('_depth_layers')&&
  !o.name.includes('rain')&&!o.name.includes('sky')&&!o.name.includes('indicator')

// Only camera-independent solid geometry is consolidated. Original named
// nodes still answer rays and bounds while the combined nodes answer draws.
export function batchRoomFurniture(desk:Desk){
  const clusters:Cluster[]=[]
  const masked=new Map<T.Side,T.MeshBasicMaterial>()
  const inverse=new T.Matrix4(),transform=new T.Matrix4()
  let savedCalls=0
  function cluster(parent:T.Object3D,deep=false,skip:T.Object3D|null=null){
    parent.updateWorldMatrix(true,true)
    inverse.copy(parent.matrixWorld).invert()
    const groups=new Map<string,T.Mesh[]>()
    const visit=(o:T.Object3D)=>{
      if(o===skip||!rigid(o))return
      if(o instanceof T.Mesh&&!(o instanceof T.InstancedMesh)&&!(o instanceof T.SkinnedMesh)&&o.material instanceof T.MeshStandardMaterial&&
        o.material.visible&&!o.material.transparent&&o.material.opacity===1&&o.material.alphaTest===0&&
        !o.userData.proxyVisual&&!o.userData.id&&o.geometry.drawRange.start===0&&o.geometry.drawRange.count===Infinity&&
        o.geometry.hasAttribute('normal')&&o.geometry.hasAttribute('position')&&o.geometry.hasAttribute('uv')&&
        Object.keys(o.geometry.attributes).length===3&&!o.geometry.morphAttributes.position&&
        o.geometry.attributes.position.array instanceof Float32Array&&o.matrixWorld.determinant()>0){
        const key=[o.material.id,+o.castShadow,+o.receiveShadow,o.renderOrder,o.layers.mask].join(':')
        const group=groups.get(key)??[]
        group.push(o);groups.set(key,group)
      }
      if(deep)for(const c of o.children)visit(c)
    }
    for(const o of parent.children)visit(o)
    for(const list of groups.values()){
      if(list.length<2)continue
      // Keep indexed primitives indexed. Only unique vertices from a
      // previously non-indexed mesh need an identity index for the merge.
      const geos=list.map(o=>{
        const g=o.geometry.clone()
        if(!g.index){
          const count=g.attributes.position.count
          const index=new (count>65535?Uint32Array:Uint16Array)(count)
          for(let i=0;i<count;i++)index[i]=i
          g.setIndex(new T.BufferAttribute(index,1))
        }
        return g.applyMatrix4(transform.multiplyMatrices(inverse,o.matrixWorld))
      })
      const geometry=mergeGeometries(geos)
      geos.forEach(g=>g.dispose())
      if(!geometry)continue
      const first=list[0]
      const combined=new T.Mesh(geometry,first.material)
      combined.name='batched '+parent.name
      combined.castShadow=first.castShadow
      combined.receiveShadow=first.receiveShadow
      combined.renderOrder=first.renderOrder
      combined.layers.mask=first.layers.mask
      combined.userData={decoration:true,excludeFit:true,furnitureBatch:true}
      combined.raycast=()=>{}
      const source=list.map(node=>{
        const material=node.material as T.Material,cast=node.castShadow
        // Invisible material leaves the original mesh available to THREE rays.
        let invisible=masked.get(material.side)
        if(!invisible){invisible=new T.MeshBasicMaterial({side:material.side,visible:false});masked.set(material.side,invisible)}
        node.material=invisible
        node.castShadow=false
        return {node,material,cast}
      })
      parent.add(combined);clusters.push({source,combined})
      savedCalls+=source.length-1
    }
  }
  const find=(id:string)=>desk.root.getObjectByName(id)
  const chair=find('gaming_chair')
  const swivel=chair?.getObjectByName('chair_swivel')
  const back=swivel?.getObjectByName('gaming_chair_backrest')
  // Separate spatial sections avoid submitting the full chair once the
  // camera has moved in front of the backrest during the last seating frames.
  if(chair)cluster(chair,true,swivel)
  if(swivel)cluster(swivel,true,back)
  if(back)cluster(back,true)
  const balcony=find('balcony_exterior')
  if(balcony)cluster(balcony) // fixed deck/guard only; door is a sibling
  const minibar=find('lounge_minibar')
  if(minibar)cluster(minibar) // not the separately pivoted door or contents
  const ac=find('room_wall_ac')
  if(ac)cluster(ac) // not the louver/airflow children or independent indicator
  return {savedCalls,dispose(){
    for(const {source,combined} of clusters){
      combined.removeFromParent()
      combined.geometry.dispose()
      for(const {node,cast,material} of source){node.material=material;node.castShadow=cast}
    }
    masked.forEach(m=>m.dispose())
  }}
}
