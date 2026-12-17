import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Raycaster,Vector2,Vector3} from 'three'
import {createServer} from 'vite'

test('balcony view looks through an open floor-level doorway to the neighborhood',async()=>{
 const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 const server=await createServer({configFile:false,cacheDir:'.vite-walkout-test',server:{middlewareMode:true,watch:null}})
 try{
  const {createScene}=await server.ssrLoadModule('/src/scene.ts')
  const {setBalconyView}=await server.ssrLoadModule('/src/scene/screenCamera.ts')
  const {BALCONY_OPENING}=await server.ssrLoadModule('/src/scene/walkoutBalcony.ts')
  const d=createScene()
  try{
    const map=d.roomNodes.balcSky
    for(const [w,h] of [[1440,824],[390,440]]){
      const camera=new PerspectiveCamera(45,w/h,.025,10)
      setBalconyView(camera,w,h)
      const ray=new Raycaster()
      ray.setFromCamera(new Vector2(0,0),camera)
      const threshold=ray.ray.at((-0.478-ray.ray.origin.z)/ray.ray.direction.z,new Vector3())
      assert(threshold.x>BALCONY_OPENING.left&&threshold.x<BALCONY_OPENING.right)
      assert(threshold.y>BALCONY_OPENING.floor&&threshold.y<BALCONY_OPENING.head)
      d.roomNodes.shapeLeft(0);d.root.updateMatrixWorld(true)
      const closed=ray.intersectObject(d.roomNodes.leftPanels,true)
      assert(closed.length>0)
      d.roomNodes.shapeLeft(1);d.root.updateMatrixWorld(true)
      assert.equal(ray.intersectObject(d.roomNodes.leftPanels,true).length,0)
      assert(ray.intersectObject(map).length>0,'open view retains neighborhood backing')
    }
  }finally{d.dispose()}
 }finally{delete globalThis.document;await server.close()}
})
