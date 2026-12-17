import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {createServer} from 'vite'

test('the direct balcony zoom settles into a level photographic balcony framing with solid foreground',async()=>{
  const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  const server=await createServer({configFile:false,cacheDir:'.vite-balcony-standing',server:{middlewareMode:true,watch:null}})
  try{
    const [{createScene},{setBalconyView,balconyZoomProgress,advanceBalconyZoom,BALCONY_ZOOM_MS},{BALCONY_OPENING}]=await Promise.all([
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
      assert.equal(balconyZoomProgress(BALCONY_ZOOM_MS/2,false),.5)
      assert.equal(balconyZoomProgress(BALCONY_ZOOM_MS,false),1)
      assert.equal(balconyZoomProgress(0,true),1)
      const clock={duration:BALCONY_ZOOM_MS,last:null,elapsed:0}
      assert.equal(advanceBalconyZoom(clock,760,false),0,'GPU startup lag does not skip the first visible frame')
      const delayed=advanceBalconyZoom(clock,2260,false)
      assert.ok(delayed>0&&delayed<.05,'large render stalls do not jump straight to the destination')
      const regular={duration:BALCONY_ZOOM_MS,last:null,elapsed:0}
      assert.equal(advanceBalconyZoom(regular,0,false),0)
      for(let ms=20;ms<=480;ms+=20)advanceBalconyZoom(regular,ms,false)
      assert.equal(advanceBalconyZoom(regular,490,false),.5)
      for(let ms=510;ms<=970;ms+=20)advanceBalconyZoom(regular,ms,false)
      assert.equal(advanceBalconyZoom(regular,980,false),1)
      assert.equal(advanceBalconyZoom({duration:BALCONY_ZOOM_MS,last:null,elapsed:0},0,true),1)
      for(const [w,h] of [[1440,824],[390,346],[390,844]]){
        const cam=new T.PerspectiveCamera(45,w/h,.025,10)
        setBalconyView(cam,w,h)
        const forward=cam.getWorldDirection(new T.Vector3())
        assert.ok(Math.abs(forward.x)<.35,'the eye looks mostly outward, never sideways')
        assert.ok(cam.position.y-BALCONY_OPENING.floor>1.29)
        assert.ok(cam.position.z>-.66,'the direct optical move stops near the threshold')
        assert.ok(Math.abs(forward.y)<1e-8,'verticals stay upright')
        const ray=new T.Raycaster()
        let deckSeen=false
        for(const x of [-.93,-.69,-.45,-.21,0,.21,.45,.69,.93]){
          ray.setFromCamera(new T.Vector2(x,-.984),cam)
          deckSeen ||= ray.intersectObject(deck).length>0
        }
        // The reference only exposes a planted corner; never stop outside the guard.
        const guard=d.roomNodes.balc.getObjectByName('balcony_guard_top')
        const rail=new T.Box3().setFromObject(guard)
        const screens=[rail.min.x,rail.max.x].map(x=>new T.Vector3(x,rail.max.y,rail.getCenter(new T.Vector3()).z).project(cam))
        assert.ok(screens.some(q=>q.y<-.17)&&screens.every(q=>q.y>-1.04),'real rail is framed toward the bottom')
        assert.ok(deckSeen||cam.position.z>rail.max.z+.50,'camera remains well inside the installed guard')
        const box=new T.Box3().setFromObject(planter)
        const top=box.getCenter(new T.Vector3());top.y=box.max.y
        const plant=top.clone().project(cam)
        const leafEdge=top.setX(T.MathUtils.lerp(box.min.x,box.max.x,.75)).project(cam)
        assert.ok(leafEdge.x>-1.05&&plant.x<1&&plant.y>-1&&plant.y<.27,
          `plant ${w}×${h}: ${plant.toArray()}`)
      }
    }finally{d.dispose()}
  }finally{delete globalThis.document;await server.close()}
})
