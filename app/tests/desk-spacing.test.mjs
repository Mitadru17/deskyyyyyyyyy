import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Raycaster,Vector2,Vector3} from 'three'
import {createServer} from 'vite'

const noOp=()=>{}
const gradient=()=>({addColorStop:noOp})
const context=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(obj,key)=>obj[key]??noOp})

test('desk clusters breathe, with one readable recycling bin and no change to the pickup opening',async()=>{
  globalThis.document={createElement:()=>({getContext:()=>context})}
  const server=await createServer({configFile:false,cacheDir:'.vite-desk-spacing-test',server:{middlewareMode:true,watch:null}})
  try{
    const {createScene}=await server.ssrLoadModule('/src/scene.ts')
    const {fit,pick}=await server.ssrLoadModule('/src/view.ts')
    const desk=createScene();desk.mode('setup')
    const at=id=>desk.objects.get(id).getWorldPosition(new Vector3())
    const gap=(a,b)=>at(a).distanceTo(at(b))
    assert(gap('controller_dock','earbuds')>.25)
    assert(gap('monster_can','water_bottle')>.13)
    assert(gap('watch','trash_01')>.105)
    assert(gap('earbuds','trash_02')>.09)
    assert.deepEqual(at('laptop').toArray(),[-.415,.004,-.028])
    assert.deepEqual(at('keyboard').toArray(),[-.048,.004,.266])
    assert(desk.root.getObjectByName('stained walnut desktop').material.bumpMap,'subtle physical wood pores')
    assert(desk.root.getObjectByName('woven charcoal desk mat').material.map,'visible textile weave')

    assert.equal(desk.root.getObjectByName('cleaning_bucket'),undefined)
    const bin=desk.root.getObjectByName('waste_bin')
    const label=bin.getObjectByName('RECYCLE ME')
    const opening=bin.getObjectByName('waste_bin_opening')
    const mouth=opening.getWorldPosition(new Vector3())
    assert(mouth.distanceTo(new Vector3(1.5,-.495,.047))<1e-6)
    assert.equal(opening.userData.dropRadius,.101)
    for(const [w,h] of [[900,514],[1440,824],[390,447]]){
      const camera=new PerspectiveCamera(44,w/h,.025,10)
      const points=fit(camera,desk,w,h,true)
      for(const id of ['trash_01','trash_02','trash_03']){
        const {x,y}=points[id]
        assert.equal(pick(desk,camera,2*x/w-1,1-2*y/h),id,'still select actual litter')
      }
      const world=label.getWorldPosition(new Vector3())
      const point=world.clone().project(camera)
      assert(Math.abs(point.x)<.99&&Math.abs(point.y)<.99,'physical recycling plate is within the cleaning frame')
      const ray=new Raycaster();ray.setFromCamera(new Vector2(point.x,point.y),camera)
      assert(ray.intersectObject(label).length>0,'panel points toward the seated viewer')
      const hit=ray.intersectObject(desk.root,true).find(result=>{
        for(let n=result.object;n;n=n.parent)if(!n.visible)return false
        return !(result.object.material?.transparent)
      })
      assert(hit?.object===label,'physical recycling plate is unobstructed, nearest hit: '+hit?.object.name)
    }
    desk.dispose()
  }finally{await server.close();delete globalThis.document}
})
