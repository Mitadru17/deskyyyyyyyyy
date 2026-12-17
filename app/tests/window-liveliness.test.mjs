import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {createServer} from 'vite'

test('right-window foliage keeps its batch; vase, articulated pigeon and reduced motion are stable',async()=>{
 const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 globalThis.HTMLCanvasElement=class {}
 const server=await createServer({configFile:false,cacheDir:'.vite-window-liveliness-test',server:{middlewareMode:true,watch:null}})
 try{
   const [{createScene},{createOutdoors},{setWindowView},{updatePlants}]=await Promise.all([
     server.ssrLoadModule('/src/scene.ts'),server.ssrLoadModule('/src/scene/outdoors.ts'),
     server.ssrLoadModule('/src/scene/screenCamera.ts'),server.ssrLoadModule('/src/scene/plants.ts')])
   const desk=createScene(),outdoors=createOutdoors(desk),r=desk.roomNodes
   try{
     desk.mode('studio')
     const foliage=r.win.getObjectByName('tree_canopies'), balcony=r.balc.getObjectByName('tree_canopies')
     assert(foliage.isInstancedMesh&&foliage.count>100,'single existing instanced canopy')
     assert.equal(foliage.geometry.index.count,6,'same two triangles per card')
     const shader={uniforms:{},vertexShader:'#include <begin_vertex>'}
     foliage.material.onBeforeCompile(shader)
     assert.match(shader.vertexShader,/position.y\+0.5/)
     assert.match(shader.vertexShader,/origin=instanceMatrix/)
     assert.notEqual(foliage.material.customProgramCacheKey(),balcony.material.customProgramCacheKey())
     const opts={rightOpen:true,balconyOpen:false,windowFocused:true,rightVisible:true,reduced:false,hidden:false}
     const weather={dayPhase:'night',condition:'clear'}
     const bird=r.win.getObjectByName('window_rock_dove')
     const body=bird.children.find(o=>o.isMesh)
     outdoors.update(1000,weather,opts)
     const before=shader.uniforms.windowWind.value,rest=bird.position.clone(),pose=body.geometry.attributes.position.array.slice()
     outdoors.update(1700,weather,opts)
     assert(shader.uniforms.windowWind.value>before&&shader.uniforms.windowGust.value>.7,'focused night wind and clock are active')
     const after=body.geometry.attributes.position.array
     let moved=0,stationary=0
     for(let i=0;i<after.length;i+=3){
       const changed=after[i]!==pose[i]||after[i+1]!==pose[i+1]||after[i+2]!==pose[i+2]
       if(changed)moved++;else stationary++
       if(pose[i+1]<.006)assert(!changed,'foot contact does not drift when the head looks')
     }
     assert(moved>100&&stationary>500,'continuous skin is articulated in the head region only')
     assert(bird.position.equals(rest))
     assert.equal(rest.y,-.394,'pigeon foot elevation is aligned with the sill')
     const clock=shader.uniforms.windowWind.value
     outdoors.update(1900,weather,{...opts,reduced:true})
     assert.equal(shader.uniforms.windowGust.value,0)
     assert.equal(shader.uniforms.windowWind.value,clock)
     outdoors.update(2100,{...weather,dayPhase:'day'},{...opts,rightVisible:false})
     assert.equal(shader.uniforms.windowGust.value,0)
     assert.equal(shader.uniforms.windowWind.value,clock)
     outdoors.update(2400,weather,{...opts,rightOpen:false})
     assert.equal(bird.visible,false)
     assert.equal(shader.uniforms.windowGust.value,0)
     assert.equal(shader.uniforms.windowWind.value,clock)
     for(const [w,h] of [[1440,824],[390,844]]){
       const camera=new T.PerspectiveCamera(45,w/h,.025,10)
       setWindowView(camera,w,h,r.win)
       assert(updatePlants(r.plants,camera,840,true,true),'sill foliage is on camera in both lenses')
       for(let t=0;t<32;t++){
         updatePlants(r.plants,camera,t*151,true,true)
         const ext=new T.Box3().setFromObject(r.sillPot,true)
         const low=r.win.worldToLocal(ext.min.clone()),high=r.win.worldToLocal(ext.max.clone())
         assert(Math.abs(low.y+.394)<.0001&&low.x>.050&&high.x<.190&&high.z<.097,
           'vase foot, full leafy envelope and flexible stems stay behind the curtain and clear of sash')
       }
       updatePlants(r.plants,camera,0,false,true)
       assert.equal(r.plants[0].crown.rotation.z,0,'reduced motion also stops indoor plants')
     }
     const meshes=o=>{let draws=0,tris=0;o.traverse(n=>{if(n.isMesh){draws++;tris+=(n.geometry.index?.count??n.geometry.attributes.position.count)/3}});return {draws,tris}}
     console.log({foliageCards:foliage.count,bird:meshes(bird),bouquet:meshes(r.sillPot),deformingVertices:moved,stationaryVertices:stationary})
     assert(meshes(bird).draws+meshes(r.sillPot).draws<=11,'bird and flowers do not add render calls')
   }finally{outdoors.dispose();desk.dispose()}
 }finally{delete globalThis.document;delete globalThis.HTMLCanvasElement;await server.close()}
})
