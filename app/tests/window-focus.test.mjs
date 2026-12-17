import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createServer } from 'vite'
import * as T from 'three'

test('right window is a distinct physical target and focused bird remains in frame',async()=>{
  const ctx=new Proxy({}, {get:(o,k)=>o[k]??(()=>ctx),set:(o,k,v)=>(o[k]=v,true)})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  globalThis.HTMLCanvasElement=class {}
  const s=await createServer({server:{middlewareMode:true,watch:null},appType:'custom'})
  try{
    const {createScene}=await s.ssrLoadModule('/src/scene.ts')
    const {fit,pick}=await s.ssrLoadModule('/src/view.ts')
    const {setWindowView}=await s.ssrLoadModule('/src/scene/screenCamera.ts')
    const {balconyPortalHit,rightWindowPortalHit}=await s.ssrLoadModule('/src/scene/balconyPortalHit.ts')
    const {createOutdoors}=await s.ssrLoadModule('/src/scene/outdoors.ts')
    const d=createScene()
    const outdoor=createOutdoors(d)
    const r=d.roomNodes
    d.mode('studio')
    outdoor.update(0,{dayPhase:'day',condition:'clear'}, {windowFocused:true,reduced:false,rightOpen:true,balconyOpen:false,hidden:false})
    const dove=r.win.getObjectByName('window_rock_dove')
    assert(dove.visible)
    const ray=new T.Raycaster()
    for(const [w,h] of [[1440,824],[390,440]]){
      r.shapeLeft(0)
      r.rcLeft.position.x=-.12;r.rcLeft.scale.x=1.01;r.shapeRightLeft(0)
      r.rcRight.position.x=.12;r.rcRight.scale.x=1.01;r.shapeRightRight(0)
      d.root.updateMatrixWorld(true)
      const c=new T.PerspectiveCamera()
      const anchor=fit(c,d,w,h).left_curtain
      assert.equal(pick(d,c,2*anchor.x/w-1,1-2*anchor.y/h),'left_curtain','door stays pickable when closed')
      const list=[]
      for(const x of [1.56,1.65,1.76,1.85,1.92])
        for(const y of [.32,.46,.61,.76,.9])list.push(new T.Vector3(x,y,-.478).project(c))
      const click=(p)=>{
        ray.setFromCamera(new T.Vector2(p.x,p.y),c)
        assert.equal(balconyPortalHit(ray,d.root,r.leftPanels),false)
        return rightWindowPortalHit(ray,d.root)
      }
      const closedRays=list.filter(click).length
      assert(closedRays<=8,'closed curtain blocks most geometric sightlines')
      r.rcLeft.position.x=-.33;r.rcLeft.scale.x=.42;r.shapeRightLeft(1)
      r.rcRight.position.x=.29;r.rcRight.scale.x=.42;r.shapeRightRight(1)
      d.root.updateMatrixWorld(true)
      assert(list.filter(click).length>closedRays,'open window can be clicked without using a UI hit target')
      setWindowView(c,w,h,r.win)
      const center=dove.getWorldPosition(new T.Vector3()).project(c)
      assert(Math.abs(center.x)<.92&&Math.abs(center.y)<.96&&Math.abs(center.z)<1,
        `${w}x${h} camera cuts off the bird at ${center.toArray()}`)
    }
    outdoor.dispose()
    d.dispose()
  }finally{
    await s.close()
    delete globalThis.document
    delete globalThis.HTMLCanvasElement
  }
})
