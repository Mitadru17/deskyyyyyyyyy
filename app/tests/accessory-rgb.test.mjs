import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createServer} from 'vite'

test('dock and headphone stand open distinct controls and color only their own LEDs',async()=>{
  const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  const srv=await createServer({configFile:false,cacheDir:'.vite-accessory-rgb-test',server:{middlewareMode:true,watch:null},appType:'custom'})
  try{
    const {createScene}=await srv.ssrLoadModule('/src/scene.ts')
    const {lighting}=await srv.ssrLoadModule('/src/lighting.ts')
    const {isUtility}=await srv.ssrLoadModule('/src/state/screen.ts')
    const {storyFor}=await srv.ssrLoadModule('/src/stories.ts')
    const {boot,initial}=await srv.ssrLoadModule('/src/state/boot.ts')
    assert(isUtility('controller_dock')&&isUtility('headphone_stand'))
    assert.equal(storyFor('controller_dock'),null)
    assert.equal(storyFor('headphone_stand'),null)
    assert.equal(storyFor('controller'),'controller')
    assert.equal(storyFor('headphones'),'headphones')
    const desk=createScene(),power=lighting(desk),s=boot(initial(),{type:'CORE_READY',completed:true})
    try{
      const mats=['controller_dock','headphone_stand'].map(accessory=>({role:'rgb_pink',accessory,
        material:new T.MeshStandardMaterial(),baseEmissive:new T.Color('#ff408d'),baseIntensity:1}))
      const update=selection=>power.update(s,true,200,mats,undefined,'late_shift',1,true,false,true,false,false,.65,'#7fa4ff',.6,undefined,undefined,selection)
      update({controller_dock:'lime',headphone_stand:'cyan'})
      assert.equal(mats[0].material.emissive.getHexString(),'bcf45e')
      assert.equal(mats[1].material.emissive.getHexString(),'62eaff')
      update({controller_dock:'off',headphone_stand:'cyan'})
      assert.equal(mats[0].material.emissiveIntensity,0)
      assert(mats[1].material.emissiveIntensity>0)
      update({controller_dock:null,headphone_stand:'cyan'})
      assert.equal(mats[0].material.emissive.getHexString(),'ff408d')
    }finally{power.dispose();desk.dispose()}
  }finally{await srv.close();delete globalThis.document}
})
