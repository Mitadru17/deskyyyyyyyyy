import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {createServer} from 'vite'

test('opaque rigid assemblies batch without changing source rays, articulated parts or world shadow geometry',async()=>{
 const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})
 const previous=globalThis.document
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 const server=await createServer({configFile:false,cacheDir:'.vite-furniture-batch-test',server:{middlewareMode:true,watch:null}})
 try{
   const [{createScene},{batchRoomFurniture},{chairCameraPath,chairHit}]=await Promise.all([
     server.ssrLoadModule('/src/scene.ts'),server.ssrLoadModule('/src/scene/furnitureBatch.ts'),server.ssrLoadModule('/src/scene/chairCamera.ts'),
   ])
   const d=createScene(), cam=new T.PerspectiveCamera()
   const chair=d.roomNodes.gamingChair;chairCameraPath(cam,d,1440,824).apply(0)
   d.root.updateMatrixWorld(true)
   const ray=new T.Raycaster(), chairPoint=chair.getObjectByName('chair_pick_point')
   const anchor=chairPoint.getWorldPosition(new T.Vector3())
   const screen=anchor.clone().project(cam), at=new T.Vector2(screen.x,screen.y)
   assert(chairHit(chair,ray,cam,at))
   const rayBefore=ray.intersectObject(chair,true).map(hit=>hit.object.uuid)
   const rows=new Map()
   d.root.traverse(o=>{if(o.isMesh)rows.set(o,{material:o.material,matrix:o.matrixWorld.clone(),cast:o.castShadow,receive:o.receiveShadow,visible:o.visible,layer:o.layers.mask})})
   const triangleCount=(shadow=false)=>{
     let n=0,draws=0
     d.root.traverseVisible(o=>{
       if(!o.isMesh||Array.isArray(o.material)||!o.material.visible||(shadow&&!o.castShadow))return
       n+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3
       draws++
     })
     return [n,draws]
   }
   const before=triangleCount(),beforeShadow=triangleCount(true)
   const batch=batchRoomFurniture(d)
   try{
     d.root.updateMatrixWorld(true)
     const after=triangleCount(),afterShadow=triangleCount(true)
     assert.equal(after[0],before[0])
     assert.equal(afterShadow[0],beforeShadow[0])
     assert.equal(after[1],before[1]-batch.savedCalls)
     assert(batch.savedCalls>100)
     assert(chairHit(chair,ray,cam,at))
     assert.deepEqual(ray.intersectObject(chair,true).map(hit=>hit.object.uuid),rayBefore)
     assert.deepEqual(chairPoint.getWorldPosition(new T.Vector3()).toArray(),anchor.toArray())
     const combined=[]
     d.root.traverse(o=>{if(o.userData.furnitureBatch)combined.push(o)})
     for(const root of ['gaming_chair','chair_swivel','gaming_chair_backrest','balcony_exterior','lounge_minibar','room_wall_ac'])assert(combined.some(o=>o.parent.name===root))
     for(const {material,castShadow,receiveShadow,layers,userData} of combined){
       assert(material.isMeshStandardMaterial&&userData.excludeFit&&userData.decoration)
       assert([...rows.values()].some(s=>s.material===material&&s.cast===castShadow&&s.receive===receiveShadow&&s.layer===layers.mask))
     }
     for(const id of ['balcony_glass_pane','balcony_sky','room_ac_louvers','room_ac_indicator','minibar_hinge','minibar_contents','room_sofa_accent_cushion','bedroom_bed']){
       const dynamic=d.root.getObjectByName(id)
       assert(dynamic,id)
       dynamic.traverse(o=>{if(o.isMesh)assert.equal(o.material,rows.get(o).material,id)})
     }
     for(const [o,s] of rows){
       assert(o.matrixWorld.equals(s.matrix))
       assert.equal(o.visible,s.visible)
       assert.equal(o.receiveShadow,s.receive)
       if(o.material!==s.material){assert.equal(o.material.visible,false);assert.equal(o.material.side,s.material.side);assert.equal(o.castShadow,false)}
     }
   }finally{batch.dispose()}
   for(const [o,s] of rows){assert.equal(o.material,s.material);assert.equal(o.castShadow,s.cast)}
   assert.deepEqual(triangleCount(),before)
   assert.deepEqual(triangleCount(true),beforeShadow)
   d.dispose()
 }finally{globalThis.document=previous;await server.close()}
})
