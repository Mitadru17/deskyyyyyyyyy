import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createServer} from 'vite'

test('room props respond on their actual meshes and stay independent of the desk',async()=>{
 const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 const server=await createServer({configFile:false,cacheDir:'.vite-room-controls-test',server:{middlewareMode:true,watch:null}})
 try{
  const {createScene}=await server.ssrLoadModule('/src/scene.ts')
  const {createRoomInteractions}=await server.ssrLoadModule('/src/scene/roomInteractions.ts')
  const d=createScene()
  try{
    d.root.updateMatrixWorld(true)
    const r=createRoomInteractions(d.root)
    const pillow=d.root.getObjectByName('room_sofa_accent_cushion'),led=d.root.getObjectByName('room_ac_indicator')
    const louvers=d.root.getObjectByName('room_ac_louvers'),screen=d.root.getObjectByName('media_tv_screen')
    assert(pillow&&led&&louvers&&screen)
    const first=pillow.position.clone()
    const physical=pillow.getWorldPosition(new T.Vector3())
    const ray=new T.Raycaster(physical.clone().add(new T.Vector3(0,0,.33)),new T.Vector3(0,0,-1))
    assert.equal(r.pick(ray),'pillow')
    r.toggle('pillow');r.update(50,true)
    assert(pillow.position.distanceTo(first)>.3)
    r.toggle('pillow');r.update(100,true)
    assert(pillow.position.equals(first))
    assert.equal(r.toggle('tv').tv,false);assert.equal(screen.visible,false)
    r.toggle('tv');assert.equal(screen.visible,true)
    assert.equal(r.toggle('ac').ac,true);r.update(150,true)
    assert(led.visible);assert(Math.abs(louvers.rotation.x+.36)<.00001)
    r.toggle('ac');r.update(200,true)
    assert(!led.visible);assert(Math.abs(louvers.rotation.x-.06)<.00001)
    assert.equal(r.toggle('fridge').fridge,true)
    assert.equal(r.toggle('fridge').fridge,false)
  }finally{d.dispose()}
 }finally{delete globalThis.document;await server.close()}
})
