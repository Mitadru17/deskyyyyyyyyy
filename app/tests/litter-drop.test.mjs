import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera, Vector2, Vector3} from 'three'
import {dropAtOpening} from '../src/scene/litterDrag.ts'

test('only the projected bin opening accepts a released object',()=>{
  const camera=new PerspectiveCamera(44,400/500,.01,10)
  camera.position.set(0,1,2)
  camera.lookAt(0,0,0)
  camera.updateMatrixWorld()
  const opening=new Vector3(.21,-.40,.35)
  const center=opening.clone().project(camera)
  const hit=new Vector2(center.x,center.y)
  assert(dropAtOpening(hit,opening,.101,400,500,camera,false))
  assert(dropAtOpening(hit.clone().add(new Vector2(0,15*2/500)),opening,.101,400,500,camera,true))
  assert(!dropAtOpening(hit.clone().add(new Vector2(.28,0)),opening,.101,400,500,camera,true))
  assert(!dropAtOpening(hit,new Vector3(0,4,5),.101,400,500,camera,false))
})

test('litter lifts, returns on a miss and only removes after falling below the rim',async()=>{
  const {Group}=await import('three')
  const {mountLitterDrag}=await import('../src/scene/litterDrag.ts')
  const scene=new Group(), node=new Group(), contact=new Group(), opening=new Group()
  node.position.set(-.26,.02,0)
  contact.name='trash_contact'
  node.add(contact)
  opening.name='waste_bin_opening'
  opening.userData.dropRadius=.101
  opening.position.set(.6,-.45,0)
  scene.add(node,opening)
  const fakeDesk={root:scene,objects:new Map([['trash_01',node]])}
  const canvas={dataset:{},clientWidth:400,clientHeight:500}
  const camera=new PerspectiveCamera(44,400/500,.01,10)
  camera.position.set(0,1,2)
  camera.lookAt(0,0,0)
  camera.updateMatrixWorld()
  const rootPos=node.position.clone(), results=[]
  const callbacks=new Map()
  const originalRequest=globalThis.requestAnimationFrame,originalCancel=globalThis.cancelAnimationFrame
  let counter=0
  globalThis.requestAnimationFrame=fn=>{callbacks.set(++counter,fn);return counter}
  globalThis.cancelAnimationFrame=id=>callbacks.delete(id)
  const next=ms=>{
    assert.equal(callbacks.size,1)
    const [id,fn]=callbacks.entries().next().value
    callbacks.delete(id)
    fn(performance.now()+ms)
  }
  const project=pos=>{
    const {x,y}=pos.clone().project(camera)
    return new Vector2(x,y)
  }
  try{
    const drag=mountLitterDrag(fakeDesk,camera,canvas,{invalidate(){},remove:id=>results.push(id),reduced:false})
    assert(drag.start('trash_01',1,project(rootPos)))
    next(60)
    assert(node.position.y>rootPos.y)
    assert.equal(contact.visible,false)
    drag.release(project(rootPos))
    next(350)
    assert(node.position.distanceTo(rootPos)<.001)
    assert.equal(contact.visible,true)
    assert.deepEqual(results,[])
    assert(drag.start('trash_01',1,project(rootPos)))
    drag.move(project(opening.position))
    next(60)
    drag.release(project(rootPos),true) // touch release omitted its last point
    next(280)
    assert.deepEqual(results,[])
    next(540)
    assert.deepEqual(results,['trash_01'])
    assert.equal(node.visible,false)
    assert(node.position.y<opening.position.y)
    drag.dispose()
    assert(node.position.distanceTo(rootPos)<.001)
  }finally{
    globalThis.requestAnimationFrame=originalRequest
    globalThis.cancelAnimationFrame=originalCancel
  }
})

test('oblique projected rim accepts near-edge phone and mouse releases, not the bin front',()=>{
  const width=390,height=447,opening=new Vector3(.21,-.4,.35)
  const camera=new PerspectiveCamera(44,width/height,.01,20)
  camera.position.set(-1.5,.63,2)
  camera.lookAt(0,.1,0)
  camera.updateMatrixWorld()
  const center=opening.clone().project(camera)
  const at=(x,y)=>new Vector2(center.x+2*x/width,center.y+2*y/height)
  assert(dropAtOpening(at(32,0),opening,.101,width,height,camera,true),'touch at projected right lip')
  assert(dropAtOpening(at(0,20),opening,.101,width,height,camera,true),'touch just outside foreshortened far lip')
  assert(dropAtOpening(at(0,12),opening,.101,width,height,camera,false),'mouse just outside far lip')
  assert(!dropAtOpening(at(45,0),opening,.101,width,height,camera,true),'release beside the bin')
  assert(!dropAtOpening(at(0,-44),opening,.101,width,height,camera,true),'release at the bottom of the bin body')
})

test('five desktop drag releases can overlap without locking the next paper',async()=>{
  const {Group}=await import('three')
  const {mountLitterDrag}=await import('../src/scene/litterDrag.ts')
  const root=new Group(),opening=new Group()
  opening.name='waste_bin_opening'
  opening.userData.dropRadius=.101
  opening.position.set(.7,-.5,0)
  root.add(opening)
  const pieces=new Map(['trash_01','trash_02','trash_03','trash_04','trash_05'].map((id,i)=>{
    const paper=new Group()
    paper.position.x=-.5+i*.30
    root.add(paper)
    return [id,paper]
  }))
  const camera=new PerspectiveCamera(44,1280/800,.01,10)
  camera.position.set(0,1,2)
  camera.lookAt(0,0,0)
  camera.updateMatrixWorld()
  const project=v=>new Vector2().copy(v.clone().project(camera))
  const canvas={dataset:{},clientWidth:1280,clientHeight:800}
  const completed=[]
  const request=globalThis.requestAnimationFrame,cancel=globalThis.cancelAnimationFrame
  const callbacks=new Map()
  let counter=0
  globalThis.requestAnimationFrame=fn=>{callbacks.set(++counter,fn);return counter}
  globalThis.cancelAnimationFrame=id=>callbacks.delete(id)
  try{
    const drag=mountLitterDrag({root,objects:pieces},camera,canvas,{invalidate(){},remove:id=>completed.push(id),reduced:false})
    for(const [id,paper] of pieces){
      const pointer=pieces.size+completed.length
      assert(drag.start(id,pointer,project(paper.position)),id)
      drag.move(project(opening.position))
      drag.release(project(opening.position))
      assert.equal(drag.busy,false)
    }
    assert.deepEqual(completed,[],'completion waits for the animated descent')
    const [id,frame]=callbacks.entries().next().value
    callbacks.delete(id)
    frame(performance.now()+500)
    assert.deepEqual([...completed].sort(),[...pieces.keys()])
    for(const node of pieces.values())assert.equal(node.visible,false)
    drag.dispose()
  }finally{
    globalThis.requestAnimationFrame=request
    globalThis.cancelAnimationFrame=cancel
  }
})

test('drop corridor accepts a release above the lip but not beside or below it',()=>{
  const width=390,height=447,opening=new Vector3(.21,-.4,.35)
  const camera=new PerspectiveCamera(44,width/height,.01,20)
  camera.position.set(-1.5,.63,2)
  camera.lookAt(0,.1,0)
  camera.updateMatrixWorld()
  const center=opening.clone().project(camera)
  const at=(x,y)=>new Vector2(center.x+2*x/width,center.y+2*y/height)
  assert(dropAtOpening(at(0,34),opening,.101,width,height,camera,false),'mouse above center')
  assert(dropAtOpening(at(0,45),opening,.101,width,height,camera,true),'touch above center')
  assert(!dropAtOpening(at(0,65),opening,.101,width,height,camera,true),'far above')
  assert(!dropAtOpening(at(48,34),opening,.101,width,height,camera,true),'above but beyond the side')
  assert(!dropAtOpening(at(0,-35),opening,.101,width,height,camera,true),'below the opening')
})


test('successful fast release climbs before crossing the desk and drops only over the bin',async()=>{
  const {litterFlight}=await import('../src/scene/litterDrag.ts')
  const deskEdge=1.07
  const from=new Vector3(-.6,.004,.30),bin=new Vector3(1.65,-.65,.103)
  const point=new Vector3()
  for(let i=1;i<=1000;i++){
    litterFlight(from,bin,.107,i/1000,true,point)
    if(point.x>from.x+.001&&point.x<deskEdge+.06)
      assert(point.y>.104,'level flight has clearance above slab')
    if(point.y<0)assert(Math.abs(point.x-bin.x)<1e-8,'descent only above the open bin')
  }
  assert(point.equals(bin))
  for(let i=1;i<=1000;i++){
    litterFlight(new Vector3(1.75,.104,.103),from,.107,i/1000,false,point)
    if(point.x>from.x+.001)assert(point.y>.099,'miss returns to rest before lowering')
  }
  assert(point.equals(from))
})
