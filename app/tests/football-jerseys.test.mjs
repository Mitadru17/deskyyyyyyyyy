import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createServer} from 'vite'

test('exactly three referenced 3D jerseys hang on the side wall and only visible hems move',async()=>{
 const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null}})
 try{
  const {createScene}=await server.ssrLoadModule('/src/scene.ts')
  const {setRoomFocus,createRoomFocusPicker}=await server.ssrLoadModule('/src/scene/roomFocus.ts')
  const desk=createScene(), rack=desk.root.getObjectByName('room_football_jerseys')
  assert.deepEqual(rack.children.map(j=>j.name),['manchester_united','real_madrid','ac_milan'])
  assert.ok(rack.userData.decoration)
  assert.ok(rack.children.every(j=>j.userData.kitReference.startsWith('https://')))
  const bounds=new T.Box3().setFromObject(rack)
  assert.ok(bounds.min.z>1.14,'clears left end of AC enclosure')
  assert.ok(bounds.max.z<3.41,'no projection through rear wall')
  assert.ok(bounds.max.x<3.625,'stays on the interior side of the wall')
  assert.ok(bounds.max.x-bounds.min.x>.05,'true depth, not a billboard')
  const picker=createRoomFocusPicker(desk.root)
  const ray=new T.Raycaster()
  for(const [w,h] of [[1440,824],[390,346]]){
    const focus=new T.PerspectiveCamera(45,w/h,.025,10)
    assert.equal(setRoomFocus(focus,desk.root,'jerseys',w,h),true)
    for(const jersey of rack.children){
      const hit=jersey.localToWorld(new T.Vector3(0,-.28,.035)).project(focus)
      assert.ok(Math.abs(hit.x)<.79&&Math.abs(hit.y)<.75)
      ray.setFromCamera(new T.Vector2(hit.x,hit.y),focus)
      assert.equal(picker(ray),'jerseys')
    }
  }
  const cam=new T.PerspectiveCamera(44,1.8,.02,15)
  cam.position.set(.86,1.21,2.99)
  cam.lookAt(3.57,1.22,2.22);cam.updateMatrixWorld(true)
  assert.ok(desk.roomNodes.footballJerseys.update(cam,1100,true))
  for(const j of rack.children){
    const mesh=j.getObjectByName('draped football jersey shell')
    const coords=mesh.geometry.attributes.position
    const [waveA,waveB]=mesh.geometry.morphAttributes.position
    assert.ok(coords.count>1000)
    assert.ok(waveA.array.some(n=>Math.abs(n)>.009))
    assert.ok(waveB.array.some(n=>Math.abs(n)>.009))
    assert.deepEqual([waveA.getZ(0),waveB.getZ(0)].map(n=>Math.abs(n)),[0,0])
    assert.ok(mesh.morphTargetInfluences.some(x=>Math.abs(x)>.1))
  }
  assert.equal(desk.roomNodes.footballJerseys.update(cam,1600,false),false)
  cam.lookAt(-4,1,2);cam.updateMatrixWorld(true)
  assert.equal(desk.roomNodes.footballJerseys.update(cam,2300,true),false)
  for(const j of rack.children)assert.deepEqual(j.getObjectByName('draped football jersey shell').morphTargetInfluences,[0,0])
  desk.dispose()
 }finally{await server.close()}
})
