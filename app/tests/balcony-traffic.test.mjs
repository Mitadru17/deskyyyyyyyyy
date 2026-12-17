import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createServer} from 'vite'

test('three traffic cars are seen from the open balcony, softly move only in focus and freeze for reduced motion',async()=>{
 const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 globalThis.HTMLCanvasElement=class {}
 const server=await createServer({configFile:false,cacheDir:'.vite-traffic-test',server:{middlewareMode:true,watch:null}})
 try{
  const [{createScene},{createOutdoors},{setBalconyView}]=await Promise.all([
    server.ssrLoadModule('/src/scene.ts'),server.ssrLoadModule('/src/scene/outdoors.ts'),server.ssrLoadModule('/src/scene/screenCamera.ts'),
  ])
  const d=createScene()
  const oldRandom=Math.random
  let out
  try{
    Math.random=()=>.42
    out=createOutdoors(d)
  }finally{Math.random=oldRandom}
  try{
    d.mode('studio');d.roomNodes.shapeLeft(1)
    const traffic=d.roomNodes.balc.getObjectByName('balcony_avenue_traffic')
    assert(traffic.userData.decoration)
    assert.equal(traffic.children.length,2)
    const shells=traffic.children[0], m=new T.Matrix4()
    assert.equal(shells.count,9)
    const views=[[1440,824],[390,440]].map(([w,h])=>{const camera=new T.PerspectiveCamera(45,w/h,.025,10);setBalconyView(camera,w,h);return camera})
    const visible=views.map(()=>new Set())
    const snap={dayPhase:'day',condition:'clear'}
    const opts={reduced:false,rightOpen:true,balconyOpen:true,hidden:false,balconyFocus:true}
    const ray=new T.Raycaster()
    let first,last
    for(let frame=0;frame<48;frame++){
      out.update(1000+frame*150,snap,opts)
      d.root.updateMatrixWorld(true)
      for(const batch of traffic.children)batch.computeBoundingSphere()
      for(let i=0;i<3;i++){
        shells.getMatrixAt(i*3+1,m)
        if(i===0){
          if(frame===0)first=m.elements[12]
          if(frame===18)last=m.elements[12]
        }
        const world=new T.Vector3().setFromMatrixPosition(m).applyMatrix4(shells.matrixWorld)
        for(const [v,camera] of views.entries()){
          const screen=world.clone().project(camera)
          if(Math.abs(screen.x)>1||Math.abs(screen.y)>1)continue
          ray.setFromCamera(new T.Vector2(screen.x,screen.y),camera)
          const firstOpaque=ray.intersectObject(d.root,true).find(({object})=>{
            for(let a=object;a;a=a.parent)if(!a.visible)return false
            return !(object.material?.transparent && object.material.opacity<.98)
          })
          if(firstOpaque?.object.parent===traffic)visible[v].add(i)
        }
      }
    }
    for(const cars of visible)assert.equal(cars.size,3)
    assert(Math.abs(last-first)>.25,'traffic covers a genuine distance rather than flashing in place')
    out.update(9000,snap,{...opts,reduced:true})
    const stopped=shells.instanceMatrix.array.slice()
    out.update(10500,snap,{...opts,reduced:true})
    assert.deepEqual(shells.instanceMatrix.array,stopped)
    out.update(11000,snap,{...opts,balconyFocus:false})
    assert.equal(traffic.visible,false)
    out.update(11500,snap,{...opts,balconyOpen:false})
    assert.equal(traffic.visible,false)
    out.update(12000,snap,{...opts,hidden:true})
    assert.equal(traffic.visible,false)
  }finally{out.dispose();d.dispose()}
 }finally{delete globalThis.document;delete globalThis.HTMLCanvasElement;await server.close()}
})
