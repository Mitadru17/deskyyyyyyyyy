import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {createServer} from 'vite'

test('room hardware uses one real controller asset in three independent mounts',async()=>{
  const noop=()=>{}
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]??noop})
  const doc=globalThis.document, self=globalThis.self, bitmap=globalThis.createImageBitmap
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  globalThis.self=globalThis
  globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}})
  const server=await createServer({configFile:false,cacheDir:'.vite-media-hardware',server:{middlewareMode:true,watch:null},appType:'custom'})
  const gltfLoad=GLTFLoader.prototype.load
  let handle
  try{
    const {createKit}=await server.ssrLoadModule('/src/kit.ts')
    const {addMediaSetup}=await server.ssrLoadModule('/src/scene/mediaSetup.ts')
    const {loadProductionModels}=await server.ssrLoadModule('/src/scene/glbLoader.ts')
    const kit=createKit()
    const {tv,screen,cabinet,console:ps,controllers,root}=addMediaSetup(kit,kit.root)
    const deskController=new T.Group()
    const desk={root:kit.root,objects:new Map([['controller',deskController]])}
    kit.root.add(deskController)

    const buffer=await readFile(new URL('../public/models/objects/controller.glb',import.meta.url))
    let loads=0
    let resolve,reject
    const mounted=new Promise((a,b)=>{resolve=a;reject=b})
    GLTFLoader.prototype.load=function(url,onLoad){
      assert.equal(url,'/models/objects/controller.glb')
      loads++
      this.parseAsync(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength),'').then(onLoad).catch(reject)
    }
    handle=loadProductionModels(desk,resolve)
    await mounted
    assert.equal(loads,1)
    assert.equal(screen.userData.input,'archive-channel')
    const source=deskController.getObjectByName('glb_visual_controller')
    const twins=controllers.map(m=>m.children.find(x=>x.name.endsWith('_scan')))
    assert(twins.every(Boolean))
    assert.equal(new Set([source,...twins]).size,3)
    const getMesh=x=>{let mesh;x.traverse(o=>{if(o.isMesh)mesh=o});return mesh}
    const original=getMesh(source)
    assert(original.castShadow&&original.receiveShadow)
    assert.equal(original.material.side,T.DoubleSide,'the inner surface stops scan gaps revealing the room')
    assert.equal(original.geometry.index.count/3,18336)
    kit.root.updateMatrixWorld(true)
    const bounds=x=>new T.Box3().setFromObject(x,true)
    const cabinetTop=bounds(cabinet).max.y
    const boxes=twins.map((t,i)=>{
      const mesh=getMesh(t)
      assert.equal(mesh.geometry,original.geometry)
      assert.equal(mesh.material,original.material)
      assert(!mesh.castShadow&&!mesh.receiveShadow&&mesh.userData.decoration)
      assert.equal(controllers[i].children.filter(n=>n.userData.proxyVisual&&n.visible).length,0)
      const box=bounds(t)
      assert(box.min.y>=cabinetTop-.001,'mount must clear the cabinet top')
      assert(box.max.x< -3.13,'scan stays against the media wall')
      return box
    })
    assert(!boxes[0].intersectsBox(boxes[1]))
    assert(!bounds(ps).intersectsBox(boxes[0]))
    assert(bounds(ps).min.y>=cabinetTop-.001 && bounds(ps).max.y<bounds(tv).min.y)
    assert(ps.getObjectByName('Satin ivory upper wave plates'))
    assert(ps.getObjectByName('Fine-grain ivory lower covers'))
    let triangles=0, draws=0
    root.traverse(o=>{
      if(!o.isMesh)return
      for(let t=o;t&&t!==root;t=t.parent)if(!t.visible)return
      assert(!o.castShadow)
      triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3
      draws++
    })
    assert(triangles<61000&&draws<=35)
    console.log(JSON.stringify({triangles,draws,downloadCount:loads,consoleDimensionsM:bounds(ps).getSize(new T.Vector3()).toArray(),scanClearancesAboveCabinet:boxes.map(x=>x.min.y-cabinetTop),controllerSeparationM:boxes[0].min.z-boxes[1].max.z}))
    handle.dispose()
    assert.equal(deskController.children.length,0)
    for(const m of controllers)assert(!m.children.some(x=>x.name.endsWith('_scan')))
  }finally{
    handle?.dispose()
    GLTFLoader.prototype.load=gltfLoad
    globalThis.document=doc;globalThis.self=self;globalThis.createImageBitmap=bitmap
    await server.close()
  }
})
