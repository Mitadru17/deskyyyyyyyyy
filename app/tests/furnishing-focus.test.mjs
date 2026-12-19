import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createServer} from 'vite'

test('physical bed, coffee, books, lamps and remote round trips',async()=>{
 const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 const server=await createServer({configFile:false,cacheDir:'/tmp/mury-furnishing/.cache',server:{middlewareMode:true,watch:null}})
 try{
  const {createScene}=await server.ssrLoadModule('/src/scene.ts')
  const {setRoomFocus,createRoomFocusPicker}=await server.ssrLoadModule('/src/scene/roomFocus.ts')
  const {createRoomInteractions}=await server.ssrLoadModule('/src/scene/roomInteractions.ts')
  const {createCouchReveal,REMOTE_NAME}=await server.ssrLoadModule('/src/scene/couchReveal.ts')
  const root=createScene()
  try{
   const get=id=>root.root.getObjectByName(id)
   root.root.updateMatrixWorld(true)
   const pick=createRoomFocusPicker(root.root),actions=createRoomInteractions(root.root)
   const couch=createCouchReveal(root.root),cam=new T.PerspectiveCamera(45,1,.025,10),ray=new T.Raycaster()
   assert.equal(setRoomFocus(cam,root.root,'remote',1280,820),false,'hidden remote cannot be inspected')
   couch.set(true,0,true);root.root.updateMatrixWorld(true)
   for(const [w,h] of [[1440,824],[390,680],[390,435],[844,375]]){
    for(const [id,name,xyz] of [
      ['coffee','left_wall_coffee_station',[-.025,.832,.15]],
      ['books','studio_reference_shelf',[-.14,.56,.07]],
      ['bed','bedroom_bed',[-.21,.40,0]],
      ['remote',REMOTE_NAME,[-.011,.012,-.048]]
    ]){
     assert(setRoomFocus(cam,root.root,id,w,h))
     const p=get(name).localToWorld(new T.Vector3(...xyz)).project(cam)
     assert(Math.abs(p.x)<.76&&Math.abs(p.y)<.76,id+' fits '+w+'x'+h)
     ray.setFromCamera(new T.Vector2(p.x,p.y),cam)
     assert.equal(pick(ray),id,id+' direct model ray at '+w+'x'+h)
     if(id==='remote')assert(couch.powerHit(ray),'remote has a real red power hit target')
    }
   }
   const station=new T.Box3().setFromObject(get('left_wall_coffee_station'))
   assert(station.max.z<3.54&&station.min.z>2.80,'coffee remains clear of cat-house reserve')
   const cabinet=new T.Box3().setFromObject(get('media_cabinet'))
   for(const [idx,id] of ['tv_lamp_left','tv_lamp_right'].entries()){
    const lamp=get(id),on=lamp.getObjectByName('switchable TV lamp pool')
    const p=lamp.localToWorld(new T.Vector3(0,.99,0))
    const b=new T.Box3().setFromObject(lamp)
    assert(idx===0?lamp.position.z>cabinet.max.z:lamp.position.z<cabinet.min.z,'lamps flank TV cabinet')
    assert(b.min.y>=-.741&&b.min.y<=-.735,'lamp base contacts floor')
    ray.set(p.clone().add(new T.Vector3(1,0,0)),new T.Vector3(-1,0,0))
    assert.equal(actions.pick(ray),id,'direct physical tap')
    assert.equal(on.visible,false);assert.equal(actions.toggle(id)[id],true)
    actions.update(1000,true)
    assert.equal(on.visible,true)
    assert.equal(actions.toggle(id)[id],false)
    actions.update(1016,true)
    assert.equal(on.visible,false)
   }
   assert.equal(actions.resting(),false)
   assert.equal(actions.toggle('rest').rest,true)
   assert(actions.resting())
   assert.equal(actions.toggle('rest').rest,false)
   assert.equal(actions.resting(),false)
  }finally{root.dispose()}
 }finally{delete globalThis.document;await server.close()}
})
