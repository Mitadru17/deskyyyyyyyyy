import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

const load=async file=>{
  const raw=await readFile(new URL('../public/models/objects/'+file+'.glb',import.meta.url))
  return (await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'')).scene
}
test('earbuds keeps the closed footprint, opens on a real hinge, lifts and separates both buds, and resets exactly',async()=>{
  const server=await createServer({configFile:false,cacheDir:'.vite-earbud-test',server:{middlewareMode:true,watch:null},appType:'custom'})
  try{
    const {bindEarbudExplode,onEarbudMotion,setEarbudExpanded,isEarbudExpanded}=await server.ssrLoadModule('/src/scene/earbudExplode.ts')
    const model=await load('earbuds')
    const initial=new T.Box3().setFromObject(model,true)
    const ext=initial.getSize(new T.Vector3())
    assert.ok(Math.abs(ext.x-.075)<.0002&&Math.abs(ext.y-.046)<.0002&&Math.abs(ext.z-.046)<.0009,ext.toArray())
    const lid=model.getObjectByName('earbuds_lid_pivot'), left=model.getObjectByName('earbud_left_pivot'),right=model.getObjectByName('earbud_right_pivot')
    const nodes=[lid,left,right];for(const n of nodes)assert(n?.children.some(child=>child.isMesh))
    const snapshot=()=>nodes.map(n=>[...n.position.toArray(),...n.quaternion.toArray()])
    const original=snapshot(),rig=bindEarbudExplode(model),mid=560
    assert.ok(rig);assert.ok(rig.update(0,true,false))
    for(let ms=16;ms<=mid;ms+=16)rig.update(ms,true,false)
    assert.ok(lid.rotation.x<-.95)
    assert.ok(right.position.y>.029)
    assert.ok(Math.abs(right.position.x-.018)<.002,'buds rise out of the pockets before spreading')
    for(let ms=mid+16;ms<1200;ms+=16)rig.update(ms,true,false)
    assert.equal(rig.update(1200,true,false),false)
    assert.ok(right.position.x-left.position.x>.09)
    assert.ok(left.position.y>.07&&right.position.y>.07)
    assert.ok(lid.rotation.x<-1.65)
    assert.notDeepEqual(snapshot(),original)
    const origin=initial.getCenter(new T.Vector3()),point=new T.Vector3()
    let radius=0
    model.traverse(node=>{
      if(!node.isMesh)return
      const verts=node.geometry.attributes.position
      for(let v=0;v<verts.count;v++){
        radius=Math.max(radius,point.fromBufferAttribute(verts,v).applyMatrix4(node.matrixWorld).distanceTo(origin))
      }
    })
    assert(radius>.080&&radius<.086,'whole exploded model fits the guarded rotation envelope')

    for(let ms=1216;ms<=1860;ms+=16)rig.update(ms,false,false)
    assert.deepEqual(snapshot(),original,'reverse animation returns every position and quaternion exactly')
    assert.equal(rig.update(1900,true,true),false,'reduced motion jumps to its stable endpoint')
    assert.ok(left.position.y>.07)
    rig.reset();assert.deepEqual(snapshot(),original)
    let events=0;const off=onEarbudMotion(()=>events++)
    setEarbudExpanded(true);setEarbudExpanded(true);assert.equal(events,1);assert.ok(isEarbudExpanded())
    setEarbudExpanded(false);off();assert.equal(events,2)
  }finally{await server.close()}
})

test('authored glass exhibits include real transmission and keep their fit and modeled structural parts',async()=>{
  const self=globalThis.self,image=globalThis.createImageBitmap
  globalThis.self=globalThis
  globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}})
  try{
    for(const [file,names,limits] of [
      ['perfume',[/Optical.flint/,/Cognac/,/lacquer/,/foil/],[.087,.127,.056]],
      ['water_bottle',[/Translucent.smoke/,/meniscus/,/silicone/,/graduated/],[.071,.226,.071]],
    ]){
      const scene=await load(file),mats=[]
      scene.traverse(x=>{if(x.isMesh)mats.push(x.material)})
      const dims=new T.Box3().setFromObject(scene,true).getSize(new T.Vector3()).toArray()
      assert(dims.every((value,i)=>value<=limits[i]),JSON.stringify({file,dims}))
      for(const name of names)assert(mats.some(m=>name.test(m.name)),String(name))
      assert(mats.filter(m=>m.isMeshPhysicalMaterial&&m.transmission>.4).length>=2)
    }
  }finally{globalThis.self=self;globalThis.createImageBitmap=image}
})
