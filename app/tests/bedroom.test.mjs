import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Box3,PerspectiveCamera,Raycaster,Vector2,Vector3} from 'three'
import {createServer} from 'vite'

const noOp=()=>{}
const gradient=()=>({addColorStop:noOp})
const context=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(obj,key)=>obj[key]??noOp})

test('bedroom roof closes the room without crossing the seated path or balcony opening',async()=>{
 globalThis.document={createElement:()=>({getContext:()=>context})}
 const server=await createServer({configFile:false,cacheDir:'.vite-bedroom-test',server:{middlewareMode:true,watch:null}})
 try{
  const {createScene}=await server.ssrLoadModule('/src/scene.ts')
  const {chairCameraPath}=await server.ssrLoadModule('/src/scene/chairCamera.ts')
  const desk=createScene();desk.root.updateMatrixWorld(true)
  const roof=desk.root.getObjectByName('interior plaster ceiling')
  const bed=desk.root.getObjectByName('bedroom_bed')
  const ac=desk.root.getObjectByName('room_wall_ac')
  assert(roof&&bed&&ac)
  const a=new Box3().setFromObject(roof),b=new Box3().setFromObject(bed),c=new Box3().setFromObject(ac)
  assert(a.min.x< -3.47&&a.max.x>3.68&&a.min.z<-.478&&a.max.z>4.60)
  assert(a.min.y>2&&a.min.y<2.13)
  assert(b.min.y<-.735&&b.min.y>-.756&&b.min.x>2)
  assert(c.max.y<a.min.y&&c.min.x>3.43)
  const camera=new PerspectiveCamera(),path=chairCameraPath(camera,desk,1440,824)
  for(let i=0;i<=20;i++){
   path.apply(i/20)
   assert(b.distanceToPoint(camera.position)>.35)
  }
  const ceilingRay=new Raycaster(new Vector3(2.65,-.09,3.50),new Vector3(0,1,0))
  assert(ceilingRay.intersectObject(roof).length>0)
  desk.dispose()
 }finally{await server.close();delete globalThis.document}
})
