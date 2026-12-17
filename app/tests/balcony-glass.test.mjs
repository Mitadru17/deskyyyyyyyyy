import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createServer } from 'vite'
import * as T from 'three'

test('glass protects the closed balcony portal and a clear opening accepts clicks from both seated view sizes',async()=>{
  const ctx=new Proxy({}, {get:(o,k)=>o[k]??(()=>ctx),set:(o,k,v)=>(o[k]=v,true)})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  const s=await createServer({server:{middlewareMode:true,watch:null},appType:'custom'})
  try{
    const {createScene}=await s.ssrLoadModule('/src/scene.ts')
    const {fit,pick}=await s.ssrLoadModule('/src/view.ts')
    const {balconyPortalHit}=await s.ssrLoadModule('/src/scene/balconyPortalHit.ts')
    const d=createScene()
    d.mode('studio')
    const {leftPanels,shapeLeft}=d.roomNodes
    const pane=leftPanels.getObjectByName('balcony_glass_pane')
    assert(pane.material.transparent&&pane.material.opacity<.25&&!pane.material.depthWrite)
    assert.equal(pane.material.transmission,0)
    const ray=new T.Raycaster()
    for(const [w,h] of [[1440,824],[390,440]]){
      shapeLeft(0);d.root.updateMatrixWorld(true)
      const c=new T.PerspectiveCamera(), anchor=fit(c,d,w,h).left_curtain
      assert.equal(pick(d,c,2*anchor.x/w-1,1-2*anchor.y/h),'left_curtain')
      const points=[]
      for(const x of [-1.70,-1.52,-1.34,-1.16,-.98])
        for(const y of [.2,.38,.56,.74])
          points.push(new T.Vector3(x,y,-.478).project(c))
      const through=(n)=>{
        ray.setFromCamera(new T.Vector2(n.x,n.y),c)
        return balconyPortalHit(ray,d.root,leftPanels)
      }
      assert.equal(points.filter(through).length,0,'closed glass cannot route through')
      shapeLeft(1);d.root.updateMatrixWorld(true)
      assert(points.filter(through).length>=8,'open aperture can be reached despite furniture')
      assert.equal(through(new T.Vector3(.26,.55,-.478).project(c)),false,'unrelated wall cannot route through')
    }
    d.dispose()
  }finally{
    await s.close()
    delete globalThis.document
  }
})
