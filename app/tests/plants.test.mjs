import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Box3,PerspectiveCamera,Raycaster,Vector2,Vector3} from 'three'
import {createServer} from 'vite'

const noOp=()=>{}
const gradient=()=>({addColorStop:noOp})
const context=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(obj,key)=>obj[key]??noOp})

test('plants use curved matte blades and sway only in view',async()=>{
 globalThis.document={createElement:()=>({getContext:()=>context})}
 const server=await createServer({configFile:false,cacheDir:'.vite-plant-test',server:{middlewareMode:true,watch:null}})
 try{
  const {createScene}=await server.ssrLoadModule('/src/scene.ts')
  const {updatePlants}=await server.ssrLoadModule('/src/scene/plants.ts')
  const desk=createScene(), plants=desk.roomNodes.plants
  assert.equal(plants.length,4)
  const c=new PerspectiveCamera(45,1,.02,12)
  const local=new Vector3()
  plants[0].crown.getWorldPosition(local)
  c.position.copy(local).add(new Vector3(0,0,2));c.lookAt(local);c.updateMatrixWorld()
  updatePlants(plants,c,1234,true,true)
  assert.notEqual(plants[0].crown.rotation.x,0)
  updatePlants(plants,c,1234,true,false)
  assert.equal(plants[0].crown.rotation.x,0)
  updatePlants(plants,c,1234,false,true)
  assert(plants.every(p=>p.crown.rotation.x===0))
  assert(new Box3().setFromObject(plants[0].pot).max.z<-.478+.100)
  desk.dispose()
 }finally{await server.close();delete globalThis.document}
})
