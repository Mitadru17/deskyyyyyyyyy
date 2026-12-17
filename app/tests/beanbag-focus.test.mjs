import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createServer} from 'vite'

test('beanbag close-ups frame whole physical upholstery before and after it is moved, without a wide lens',async()=>{
  const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  const server=await createServer({configFile:false,cacheDir:'.vite-beanbag-focus-test',server:{middlewareMode:true,watch:null}})
  try{
    const {createScene}=await server.ssrLoadModule('/src/scene.ts')
    const {beanbagModels,setRoomFocus}=await server.ssrLoadModule('/src/scene/roomFocus.ts')
    const d=createScene()
    try{
      const camera=new T.PerspectiveCamera(45,1,.025,10)
      for(const [id,name] of Object.entries(beanbagModels)){
        const bag=d.root.getObjectByName(name)
        const shell=bag.getObjectByName('asymmetric weighted fabric shell')
        for(const point of [bag.position.clone(),new T.Vector3(.24,-.74,1.9),new T.Vector3(-2.9,-.74,3.3)]){
          bag.position.copy(point)
          for(const [w,h] of [[1440,810],[390,670],[844,390]]){
            assert(setRoomFocus(camera,d.root,id,w,h))
            const {min,max}=new T.Box3().setFromObject(shell)
            const corners=Array.from({length:8},(_,i)=>new T.Vector3(i&1?max.x:min.x,i&2?max.y:min.y,i&4?max.z:min.z).project(camera))
            assert(corners.every(c=>Math.abs(c.x)<.81&&Math.abs(c.y)<.71))
            const mark=corners.map(c=>c.y)
            assert(Math.max(...mark)-Math.min(...mark)>.40,'fills the portrait and landscape shot')
            assert.equal(camera.fov,33,'uses one stable focal length')
            const centre=min.clone().lerp(max,.5)
            const ndc=centre.project(camera)
            assert(Math.hypot(ndc.x,ndc.y)<.001,'looks at the moved bag, not its starting position')
          }
        }
      }
    }finally{d.dispose()}
  }finally{delete globalThis.document;await server.close()}
})
