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
    const {chairCameraPath,chairHit}=await server.ssrLoadModule('/src/scene/chairCamera.ts')
    const {fit}=await server.ssrLoadModule('/src/view.ts')
    const desk=createScene(),chair=desk.roomNodes.gamingChair
    const wheels=chair.children.filter(o=>o.name==='five_star_spoke')
    assert.equal(wheels.length,5)
    for(const o of wheels){
      const bounds=new Box3().setFromObject(o)
      assert(Math.abs(bounds.min.y+.74)<=.002,'caster contacts the actual floor')
    }
    for(const [w,h] of [[1440,824],[390,435],[360,390],[844,332]]){
      const c=new PerspectiveCamera(),seat=new PerspectiveCamera(),ray=new Raycaster()
      fit(seat,desk,w,h)
      const path=chairCameraPath(c,desk,w,h)
      path.apply(0)
      const standY=c.position.y
      assert(c.position.y>seat.position.y+.20)
      const {x,y}=path.points.chair
      assert(x>0&&x<w&&y>0&&y<h)
      assert(chairHit(chair,ray,c,new Vector2(2*x/w-1,1-2*y/h)),`${w}×${h} actual chair mesh ray hits the cue`)
      assert(!chairHit(chair,ray,c,new Vector2(-.98,.98)))
      path.apply(.5)
      assert(c.position.y<standY&&c.position.y>seat.position.y)
      path.apply(1)
      assert(!chair.visible)
      assert(c.position.distanceTo(seat.position)<1e-7&&c.quaternion.angleTo(seat.quaternion)<1e-7)
      assert(Math.abs(c.fov-seat.fov)<1e-7)
      assert.deepEqual(c.view,seat.view)
    }
    desk.dispose()
  }finally{await server.close();delete globalThis.document}
})
