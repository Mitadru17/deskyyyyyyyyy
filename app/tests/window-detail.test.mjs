import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Box3,PerspectiveCamera,Raycaster,Vector2,Vector3} from 'three'
import {createServer} from 'vite'

const noOp=()=>{}
const gradient=()=>({addColorStop:noOp})
const context=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(obj,key)=>obj[key]??noOp})

test('window pigeon batches body, head and hinged feathers; stoneware vase fits the sill',async()=>{
 globalThis.document={createElement:()=>({getContext:()=>context})}
 const server=await createServer({configFile:false,cacheDir:'.vite-window-detail-test',server:{middlewareMode:true,watch:null}})
 try{
  const {createBirdMesh}=await server.ssrLoadModule('/src/scene/windowBird.ts')
  const {createScene}=await server.ssrLoadModule('/src/scene.ts')
  const pigeon=createBirdMesh(), desk=createScene()
  const shapes=[]
  pigeon.root.traverse(n=>{if(n.isMesh)shapes.push(n.geometry)})
  assert.equal(shapes.length,4)
  assert(shapes.reduce((n,g)=>n+g.index.count/3,0)<7000)
  assert.equal(pigeon.wings.length,2)
  const bird=new Box3().setFromObject(pigeon.root)
  assert(bird.max.x-bird.min.x>.064&&bird.max.y-bird.min.y>.038)
  const pot=desk.roomNodes.sillPot
  assert(pot.getObjectByName('hand-thrown speckled stoneware vase'))
  desk.root.updateMatrixWorld(true)
  assert(new Box3().setFromObject(pot).max.z<-.478+.100)
  desk.dispose();pigeon.dispose()
 }finally{await server.close();delete globalThis.document}
})
