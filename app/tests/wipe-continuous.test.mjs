import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Raycaster,Vector2,Vector3} from 'three'
import {createServer} from 'vite'

const noOp=()=>{}
const gradient=()=>({addColorStop:noOp})
const context=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(obj,key)=>obj[key]??noOp})

test('one captured wipe tracks laptop, main and upper glass, without connecting UV across screens',async()=>{
 const restore=globalThis.document
 globalThis.document={createElement:()=>({getContext:()=>context})}
 const server=await createServer({configFile:false,cacheDir:'.vite-wipe-continuous-test',server:{middlewareMode:true,watch:null}})
 try{
  const {createScene}=await server.ssrLoadModule('/src/scene.ts')
  const {fit}=await server.ssrLoadModule('/src/view.ts')
  const {createWipeCloth,wipeAtRay,wipeFrom}=await server.ssrLoadModule('/src/scene/wipeCloth.ts')
  const desk=createScene(), clothRoot=new Group()
  const candidates=['dust_laptop','dust_monitor','dust_upper_monitor']
    .map(id=>({id,surface:desk.objects.get(id).getObjectByName('dust_mask')}))
  const cloth=createWipeCloth(clothRoot,undefined,()=>{})
  for(const [w,h,tolerance] of [[960,524,.018],[390,447,.10]]){
    const camera=new PerspectiveCamera(44,w/h,.02,14), ray=new Raycaster()
    fit(camera,desk,w,h,true)
    let previous
    for(const [i,screen] of candidates.entries()){
      for(const offsets of [[-.20,.14],[.26,-.17]]){
        const [u,v]=i%2?offsets.map(n=>-n):offsets
        const screenPoint=screen.surface.localToWorld(new Vector3(u,v,0))
        const ndc=screenPoint.clone().project(camera)
        ray.setFromCamera(new Vector2(ndc.x,ndc.y),camera)
        const hit=wipeAtRay(ray.ray,candidates,tolerance)
        assert.equal(hit?.id,screen.id,'nearest genuine glass follows pointer in a single gesture')
        assert(Math.abs(hit.uv.x-u-.5)<1e-6&&Math.abs(hit.uv.y-v-.5)<1e-6,'glass UV is one-to-one')
        const from=wipeFrom(previous,hit)
        assert.equal(from,previous?.id===hit.id?previous.uv:hit.uv,'transfer does not wipe a streak across UV spaces')
        cloth.move(hit.surface,hit.uv.x,hit.uv.y,hit.uv.x-from.x,hit.uv.y-from.y,true)
        const expected=screenPoint.addScaledVector(new Vector3(0,0,1).transformDirection(screen.surface.matrixWorld),.012)
        assert(cloth.node.visible&&cloth.node.position.distanceTo(expected)<1e-6,'same physical cloth visibly contacts new surface immediately')
        previous=hit
      }
    }
    ray.setFromCamera(new Vector2(-.93,-.90),camera)
    assert.equal(wipeAtRay(ray.ray,candidates,tolerance),undefined,'blank pointer is not projected onto the old screen')
  }
  cloth.dispose();desk.dispose()
 }finally{await server.close();globalThis.document=restore}
})
