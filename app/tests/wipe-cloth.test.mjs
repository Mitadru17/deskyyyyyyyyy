import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from 'three'
import {createWipeCloth} from '../src/scene/wipeCloth.ts'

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
    const expected=surface.localToWorld(new Vector3(-.27,.27,0)).addScaledVector(normal,.009)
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
