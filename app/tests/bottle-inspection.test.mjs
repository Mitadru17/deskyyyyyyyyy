import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {inspectionPose} from '../src/scene/inspectionPose.ts'

test('bottle lifts off the table, stays inside mobile framing, and restores its exact anchor',()=>{
  const root=new T.Group(),parent=new T.Group(),bottle=new T.Group()
  root.add(parent)
  parent.add(bottle)
  parent.position.y=-.2
  bottle.position.set(-.725,0,-.126)
  const body=new T.Mesh(new T.BoxGeometry(.074,.22,.074))
  body.position.y=.11
  bottle.add(body)
  const anchor=bottle.position.clone()
  const rest=bottle.quaternion.clone()
  const pose=inspectionPose({root,objects:new Map([['water_bottle',bottle]])},'water_bottle')
  const camera=new T.PerspectiveCamera(48,390/346,.025,10)
  camera.position.set(0,.57,2.6)
  camera.lookAt(0,.13,0)
  pose.fit(camera,390,346,true)
  const turn={yaw:0,pitch:0}
  pose.apply(camera,.27,turn)
  assert(bottle.position.y>anchor.y+.12)
  pose.apply(camera,1,turn)
  const box=new T.Box3().setFromObject(bottle,true)
  for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
    const p=new T.Vector3(x,y,z).project(camera)
    assert(Math.abs(p.x)<.95&&Math.abs(p.y)<.95&&Math.abs(p.z)<1)
  }
  camera.aspect=1440/740;camera.updateProjectionMatrix()
  pose.fit(camera,1440,740,false)
  pose.apply(camera,1,turn)
  const desktop=new T.Box3().setFromObject(bottle,true).getCenter(new T.Vector3()).project(camera)
  assert(desktop.x>.24&&desktop.x<.40, 'bottle stays in a tighter desktop composition beside the dialog')
  const posed=bottle.quaternion.clone()
  pose.apply(camera,1,{yaw:32.5,pitch:8})
  assert(bottle.quaternion.angleTo(posed)>.44,'turning changes the real bottle pose')
  pose.apply(camera,0,turn)
  assert(bottle.position.equals(anchor)&&bottle.quaternion.equals(rest))
  body.geometry.dispose()
  body.material.dispose()
})
