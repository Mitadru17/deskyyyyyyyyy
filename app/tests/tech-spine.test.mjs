import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createServer} from 'vite'

const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})
test('tech campus massing has genuinely distinct forms and transit has real visible geometry',async()=>{
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 globalThis.HTMLCanvasElement=class {}
 const s=await createServer({configFile:false,cacheDir:'.vite-city-tech-test',server:{middlewareMode:true,watch:null}})
 try{
  const [{createScene},{createOutdoors},{setBalconyView},{campusBlocks,addTechSpine,reservesCampus}]=await Promise.all([
   s.ssrLoadModule('/src/scene.ts'),s.ssrLoadModule('/src/scene/outdoors.ts'),
   s.ssrLoadModule('/src/scene/screenCamera.ts'),s.ssrLoadModule('/src/scene/techSpine.ts'),
  ])
  const placements=[]
  addTechSpine((...args)=>placements.push(args),-1.86)
  assert.equal(new Set(campusBlocks.map(b=>b.form)).size,3)
  assert(campusBlocks.every(({x,z,w,d,h})=>h>2&&reservesCampus(x,z,w,d)))
  assert.equal(reservesCampus(9,-4,.45,.53),false)
  assert(placements.some(([kind])=>kind===3)&&placements.length<850)
  const d=createScene(); const oldRandom=Math.random
  let ext
  try{Math.random=()=>.42;ext=createOutdoors(d)}finally{Math.random=oldRandom}
  try{
   d.mode('studio')
   d.roomNodes.shapeLeft(1)
   const traffic=d.roomNodes.balc.getObjectByName('balcony_bengaluru_commute')
   const [bus,auto]=traffic.children
   assert(traffic.userData.decoration&&bus.geometry?.index.count>100&&auto.geometry?.index.count>100)
   const bounds=new T.Box3().setFromBufferAttribute(bus.geometry.attributes.position).getSize(new T.Vector3())
   assert(bounds.x>.30&&bounds.y>.08)
   assert(auto.geometry.attributes.color.count>100,'actual shaded 3D body not a sprite')
   const opts={reduced:false,rightOpen:true,balconyOpen:true,hidden:false,balconyFocus:true}
   const snap={dayPhase:'day',condition:'clear'}
   ext.update(1000,snap,opts)
   const start=[bus.position.x,auto.position.x]
   for(let step=1;step<25;step++)ext.update(1000+150*step,snap,opts)
   assert(traffic.visible)
   assert(Math.abs(bus.position.x-start[0])>.2&&Math.abs(auto.position.x-start[1])>.2)
   assert.notEqual(bus.position.z,auto.position.z)
   ext.update(6000,snap,{...opts,reduced:true})
   const frozen=[bus.position.x,auto.position.x]
   ext.update(7500,snap,{...opts,reduced:true})
   assert.deepEqual([bus.position.x,auto.position.x],frozen)
   ext.update(9000,snap,{...opts,balconyFocus:false,windowFocused:true})
   assert.equal(traffic.visible,false)
   d.root.updateMatrixWorld(true)
   // See through the actual frame to upper glass bands on both lens sizes.
   const shells=d.roomNodes.balc.getObjectByName('plaster_streets_and_facades')
   const ray=new T.Raycaster()
   const layer=shells.parent
   const result=[]
   ext.update(9500,snap,{...opts,reduced:true})
   d.root.updateMatrixWorld(true)
   for(const [w,h] of [[1440,824],[390,744],[2560,1080]]){
    const cam=new T.PerspectiveCamera(45,w/h,.025,10)
    setBalconyView(cam,w,h)
    let seen=0
    for(const tower of campusBlocks){
     const wp=layer.localToWorld(new T.Vector3(tower.x,-1.86+tower.h-.12,tower.z+tower.d*.5))
     const ndc=wp.clone().project(cam)
     if(Math.abs(ndc.x)>.98||Math.abs(ndc.y)>.98||ndc.z>1)continue
     ray.setFromCamera(new T.Vector2(ndc.x,ndc.y),cam)
     const first=ray.intersectObject(d.root,true).find(({object})=>{
       for(let p=object;p;p=p.parent)if(!p.visible)return false
       return !object.material?.transparent&&object.name!=='balcony_sky'
     })
     if(first?.object===shells&&first.distance>2)seen++
    }
    result.push(seen)
    assert(seen>=2,`too few readable campus roofs at ${w}×${h}: ${seen}`)
   }
   const visible=[new Set(),new Set()]
   const views=[[1440,824],[390,744]].map(([w,h])=>{
    const c=new T.PerspectiveCamera(45,w/h,.025,10);setBalconyView(c,w,h);return c
   })
   for(let f=0;f<76&&visible.some(v=>v.size<2);f++){
    ext.update(18000+f*150,snap,opts)
    d.root.updateMatrixWorld(true)
    for(const [vi,c] of views.entries())for(const mesh of [bus,auto]){
     if(visible[vi].has(mesh.name))continue
     for(const delta of [-.036,0,.036]){
      const wp=mesh.localToWorld(new T.Vector3(delta,mesh===bus?.075:.056,0))
      const n=wp.project(c)
      if(Math.abs(n.x)>.99||Math.abs(n.y)>.99||n.z>=1)continue
      ray.setFromCamera(new T.Vector2(n.x,n.y),c)
      const first=ray.intersectObject(d.root,true).find(({object})=>{
       for(let p=object;p;p=p.parent)if(!p.visible)return false
       return object.name!=='balcony_sky'&&!object.material?.transparent
      })
      if(first?.object===mesh){visible[vi].add(mesh.name);break}
     }
    }
   }
   assert.deepEqual(visible.map(v=>v.size),[2,2])
   console.log('Readable glazed buildings across desktop, portrait, ultrawide',result,'authored shell placements',placements.length,'rolling vehicles',visible.map(v=>Array.from(v)))
  }finally{ext.dispose();d.dispose()}
 }finally{await s.close();delete globalThis.document;delete globalThis.HTMLCanvasElement}
})
