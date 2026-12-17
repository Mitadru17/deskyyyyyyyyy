import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,Ray,Vector3} from 'three'
import {clothHand,clothRoute,createWipeCloth} from '../src/scene/wipeCloth.ts'

test('physical microfiber follows an angled screen and is removed on cleanup',()=>{
  const old=globalThis.document
  globalThis.document={createElement:()=>({getContext:()=>({fillRect(){}})})}
  const root=new Group(),surface=new Group()
  root.add(surface)
  surface.position.set(.3,.7,-.2)
  surface.rotation.set(.1,.31,-.05)
  surface.scale.set(.42,.24,1)
  try{
    const cloth=createWipeCloth(root)
    const mesh=root.getObjectByName('microfiber cloth')
    assert.equal(mesh.visible,false)
    cloth.move(surface,.23,.77,.04,.01)
    assert.equal(mesh.visible,true)
    const normal=new Vector3(0,0,1).applyQuaternion(surface.quaternion)
    const expected=surface.localToWorld(new Vector3(-.27,.27,0)).addScaledVector(normal,.012)
    assert(mesh.position.distanceTo(expected)<1e-7)
    assert(new Vector3(0,0,1).applyQuaternion(mesh.quaternion).distanceTo(normal)<1e-7)
    cloth.hide()
    assert.equal(mesh.visible,false)
    cloth.dispose()
    assert.equal(mesh.parent,null)
  }finally{globalThis.document=old}
})

test('the same cloth hangs on a real hook, transfers to the hand, and returns',()=>{
  const old=globalThis.document
  globalThis.document={createElement:()=>({getContext:()=>({fillRect(){}})})}
  try{
    const root=new Group(),home=new Vector3(-.83,-.087,.472)
    const cloth=createWipeCloth(root,home)
    const fabric=cloth.node
    assert.equal(root.children.length,3,'physical bracket, hook and single cloth')
    assert(fabric.visible&&fabric.position.equals(home))
    const hand=new Vector3(.21,.3,.8)
    cloth.carry(hand,new Vector3(0,0,-1))
    assert(fabric.visible&&fabric.position.equals(hand))
    cloth.hang()
    assert(fabric.visible&&fabric.position.equals(home))
    assert.equal(root.getObjectByName('microfiber cloth'),fabric)
    cloth.dispose()
    assert.equal(root.children.length,0)
  }finally{globalThis.document=old}
})

test('low screen pointers carry in front of the slab instead of at unsafe fixed depth',()=>{
  const ray=new Ray(new Vector3(.10,.51,1.15),new Vector3(.10,-.62,-1).normalize())
  const old=ray.at(1.8,new Vector3())
  assert(old.y<0&&old.z<.444,'fixed ray depth reproduces the reported under-table cloth')
  const hand=clothHand(ray,new Vector3())
  assert(hand.z>=.54&&hand.y>=.13)
})

test('cloth pickup and return take a continuous path around the tabletop, not through it',()=>{
  const hook=new Vector3(-.83,-.087,.472)
  const hand=new Vector3(.15,.17,.54)
  const screen=new Vector3(.33,.38,-.24)
  for(const [from,to] of [[hook,hand],[hook,screen],[hand,screen],[screen,hook]]){
    let prev=from
    for(let i=0;i<=100;i++){
      const p=clothRoute(from,to,i/100,new Vector3())
      assert(p.y>=.10||p.z>=.469,'a low cloth center must remain outside the desktop edge')
      assert(p.distanceTo(prev)<.036,'smooth continuous path with no snap')
      prev=p
    }
    assert(prev.distanceTo(to)<1e-9)
  }
})

test('animated transfer and return keep the same cloth mounted and visible',()=>{
  const oldDocument=globalThis.document,oldRaf=globalThis.requestAnimationFrame,oldCancel=globalThis.cancelAnimationFrame
  globalThis.document={createElement:()=>({getContext:()=>({fillRect(){}})})}
  let callback
  globalThis.requestAnimationFrame=fn=>{callback=fn;return 1}
  globalThis.cancelAnimationFrame=()=>{callback=undefined}
  const root=new Group(),home=new Vector3(-.83,-.087,.472)
  try{
    const cloth=createWipeCloth(root,home,()=>{})
    const fabric=cloth.node
    const hand=new Vector3(.2,.13,.54)
    cloth.carry(hand,new Vector3(0,0,-1))
    assert(fabric.position.equals(home),'pickup starts at physical hook')
    callback(performance.now()+145)
    assert(fabric.visible&&fabric.position.z>=home.z)
    callback(performance.now()+340)
    assert(fabric.position.equals(hand))
    cloth.hang()
    assert(fabric.position.equals(hand),'return does not teleport')
    callback(performance.now()+145)
    assert(fabric.visible&&fabric.parent===root)
    callback(performance.now()+340)
    assert(fabric.position.equals(home))
    assert.equal(root.getObjectByName('microfiber cloth'),fabric)
    cloth.dispose()
  }finally{
    globalThis.document=oldDocument
    globalThis.requestAnimationFrame=oldRaf
    globalThis.cancelAnimationFrame=oldCancel
  }
})
