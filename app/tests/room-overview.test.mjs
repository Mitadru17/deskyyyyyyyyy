import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Box3,PerspectiveCamera,Vector3} from 'three'
import {createServer} from 'vite'

test('standing room view reveals the lounge seating, media setup and minibar',async()=>{
  const stub=()=>{}
  const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})
  globalThis.document={createElement:()=>({getContext:()=>ctx,addEventListener:stub,removeEventListener:stub})}
  const server=await createServer({configFile:false,cacheDir:'.vite-room-test',server:{middlewareMode:true,watch:null}})
  try{
    const {createScene}=await server.ssrLoadModule('/src/scene.ts')
    const {setRoomOverview}=await server.ssrLoadModule('/src/scene/screenCamera.ts')
    const desk=createScene()
    try{
      desk.root.updateMatrixWorld(true)
      for(const [w,h] of [[1440,824],[900,514],[390,447],[360,435]]){
        const c=new PerspectiveCamera(45,w/h,.025,10)
        setRoomOverview(c,w,h)
        assert(c.position.y>1.2)
        for(const id of ['two_seat_linen_sofa','media_tv_replaceable','media_controller_a_replaceable','media_controller_b_replaceable','lounge_minibar']){
          const prop=desk.root.getObjectByName(id)
          assert(prop,id)
          const center=new Box3().setFromObject(prop).getCenter(new Vector3()).project(c)
          assert(Math.abs(center.x)<.97&&Math.abs(center.y)<.95&&center.z<1,`${id} outside ${w}×${h} ${center.toArray()}`)
        }
      }
    }finally{desk.dispose()}
  }finally{delete globalThis.document;await server.close()}
})
