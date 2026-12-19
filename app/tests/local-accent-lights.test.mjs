import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'

test('monitor and TV accent switches use local fades without changing scene light topology', async()=>{
  const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  const server=await createServer({configFile:false,server:{middlewareMode:true,watch:null}})
  try{
    const {createScene}=await server.ssrLoadModule('/src/scene.ts')
    const {createRoomInteractions}=await server.ssrLoadModule('/src/scene/roomInteractions.ts')
    const {lighting}=await server.ssrLoadModule('/src/lighting.ts')
    const {boot,initial}=await server.ssrLoadModule('/src/state/boot.ts')
    const desk=createScene()
    const light=lighting(desk)
    try{
      const actions=createRoomInteractions(desk.root)
      const a=desk.root.getObjectByName('tv_lamp_left').getObjectByName('switchable TV lamp pool')
      const b=desk.root.getObjectByName('tv_lamp_right').getObjectByName('switchable TV lamp pool')
      const activeLights=()=>{const out=[];desk.root.traverseVisible(o=>{if(o.isLight)out.push(o.id)});return out}
      const ids=activeLights()
      assert(!desk.light.stack.isLight&&!desk.light.notebook.isLight)
      const s=boot(initial(),{type:'CORE_READY',completed:true})
      light.update(s,true,1000)
      light.update({...s,bankOff:true},true,1020)
      assert.deepEqual(activeLights(),ids)
      assert.equal(desk.light.stack.visible,false)
      light.update(s,false,1036)
      light.update(s,false,1130)
      assert(desk.light.stack.visible&&desk.light.stack.material.opacity<.47)
      light.update(s,false,1500)
      assert.equal(desk.light.stack.material.opacity,.47)
      assert.deepEqual(activeLights(),ids)
      assert(!a.visible&&!b.visible)
      actions.update(1000,false)
      actions.toggle('tv_lamp_left')
      const moving=actions.update(1016,false)
      assert(moving.moving&&a.visible&&!b.visible)
      const wash=a.getObjectByName('TV lamp plaster wash')
      assert(wash.material.opacity>0&&wash.material.opacity<.66)
      assert.equal(wash.material.depthTest,true)
      assert.equal(wash.material.depthWrite,false)
      assert.deepEqual(activeLights(),ids)
      actions.toggle('tv_lamp_right')
      actions.update(1032,true)
      assert(a.visible&&b.visible&&wash.material.opacity===.66)
      assert.deepEqual(activeLights(),ids)
      actions.toggle('tv_lamp_left')
      assert(actions.update(1048,false).moving)
      assert(a.visible&&b.visible&&wash.material.opacity<.66)
      actions.update(1064,true)
      assert(!a.visible&&b.visible)
      assert.deepEqual(activeLights(),ids)
    }finally{light.dispose();desk.dispose()}
  }finally{delete globalThis.document;await server.close()}
})
