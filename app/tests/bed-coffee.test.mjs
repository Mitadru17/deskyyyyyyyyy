import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Raycaster,Vector2,Vector3} from 'three'
import {createServer} from 'vite'

test('bed focus stays inside the room; coffee has a physical control and a settling one-shot brew',async()=>{
  const ctx=new Proxy({},{get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  const server=await createServer({configFile:false,optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true,watch:null}})
  try{
    const {createScene}=await server.ssrLoadModule('/src/scene.ts')
    const {setRoomFocus,createRoomFocusPicker}=await server.ssrLoadModule('/src/scene/roomFocus.ts')
    const {createCoffeeBrewer}=await server.ssrLoadModule('/src/scene/coffeeStation.ts')
    const desk=createScene()
    try{
      const root=desk.root,find=name=>root.getObjectByName(name)
      root.updateMatrixWorld(true)
      const camera=new PerspectiveCamera(45,1,.025,10),ray=new Raycaster()
      const pick=createRoomFocusPicker(root),brewer=createCoffeeBrewer(root)
      for(const [w,h] of [[1440,800],[390,700],[844,375]]){
        assert(setRoomFocus(camera,root,'bed',w,h))
        assert(camera.position.z>-.38&&camera.position.z<4.53,'bed view never looks from outside the room')
        assert(camera.position.y>.6&&camera.position.y<2.12,'camera is overhead but below the ceiling')
        assert(camera.position.x < find('bedroom_bed').position.x,'from the open room side')
        ray.setFromCamera(new Vector2(0,0),camera)
        assert.equal(pick(ray),'bed','the bed remains in the centre of the scene')
        assert(setRoomFocus(camera,root,'coffee',w,h))
        const p=find('espresso_brew_button').getWorldPosition(new Vector3()).project(camera)
        ray.setFromCamera(new Vector2(p.x,p.y),camera)
        assert.equal(pick(ray),'coffee','the control belongs to the station')
        assert(brewer.hit(ray),'actual physical fascia has an espresso hit target')
      }
      const stream=find('coffee_brew_stream'),crema=find('crema_fill'),steam=find('coffee_brew_steam')
      assert(!stream.visible&&!crema.visible&&!steam.visible)
      assert(brewer.toggle())
      const start=performance.now()
      assert(brewer.update(start+700,false))
      assert(stream.visible&&crema.visible&&steam.visible)
      const rising=crema.position.y
      assert(!brewer.update(start+1600,false),'finished brew stops requesting animation frames')
      assert(!stream.visible&&!steam.visible&&crema.visible&&crema.position.y>rising)
      assert(!brewer.toggle());assert(!crema.visible)
      brewer.toggle()
      assert(!brewer.update(performance.now(),true))
      assert(crema.visible&&!steam.visible&&!stream.visible,'reduced motion completes immediately')
    }finally{desk.dispose()}
  }finally{delete globalThis.document;await server.close()}
})
