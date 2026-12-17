import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Box3,PerspectiveCamera,Raycaster,Vector2,Vector3} from 'three'
import {createServer} from 'vite'

const noOp=()=>{}
const gradient=()=>({addColorStop:noOp})
const context=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(obj,key)=>obj[key]??noOp})

test('sofa and the two upholstered bags are grounded and leave the balcony lane clear',async()=>{
 globalThis.document={createElement:()=>({getContext:()=>context})}
 const server=await createServer({configFile:false,cacheDir:'.vite-lounge-test',server:{middlewareMode:true,watch:null}})
 try{
  const {createScene}=await server.ssrLoadModule('/src/scene.ts')
  const desk=createScene();desk.root.updateMatrixWorld(true)
  const names=['two_seat_linen_sofa','slouched_olive_bean_bag','upright_russet_bean_bag']
  const bounds=names.map(name=>{
   const node=desk.root.getObjectByName(name);assert(node)
   const a=new Box3().setFromObject(node,true)
   assert(a.max.x < -1.34, name+' stays outside the balcony lane')
   assert(a.min.y > -.751 && a.min.y < -.735,name+' contacts floor')
   return a
  })
  assert(bounds[2].max.y>bounds[1].max.y+.12)
  assert(!bounds[0].intersectsBox(bounds[1]))
  assert(!bounds[1].intersectsBox(bounds[2]))
  desk.dispose()
 }finally{await server.close();delete globalThis.document}
})
