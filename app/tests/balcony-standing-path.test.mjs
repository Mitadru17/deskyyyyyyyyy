import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {createServer} from 'vite'

test('the direct balcony zoom settles quickly into a straight eye-height view with a real deck corner',async()=>{
  const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  const server=await createServer({configFile:false,cacheDir:'.vite-balcony-standing',server:{middlewareMode:true,watch:null}})
  try{
    const [{createScene},{setBalconyView,balconyZoomProgress},{BALCONY_OPENING}]=await Promise.all([
      server.ssrLoadModule('/src/scene.ts'),server.ssrLoadModule('/src/scene/screenCamera.ts'),
      server.ssrLoadModule('/src/scene/walkoutBalcony.ts'),
    ])
    const d=createScene()
    try{
      d.roomNodes.shapeLeft(1)
      d.root.updateMatrixWorld(true)
      const deck=d.roomNodes.balc.getObjectByName('balcony_terrace_deck')
      const planter=d.roomNodes.balc.getObjectByName('balcony_floor_planter')
      assert.ok(deck&&planter)
      assert.equal(balconyZoomProgress(0,false),0)
      assert.equal(balconyZoomProgress(260,false),.5)
      assert.equal(balconyZoomProgress(520,false),1)
      assert.equal(balconyZoomProgress(0,true),1)
      for(const [w,h] of [[1440,824],[390,346],[390,844]]){
        const cam=new T.PerspectiveCamera(45,w/h,.025,10)
        setBalconyView(cam,w,h)
        const forward=cam.getWorldDirection(new T.Vector3())
        assert.ok(Math.abs(forward.x)<1e-8,'lens looks square through opening, never oblique')
        assert.ok(cam.position.y-BALCONY_OPENING.floor>1.45)
        assert.ok(cam.position.z>-.48,'stop at doorway instead of performing a walk across tile')
        assert.ok(Math.abs(forward.y)<1e-8,'verticals stay upright')
        const ray=new T.Raycaster()
        let deckSeen=false
        for(const x of [-.93,-.69,-.45,-.21,0,.21,.45,.69,.93]){
          ray.setFromCamera(new T.Vector2(x,-.984),cam)
          deckSeen ||= ray.intersectObject(deck).length>0
        }
        assert.ok(deckSeen,`a real deck edge is visible in the bottom strip at ${w}×${h}`)
        const box=new T.Box3().setFromObject(planter)
        const top=box.getCenter(new T.Vector3());top.y=box.max.y
        const plant=top.clone().project(cam)
        const leafEdge=top.setX(T.MathUtils.lerp(box.min.x,box.max.x,.75)).project(cam)
        assert.ok(leafEdge.x>-1&&plant.x<1&&plant.y>-1&&plant.y<-.15,
          `plant ${w}×${h}: ${plant.toArray()}`)
      }
    }finally{d.dispose()}
  }finally{delete globalThis.document;await server.close()}
})
