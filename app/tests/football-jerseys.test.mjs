import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createServer} from 'vite'

test('three credited static shadow boxes show their exact club, number and position; direct ray inspection works',async()=>{
 const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 const server=await createServer({configFile:false,cacheDir:'/tmp/mury-furnishing/.cache',server:{middlewareMode:true,watch:null}})
 try{
  const {createScene}=await server.ssrLoadModule('/src/scene.ts')
  const {footballKits}=await server.ssrLoadModule('/src/scene/footballJerseys.ts')
  const {setRoomFocus,createRoomFocusPicker,jerseyFocuses}=await server.ssrLoadModule('/src/scene/roomFocus.ts')
  const desk=createScene(),rack=desk.root.getObjectByName('room_football_jerseys')
  try{
   desk.root.updateMatrixWorld(true)
   assert.deepEqual(rack.children.map(j=>j.name),['real_madrid','ac_milan','santos'])
   assert.deepEqual(footballKits.map(kit=>[kit.player,kit.number]),[['RONALDO','7'],['KAKÁ','22'],['NEYMAR JR','11']])
   const picker=createRoomFocusPicker(desk.root),ray=new T.Raycaster()
   for(const [i,frame] of rack.children.entries()){
    const b=new T.Box3().setFromObject(frame)
    assert(frame.userData.kitReference.startsWith('https://'))
    assert(frame.getObjectByName('draped football jersey shell').geometry.attributes.position.count>1000)
    assert(b.max.x-b.min.x>.075,'frame has cabinet depth')
    assert(frame.getObjectByName('club and era exhibit plate'))
    if(i<2)assert(b.min.x>-3.416&&b.max.x<-3.31&&b.min.y>.815,'TV pair stays wall–side and clears TV')
    else assert(b.min.x>3.52&&b.max.x<3.625&&b.min.z>2.57,'third frame by bed, clear of AC')
    for(const [w,h] of [[1440,824],[390,680],[844,375]]){
     const cam=new T.PerspectiveCamera(45,w/h,.025,10)
     assert(setRoomFocus(cam,desk.root,jerseyFocuses[i],w,h))
     const hit=frame.localToWorld(new T.Vector3(0,0,.074)).project(cam)
     ray.setFromCamera(new T.Vector2(hit.x,hit.y),cam)
     assert.equal(picker(ray),jerseyFocuses[i])
     for(const x of [-.305,.305])for(const y of [-.347,.347]){
      const p=frame.localToWorld(new T.Vector3(x,y,.085)).project(cam)
      assert(Math.abs(p.x)<.82&&Math.abs(p.y)<.75)
     }
     assert.equal(desk.roomNodes.footballJerseys.update(cam,1100,true),false,'frames do not request ambient animation')
    }
   }
  }finally{desk.dispose()}
 }finally{delete globalThis.document;await server.close()}
})
