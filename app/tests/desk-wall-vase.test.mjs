import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {createServer} from 'vite'

test('side vase rests on its wall ledge without overlapping the sofa and new wall objects clear the original notes',async()=>{
 const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 const oldSelf=globalThis.self,oldImage=globalThis.createImageBitmap
 globalThis.self=globalThis
 globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}})
 const server=await createServer({configFile:false,cacheDir:'.vite-wall-vase-test',server:{middlewareMode:true,watch:null}})
 try{
   const {createScene}=await server.ssrLoadModule('/src/scene.ts')
   const d=createScene()
   try{
     const {PRODUCTION_MODELS}=await server.ssrLoadModule('/src/config/models.ts')
     const {scale,offsetY,url}=PRODUCTION_MODELS.find(x=>x.id==='side_ceramic_vase')
     const data=await readFile(new URL('../public'+url,import.meta.url))
     const {scene}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')
     scene.scale.multiplyScalar(scale)
     scene.position.y+=offsetY
     const sofa=d.root.getObjectByName('two_seat_linen_sofa')
     const vase=d.root.getObjectByName('side_ceramic_vase')
     const shelf=d.root.getObjectByName('wall-mounted walnut flower ledge')
     const bracket=d.root.getObjectByName('concealed side ledge bracket')
     vase.add(scene)
     d.root.updateMatrixWorld(true)
     const wood=new T.Box3().setFromObject(shelf,true)
     const loaded=new T.Box3().setFromObject(scene,true)
     const proxy=new T.Box3().setFromObject(vase.children[0],true)
     assert(Math.abs(loaded.min.y-wood.max.y)<.001&&Math.abs(proxy.min.y-wood.max.y)<.001,'GLB and fallback foot are planted on timber')
     assert(loaded.min.x>wood.min.x&&loaded.max.x<wood.max.x&&loaded.min.z>wood.min.z&&loaded.max.z<wood.max.z)
     const mount=new T.Box3().setFromObject(bracket,true)
     sofa.traverse(node=>{
       if(node instanceof T.Mesh){
         const b=new T.Box3().setFromObject(node,true)
         assert(!b.intersectsBox(wood)&&!b.intersectsBox(loaded)&&!b.intersectsBox(mount),'resting shelf, vase and bracket clear each upholstered part')
       }
     })
     const decor=d.root.getObjectByName('two small framed study prints')
     assert(decor&&decor.children.length===4)
     const box=new T.Box3().setFromObject(decor,true)
     for(const id of ['poster_01','poster_02','poster_03']){
       assert(box.min.y>new T.Box3().setFromObject(d.objects.get(id),true).max.y+.07)
     }
     assert(box.min.x>-.85&&box.max.x<-.23,'entire cluster fits the exact wall sliver above, not on the balcony or monitor')
   }finally{d.dispose()}
 }finally{
   delete globalThis.document;globalThis.self=oldSelf;globalThis.createImageBitmap=oldImage
   await server.close()
 }
})
