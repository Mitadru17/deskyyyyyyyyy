import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Box3, Group, Vector3} from 'three'
import {createServer} from 'vite'
const noOp=()=>{}
const gradient=()=>({addColorStop:noOp})
const context=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(o,k)=>o[k]??noOp})
test('right aperture projects a clipped floor/desk pool only while daylight and curtains permit',async()=>{
 const previous=globalThis.document
 globalThis.document={createElement:()=>({getContext:()=>context})}
 const vite=await createServer({configFile:false,cacheDir:'.vite-daylight-test',server:{middlewareMode:true,watch:null},appType:'custom'})
 try{
   const {createKit}=await vite.ssrLoadModule('/src/kit.ts')
   const {addWindowDaylight}=await vite.ssrLoadModule('/src/scene/windowDaylight.ts')
   const k=createKit(), env=new Group(), front=new Group()
   front.name='right_window';front.position.set(1.72,.57,-.478)
   k.root.add(env);env.add(front)
   const light=addWindowDaylight(k,env,front)
   const clear={dayPhase:'day',condition:'clear'}
   assert.equal(light.root.visible,false)
   assert.equal(light.update(clear,1),.16)
   assert.equal(light.root.visible,true)
   assert.equal(front.children.length,0,'No tint, plane, or geometry added to aperture')
   assert.equal(light.root.children.length,2)
   assert.equal(light.root.userData.decoration,true)
   for(const [m,y] of [[light.floorPool,-.738],[light.deskPool,.0055]]){
     assert.equal(m.castShadow,false)
     const pos=m.geometry.getAttribute('position'),ix=m.geometry.index
     assert(pos.count>=3)
     for(let j=0;j<pos.count;j++)assert(Math.abs(pos.getY(j)-y)<1e-6)
     const a=new Vector3().fromBufferAttribute(pos,ix.getX(0))
     const b=new Vector3().fromBufferAttribute(pos,ix.getX(1)).sub(a)
     const c=new Vector3().fromBufferAttribute(pos,ix.getX(2)).sub(a)
     assert(b.cross(c).y>0,'Floor-facing normals should point up')
   }
   assert.equal(k.objects.size,0,'Does not join picking/camera fit')
   const dayFloor=light.floorPool.geometry
   const before=light.floorPool.material.opacity
   const halfSpill=light.update(clear,.50)
   assert(halfSpill>0&&halfSpill<.16)
   assert(light.floorPool.material.opacity<before)
   assert(light.update({dayPhase:'day',condition:'overcast'},1)<.05)
   assert.equal(light.floorPool.geometry,dayFloor,'Weather-only change reuses projection geometry')
   assert.equal(light.update({dayPhase:'night',condition:'clear'},1),0)
   assert.equal(light.root.visible,false)
   assert.equal(light.update(clear,0),0)
   assert.equal(light.root.visible,false)
   assert(light.update({dayPhase:'dusk',condition:'clear'},1)>0)
   assert.notEqual(light.floorPool.geometry,dayFloor,'Day angle is not reused after sunset')
   k.root.updateMatrixWorld(true)
   const b=new Box3().setFromObject(light.floorPool,true),d=new Box3().setFromObject(light.deskPool,true)
   assert(b.min.z>.5&&b.max.z<2.3,'Floor pool must land on the interior side of right window')
   assert(d.max.x<=1.067&&d.max.z<=.438,'Desk projection must not spill past tabletop')
   console.log(JSON.stringify({duskFloor:[b.min.toArray(),b.max.toArray()],duskDesk:[d.min.toArray(),d.max.toArray()],activeDrawCalls:2,nightDrawCalls:0}))
   k.dispose()
 }finally{await vite.close();if(previous===undefined)delete globalThis.document;else globalThis.document=previous}
})
