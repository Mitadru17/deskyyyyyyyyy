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
    const getMeshes=x=>{const meshes=[];x.traverse(o=>{if(o.isMesh)meshes.push(o)});return meshes}
    const originals=getMeshes(source)
    assert(originals.length>10&&originals.length<=22,'visible hardware retains distinct physical finishes')
    assert(originals.every(mesh=>mesh.castShadow&&mesh.receiveShadow&&mesh.material.side===T.DoubleSide))
    const rubber=originals.find(mesh=>mesh.material.name.includes('Analog caps'))
    assert(rubber?.material.normalMap&&rubber.material.roughness>=.7,'thumb caps use a grained rubber finish')
    const modelTriangles=originals.reduce((count,mesh)=>count+mesh.geometry.index.count/3,0)
    assert(modelTriangles<30000,'preserve manufactured details on a WebGL mesh budget')
    kit.root.updateMatrixWorld(true)
    const bounds=x=>new T.Box3().setFromObject(x,true)
    const cabinetTop=bounds(cabinet).max.y
    const boxes=twins.map((t,i)=>{
      const parts=getMeshes(t)
      assert.equal(parts.length,originals.length)
      assert.deepEqual(t.scale.toArray(),source.scale.toArray())
      parts.forEach((mesh,j)=>{
        assert.equal(mesh.geometry,originals[j].geometry)
        assert.equal(mesh.material,originals[j].material)
        assert(!mesh.castShadow&&!mesh.receiveShadow&&mesh.userData.decoration)
      })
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
    assert(triangles<81000&&draws<=72)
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
