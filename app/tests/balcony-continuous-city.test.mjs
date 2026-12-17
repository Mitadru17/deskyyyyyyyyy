import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createServer} from 'vite'

const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
globalThis.HTMLCanvasElement=class {}
test('the city grows only in balcony scope, maintains the original window geometry, and shares the leaf breeze budget',async()=>{
 const server=await createServer({configFile:false,cacheDir:'.vite-balcony-city-test',server:{middlewareMode:true,watch:null}})
 try{
  const {createScene}=await server.ssrLoadModule('/src/scene.ts')
  const {createOutdoors}=await server.ssrLoadModule('/src/scene/outdoors.ts')
  const d=createScene(),ext=createOutdoors(d)
  try{
   const balcony=d.roomNodes.balc.getObjectByName('balcony_depth_layers')
   const view=d.roomNodes.win.getObjectByName('window_residential_depth_layers')
   const geo=balcony.getObjectByName('plaster_streets_and_facades')
   const cityLeaf=balcony.getObjectByName('tree_canopies')
   const windowLeaf=view.getObjectByName('tree_canopies')
   const quiet=d.roomNodes.balc.getObjectByName('balcony_original_room_view_ground')
   const ground=balcony.getObjectByName('balcony_city_continuous_grade')
   const counts0=[geo.count,cityLeaf.count,windowLeaf.count]
   const traffic=d.roomNodes.balc.getObjectByName('balcony_avenue_traffic')
   const opts={reduced:false,rightOpen:true,rightVisible:true,balconyOpen:true,hidden:false,windowFocused:false}
   const snap={condition:'clear',dayPhase:'night'}
   const shader={uniforms:{},vertexShader:'#include <begin_vertex>\n#include <project_vertex>',fragmentShader:'#include <opaque_fragment>'}
   cityLeaf.material.onBeforeCompile(shader,{})
   assert.equal(shader.uniforms.windowGust.value,0)
   ext.update(2100,snap,{...opts,balconyFocus:true})
   assert(ground.visible&&!quiet.visible&&traffic.visible)
   assert(geo.count>counts0[0]*2&&cityLeaf.count>counts0[1]&&cityLeaf.count<650)
   assert.equal(windowLeaf.count,counts0[2])
   assert.equal(balcony.children.filter(n=>n.isInstancedMesh).length,4)
   assert(shader.uniforms.windowGust.value>0)
   ext.update(2150,snap,{...opts,balconyFocus:true,reduced:true})
   assert.equal(shader.uniforms.windowGust.value,0)
   ext.update(2300,snap,{...opts,balconyFocus:false,windowFocused:true})
   assert(!ground.visible&&quiet.visible&&!traffic.visible)
   assert.deepEqual([geo.count,cityLeaf.count,windowLeaf.count],counts0)
   assert.equal(shader.uniforms.districtFocus.value,0)
   const far=ground.material.fragmentShader
   assert(far.includes('smoothstep')&&!ground.material.depthWrite)
  }finally{ext.dispose();d.dispose()}
 }finally{await server.close();delete globalThis.document;delete globalThis.HTMLCanvasElement}
})
