import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Box3,PerspectiveCamera,Raycaster,Vector2,Vector3} from 'three'
import {createServer} from 'vite'

const noOp=()=>{}
const gradient=()=>({addColorStop:noOp})
const context=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(obj,key)=>obj[key]??noOp})
test('room styling keeps a real balcony pathway and the three safe notes readable',async()=>{
  globalThis.document={createElement:()=>({getContext:()=>context})}
  const server=await createServer({configFile:false,cacheDir:'.vite-after-hours-test',server:{middlewareMode:true,watch:null}})
  try{
    const {createScene}=await server.ssrLoadModule('/src/scene.ts')
    const {fit}=await server.ssrLoadModule('/src/view.ts')
    const desk=createScene()
    const sofa=desk.root.getObjectByName('two_seat_linen_sofa')
    const flowers=desk.root.getObjectByName('lounge_side_flowers')
    assert(sofa&&flowers)
    const lounge=new Box3()
    sofa.traverse(n=>{if(n.isMesh&&!n.material.transparent)lounge.union(new Box3().setFromObject(n,true))})
    assert(lounge.min.x> -3.43&&lounge.max.x< -1.79,'clear central-right walkout width and no wall embed')
    const bouquet=new Box3().setFromObject(flowers,true)
    assert(bouquet.max.x< -3.06&&bouquet.min.y>-.22,'flowers beside couch on a raised ledge, not on floor')
    assert(sofa.getObjectByName('room_sofa_accent_cushion'),'the clickable/drag-able cushion follows the moved sofa')
    const notes=desk.root.getObjectByName('mury_after_hours_notes').children
    assert.deepEqual(notes.map(n=>n.name),['Keep it clean.','Render. Review. Repeat.','Okay, looks better.'])
    for(const [w,h] of [[900,514],[390,447]]){
      const camera=new PerspectiveCamera(44,w/h,.025,10)
      fit(camera,desk,w,h,true)
      for(const note of notes){
        const paper=note.getObjectByName('slightly curled paper')
        const projected=paper.getWorldPosition(new Vector3()).project(camera)
        assert(Math.abs(projected.x)<.96&&Math.abs(projected.y)<.96,note.name+' is within the seated view')
        const ray=new Raycaster()
        ray.setFromCamera(new Vector2(projected.x,projected.y),camera)
        const nearest=ray.intersectObject(desk.root,true).find(hit=>{
          for(let n=hit.object;n;n=n.parent)if(!n.visible)return false
          return !(hit.object.material?.transparent)
        })
        assert(nearest?.object===paper,note.name+' has no foreground obstruction; found '+nearest?.object.name)
      }
    }
    desk.dispose()
  }finally{await server.close();delete globalThis.document}
})
