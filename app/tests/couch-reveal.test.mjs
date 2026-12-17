import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {createServer} from 'vite'

test('standing couch close-up and remote reveal use the real cushion and repeat exactly',async()=>{
 const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 const server=await createServer({configFile:false,cacheDir:'.vite-couch-reveal-test',server:{middlewareMode:true,watch:null}})
 try{
  const {createScene}=await server.ssrLoadModule('/src/scene.ts')
  const {createRoomFocusPicker,setRoomFocus}=await server.ssrLoadModule('/src/scene/roomFocus.ts')
  const {setRoomOverview}=await server.ssrLoadModule('/src/scene/screenCamera.ts')
  const {createCouchReveal,COUCH_NAME,COUCH_BACK,COUCH_REVEAL_MS}=await server.ssrLoadModule('/src/scene/couchReveal.ts')
  const desk=createScene()
  try{
    const sofa=desk.root.getObjectByName(COUCH_NAME)
    const pillow=sofa.getObjectByName('room_sofa_accent_cushion')
    const back=sofa.getObjectByName(COUCH_BACK)
    const remote=sofa.getObjectByName('couch_hidden_tv_remote')
    const rear=desk.root.getObjectByName('interior rear wall')
    assert(sofa&&pillow&&back&&remote&&rear)
    rear.visible=false
    const pillowHome=pillow.position.toArray(),backHome=back.position.toArray()
    const interaction=createCouchReveal(desk.root)
    const picker=createRoomFocusPicker(desk.root)
    const cam=new T.PerspectiveCamera(45,1,.025,10),ray=new T.Raycaster()
    const pose=()=>[...remote.position.toArray(),...remote.quaternion.toArray()]
    const hidden=pose()
    assert.equal(remote.visible,false)

    desk.root.updateMatrixWorld(true)
    for(const [w,h] of [[1440,824],[390,435],[390,680],[844,340]]){
      setRoomOverview(cam,w,h)
      const couchPoint=sofa.localToWorld(new T.Vector3(.20,.502,.10)).project(cam)
      assert(Math.abs(couchPoint.x)<1&&Math.abs(couchPoint.y)<1,'wide room shows actual sofa')
      ray.setFromCamera(new T.Vector2(couchPoint.x,couchPoint.y),cam)
      assert.equal(picker(ray),'couch',`${w}×${h} wide room tap intersects actual sofa`)
      assert(setRoomFocus(cam,desk.root,'couch',w,h))
      const seatPoint=sofa.localToWorld(new T.Vector3(.205,.382,.046)).project(cam)
      assert(Math.abs(seatPoint.x)<.47&&Math.abs(seatPoint.y)<.66,'right seam is inside close-up controls')
      ray.setFromCamera(new T.Vector2(seatPoint.x,seatPoint.y),cam)
      assert.equal(picker(ray),'couch',`${w}×${h} native room picking keeps physical focus`)
      assert(interaction.pick(ray),`${w}×${h} right cushion supports direct reveal`)
    }

    assert(interaction.set(true,100,false))
    assert(interaction.update(100+COUCH_REVEAL_MS*.49,false))
    assert(remote.visible)
    assert(back.position.y>backHome[1]+.035)
    assert(remote.position.z>-.12&&remote.position.z<.112)
    assert.equal(interaction.update(100+COUCH_REVEAL_MS,false),false)
    const shown=pose()
    assert(remote.position.z>.14&&remote.position.y>.395)
    assert.deepEqual(back.position.toArray(),backHome)
    assert.deepEqual(pillow.position.toArray(),pillowHome,'accent cushion has not been moved or reset')
    desk.root.updateMatrixWorld(true)
    const tip=remote.getWorldPosition(new T.Vector3()).project(cam)
    ray.setFromCamera(new T.Vector2(tip.x,tip.y),cam)
    assert(interaction.pick(ray),'tap the emerged remote to tuck it away')

    assert(interaction.set(false,900,false))
    assert(interaction.update(900+COUCH_REVEAL_MS*.5,false))
    interaction.update(900+COUCH_REVEAL_MS,false)
    assert(!remote.visible)
    assert.deepEqual(pose(),hidden)
    interaction.set(true,2100,true)
    assert.deepEqual(pose(),shown,'reduced motion lands on the real reveal pose')
    interaction.reset()
    interaction.set(true,3000,false)
    interaction.update(3000+COUCH_REVEAL_MS,false)
    assert.deepEqual(pose(),shown,'second play follows the same trajectory and endpoint')
    interaction.reset()
    assert.deepEqual(pose(),hidden)
  }finally{desk.dispose()}
 }finally{delete globalThis.document;await server.close()}
})
