import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Box3,PerspectiveCamera,Raycaster,Vector2,Vector3} from 'three'
import {createServer} from 'vite'

const noOp=()=>{}
const gradient=()=>({addColorStop:noOp})
const context=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(obj,key)=>obj[key]??noOp})

test('physical room switch and dark ceiling light mount below closed room roof',async()=>{
 globalThis.document={createElement:()=>({getContext:()=>context})}
 const server=await createServer({configFile:false,cacheDir:'.vite-ceiling-light-test',server:{middlewareMode:true,watch:null}})
 try{
  const {createScene}=await server.ssrLoadModule('/src/scene.ts')
  const desk=createScene();desk.root.updateMatrixWorld(true)
  const fixture=desk.root.getObjectByName('room_ceiling_fixture')
  const rocker=desk.root.getObjectByName('room_switch_rocker')
  const roof=desk.root.getObjectByName('interior plaster ceiling')
  assert(fixture&&rocker&&roof)
  assert(rocker.getObjectByName('switch_room'))
  assert(desk.objects.get('switch_room'))
  const roofBottom=new Box3().setFromObject(roof).min.y
  const fixtureBounds=new Box3().setFromObject(fixture)
  assert(fixtureBounds.min.y<roofBottom-.05&&fixtureBounds.max.y>roofBottom)
  const ray=new Raycaster(new Vector3(1.43,0,1.80),new Vector3(0,1,0))
  assert(ray.intersectObject(fixture,true).length>0)
  assert.equal(desk.light.ceilingLight.spill.intensity,0)
  assert.equal(desk.light.ceilingLight.diffuser.emissiveIntensity,0)
  assert.notEqual(desk.light.ceilingLight.spill,desk.light.lampLight)
  desk.dispose()
 }finally{await server.close();delete globalThis.document}
})
