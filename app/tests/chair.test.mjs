import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Box3,PerspectiveCamera,Raycaster,Vector2,Vector3} from 'three'
import {createServer} from 'vite'

const noOp=()=>{}
const gradient=()=>({addColorStop:noOp})
const context=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(obj,key)=>obj[key]??noOp})

test('chair sits on the real floor, accepts mesh hits and lowers to the existing seated view',async()=>{
  globalThis.document={createElement:()=>({getContext:()=>context})}
  const server=await createServer({configFile:false,cacheDir:'.vite-chair-test',server:{middlewareMode:true,watch:null}})
  try{
    const {createScene}=await server.ssrLoadModule('/src/scene.ts')
    const {chairCameraPath,chairHit,advanceSeating,SEAT_DEADLINE_MS,wakingCameraPath,WAKE_MS}=await server.ssrLoadModule('/src/scene/chairCamera.ts')
    const {fit,pick}=await server.ssrLoadModule('/src/view.ts')
    const {BLINK_MS,RISE_MS,SEATING_MS}=await server.ssrLoadModule('/src/state/boot.ts')
    assert.equal(advanceSeating(0,16),16,'healthy rendering keeps the real frame delta')
    assert.equal(advanceSeating(0,1200),SEATING_MS/4,'a stalled draw cannot skip more than a quarter of the sit')
    assert.equal(SEAT_DEADLINE_MS,SEATING_MS+1250)
    assert.equal(BLINK_MS,1050)
    assert(RISE_MS-WAKE_MS>=100,'the rise settles before making the room interactive')
    assert.equal(advanceSeating(SEATING_MS-12,20),SEATING_MS)
    const desk=createScene(),chair=desk.roomNodes.gamingChair
    const wheels=chair.children.filter(o=>o.name==='five_star_spoke')
    assert.equal(wheels.length,5)
    for(const o of wheels){
      const bounds=new Box3().setFromObject(o)
      assert(Math.abs(bounds.min.y+.74)<=.002,'caster contacts the actual floor')
    }
    for(const [w,h] of [[1440,824],[390,435],[360,390],[844,332]]){
      const c=new PerspectiveCamera(),seat=new PerspectiveCamera(),ray=new Raycaster()
      const cleaning=new PerspectiveCamera(),home=fit(seat,desk,w,h),clean=fit(cleaning,desk,w,h,true)
      assert(cleaning.position.distanceTo(seat.position)<1e-7)
      assert.deepEqual(cleaning.view,seat.view,'turning on light does not reframe for the bin')
      assert.equal(seat.position.y,.51)
      assert(seat.position.z<=1.37,'seated eye is physically at the chair, not the old room-wide camera')
      assert(clean.waste_bin.x>0&&clean.waste_bin.x<w&&clean.waste_bin.y>0&&clean.waste_bin.y<h)
      desk.mode('setup')
      for(const id of ['switch_room','switch_laptop','switch_monitors','trash_01','trash_02','trash_03','dust_laptop','dust_monitor','dust_upper_monitor','left_curtain','right_curtain']){
        const pt=home[id];assert.equal(pick(desk,seat,2*pt.x/w-1,1-2*pt.y/h),id,`${w}x${h} ${id}`)
      }
      const wake=wakingCameraPath(c,desk,w,h)
      wake.apply(0)
      assert(c.position.distanceTo(new Vector3(2.65,-.09,3.50))<1e-8,'wake at pillow height')
      const ceiling=desk.root.getObjectByName('interior plaster ceiling')
      assert(ceiling)
      for(const x of [-.28,0,.28])for(const y of [-.19,0,.19]){
        ray.setFromCamera(new Vector2(x,y),c)
        assert(ray.intersectObject(ceiling).length>0,`${w}×${h} first revealed eyelid aperture contains real ceiling`)
      }
      const pillowPose=c.clone()
      wake.apply(.055)
      assert(c.position.distanceTo(pillowPose.position)<1e-8&&c.quaternion.angleTo(pillowPose.quaternion)<1e-6,
        'a short transition hold leaves the head quiet after the blink')
      wake.apply(.50)
      assert(c.position.y>.26&&c.position.y<.58,'continuous rise midway through the post-blink phase')
      wake.apply(1)
      const wakeEnd=c.clone()
      const roofEdge=new Vector3(.08,2.12,-.45).project(c)
      assert(roofEdge.y>.25&&roofEdge.y<.81,'roof-wall junction frames the upper strip')
      for(const [id,marker] of [
        ['desk',new Vector3(0,.38,.041)],['sofa',new Vector3(-2.30,-.25,.04)],
        ['balcony',new Vector3(-1.38,.42,-.478)],['right window',new Vector3(1.72,.57,-.478)],
      ]){
        const p=marker.project(c)
        assert(Math.abs(p.x)<.89&&Math.abs(p.y)<.75,`${w}×${h} waking view shows ${id}`)
      }
      ray.setFromCamera(new Vector2(0,.95),c)
      assert(ray.intersectObject(ceiling).length>0,'upper-frame ray hits actual plaster instead of background')
      const roomSwitch=wake.points.switch_room
      assert.equal(pick(desk,c,2*roomSwitch.x/w-1,1-2*roomSwitch.y/h),'switch_room','wall switch cue matches a native 3D ray from the wide awake pose')
      const path=chairCameraPath(c,desk,w,h)
      path.apply(0)
      const standY=c.position.y
      assert(c.position.distanceTo(wakeEnd.position)<1e-8&&c.quaternion.angleTo(wakeEnd.quaternion)<1e-6)
      assert.equal(c.fov,wakeEnd.fov,'no lens jump from opening eyes to chair cue')
      assert.deepEqual(c.view,wakeEnd.view)
      assert.deepEqual(path.points.chair,wake.points.chair)
      assert(c.position.y>seat.position.y+.10)
      const {x,y}=path.points.chair
      assert(x>0&&x<w&&y>0&&y<h)
      assert(chairHit(chair,ray,c,new Vector2(2*x/w-1,1-2*y/h)),`${w}×${h} actual chair mesh ray hits the cue`)
      assert(!chairHit(chair,ray,c,new Vector2(-.98,.98)))
      const standingEye=c.position.clone(),standingQ=c.quaternion.clone()
      path.apply(.0015)
      assert(c.position.distanceTo(standingEye)<.003&&c.quaternion.angleTo(standingQ)<.003,'no start cut')
      path.apply(.32)
      assert(c.position.y>1,'stand up into the walk before lowering onto the chair')
      path.apply(.68)
      assert(c.position.y<standY&&c.position.y>seat.position.y)
      path.apply(.999)
      assert(c.position.distanceTo(seat.position)<.003&&c.quaternion.angleTo(seat.quaternion)<.003,'arrives at the final pose before handing off')
      path.apply(1)
      for(let yy=-.9;yy<=.9;yy+=.15)for(let xx=-.9;xx<=.9;xx+=.15){
        assert(!chairHit(chair,ray,c,new Vector2(xx,yy)),`${w}×${h}: chair is physically out of the seated view, no disappearing mesh needed`)
      }
      assert(c.position.distanceTo(seat.position)<1e-7&&c.quaternion.angleTo(seat.quaternion)<1e-7)
      assert(Math.abs(c.fov-seat.fov)<1e-7)
      assert.deepEqual(c.view,seat.view)
    }
    desk.dispose()
  }finally{await server.close();delete globalThis.document}
})
