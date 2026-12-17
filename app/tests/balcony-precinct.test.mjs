import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {test} from 'node:test'
import {createServer} from 'vite'
import {Group,Vector3,Raycaster} from 'three'

test('authored precinct shares a physically continuous below-deck street frame and keeps clear sidewalks',async()=>{
 const server=await createServer({configFile:false,server:{hmr:false,middlewareMode:true,watch:null}})
 try{
   const {createBalconyPrecinct,PRECINCT_WALK_EDGES}=await server.ssrLoadModule('/src/scene/balconyPrecinct.ts')
   const {BALCONY_STREET_LEVEL:g,BALCONY_STREET_SETBACK:s,BALCONY_OPENING}=await server.ssrLoadModule('/src/scene/walkoutBalcony.ts')
   const balcony=new Group()
   balcony.matrixAutoUpdate=false
   balcony.matrix.set(1,0,1.088,-1.641,0,1,0,.45,0,0,1.6,-.384,0,0,0,1)
   const block=createBalconyPrecinct(balcony)
   assert.equal(block.frame.visible,false)
   block.update(true,true,'dusk')
   assert.equal(block.frame.visible,true)
   balcony.updateMatrixWorld(true)
   const world=(x,y,z)=>block.frame.localToWorld(new Vector3(x,g+y,z-s))
   const road=block.district.getObjectByName('precinct_asphalt')
   const walk=block.district.getObjectByName('precinct_pavers')
   const grade=world(0,0,-1.145).y
   assert.ok(grade < BALCONY_OPENING.floor, `street ${grade} must stay below the deck`)
   const ray=new Raycaster()
   for(const x of [-19.4,-11,-4,0,2.1,7.2,14.6]){
     for(const z of [-1.24,-1.05]){
       const origin=world(x,.1,z)
       ray.set(origin,new Vector3(0,-1,0))
       assert.ok(ray.intersectObject(road,false).some(i=>i.point.y>.004+grade),`uncovered lane: ${x}/${z}`)
     }
     for(const z of [-.845,-1.453]){
       const origin=world(x,.1,z)
       ray.set(origin,new Vector3(0,-1,0))
       assert.ok(ray.intersectObject(walk,false).some(i=>Math.abs(i.point.y-world(x,PRECINCT_WALK_EDGES.y,z).y)<.001),`uncovered sidewalk: ${x}/${z}`)
     }
   }
   block.update(false,true,'dusk')
   assert.equal(block.frame.visible,false)
   block.dispose()
   assert.equal(balcony.children.length,0)
 }finally{await server.close()}
})

test('locally hosted CC0 building geometry and texture maps stay compact',async()=>{
 let bytes=0
 for(const file of ['market-row-lod.glb','avenue-asphalt.webp','slab-pavement.webp','mottled-plaster.webp']){
   const payload=await readFile(new URL('../public/models/bengaluru-precinct/'+file,import.meta.url))
   bytes+=payload.length
   if(file.endsWith('.glb'))assert.equal(payload.subarray(0,4).toString('ascii'),'glTF')
   else assert.equal(payload.subarray(8,12).toString('ascii'),'WEBP')
 }
 assert.ok(bytes<430000)
})
