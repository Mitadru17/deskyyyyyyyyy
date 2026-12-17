import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {createServer} from 'vite'

test('standing camera walks through the open doorway and retains a small span of the real deck',async()=>{
  const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  const server=await createServer({configFile:false,cacheDir:'.vite-balcony-standing',server:{middlewareMode:true,watch:null}})
  try{
    const [{createScene},{setBalconyView,setRoomOverview,balconyWalkPath,balconyWalkDuration},{BALCONY_OPENING},{fit}]=await Promise.all([
      server.ssrLoadModule('/src/scene.ts'),server.ssrLoadModule('/src/scene/screenCamera.ts'),
      server.ssrLoadModule('/src/scene/walkoutBalcony.ts'),server.ssrLoadModule('/src/view.ts'),
    ])
    const d=createScene()
    try{
      d.roomNodes.shapeLeft(1)
      d.root.updateMatrixWorld(true)
      const deck=d.roomNodes.balc.getObjectByName('balcony_terrace_deck')
      const point=new T.Vector3(), ray=new T.Raycaster()
      for(const [w,h] of [[1440,824],[390,346],[390,844]]){
        const cam=new T.PerspectiveCamera(45,w/h,.025,10)
        setBalconyView(cam,w,h)
        // The vertical line below the eye lands on the actual rendered slab,
        // not street level or an abstract boxed camera zone.
        ray.set(cam.position,new T.Vector3(0,-1,0))
        const floorHit=ray.intersectObject(deck)[0]
        assert.ok(floorHit&&floorHit.distance>1.50&&floorHit.distance<1.63)
        const backCorner=deck.localToWorld(new T.Vector3(-.495,.0085,-.308)).project(cam)
        assert.ok(Math.abs(backCorner.x)<.95&&backCorner.y>-.99&&backCorner.y<-.63,`corner ${w}×${h}: ${backCorner.toArray()}`)
        const seating=new T.PerspectiveCamera(), standing=new T.PerspectiveCamera()
        fit(seating,d,w,h);setRoomOverview(standing,w,h)
        assert(balconyWalkDuration(standing.position)>3400)
        assert(balconyWalkDuration(standing.position)>balconyWalkDuration(seating.position))
        for(const from of [seating.position,standing.position]){
          const walk=balconyWalkPath(from,cam.position)
          assert.deepEqual(walk(point,0).toArray(),from.toArray())
          let crossed=false
          for(let i=0;i<=200;i++){
            walk(point,i/200)
            if(point.z<-.32&&point.z>-.51){
              crossed=true
              assert.ok(point.x>BALCONY_OPENING.left+.15&&point.x<BALCONY_OPENING.right-.15)
              assert.ok(point.y<BALCONY_OPENING.head-.10&&point.y>BALCONY_OPENING.floor+1.5)
            }
          }
          assert.ok(crossed)
          assert.deepEqual(walk(point,1).toArray(),cam.position.toArray())
        }
      }
    }finally{d.dispose()}
  }finally{delete globalThis.document;await server.close()}
})
