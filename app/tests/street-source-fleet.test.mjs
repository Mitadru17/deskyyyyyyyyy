import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

test('licensed transit remains available and authored road-car finishes attach in one lazy draw resource without changing lane anchors',async()=>{
 const oldSelf=globalThis.self, oldBitmap=globalThis.createImageBitmap
 globalThis.self=globalThis
 globalThis.createImageBitmap=async()=>({width:960,height:640,close(){}})
 const server=await createServer({configFile:false,cacheDir:'.vite-source-fleet',server:{middlewareMode:true,watch:null},appType:'custom'})
 const load=GLTFLoader.prototype.loadAsync
 try{
  const raw=await readFile(new URL('../public/models/objects/bengaluru-street-fleet.glb',import.meta.url))
  assert.equal(raw.subarray(0,4).toString(),'glTF')
  assert.ok(raw.length<1_000_000)
  const doc=JSON.parse(raw.subarray(20,20+raw.readUInt32LE(12)))
  assert.equal(doc.images.length,1)
  for(const mesh of doc.meshes){
   const position=doc.accessors[mesh.primitives[0].attributes.POSITION]
   assert.equal(doc.bufferViews[position.bufferView].byteStride,8)
  }
  assert.equal(doc.images[0].mimeType,'image/jpeg')
  assert.equal(doc.asset.extras.source.length,5)
  for(const source of doc.asset.extras.source){
   assert.match(source.url,/^https:\/\/mint\.gg\/free-3d-models\//)
   assert.match(source.license,/creativecommon.*publicdomain\/zero\/1.0/)
  }
  const parsed=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'')
  for(const id of ['hatch','sedan','crossover','bus','rickshaw']){
   const part=parsed.scene.getObjectByName(id)
   assert(part?.isMesh&&part.material.map&&part.geometry.hasAttribute('uv'))
   assert.ok(part.geometry.index.count/3>5000&&part.geometry.index.count/3<8000)
   assert.ok(part.geometry.boundingBox.max.x-part.geometry.boundingBox.min.x>part.geometry.boundingBox.max.y)
   assert.ok(Math.abs(part.geometry.boundingBox.min.y)<.00001)
  }
  const authored=await readFile(new URL('../public/models/objects/sourced-road-cars.glb',import.meta.url))
  assert.ok(authored.length<900_000)
  const meta=JSON.parse(authored.subarray(20,20+authored.readUInt32LE(12)))
  assert.equal(meta.asset.extras.license,'CC-BY-4.0')
  assert.equal(meta.asset.extras.author,'vinish.dev')
  const photo=await new GLTFLoader().parseAsync(authored.buffer.slice(authored.byteOffset,authored.byteOffset+authored.byteLength),'')
  let calls=0
  GLTFLoader.prototype.loadAsync=async function(url){
   assert.equal(url,'/models/objects/sourced-road-cars.glb')
   calls++;return photo
  }
  const {createStreetCar}=await server.ssrLoadModule('/src/scene/streetCarMesh.ts')
  const d=new T.Group(),root=new T.Group();d.add(root)
  const tint=new T.MeshBasicMaterial({vertexColors:true,color:'#abb5d6'})
  const finished=[]
  const ready=()=>{let done;const p=new Promise(r=>done=r);finished.push(p);return done}
  const first=createStreetCar(0,tint,ready()), second=createStreetCar(3,tint,ready()), pole=createStreetCar(7,tint,ready())
  first.position.set(-4.34,1.23,.43);second.position.set(2.64,1.23,.43)
  first.rotation.y=Math.PI;root.add(first,second,pole)
  assert.equal(calls,0,'no fleet download before the balcony puts a vehicle in a visible render')
  const procedural=first.geometry
  first.onBeforeRender();second.onBeforeRender();pole.onBeforeRender()
  await Promise.all(finished)
  assert.equal(calls,1)
  assert.deepEqual([first.userData.sourcedVehicle,second.userData.sourcedVehicle,pole.userData.sourcedVehicle],['hatch','hatch','sedan'])
  assert.notEqual(first.geometry,procedural)
  assert(first.geometry.hasAttribute('color'))
  first.geometry.computeBoundingBox()
  const applied=first.geometry.boundingBox.getSize(new T.Vector3())
  assert.ok(Math.abs(applied.x-.247)<.0002&&Math.abs(applied.y-.088)<.0002,applied.toArray())
  assert.ok(Math.abs(first.geometry.boundingBox.min.y)<.0001,'tyres on the authored floor')
  assert.ok(first.geometry.hasAttribute('normal')&&first.geometry.hasAttribute('_street_finish'))
  assert.ok(first.userData.authoredRoadCar)
  const finishes=first.geometry.getAttribute('_street_finish')
  assert(Array.from({length:finishes.count},(_,i)=>finishes.getZ(i)).some(n=>n>.6),'real headlamp faces carry emissive data')
  assert(Array.from({length:finishes.count},(_,i)=>finishes.getW(i)).some(n=>n>.8),'glazing and paint retain high clearcoat')
  assert.notEqual(first.geometry,second.geometry,'per-lane geometry lifetime is independent on teardown')
  assert.equal(first.material,second.material)
  assert.equal(first.material,pole.material)
  assert(first.material.isMeshPhysicalMaterial)
  assert(first.material.clearcoat>.6)
  assert.deepEqual(first.position.toArray(),[-4.34,1.23,.43])
  assert.deepEqual(second.position.toArray(),[2.64,1.23,.43])
  assert.equal(first.rotation.y,Math.PI)
  first.geometry.dispose();second.geometry.dispose();pole.geometry.dispose();tint.dispose()
 }finally{GLTFLoader.prototype.loadAsync=load;globalThis.self=oldSelf;globalThis.createImageBitmap=oldBitmap;await server.close()}
})
