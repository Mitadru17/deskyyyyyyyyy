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
    const desk=createScene()
    desk.mode('setup')
    for(const id of ['trash_01','trash_02','trash_03']){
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
    assert(at.distanceTo(new T.Vector3(1.50,-.495,.047))<1e-5)
    const pickThroughMouth=new T.Raycaster(at.clone().add(new T.Vector3(.004,.20,.003)),new T.Vector3(0,-1,0))
    const [first]=pickThroughMouth.intersectObject(bin,true)
    assert.equal(first.object.name,'deep dark open interior')
    assert(first.point.y<at.y-.20,'solid floor is well below the unblocked rim')
    for(const [w,h] of [[1440,900],[390,844]]){
      const camera=new T.PerspectiveCamera()
      const points=fit(camera,desk,w,h)
      for(const id of ['trash_01','trash_02','trash_03']){
        const {x,y}=points[id]
        assert.equal(pick(desk,camera,2*x/w-1,1-2*y/h),id,`${w}×${h}, ${id} center hit`)
      }
      const p=at.clone().project(camera)
      console.log('Stock camera bin mouth NDC',`${w}×${h}`,p.toArray().map(x=>+x.toFixed(3)).join(', '))
    }
    // At the close seated composition the hanging cloth has room to be grabbed.
    for(const [w,h] of [[900,514],[390,447],[360,435]]){
      const camera=new T.PerspectiveCamera()
      const points=fit(camera,desk,w,h,true)
      const home=new T.Vector3(-.55,-.087,.472),p=home.clone().project(camera)
      const px=(1+p.x)*w/2,py=(1-p.y)*h/2
      assert(px>28&&px<w-28&&py>28&&py<h-28,'cloth hook visible with a grab margin')
      const ray=new T.Raycaster()
      ray.setFromCamera(new T.Vector2(p.x,p.y),camera)
      const distance=camera.position.distanceTo(home)
      const blocking=ray.intersectObject(desk.root,true).find(hit=>{
        if(hit.distance>=distance-.01)return false
        for(let item=hit.object;item;item=item.parent)if(!item.visible||item.userData.decoration)return false
        return true
      })
      assert(!blocking,'no prop occludes the cloth hook')
      for(const id of ['trash_01','trash_02','trash_03','switch_room','laptop']){
        assert(Math.hypot(px-points[id].x,py-points[id].y)>30,'cloth does not overlap '+id)
      }
    }
    desk.dispose()
  }finally{
    await server.close();delete globalThis.document
  }
})
