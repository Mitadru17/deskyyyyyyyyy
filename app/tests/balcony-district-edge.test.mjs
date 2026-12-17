import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createServer} from 'vite'

test('the lower left of the actual night balcony camera is solid terrain, not the sky under a street cutout',async()=>{
  const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  globalThis.HTMLCanvasElement=class {}
  const server=await createServer({configFile:false,cacheDir:'.vite-balcony-district-test',server:{middlewareMode:true,watch:null}})
  try{
    const [{createScene},{createOutdoors},{setBalconyView}]=await Promise.all([
      server.ssrLoadModule('/src/scene.ts'),server.ssrLoadModule('/src/scene/outdoors.ts'),server.ssrLoadModule('/src/scene/screenCamera.ts'),
    ])
    const desk=createScene(), outdoors=createOutdoors(desk)
    try{
      desk.mode('studio')
      desk.roomNodes.shapeLeft(1)
      outdoors.update(1000,{dayPhase:'night',condition:'clear'},{reduced:true,rightOpen:true,balconyOpen:true,hidden:false,balconyFocus:true})
      desk.root.updateMatrixWorld(true)
      const terrain=desk.roomNodes.balc.getObjectByName('balcony_city_continuous_grade')
      assert.ok(terrain?.isMesh && terrain.visible)
      const ray=new T.Raycaster()
      for(const [width,height] of [[1280,720],[1440,824],[390,346],[2560,1080],[390,844]]){
        const camera=new T.PerspectiveCamera(45,width/height,.025,10)
        setBalconyView(camera,width,height)
        for(const x of [-.995,-.95,-.80,-.60,-.40,0,.42,.70,.90,.995]){
          for(const y of [-.59,-.75,-.92,-.99]){
            ray.setFromCamera(new T.Vector2(x,y),camera)
            const hit=ray.intersectObject(terrain)[0]
            assert.ok(hit && hit.point.y > -1.47 && hit.point.clone().applyMatrix4(camera.matrixWorldInverse).z > -camera.far,`missing top surface at ${width}×${height} ${x},${y}`)
          }
        }
      }
    }finally{outdoors.dispose()}
  }finally{await server.close()}
})
