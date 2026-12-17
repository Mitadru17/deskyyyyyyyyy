import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Box3,PerspectiveCamera,Plane,Raycaster,Vector2,Vector3} from 'three'
import {createServer} from 'vite'

const noOp=()=>{}
const gradient=()=>({addColorStop:noOp})
const context=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(obj,key)=>obj[key]??noOp})

class Canvas extends EventTarget{
 constructor(w,h){super();this.w=w;this.h=h}
 dataset={};style={};capture=new Set()
 getBoundingClientRect(){return {left:0,top:0,width:this.w,height:this.h}}
 setPointerCapture(p){this.capture.add(p)}
 hasPointerCapture(p){return this.capture.has(p)}
 releasePointerCapture(p){this.capture.delete(p)}
 input(type,x,y,pointerType='mouse'){
  const event=new Event(type,{cancelable:true})
  Object.assign(event,{clientX:x,clientY:y,pointerId:1,button:0,pointerType,isPrimary:true})
  this.dispatchEvent(event)
 }
}

test('floor validation keeps complete footprint within walls and clear of obstacle corners',async()=>{
 const {clearRoomFloor}=await import('../src/scene/roomDrag.ts')
 const box={minX:-.45,maxX:.45,minZ:.6,maxZ:1.2}
 assert(clearRoomFloor({x:1.8,z:1.3},.35,[box]))
 assert(!clearRoomFloor({x:.72,z:1.3},.35,[box]))
 assert(!clearRoomFloor({x:-3.2,z:2.6},.35,[]))
 assert(!clearRoomFloor({x:2,z:-.18},.35,[]),'cannot pass through rear wall/aperture')
 assert(!clearRoomFloor({x:2,z:4.4},.35,[]))
})

test('a physical beanbag lifts, settles on clear floor and rejects the sofa; cushion tap survives',async()=>{
 const restore={document:globalThis.document,window:globalThis.window,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame}
 globalThis.document={createElement:()=>({getContext:()=>context})}
 globalThis.window=new EventTarget()
 const frames=new Map();let sequence=0
 globalThis.requestAnimationFrame=fn=>{frames.set(++sequence,fn);return sequence}
 globalThis.cancelAnimationFrame=id=>frames.delete(id)
 const tick=(delay=550)=>{const batch=[...frames.values()];frames.clear();for(const f of batch)f(performance.now()+delay)}
 const server=await createServer({configFile:false,cacheDir:'.vite-room-drag-test',server:{middlewareMode:true,watch:null}})
 try{
  const {mountRoomDrag}=await server.ssrLoadModule('/src/scene/roomDrag.ts')
  const {setRoomOverview}=await server.ssrLoadModule('/src/scene/screenCamera.ts')
  const {createScene}=await server.ssrLoadModule('/src/scene.ts')
  const desk=createScene()
  const rear=desk.root.getObjectByName('interior rear wall')
  if(rear)rear.visible=false
  desk.root.updateMatrixWorld(true)
  const camera=new PerspectiveCamera(40,900/524,.02,20)
  setRoomOverview(camera,900,524)
  const canvas=new Canvas(900,524)
  const bag=desk.root.getObjectByName('slouched_olive_bean_bag')
  const pillow=desk.root.getObjectByName('room_sofa_accent_cushion')
  const world=bag.getWorldPosition(new Vector3())
  const ray=new Raycaster(),plane=new Plane(new Vector3(0,1,0),.74)
  let taps=0,enabled=true
  const unbind=mountRoomDrag(desk.root,camera,canvas,{enabled:()=>enabled,invalidate(){},accent:()=>taps++,reduced:true})
  const pixel=v=>{const p=v.clone().project(camera);return [(p.x+1)*450,(1-p.y)*262]}
  const pointerOffset=start=>{
    ray.setFromCamera(new Vector2(start[0]/450-1,1-start[1]/262),camera)
    return ray.ray.intersectPlane(plane,new Vector3()).sub(bag.getWorldPosition(new Vector3())).setY(0)
  }
  const click=subject=>pixel(new Box3().setFromObject(subject,true).getCenter(new Vector3()))
  let start=click(bag.getObjectByName('asymmetric weighted fabric shell'))
  const valid=()=>pixel(new Vector3(-2.57,-.74,1.62).add(pointerOffset(start)))
  enabled=false
  canvas.input('pointerdown',...start)
  assert.equal(canvas.capture.size,0,'gated outside standing room')
  enabled=true
  canvas.input('pointerdown',...start)
  assert.equal(canvas.capture.size,1,'actual beanbag intercepts pointer')
  const move=valid()
  canvas.input('pointermove',...move);tick()
  assert(bag.getWorldPosition(new Vector3()).y>world.y+.08,'visible bag lifts before release')
  canvas.input('pointerup',...move);tick()
  const moved=bag.getWorldPosition(new Vector3())
  assert(moved.distanceTo(new Vector3(-2.57,-.74,1.62))<.025,'bag seats flush on valid floor')
  assert.equal(canvas.capture.size,0)
  start=click(bag.getObjectByName('asymmetric weighted fabric shell'))
  const blocked=pixel(new Vector3(-2.28,-.74,.10).add(pointerOffset(start)))
  canvas.input('pointerdown',...start,'touch')
  canvas.input('pointermove',...blocked,'touch');tick()
  assert.equal(canvas.style.cursor,'not-allowed')
  canvas.input('pointerup',...blocked,'touch');tick()
  assert(bag.getWorldPosition(new Vector3()).distanceTo(moved)<1e-5,'sofa drop returns to the last accepted home')
  start=click(pillow)
  canvas.input('pointerdown',...start)
  canvas.input('pointerup',...start)
  assert.equal(taps,1,'unmoved cushion still invokes the click accent once')
  ray.setFromCamera(new Vector2(start[0]/450-1,1-start[1]/262),camera)
  const cushionOffset=ray.ray.intersectPlane(plane,new Vector3()).sub(pillow.getWorldPosition(new Vector3())).setY(0)
  const cushionPlace=pixel(new Vector3(-2.43,-.74,.77).add(cushionOffset))
  canvas.input('pointerdown',...start)
  canvas.input('pointermove',...cushionPlace);tick()
  canvas.input('pointerup',...cushionPlace);tick()
  const resting=new Box3().setFromObject(pillow,true)
  assert.equal(pillow.userData.floorArranged,true)
  assert(Math.abs(resting.min.y+.74)<.012,'cushion lies flat in contact with the floor')
  assert(resting.max.y-resting.min.y<.12,'not left balanced upright')
  assert.equal(taps,1,'drag release did not toggle accent')
  unbind();desk.dispose()
 }finally{await server.close();Object.assign(globalThis,restore)}
})
