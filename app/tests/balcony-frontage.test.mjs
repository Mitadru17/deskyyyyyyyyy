import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createServer} from 'vite'
const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})

test('the near balcony sightline sees real paving, frontage and parking without using more instance batches',async()=>{
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 globalThis.HTMLCanvasElement=class {}
 const s=await createServer({configFile:false,cacheDir:'.vite-frontage-test',server:{middlewareMode:true,watch:null}})
 try{
  const [{createScene},{createOutdoors},{setBalconyView},{addBalconyFrontage}]=await Promise.all([
   s.ssrLoadModule('/src/scene.ts'),s.ssrLoadModule('/src/scene/outdoors.ts'),s.ssrLoadModule('/src/scene/screenCamera.ts'),
   s.ssrLoadModule('/src/scene/balconyFrontage.ts')
  ])
  const d=createScene(),ext=createOutdoors(d), city=d.roomNodes.balc.getObjectByName('balcony_depth_layers')
  try{
   d.mode('studio')
   d.roomNodes.shapeLeft(1)
   const counts=[0,0,0,0], features=[]
   addBalconyFrontage((id,c,x,y,z,w,h,depth)=>{counts[id]++;features.push({x,y,z,w,h,depth,id})},-1.86,-1.145)
   assert(features.every(({z,depth,id})=>id===1||z-depth/2>-.89||z+depth/2<-1.39),'new buildings and furniture are set back from the live avenue')
   assert(counts[0]<420,'avoid excessive clipped-tile geometry')
   const batches=city.children.filter(o=>o.isInstancedMesh)
   assert.equal(batches.length,4,'reuse four already batched city primitives')
   const before=batches.map(b=>b.count), facade=batches[0]
   const rightDepth=d.roomNodes.win.getObjectByName('window_residential_depth_layers')
   const snap={dayPhase:'night',condition:'partly_cloudy'}
   const opts={reduced:true,rightOpen:true,balconyOpen:true,balconyFocus:true,hidden:false}
   const ray=new T.Raycaster(), report=[]
   for(const [width,height] of [[1440,824],[390,744],[2560,1080]]){
    for(const lens of ['release','back-on-deck']){
     const c=new T.PerspectiveCamera(45,width/height,.025,10)
     setBalconyView(c,width,height)
     if(lens==='back-on-deck'){
      c.position.set(-1.19,.85,-.55)
      c.lookAt(-2.41,.21,-2.75)
      c.fov=width/height<1.1?74:68;c.updateProjectionMatrix();c.updateMatrixWorld()
     }
     ext.update(1000,snap,{...opts,balconySkyCamera:c})
     assert(!rightDepth.visible&&!d.roomNodes.winSky.visible,'right-stage ground and sky are not occluders from the balcony')
     d.root.updateMatrixWorld(true)
     let visible=0, old=0
     const xCoords=[-.88,-.72,-.56,-.40,-.24,-.08,.08,.24,.40,.56,.72,.88]
     const yCoords=[-.97,-.88,-.79,-.70,-.57,-.41,-.26]
     for(const x of xCoords)for(const y of yCoords){
      ray.setFromCamera(new T.Vector2(x,y),c)
      const all=ray.intersectObject(d.root,true).filter(({object})=>{
       for(let o=object;o;o=o.parent)if(!o.visible)return false
       return object.name!=='balcony_sky'&&object.name!=='balcony_city_continuous_grade'&&!object.material?.transparent
      })
      const first=all[0]
      if(first?.object===facade){
       if(first.instanceId>=facade.count-counts[0])visible++
       else old++
      }
     }
     if(width/height>=1.4)assert(visible>=5,`real frontage needs to occupy at least five lower rays: ${width}×${height} ${lens} shows ${visible}`)
     else assert(old+visible>=10,'narrow phone framing still sees the physical street fabric rather than the right-window set')
     report.push({width,height,lens,visible,old})
    }
   }
   console.log('matched 84 lower-viewport rays at each lens:',report,'added instances',counts)
   ext.update(2200,snap,{...opts,balconyFocus:false,balconySkyCamera:undefined})
   assert(rightDepth.visible&&d.roomNodes.winSky.visible,'approved window returns immediately on leaving balcony focus')
   assert.deepEqual(batches.map(b=>b.count),before,'new foreground never alters the approved right-window mode')
  }finally{ext.dispose();d.dispose()}
 }finally{await s.close();delete globalThis.document;delete globalThis.HTMLCanvasElement}
})
