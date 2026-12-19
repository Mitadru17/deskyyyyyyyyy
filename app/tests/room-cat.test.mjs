import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createServer} from 'vite'
const noOp=()=>{}
const gradient=()=>({addColorStop:noOp})
const context=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(obj,key)=>obj[key]??noOp})
test('cat routes around furniture, reacts to feeding and pet strokes, and honors reduced motion',async()=>{
 globalThis.document={createElement:()=>({getContext:()=>context})}
 const server=await createServer({configFile:false,cacheDir:'.vite-cat-test',server:{middlewareMode:true,watch:null,ws:false}})
 try{
  const {catRoute,catClear,createRoomCat}=await server.ssrLoadModule('/src/scene/roomCat.ts')
  const {CAT_HOME,CAT_BOWL,CAT_FLOOR,CAT_PAW_Y,poseCatLeg}=await server.ssrLoadModule('/src/scene/roomCatModel.ts')
  const box={minX:-.36,maxX:.36,minZ:1.5,maxZ:2.3}
  assert.equal(catRoute({x:0,z:1},{x:0,z:1.7},[box]),null)
  const around=catRoute({x:0,z:1},{x:0,z:2.8},[box])
  assert(around?.length>=2)
  let p={x:0,z:1}
  for(const q of around){
    for(let i=1;i<=40;i++)assert(catClear({x:p.x+(q.x-p.x)*i/40,z:p.z+(q.z-p.z)*i/40},[box]))
    p=q
  }
  const {createScene}=await server.ssrLoadModule('/src/scene.ts')
  const desk=createScene(), reports=[]
  const cat=createRoomCat(desk.root,status=>reports.push(status))
  const camera=new T.PerspectiveCamera(53,1.75,.025,10)
  camera.position.set(1,2.4,4.2);camera.lookAt(-1.3,-.5,2.1);camera.updateMatrixWorld()
  const actor=cat.model.actor
  assert.equal(cat.fixture.house.position.x,CAT_HOME.x)
  assert.equal(cat.fixture.dish.position.x,CAT_BOWL.x)
  assert(Math.abs(new T.Box3().setFromObject(actor).min.y-CAT_FLOOR)<.003)
  const skinned=[]
  actor.traverse(n=>{if(n.isSkinnedMesh)skinned.push(n)})
  assert.equal(skinned.length,5) // four connected limbs + continuous tail
  assert.equal(cat.model.legs.length,4)
  const foot=new T.Vector3()
  for(const leg of cat.model.legs){
    const mount=leg.upper.parent.position.z
    for(const [advance,lift] of [[-.047,0],[0,.019],[.049,0]]){
      poseCatLeg(leg,advance,lift)
      actor.worldToLocal(leg.paw.getWorldPosition(foot))
      assert(Math.abs(foot.y-CAT_PAW_Y-lift)<.0015,'inverse kinematics plants the paw at the sampled height')
      assert(Math.abs(foot.z-mount-advance)<.0015,'inverse kinematics tracks the target stride distance')
    }
    poseCatLeg(leg,0,0)
  }
  for(let t=0;t<5500;t+=35)cat.update(t,false,true,camera)
  assert(reports.includes('Roaming'))
  assert(Math.hypot(actor.position.x+2.43,actor.position.z-3.28)>.23)
  assert(cat.action('feed',5500,false))
  let t=5500
  for(;t<24000&&!reports.includes('Eating');t+=35)cat.update(t,false,true,camera)
  assert(reports.includes('Eating'))
  assert(cat.fixture.food.visible)
  for(let j=0;j<25;j++)cat.update(t+j*35,false,true,camera)
  t+=25*35
  assert(cat.model.body.position.y<.14,'eating lowers the chest toward the bowl')
  assert(cat.model.head.rotation.x>.93,'eating lowers the muzzle instead of chewing midair')
  assert(Math.abs(actor.position.x-CAT_BOWL.x-.241)<.04)
  assert(cat.action('pet',t,false))
  assert.equal(reports.at(-1),'Enjoying the scratches')
  actor.getWorldPosition(new T.Vector3());camera.position.set(actor.position.x, .15, actor.position.z+1.4)
  camera.lookAt(actor.position.x,CAT_FLOOR+.24,actor.position.z);camera.updateMatrixWorld()
  cat.update(t+33,false,true,camera)
  const h=cat.model.head.getWorldPosition(new T.Vector3()).project(camera)
  const canvas=new EventTarget();canvas.getBoundingClientRect=()=>({left:0,top:0,width:900,height:510})
  const invoked=[]
  const end=cat.bind(canvas,camera,a=>invoked.push(a))
  function event(name){
    const e=new Event(name,{cancelable:true})
    Object.assign(e,{pointerId:1,isPrimary:true,button:0,pointerType:'mouse',clientX:(h.x+1)*450,clientY:(1-h.y)*255})
    canvas.dispatchEvent(e)
  }
  event('pointerdown');event('pointerup')
  assert.deepEqual(invoked,['pet'])
  const bowl=cat.fixture.dish.getWorldPosition(new T.Vector3());bowl.y+=.018
  const bowlView=bowl.clone().add(new T.Vector3(.24,.38,.22))
  camera.position.copy(bowlView);camera.lookAt(bowl);camera.updateMatrixWorld()
  const tapBowl=name=>{
    const e=new Event(name,{cancelable:true})
    Object.assign(e,{pointerId:2,isPrimary:true,button:0,pointerType:'touch',clientX:450,clientY:255})
    canvas.dispatchEvent(e)
  }
  tapBowl('pointerdown');tapBowl('pointerup')
  assert.deepEqual(invoked,['pet','feed'])
  end()
  const stopped=actor.position.clone()
  for(let j=0;j<90;j++)cat.update(t+j*35,true,false,camera)
  assert(actor.position.equals(stopped))
  cat.dispose();desk.dispose()
 }finally{await server.close();delete globalThis.document}
})
