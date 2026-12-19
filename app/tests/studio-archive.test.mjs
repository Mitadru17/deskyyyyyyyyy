import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createServer} from 'vite'

test('the reference shelf and hollow keepsake box are independent physical targets',async()=>{
 const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 const server=await createServer({configFile:false,cacheDir:'/tmp/mury-studio-archive/.cache',server:{middlewareMode:true,watch:null}})
 try{
  const {createScene}=await server.ssrLoadModule('/src/scene.ts')
  const {setRoomFocus,createRoomFocusPicker}=await server.ssrLoadModule('/src/scene/roomFocus.ts')
  const {KEEPSAKE_NAME,createKeepsakeLid}=await server.ssrLoadModule('/src/scene/studioShelf.ts')
  const {studioBooks,keepsakePhotos}=await server.ssrLoadModule('/src/config/studioArchive.ts')
  const desk=createScene()
  try{
   const root=desk.root, shelf=root.getObjectByName('studio_reference_shelf')
   const keepsake=root.getObjectByName(KEEPSAKE_NAME)
   const hinge=keepsake.getObjectByName('studio_keepsake_hinge')
   const shell=keepsake.getObjectByName('hollow leather keepsake walls')
   assert.equal(keepsake.parent,shelf)
   assert.equal(shell.count,4)
   assert.equal(shelf.getObjectByName('hardcase book covers and spines').count,studioBooks.length*3)
   assert(!studioBooks.some(book=>!book.title||!book.author),'every spine has a readable title/author form')
   assert.deepEqual(keepsakePhotos,[],'no user photos are shipped without review')
   root.updateMatrixWorld(true)
   const pick=createRoomFocusPicker(root),camera=new T.PerspectiveCamera(45,1,.025,10),ray=new T.Raycaster()
   const lid=createKeepsakeLid(root)
   assert.equal(hinge.rotation.x,0,'box starts closed')
   assert.equal(lid.update(true,16,false),true,'non-reduced opening starts easing')
   assert(hinge.rotation.x<0&&hinge.rotation.x>-.8)
   assert.equal(lid.update(true,120,true),false,'reduced motion opens immediately')
   assert(hinge.rotation.x<-1)
   root.updateMatrixWorld(true)
   assert(new T.Box3().setFromObject(hinge).max.y<shelf.localToWorld(new T.Vector3(0,.37,0)).y,'open lid clears the next shelf above')
   for(const [w,h] of [[1440,824],[390,680],[390,435],[844,375]]){
    for(const [id,object,point] of [
     ['books',shelf,new T.Vector3(-.14,.56,.07)],
     ['keepsake',keepsake,new T.Vector3(0,.07,.099)],
    ]){
     assert(setRoomFocus(camera,root,id,w,h))
     const projected=object.localToWorld(point).project(camera)
     assert(Math.abs(projected.x)<.76&&Math.abs(projected.y)<.76,id+' fits at '+w+'x'+h)
     ray.setFromCamera(new T.Vector2(projected.x,projected.y),camera)
     assert.equal(pick(ray),id,id+' is its own physical click target '+w+'x'+h)
    }
   }
   assert.equal(lid.update(false,140,true),false)
   assert.equal(Number(hinge.rotation.x),0)
  }finally{desk.dispose()}
 }finally{delete globalThis.document;await server.close()}
})
