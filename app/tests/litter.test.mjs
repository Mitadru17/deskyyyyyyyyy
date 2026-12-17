import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createServer } from 'vite'

const noOp=()=>{}
const context=new Proxy({createLinearGradient:()=>({addColorStop:noOp}),createRadialGradient:()=>({addColorStop:noOp})},{get:(obj,key)=>obj[key]??noOp})

test('physical paper props keep stable hits and the bin has an actual open cavity', async()=>{
  globalThis.document={createElement:()=>({getContext:()=>context})}
  const server=await createServer({configFile:false,cacheDir:'.vite-litter-test',server:{middlewareMode:true,watch:null}})
  try{
    const {createScene}=await server.ssrLoadModule('/src/scene.ts')
    const {fit,pick}=await server.ssrLoadModule('/src/view.ts')
    const {papers}=await server.ssrLoadModule('/src/state/boot.ts')
    const {minibarClothHome}=await server.ssrLoadModule('/src/scene/wipeCloth.ts')
    const desk=createScene()
    desk.mode('setup')
    for(const id of papers){
      const group=desk.objects.get(id)
      assert.equal(group.userData.id,id)
      assert(desk.setup.includes(group))
      const bounds=new T.Box3()
      for(const child of group.children){if(child.isMesh&&!child.userData.trashContact)bounds.union(new T.Box3().setFromObject(child))}
      assert(bounds.min.y>=.004 && bounds.min.y<.006,`${id} rests on the 4 mm mat`)
      assert(bounds.getSize(new T.Vector3()).y>.008,`${id} has depth instead of an image plane`)
      assert.equal(group.getObjectByName('trash_contact').userData.trashContact,true)
    }
    const bin=desk.roomNodes.wasteBin
    const opening=bin.getObjectByName('waste_bin_opening')
    assert(!opening.isMesh)
    assert.equal(opening.userData.dropRadius,.101)
    const at=opening.getWorldPosition(new T.Vector3())
    assert(at.distanceTo(new T.Vector3(1.65,-.495,.103))<1e-5)
    const pickThroughMouth=new T.Raycaster(at.clone().add(new T.Vector3(.004,.20,.003)),new T.Vector3(0,-1,0))
    const [first]=pickThroughMouth.intersectObject(bin,true)
    assert.equal(first.object.name,'deep dark open interior')
    assert(first.point.y<at.y-.20,'solid floor is well below the unblocked rim')
    for(const [w,h] of [[1440,900],[390,844]]){
      const camera=new T.PerspectiveCamera()
      const points=fit(camera,desk,w,h)
      for(const id of papers){
        const {x,y}=points[id]
        assert.equal(pick(desk,camera,2*x/w-1,1-2*y/h),id,`${w}×${h}, ${id} center hit`)
      }
      const p=at.clone().project(camera)
      console.log('Stock camera bin mouth NDC',`${w}×${h}`,p.toArray().map(x=>+x.toFixed(3)).join(', '))
    }
    const home=minibarClothHome(desk.root)
    const minibar=desk.root.getObjectByName('lounge_minibar')
    const local=minibar.worldToLocal(home.clone())
    assert(local.y>.721&&local.y<.75,'one cloth rests just above the real minibar top')
    assert(Math.abs(local.x)<.35&&Math.abs(local.z)<.21)
    for(const [w,h] of [[900,514],[390,447],[360,435]]){
      const camera=new T.PerspectiveCamera()
      fit(camera,desk,w,h,true)
      const projected=at.clone().project(camera)
      assert(Math.abs(projected.x)<.9&&Math.abs(projected.y)<.95,'new bin mouth remains reachable while seated')
    }
    desk.dispose()
  }finally{
    await server.close();delete globalThis.document
  }
})
