import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createServer } from 'vite'
import * as T from 'three'
const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?(()=>({width:12})):(()=>ctx)),set:(o,k,v)=>(o[k]=v,true)})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
test('the seated camera sees the balcony exterior and retains the curtain hit target', async () => {
const root=process.cwd()
const server=await createServer({root,server:{middlewareMode:true,watch:null},appType:'custom'})
try {
 const {createScene}=await server.ssrLoadModule('/src/scene.ts')
 const {fit,pick}=await server.ssrLoadModule('/src/view.ts')
 const {createOutdoors}=await server.ssrLoadModule('/src/scene/outdoors.ts')
 const desk=createScene(); createOutdoors(desk);desk.mode('studio')
 const left=desk.roomNodes.leftPanels
 left.position.x=-.04;left.scale.x=1;desk.roomNodes.shapeLeft(0);desk.root.updateMatrixWorld(true);for(const [w,h] of [[1440,824],[390,440]]){const cc=new T.PerspectiveCamera(), tt=fit(cc,desk,w,h).left_curtain; assert.equal(pick(desk,cc,2*tt.x/w-1,1-2*tt.y/h),"left_curtain")}
 left.position.x=-.235;left.scale.x=.38;left.updateMatrix()
 desk.roomNodes.shapeLeft(1)
 desk.root.updateMatrixWorld(true)
 for(const [w,h] of [[1440,824],[390,440]]){
  const c=new T.PerspectiveCamera()
  fit(c,desk,w,h)
  const sky=desk.roomNodes.balcSky
  let counts={}
  for(const x of [-1.157,-1.10,-1.045,-.99,-.935,-.88])for(const y of [.29,.38,.47,.56,.65,.74,.81]){
   const world=new T.Vector3(x,y,-.477)
   const n=world.clone().project(c)
   if(Math.abs(n.x)>1||Math.abs(n.y)>1){counts.off=(counts.off??0)+1;continue}
   const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(n.x,n.y),c)
   const hit=ray.intersectObject(desk.root,true).find(hit=>{
    for(let o=hit.object;o;o=o.parent)if(!o.visible)return false
    return !(hit.object.material?.transparent&&hit.object.material.opacity<.98)
   })?.object;
   let name='none'
   if(hit===sky)name='sky'
   else if(hit?.isInstancedMesh)name='buildings'
   else if(hit?.parent===desk.roomNodes.balc)name='balc-foreground'
   else if(hit?.parent===desk.roomNodes.wall)name='wall'
   else if(hit)name=hit.parent.name||hit.name||'other'
   counts[name]=(counts[name]??0)+1
  }
  // First visible geometry on actual seated-camera rays through the opening.
  // The sill, rail and reveals can occlude edges; the sampled interior must lead outside.
  assert.equal(counts.off ?? 0,0,`${w}×${h}: entire sampled opening remains on screen`)
  assert((counts.sky ?? 0)+(counts.buildings ?? 0)>=14,`${w}×${h}: only ${JSON.stringify(counts)}`)
  assert((counts.buildings ?? 0)>=3,`${w}×${h}: only ${JSON.stringify(counts)}`)
 }
} finally {await server.close()}
})
