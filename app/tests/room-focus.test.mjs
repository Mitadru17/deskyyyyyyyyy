import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createServer} from 'vite'

test('room close-ups frame real objects and reliably pick individual physical prints',async()=>{
 const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 const server=await createServer({configFile:false,cacheDir:'.vite-room-focus-test',server:{middlewareMode:true,watch:null}})
 try{
  const {createScene}=await server.ssrLoadModule('/src/scene.ts')
  const {setRoomOverview}=await server.ssrLoadModule('/src/scene/screenCamera.ts')
  const {createRoomFocusPicker,editorialPrints,setRoomFocus}=await server.ssrLoadModule('/src/scene/roomFocus.ts')
  const {createRoomInteractions}=await server.ssrLoadModule('/src/scene/roomInteractions.ts')
  const {setMinibarOpen,updateMinibar}=await server.ssrLoadModule('/src/scene/minibar.ts')
  const d=createScene()
  try{
    d.root.updateMatrixWorld(true)
    d.roomNodes.gamingChair.visible=true
    const rear=d.root.getObjectByName('interior rear wall')
    rear.visible=false
    const pick=createRoomFocusPicker(d.root)
    const controls=createRoomInteractions(d.root)
    const ray=new T.Raycaster()
    const focus=new T.PerspectiveCamera(45,1,.025,10)
    const tv=d.root.getObjectByName('media_tv_screen')
    const ps=d.root.getObjectByName('media_console_replaceable')
    const fridge=d.root.getObjectByName('lounge_minibar')
    const lamp=ps.getObjectByName('Recessed console status light')
    assert(tv.material.map.isCanvasTexture&&tv.userData.input==='archive-channel')
    assert.equal(controls.toggle('console').console,true)
    assert.equal(lamp.material.color.getHexString(),'84b4ff')
    assert.equal(controls.toggle('console').console,false)
    assert.equal(lamp.material.color.getHexString(),'35496d')
    const tvCenter=tv.getWorldPosition(new T.Vector3())
    const consoleCenter=new T.Box3().setFromObject(ps).getCenter(new T.Vector3())
    const fridgePoint=fridge.localToWorld(new T.Vector3(-.13,.41,.24))
    const targets=[['tv',tvCenter],['console',consoleCenter],['minibar',fridgePoint],
      ...editorialPrints.map(([id])=>[id,d.root.getObjectByName(id).getWorldPosition(new T.Vector3())])]
    setRoomOverview(focus,1440,824)
    for(const [id,point] of targets){
      const p=point.clone().project(focus)
      assert(Math.abs(p.x)<.98&&Math.abs(p.y)<.9,`desktop overview shows ${id}`)
      ray.setFromCamera(new T.Vector2(p.x,p.y),focus)
      assert.equal(pick(ray),id,`desktop native first click hits ${id}`)
    }
    function occupancy(bounds,id){
      assert(bounds.every(v=>Math.abs(v.x)<.84&&Math.abs(v.y)<.75),`${id} stays clear of control chrome`)
      const x=bounds.map(v=>v.x),y=bounds.map(v=>v.y)
      assert(Math.max(...x)-Math.min(...x)>1.05||Math.max(...y)-Math.min(...y)>1.04,`${id} is a real zoom, not an overview`)
    }
    for(const [w,h] of [[1440,824],[390,435],[390,680],[844,340]]){
      for(const [id,point] of targets){
        assert(setRoomFocus(focus,d.root,id,w,h))
        const at=point.clone().project(focus)
        assert(Math.abs(at.x)<.44&&Math.abs(at.y)<.45)
        ray.setFromCamera(new T.Vector2(at.x,at.y),focus)
        assert.equal(pick(ray),id,`${w}x${h} close-up picks ${id}`)
        if(id==='tv'||id.startsWith('room_poster_')){
          const node=id==='tv'?tv:d.root.getObjectByName(id)
          const [x,y]=node.userData.extent
          occupancy([[-x,-y],[x,-y],[x,y],[-x,y]].map(([a,b])=>node.localToWorld(new T.Vector3(a/2,b/2,0)).project(focus)),id)
        }
      }
      controls.toggle('tv')
      setRoomFocus(focus,d.root,'tv',w,h)
      ray.setFromCamera(new T.Vector2(),focus)
      assert.equal(pick(ray),'tv','the real TV stays selectable with its screen off')
      controls.toggle('tv')
    }
    setMinibarOpen(d.root,true);updateMinibar(d.root,undefined,0,true)
    setRoomFocus(focus,d.root,'minibar',390,680)
    const hinge=d.root.getObjectByName('minibar_hinge')
    const panel=hinge.localToWorld(new T.Vector3(.16,.04,.04)).project(focus)
    assert(Math.abs(panel.x)<.8&&Math.abs(panel.y)<.72,'opened door remains inside the close-up')
  }finally{d.dispose()}
 }finally{delete globalThis.document;await server.close()}
})
