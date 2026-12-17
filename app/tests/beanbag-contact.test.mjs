import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {mountRoomDrag,sampleBeanbagDrop} from '../src/scene/roomDrag.ts'

const SETTLED=-.74
class Canvas extends EventTarget{
 dataset={};style={};capture=new Set()
 getBoundingClientRect(){return {left:0,top:0,width:800,height:590}}
 setPointerCapture(p){this.capture.add(p)}
 hasPointerCapture(p){return this.capture.has(p)}
 releasePointerCapture(p){this.capture.delete(p)}
 input(type,x,y){
  const e=new Event(type,{cancelable:true})
  Object.assign(e,{clientX:x,clientY:y,pointerId:1,button:0,pointerType:'mouse',isPrimary:true})
  this.dispatchEvent(e)
 }
}

test('gravity contact is deterministic, floor-clamped and fully decays within a bounded frame window',()=>{
 const frame={slide:0,lift:0,compression:0,rock:0,done:false}
 const a={...sampleBeanbagDrop(80,48,.11,frame)}
 const b={...sampleBeanbagDrop(112,48,.11,frame)}
 const c={...sampleBeanbagDrop(144,48,.11,frame)}
 assert(a.lift-b.lift<b.lift-c.lift,'the vertical fall accelerates')
 let compress=0,rock=0,done=0
 for(let ms=0;ms<=550;ms++){
   sampleBeanbagDrop(ms,98,.16,frame)
   assert(frame.lift>=0)
   compress=Math.max(compress,frame.compression)
   rock=Math.max(rock,Math.abs(frame.rock))
   if(frame.done){done=ms;break}
 }
 assert(compress>.06&&compress<.17, 'the bag squashes rather than bouncing like a ball')
 assert(rock>.02&&rock<.105,'impact rock is visible but restrained')
 assert(done>=400&&done<=460)
 assert.deepEqual(frame,{slide:1,lift:0,compression:0,rock:0,done:true})
})

test('real pointer drops lift, contact without penetration, protect close walls and go idle',()=>{
 const restore={window:globalThis.window,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame}
 globalThis.window=new EventTarget()
 const queue=new Map();let seq=0
 globalThis.requestAnimationFrame=fn=>{queue.set(++seq,fn);return seq}
 globalThis.cancelAnimationFrame=i=>queue.delete(i)
 const tick=(at)=>{const batch=[...queue.values()];queue.clear();for(const f of batch)f(at)}
 const drops=[]
 function trial(x,nearWall,reduced=false){
   const root=new T.Group(),bag=new T.Group()
   bag.name='slouched_olive_bean_bag';bag.position.set(x-.32,SETTLED,1.15)
   const body=new T.Mesh(new T.BoxGeometry(.58,.37,.51),new T.MeshStandardMaterial())
   body.position.y=.185;bag.add(body);root.add(bag)
   const camera=new T.PerspectiveCamera(42,800/590,.025,12)
   camera.position.set(x,1.75,3.8);camera.lookAt(x,-.34,1.15)
   camera.updateMatrixWorld(true);root.updateMatrixWorld(true)
   let renders=0
   const canvas=new Canvas(), stop=mountRoomDrag(root,camera,canvas,{enabled:()=>true,reduced,invalidate:()=>renders++,accent(){}})
   const pixel=world=>{const p=world.clone().project(camera);return [(p.x+1)*400,(1-p.y)*295]}
   const pick=new T.Vector3(x-.32,SETTLED+.23,1.15)
   const start=pixel(pick),ray=new T.Raycaster()
   ray.setFromCamera(new T.Vector2(start[0]/400-1,1-start[1]/295),camera)
   const foot=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-SETTLED),new T.Vector3())
   const offset=foot.sub(bag.position).setY(0)
   const end=new T.Vector3(x,SETTLED,1.24)
   const move=pixel(end.clone().add(offset))
   const initialRotation=bag.quaternion.clone()
   canvas.input('pointerdown',...start)
   assert.equal(canvas.capture.size,1)
   canvas.input('pointermove',...move)
   tick(performance.now()+60)
   assert(bag.position.y>SETTLED+.06)
   canvas.input('pointerup',...move)
   assert.equal(canvas.capture.size,0)
   const release=performance.now()
   let minScale=1,maxSpread=1,midDrop,rotation=0
   const rendersBefore=renders
   for(let i=1;queue.size&&i<=40;i++){
     tick(release+i*1000/60)
     root.updateMatrixWorld(true)
     assert(bag.position.y>=SETTLED-1e-8)
     assert(new T.Box3().setFromObject(body,true).min.y>=SETTLED-1e-7,'body floor never penetrated')
     if(i===5)midDrop=bag.position.y
     minScale=Math.min(minScale,bag.scale.y)
     maxSpread=Math.max(maxSpread,bag.scale.x)
     rotation=Math.max(rotation,bag.quaternion.angleTo(initialRotation))
   }
   assert.equal(queue.size,0,'no ongoing physics render loop')
   assert(bag.position.distanceTo(end)<1e-6,'approved drop target landed, without drifting')
   assert.deepEqual(bag.scale.toArray(),[1,1,1]);assert(bag.quaternion.equals(initialRotation))
   if(reduced){assert.equal(renders-rendersBefore,1);assert.equal(minScale,1);assert.equal(rotation,0)}
   else{
     assert(midDrop>SETTLED,'there is a sampled airborne frame')
     assert(minScale<.946,'impact deformation appears in the real scene')
     assert(rotation>.018,'impact includes a subtle in-place wobble')
     assert(renders-rendersBefore<=28)
   }
   if(nearWall)assert.equal(maxSpread,1,'wall clearance rules take precedence over cosmetic bulge')
   else if(!reduced)assert(maxSpread>1.02)
   drops.push({nearWall,reduced,renders:renders-rendersBefore,compression:+(1-minScale).toFixed(3),spread:+maxSpread.toFixed(3)})
   stop();body.geometry.dispose();body.material.dispose()
 }
 try{trial(-1.4,false);trial(3.226,true);trial(-1.4,false,true)}
 finally{Object.assign(globalThis,restore)}
 console.log(JSON.stringify({drops}))
})
