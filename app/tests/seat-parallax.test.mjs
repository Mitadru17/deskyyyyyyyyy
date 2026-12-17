import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {createServer} from 'vite'

test('seated head motion is bounded, damped, neutral at center, and reversible without drifting',async()=>{
  const server=await createServer({configFile:false,cacheDir:'.vite-seat-parallax-test',server:{middlewareMode:true,watch:null}})
  try{
    const {createSeatParallax}=await server.ssrLoadModule('/src/scene/seatParallax.ts')
    const camera=new PerspectiveCamera(41,1.6,.025,20)
    camera.position.set(.1,.51,1.15)
    camera.lookAt(0,.35,-.6)
    camera.setViewOffset(1280,800,3,-7,1280,800)
    const base=camera.clone()
    const controller=createSeatParallax()
    assert.equal(controller.update(camera,1,1,16),false,'disabled by default')
    controller.capture(camera)
    assert.equal(controller.update(camera,.05,-.05,16),false,'pointer noise around center is ignored')
    assert.equal(controller.update(camera,3,2,16),true,'initial response eases toward the bounded target')
    assert(camera.position.distanceTo(base.position)>0&&camera.position.distanceTo(base.position)<.005)
    for(let i=0;i<90;i++)controller.update(camera,3,2,16)
    const extreme=camera.clone()
    const shift=camera.position.clone().sub(base.position).applyQuaternion(base.quaternion.clone().invert())
    assert(shift.distanceTo(new Vector3(.011,.006,0))<1e-8,'head tracks in view-local metres')
    assert(camera.quaternion.angleTo(base.quaternion)<.032,'maximum head angle is under two degrees')
    const forward=new Vector3(0,0,-1).applyQuaternion(camera.quaternion).applyQuaternion(base.quaternion.clone().invert())
    assert(forward.x>0&&forward.y>0,'look direction follows the cursor')
    assert.equal(controller.update(camera,1,1,16),false,'stable pointers do not demand another frame')
    assert(camera.position.distanceTo(extreme.position)<1e-8,'repeat frames do not accumulate offset')
    assert.equal(camera.fov,base.fov)
    assert.deepEqual(camera.view,base.view)
    for(let i=0;i<90;i++)controller.update(camera,0,0,16)
    assert(camera.position.distanceTo(base.position)<1e-8)
    assert(camera.quaternion.angleTo(base.quaternion)<1e-6)
    controller.update(camera,-1,-1,32)
    controller.restore(camera)
    assert(camera.position.distanceTo(base.position)<1e-8)
    assert(camera.quaternion.angleTo(base.quaternion)<1e-6)
    assert.equal(controller.update(camera,1,1,16),false,'leaving the stage disables head motion until a new capture')
  }finally{await server.close()}
})
