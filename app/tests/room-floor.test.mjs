import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Box3,PerspectiveCamera,Raycaster,Vector2,Vector3} from 'three'
import {createServer} from 'vite'

const noOp=()=>{}
const gradient=()=>({addColorStop:noOp})
const context=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(obj,key)=>obj[key]??noOp})

test('standing-to-seated frustum never exposes an interior floor edge',async()=>{
 globalThis.document={createElement:()=>({getContext:()=>context})}
 const server=await createServer({configFile:false,cacheDir:'.vite-floor-test',server:{middlewareMode:true,watch:null}})
 try {
  const {createScene}=await server.ssrLoadModule('/src/scene.ts')
  const {chairCameraPath}=await server.ssrLoadModule('/src/scene/chairCamera.ts')
  const desk=createScene()
  const floor=desk.root.getObjectByName('continuous_interior_floor')
  desk.root.updateMatrixWorld(true)
  const bounds=new Box3().setFromObject(floor)
  let count=0
  for(const [w,h] of [[1440,824],[390,435],[360,390],[844,332]]){
   const c=new PerspectiveCamera(), r=new Raycaster()
   const path=chairCameraPath(c,desk,w,h)
   for(let i=0;i<=10;i++){
    path.apply(i/10)
    for(const x of [-1,-.5,0,.5,1])for(const y of [-1,-.75,-.5,-.25,0,.25,.5,.75,1]){
     r.setFromCamera(new Vector2(x,y),c)
     const {origin,direction}=r.ray
     if(direction.y>=0)continue
     const t=(-.74-origin.y)/direction.y
     const p=r.ray.at(t,new Vector3())
     // Outside the wall envelope is hidden by the back or side walls.
     if(p.z<-.478||p.x< -3.47||p.x>3.68)continue
     assert(p.z<=bounds.max.z&&p.x>=bounds.min.x&&p.x<=bounds.max.x, `${w}x${h} progress ${i/10} floor ray leaves the mesh`)
     count++
    }
   }
  }
  assert(count>300)
  desk.dispose()
 }finally{await server.close();delete globalThis.document}
})
