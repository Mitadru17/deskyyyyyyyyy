import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {createServer} from 'vite'

test('street pedestrians occupy pavement grade, animate without teleporting, and stay within four instanced draws',async()=>{
 const server=await createServer({configFile:false,cacheDir:'.vite-pedestrian-test',server:{middlewareMode:true,watch:null,ws:false}})
 try{
  const {BALCONY_PEOPLE,BALCONY_WALKWAYS,FRONTAGE_PEOPLE,pavementWalk,createBalconyPedestrians}=await server.ssrLoadModule('/src/scene/balconyPedestrians.ts')
  const {BALCONY_STREET_LEVEL:grade,BALCONY_STREET_SETBACK:back}=await server.ssrLoadModule('/src/scene/walkoutBalcony.ts')
  const {STREET_WEST,STREET_EAST}=await server.ssrLoadModule('/src/scene/streetMotion.ts')
  const all=[...BALCONY_PEOPLE,...FRONTAGE_PEOPLE]
  for(const person of all){
    assert(Math.abs(person.z-BALCONY_WALKWAYS.near)<.006||person.z===BALCONY_WALKWAYS.far)
    assert.equal(person.grade,BALCONY_WALKWAYS.grade)
    assert(person.height>=.099&&person.height<=.112)
    const a=pavementWalk(person,0)
    assert(Math.abs(a.x-person.start)<1e-9)
    for(let t=500;t<84000;t+=500){
      const p=pavementWalk(person,t),last=pavementWalk(person,t-500)
      assert(p.x>=STREET_WEST&&p.x<=STREET_EAST)
      assert(Math.min(Math.abs(p.x-last.x),STREET_EAST-STREET_WEST-Math.abs(p.x-last.x))<.074)
      assert.equal(p.depth,person.z,'no detours into compounds or the road')
      assert.equal(p.grade,person.grade,'nominal clear strips have continuous grade')
    }
  }
  const balcony=new T.Group(),crowd=createBalconyPedestrians(balcony,grade,back,{frontage:true})
  const root=crowd.root
  assert.equal(root.position.z,-back)
  assert.equal(root.visible,false)
  crowd.update(0,'day',true,false)
  assert.equal(root.visible,true)
  assert.equal(root.children.length,4)
  assert(root.children.every(m=>m.isInstancedMesh&&m.count>0))
  const get=(i,j)=>{const matrix=new T.Matrix4();root.children[i].getMatrixAt(j,matrix);return matrix}
  const shadow=root.children[3]
  assert.equal(shadow.count,all.length)
  for(let i=0;i<all.length;i++){
    const p=new T.Vector3().setFromMatrixPosition(get(3,i))
    assert(Math.abs(p.z-pavementWalk(all[i],0,all[i].start).depth)<1e-6)
    assert(Math.abs(p.y-grade-pavementWalk(all[i],0,all[i].start).grade)<.0006)
  }
  const immobile=get(3,0)
  crowd.update(7000,'night',true,false)
  assert.equal(get(3,0).equals(immobile),true)
  crowd.update(7100,'night',true,true)
  crowd.update(7145,'night',true,true)
  const moving=get(3,0)
  assert(!moving.equals(immobile))
  crowd.update(7900,'night',false,true)
  assert(!root.visible)
  crowd.update(11900,'night',true,true)
  assert.equal(get(3,0).equals(moving),true)
  const tris=root.children.reduce((s,m)=>s+(m.geometry.index.count/3)*m.count,0)
  assert(tris<30000,'crowd must fit geometry budget, including all hidden-to-visible instances')
  crowd.dispose();assert.equal(balcony.children.length,0)
 }finally{await server.close()}
})
