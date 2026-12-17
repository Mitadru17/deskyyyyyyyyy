import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {createServer} from 'vite'

test('focused sky fills the peripheral balcony glass without changing the room sky card',async()=>{
 const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 globalThis.HTMLCanvasElement=class {}
 const s=await createServer({configFile:false,cacheDir:'.vite-balcony-sky',server:{middlewareMode:true,watch:null}})
 try{
  const [{createScene},{createOutdoors},{setBalconyView}]=await Promise.all([
    s.ssrLoadModule('/src/scene.ts'),s.ssrLoadModule('/src/scene/outdoors.ts'),s.ssrLoadModule('/src/scene/screenCamera.ts')])
  const d=createScene(), ext=createOutdoors(d)
  try{
    const sky=d.roomNodes.balcSky, other=d.roomNodes.winSky, opts={reduced:true,rightOpen:true,balconyOpen:true,balconyFocus:true,hidden:false}
    const night={dayPhase:'night',condition:'clear'}
    d.root.updateMatrixWorld(true)
    const normal=sky.matrix.clone(),right=other.matrixWorld.clone()
    const ray=new T.Raycaster()
    assert.equal(sky.geometry.index.count,6)
    assert.equal(sky.material.depthWrite,false)
    for(const [w,h] of [[1280,720],[1440,824],[390,844],[2560,1080]]){
      const camera=new T.PerspectiveCamera(45,w/h,.025,10)
      setBalconyView(camera,w,h)
      ray.far=camera.far
      ext.update(1000,night,{...opts,balconySkyCamera:camera})
      d.root.updateMatrixWorld(true)
      for(const x of [-1,-.98,-.84,-.68,-.46,0,1])for(const y of [0,.28,.54,.78,1]){
        ray.setFromCamera(new T.Vector2(x,y),camera)
        // The GPU's far plane clips by view depth, not Euclidean ray length.
        ray.far=Infinity
        const hit=ray.intersectObject(sky)[0]
        assert(hit,'the camera-facing sky has no exposed viewport border')
        assert(Math.abs(hit.point.clone().applyMatrix4(camera.matrixWorldInverse).z+7.4)<.00001,
          'all sky corners remain inside the real far plane')
      }
    }
    ext.update(2000,night,{...opts,balconyFocus:false})
    d.root.updateMatrixWorld(true)
    assert(sky.matrixAutoUpdate&&sky.matrix.equals(normal),'exiting focus restores the original sky for other room views')
    assert(other.matrixWorld.equals(right),'only the balcony sky changed')
  }finally{ext.dispose();d.dispose()}
 }finally{delete globalThis.document;delete globalThis.HTMLCanvasElement;await s.close()}
})
